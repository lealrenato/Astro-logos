import tzLookup from 'tz-lookup';

export interface GeocodingResult {
  id: string;
  rotulo: string;
  nome: string;
  descricao?: string;
  latitude: number;
  longitude: number;
  fuso?: string;
}

export interface ReverseResult {
  rotulo: string;
  nome?: string;
  latitude: number;
  longitude: number;
  fuso?: string;
}

export interface Geocoder {
  search(query: string): Promise<GeocodingResult[]>;
  reverse(latitude: number, longitude: number): Promise<ReverseResult>;
}

export function lookupTimezone(latitude: number, longitude: number): string | undefined {
  try {
    return tzLookup(latitude, longitude);
  } catch {
    return undefined;
  }
}

function roundCoord(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function firstNonEmpty(...values: Array<string | undefined>): string | undefined {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) return trimmed;
  }
  return undefined;
}

interface NominatimAddress {
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  state?: string;
  country?: string;
}

interface NominatimPlace {
  place_id?: number | string;
  lat?: string;
  lon?: string;
  display_name?: string;
  name?: string;
  address?: NominatimAddress;
}

export interface NominatimGeocoderOptions {
  fetchImpl?: typeof fetch;
  now?: () => number;
  /** Intervalo mínimo entre chamadas externas (política de uso do Nominatim). */
  minIntervalMs?: number;
  cacheTtlMs?: number;
  baseUrl?: string;
  timeoutMs?: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 200;

/**
 * Cliente Nominatim com cache em memória, limite de taxa e User-Agent próprio.
 * A interface segue a política pública do OpenStreetMap Nominatim (1 req/s).
 */
export class NominatimGeocoder implements Geocoder {
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;
  private readonly minIntervalMs: number;
  private readonly cacheTtlMs: number;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly cache = new Map<string, CacheEntry<unknown>>();
  private nextAllowedAt = 0;

  constructor(options: NominatimGeocoderOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
    this.now = options.now ?? (() => Date.now());
    this.minIntervalMs = options.minIntervalMs ?? 1100;
    this.cacheTtlMs = options.cacheTtlMs ?? 24 * 60 * 60 * 1000;
    this.baseUrl = options.baseUrl ?? 'https://nominatim.openstreetmap.org';
    this.timeoutMs = options.timeoutMs ?? 8000;
  }

  async search(query: string): Promise<GeocodingResult[]> {
    const normalized = query.trim();
    if (normalized.length < 2) return [];
    const cacheKey = `search:${normalized.toLocaleLowerCase('pt-BR')}`;
    const cached = this.readCache<GeocodingResult[]>(cacheKey);
    if (cached) return cached;

    const params = new URLSearchParams({
      format: 'jsonv2',
      q: normalized,
      addressdetails: '1',
      limit: '6',
      'accept-language': 'pt-BR,pt;q=0.9,en;q=0.5',
    });
    const raw = await this.request<unknown>(`${this.baseUrl}/search?${params.toString()}`);
    if (!Array.isArray(raw)) {
      throw new Error('Resposta inesperada do serviço de busca de locais.');
    }

    const results: GeocodingResult[] = [];
    for (const item of raw as NominatimPlace[]) {
      const latitude = Number(item.lat);
      const longitude = Number(item.lon);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
      const displayName = item.display_name?.trim() ?? '';
      const nome = firstNonEmpty(item.name, displayName.split(',')[0]) ?? `${latitude}, ${longitude}`;
      const rest = displayName
        .split(',')
        .slice(1)
        .join(', ')
        .trim();
      results.push({
        id: String(item.place_id ?? `${latitude},${longitude}`),
        rotulo: displayName || nome,
        nome,
        ...(rest ? { descricao: rest } : {}),
        latitude: roundCoord(latitude),
        longitude: roundCoord(longitude),
        fuso: lookupTimezone(latitude, longitude),
      });
    }
    this.writeCache(cacheKey, results);
    return results;
  }

  async reverse(latitude: number, longitude: number): Promise<ReverseResult> {
    const lat = roundCoord(latitude);
    const lon = roundCoord(longitude);
    const cacheKey = `reverse:${lat.toFixed(4)},${lon.toFixed(4)}`;
    const cached = this.readCache<ReverseResult>(cacheKey);
    if (cached) return cached;

    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: String(lat),
      lon: String(lon),
      addressdetails: '1',
      zoom: '10',
      'accept-language': 'pt-BR,pt;q=0.9,en;q=0.5',
    });
    const raw = await this.request<unknown>(`${this.baseUrl}/reverse?${params.toString()}`);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('Resposta inesperada do serviço de localização.');
    }
    const place = raw as NominatimPlace & { error?: string };
    const displayName = place.display_name?.trim();
    const address = place.address;
    const fallbackName = firstNonEmpty(
      place.name,
      address?.city,
      address?.town,
      address?.village,
      address?.municipality,
      displayName?.split(',')[0],
    );
    const nome = fallbackName ?? `${lat}, ${lon}`;
    const result: ReverseResult = {
      rotulo: displayName || nome,
      nome,
      latitude: lat,
      longitude: lon,
      fuso: lookupTimezone(lat, lon),
    };
    this.writeCache(cacheKey, result);
    return result;
  }

  private readCache<T>(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.cache.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  private writeCache(key: string, value: unknown): void {
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { value, expiresAt: this.now() + this.cacheTtlMs });
  }

  private async waitForRateLimit(): Promise<void> {
    const now = this.now();
    const scheduledAt = Math.max(now, this.nextAllowedAt);
    this.nextAllowedAt = scheduledAt + this.minIntervalMs;
    const waitMs = scheduledAt - now;
    if (waitMs > 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, waitMs));
    }
  }

  private async request<T>(url: string): Promise<T> {
    await this.waitForRateLimit();
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        headers: {
          Accept: 'application/json',
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.5',
          'User-Agent': 'astrologos-local/1.0 (aplicativo local)',
        },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new Error('Não foi possível consultar o serviço de busca de locais. Verifique sua conexão.');
    }
    if (!response.ok) {
      throw new Error(`O serviço de busca de locais respondeu com erro (${response.status}).`);
    }
    try {
      return (await response.json()) as T;
    } catch {
      throw new Error('Resposta inválida do serviço de busca de locais.');
    }
  }
}
