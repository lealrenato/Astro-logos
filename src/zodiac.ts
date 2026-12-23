import {
  ASPECT_DEFS,
  ASPECT_IDS,
  BODY_IDS,
  BODY_NAMES_PT,
  SIGN_IDS,
  SIGN_NAMES_PT,
  TRADITIONAL_RULERS,
  type AspectId,
  type BodyId,
  type BodyPosition,
  type OrbProfile,
  type Position,
  type SignId,
} from './types.js';

export const DEG = Math.PI / 180;

export function normalize360(value: number): number {
  const result = value % 360;
  return result < 0 ? result + 360 : result;
}

/** Normaliza para o intervalo (-180, 180]. */
export function normalize180(value: number): number {
  let result = normalize360(value);
  if (result > 180) result -= 360;
  return result;
}

/** Distância angular mínima entre duas longitudes, em graus (0..180). */
export function angularSeparation(a: number, b: number): number {
  return Math.abs(normalize180(a - b));
}

export function roundNumber(value: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function signIndexFromLongitude(longitude: number): number {
  const index = Math.floor(normalize360(longitude) / 30);
  return Math.min(11, Math.max(0, index));
}

export function signIdFromIndex(index: number): SignId {
  return SIGN_IDS[((index % 12) + 12) % 12];
}

export function signIdFromLongitude(longitude: number): SignId {
  return signIdFromIndex(signIndexFromLongitude(longitude));
}

export function formatDegreeInSign(degreeInSign: number): string {
  // Usa piso para nunca atravessar a fronteira de 30° por arredondamento.
  let totalMinutes = Math.floor(degreeInSign * 60 + 1e-9);
  if (totalMinutes >= 1800) totalMinutes = 1799;
  const degrees = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${degrees}°${String(minutes).padStart(2, '0')}′`;
}

export function makePosition(longitude: number): Position {
  const normalized = normalize360(longitude);
  const signIndex = signIndexFromLongitude(normalized);
  const sign = signIdFromIndex(signIndex);
  const degreeInSign = normalized - signIndex * 30;
  const degreeText = formatDegreeInSign(degreeInSign);
  return {
    longitude: normalized,
    sign,
    signIndex,
    degreeInSign,
    degreeText,
    positionText: `${degreeText} de ${SIGN_NAMES_PT[sign]}`,
  };
}

export function makeBodyPosition(
  body: BodyId,
  longitude: number,
  speed: number,
  eclipticLatitude: number,
): BodyPosition {
  const position = makePosition(longitude);
  return {
    ...position,
    body,
    speed,
    retrograde: speed < 0,
    eclipticLatitude,
  };
}

export function aspectLabel(aspect: AspectId): string {
  return ASPECT_DEFS[aspect].label;
}

export function aspectAngle(aspect: AspectId): number {
  return ASPECT_DEFS[aspect].angle;
}

export function orbForAspect(profile: OrbProfile, aspect: AspectId, hasLuminary: boolean): number {
  const base = profile[aspect];
  return base + (hasLuminary ? profile.luminaryBonus : 0);
}

/**
 * Alvos de longitude (0..360) em que um aspecto exato ocorre.
 * Ex.: quadratura = 90° e 270°; oposição = 180°; conjunção = 0°.
 */
export function aspectTargetOffsets(aspect: AspectId): number[] {
  switch (aspect) {
    case 'conjunction':
      return [0];
    case 'sextile':
      return [60, 300];
    case 'square':
      return [90, 270];
    case 'trine':
      return [120, 240];
    case 'opposition':
      return [180];
  }
}

export function traditionalRuler(sign: SignId): BodyId {
  return TRADITIONAL_RULERS[sign];
}

export function bodyOrder(body: BodyId): number {
  return BODY_IDS.indexOf(body);
}

export function isLuminaryBody(body: BodyId): boolean {
  return body === 'sun' || body === 'moon';
}

export function bodyName(body: BodyId): string {
  return BODY_NAMES_PT[body];
}

export function signName(sign: SignId): string {
  return SIGN_NAMES_PT[sign];
}

export function aspectIds(): readonly AspectId[] {
  return ASPECT_IDS;
}
