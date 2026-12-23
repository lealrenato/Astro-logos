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
import { makePosition, signIdFromIndex, signIndexFromLongitude } from './zodiac.js';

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
  return {
    bodies,
    angles,
    houses: wholeSignHouses(anglesRaw.asc),
    aspects: findNatalAspects(bodies, orbSettings.natal),
  };
}
