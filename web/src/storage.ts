import { browserTimezone, currentYearInTimezone, todayInTimezone } from './format';
import type { BirthFormValues, LocationValue, RecorteFormValues, TipoRecorte } from './types';

export const STORAGE_KEY = 'astrologos:ficha:v1';

export interface StoredState {
  birth: BirthFormValues;
  recorte: RecorteFormValues;
  sameLocation: boolean;
  localRetorno: LocationValue;
  fusoLeitura: string;
}

const RECORTE_TYPES: TipoRecorte[] = ['natal', 'ano', 'civil', 'mes', 'semana', 'dia'];

export function emptyBirth(): BirthFormValues {
  return {
    nome: '',
    data: '',
    hora: '',
    fuso: '',
    latitude: null,
    longitude: null,
    local: '',
  };
}

export function emptyLocation(): LocationValue {
  return { latitude: null, longitude: null };
}

export function createDefaultRecorte(timezone: string): RecorteFormValues {
  const today = todayInTimezone(timezone);
  return {
    tipo: 'ano',
    ano: String(currentYearInTimezone(timezone)),
    data: today,
    hora: '',
  };
}

export function createDefaultState(): StoredState {
  const timezone = browserTimezone();
  return {
    birth: emptyBirth(),
    recorte: createDefaultRecorte(timezone),
    sameLocation: true,
    localRetorno: emptyLocation(),
    fusoLeitura: '',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function coordValue(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function parseLocation(value: unknown): LocationValue {
  if (!isRecord(value)) return emptyLocation();
  const latitude = coordValue(value.latitude);
  const longitude = coordValue(value.longitude);
  if (latitude === null || longitude === null) return emptyLocation();
  const nome = typeof value.nome === 'string' && value.nome.trim() ? value.nome : undefined;
  return { latitude, longitude, ...(nome ? { nome } : {}) };
}

export function parseStoredState(raw: unknown): StoredState {
  const defaults = createDefaultState();
  if (!isRecord(raw)) return defaults;

  const birthRaw = isRecord(raw.birth) ? raw.birth : {};
  const birth: BirthFormValues = {
    nome: stringValue(birthRaw.nome),
    data: stringValue(birthRaw.data),
    hora: stringValue(birthRaw.hora),
    fuso: stringValue(birthRaw.fuso),
    latitude: coordValue(birthRaw.latitude),
    longitude: coordValue(birthRaw.longitude),
    local: stringValue(birthRaw.local),
  };

  const recorteRaw = isRecord(raw.recorte) ? raw.recorte : {};
  const tipoRaw = stringValue(recorteRaw.tipo);
  const tipo = (RECORTE_TYPES as string[]).includes(tipoRaw)
    ? (tipoRaw as TipoRecorte)
    : defaults.recorte.tipo;
  const timezone = birth.fuso.trim() || browserTimezone();
  const fallbackRecorte = createDefaultRecorte(timezone);
  const recorte: RecorteFormValues = {
    tipo,
    ...(recorteRaw.divisao === 'semanas' ? { divisao: 'semanas' as const } : {}),
    ano: stringValue(recorteRaw.ano, fallbackRecorte.ano) || fallbackRecorte.ano,
    data: stringValue(recorteRaw.data, fallbackRecorte.data) || fallbackRecorte.data,
    hora: stringValue(recorteRaw.hora),
  };

  return {
    birth,
    recorte,
    sameLocation: typeof raw.sameLocation === 'boolean' ? raw.sameLocation : true,
    localRetorno: parseLocation(raw.localRetorno),
    fusoLeitura: stringValue(raw.fusoLeitura),
  };
}

export function loadStoredState(): StoredState {
  try {
    if (typeof localStorage === 'undefined') return createDefaultState();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return parseStoredState(JSON.parse(raw) as unknown);
  } catch {
    return createDefaultState();
  }
}

export function saveStoredState(state: StoredState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // armazenamento indisponível ou cheio: a aplicação continua funcionando
  }
}

export function clearStoredState(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignora falhas de armazenamento
  }
}
