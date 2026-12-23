import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import {
  Body,
  Ecliptic,
  EclipticGeoMoon,
  GeoVector,
  MakeTime,
  SiderealTime,
  e_tilt,
} from 'astronomy-engine';
import { BODY_IDS, type BodyId, type BodyPosition } from './types.js';
import { DEG, makeBodyPosition, normalize180, normalize360 } from './zodiac.js';
import { DAY_MS } from './time.js';

const BODY_MAP: Record<Exclude<BodyId, 'moon'>, Body> = {
  sun: Body.Sun,
  mercury: Body.Mercury,
  venus: Body.Venus,
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
  uranus: Body.Uranus,
  neptune: Body.Neptune,
  pluto: Body.Pluto,
};

export interface AngleLongitudes {
  asc: number;
  mc: number;
  dsc: number;
  ic: number;
  /** Obliquidade verdadeira da data, em graus (necessária para as casas Placidus). */
  obliquity?: number;
}

export interface EphemerisProvider {
  readonly name: string;
  readonly version: string;
  bodyLongitude(body: BodyId, instantMs: number): number;
  bodySpeed(body: BodyId, instantMs: number): number;
  bodyPosition(body: BodyId, instantMs: number): BodyPosition;
  angles(instantMs: number, latitude: number, longitude: number): AngleLongitudes;
}

function readPackageVersion(): string {
  try {
    const require = createRequire(import.meta.url);
    const entry = require.resolve('astronomy-engine');
    const pkgPath = resolve(dirname(entry), 'package.json');
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version?: string };
    return pkg.version ?? 'desconhecida';
  } catch {
    return 'desconhecida';
  }
}

export class AstronomyEngineProvider implements EphemerisProvider {
  readonly name = 'astronomy-engine';
  readonly version = readPackageVersion();

  private rawBody(body: BodyId, instantMs: number): { lon: number; lat: number } {
    const date = new Date(instantMs);
    if (body === 'moon') {
      const moon = EclipticGeoMoon(date);
      return { lon: normalize360(moon.lon), lat: moon.lat };
    }
    const eqj = GeoVector(BODY_MAP[body], date, true);
    const ecl = Ecliptic(eqj);
    return { lon: normalize360(ecl.elon), lat: ecl.elat };
  }

  bodyLongitude(body: BodyId, instantMs: number): number {
    return this.rawBody(body, instantMs).lon;
  }

  bodySpeed(body: BodyId, instantMs: number): number {
    const halfWindowMs = 60_000; // 1 minuto para cada lado
    const before = this.bodyLongitude(body, instantMs - halfWindowMs);
    const after = this.bodyLongitude(body, instantMs + halfWindowMs);
    return normalize180(after - before) / ((2 * halfWindowMs) / DAY_MS);
  }

  bodyPosition(body: BodyId, instantMs: number): BodyPosition {
    const raw = this.rawBody(body, instantMs);
    const speed = this.bodySpeed(body, instantMs);
    return makeBodyPosition(body, raw.lon, speed, raw.lat);
  }

  /**
   * Ascendente e MC a partir do tempo sideral aparente de Greenwich e da
   * obliquidade verdadeira da data. Casas Whole Sign não usam cúspides
   * interpoladas; ainda assim, Asc e MC são calculados com precisão.
   */
  angles(instantMs: number, latitude: number, longitude: number): AngleLongitudes {
    if (Math.abs(latitude) > 89.5) {
      throw new Error('Latitude extrema não suportada para cálculo de Ascendente/MC (limite: ±89,5°).');
    }
    const time = MakeTime(new Date(instantMs));
    const gastHours = SiderealTime(time);
    const tilt = e_tilt(time);
    const eps = tilt.tobl * DEG;
    const ramc = normalize360(gastHours * 15 + longitude) * DEG;
    const lat = latitude * DEG;

    const mc = normalize360(
      Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) / DEG,
    );
    const asc = normalize360(
      Math.atan2(
        Math.cos(ramc),
        -(Math.sin(ramc) * Math.cos(eps) + Math.tan(lat) * Math.sin(eps)),
      ) / DEG,
    );

    return {
      asc,
      mc,
      dsc: normalize360(asc + 180),
      ic: normalize360(mc + 180),
      obliquity: tilt.tobl,
    };
  }
}

export function createProvider(): EphemerisProvider {
  return new AstronomyEngineProvider();
}

export const ALL_BODY_IDS = BODY_IDS;
