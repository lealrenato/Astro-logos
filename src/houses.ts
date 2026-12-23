import type { EphemerisProvider } from './ephemeris.js';
import { findNatalAspects } from './aspects.js';
import {
  BODY_IDS,
  type AngleId,
  type AnglePosition,
  type ChartData,
  type GeoLocation,
  type House,
  type OrbSettings,
} from './types.js';
import { DEG, makePosition, normalize360, signIdFromIndex, signIndexFromLongitude } from './zodiac.js';

/**
 * Cúspides Placidus por iteração dos semiarcos. Retorna undefined dentro dos
 * círculos polares, onde o sistema não é definido.
 */
export function placidusCusps(
  asc: number,
  mc: number,
  obliquity: number,
  latitude: number,
): number[] | undefined {
  if (Math.abs(latitude) >= 90 - obliquity) return undefined;
  const eps = obliquity * DEG;
  const tanLat = Math.tan(latitude * DEG);
  const ramc = Math.atan2(Math.sin(mc * DEG) * Math.cos(eps), Math.cos(mc * DEG)) / DEG;
  const cusp = (fraction: number, nocturnal: boolean): number => {
    let ra = ramc + (nocturnal ? 180 - fraction * 90 : fraction * 90);
    let longitude = 0;
    for (let i = 0; i < 50; i++) {
      longitude = Math.atan2(Math.sin(ra * DEG), Math.cos(ra * DEG) * Math.cos(eps)) / DEG;
      const declination = Math.asin(Math.sin(eps) * Math.sin(longitude * DEG));
      const ad = Math.asin(tanLat * Math.tan(declination)) / DEG;
      const next = ramc + (nocturnal ? 180 - fraction * (90 - ad) : fraction * (90 + ad));
      if (Math.abs(next - ra) < 1e-7) break;
      ra = next;
    }
    return normalize360(longitude);
  };
  const c11 = cusp(1 / 3, false);
  const c12 = cusp(2 / 3, false);
  const c2 = cusp(2 / 3, true);
  const c3 = cusp(1 / 3, true);
  const opposite = (value: number) => normalize360(value + 180);
  return [
    asc, c2, c3, opposite(mc), opposite(c11), opposite(c12),
    opposite(asc), opposite(c2), opposite(c3), mc, c11, c12,
  ];
}

/** Margem antes de uma cúspide em que o planeta já conta na casa seguinte. */
const ANGULAR_CUSP_ORB = 8;
const CUSP_ORB = 5;

/**
 * Casa (1 a 12) de uma longitude, dadas as 12 cúspides em ordem. Aplica a
 * convenção de orbe de cúspide: 8° antes dos ângulos e 5° antes das demais.
 */
export function houseFromCusps(longitude: number, cusps: number[]): number {
  for (let i = 0; i < 12; i++) {
    const next = (i + 1) % 12;
    const size = normalize360(cusps[next] - cusps[i]);
    const offset = normalize360(longitude - cusps[i]);
    if (offset >= size) continue;
    const orb = next % 3 === 0 ? ANGULAR_CUSP_ORB : CUSP_ORB;
    return size - offset <= orb ? next + 1 : i + 1;
  }
  return 1;
}

export const ANGLE_NAMES_PT: Record<AngleId, string> = {
  asc: 'Ascendente',
  mc: 'Meio do Céu',
  dsc: 'Descendente',
  ic: 'Fundo do Céu',
};

/** Casas Whole Sign: a casa 1 é o signo inteiro do Ascendente. */
export function wholeSignHouses(ascLongitude: number): House[] {
  const ascSignIndex = signIndexFromLongitude(ascLongitude);
  const houses: House[] = [];
  for (let i = 0; i < 12; i++) {
    const signIndex = (ascSignIndex + i) % 12;
    houses.push({
      number: i + 1,
      signIndex,
      sign: signIdFromIndex(signIndex),
      cusp: signIndex * 30,
    });
  }
  return houses;
}

export function houseOfLongitude(longitude: number, ascLongitude: number): number {
  const ascSignIndex = signIndexFromLongitude(ascLongitude);
  const signIndex = signIndexFromLongitude(longitude);
  return ((signIndex - ascSignIndex + 12) % 12) + 1;
}

export function buildChart(
  instantMs: number,
  location: Pick<GeoLocation, 'latitude' | 'longitude'>,
  provider: EphemerisProvider,
  orbSettings: OrbSettings,
): ChartData {
  const anglesRaw = provider.angles(instantMs, location.latitude, location.longitude);
  const angles: Record<AngleId, AnglePosition> = {
    asc: { angle: 'asc', ...makePosition(anglesRaw.asc) },
    mc: { angle: 'mc', ...makePosition(anglesRaw.mc) },
    dsc: { angle: 'dsc', ...makePosition(anglesRaw.dsc) },
    ic: { angle: 'ic', ...makePosition(anglesRaw.ic) },
  };
  const bodies = BODY_IDS.map((body) => provider.bodyPosition(body, instantMs));
  const placidus =
    anglesRaw.obliquity === undefined
      ? undefined
      : placidusCusps(anglesRaw.asc, anglesRaw.mc, anglesRaw.obliquity, location.latitude);
  return {
    ...(placidus ? { placidus } : {}),
    bodies,
    angles,
    houses: wholeSignHouses(anglesRaw.asc),
    aspects: findNatalAspects(bodies, orbSettings.natal),
  };
}
