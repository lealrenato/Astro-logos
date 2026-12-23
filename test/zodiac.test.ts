import { describe, expect, it } from 'vitest';
import {
  angularSeparation,
  aspectTargetOffsets,
  formatDegreeInSign,
  makePosition,
  normalize180,
  normalize360,
  orbForAspect,
  signIdFromLongitude,
  traditionalRuler,
} from '../src/zodiac.js';
import { ASPECT_IDS, DEFAULT_ORB_SETTINGS, SIGN_IDS, type BodyId } from '../src/types.js';

describe('normalização angular', () => {
  it('normaliza para 0..360', () => {
    expect(normalize360(0)).toBe(0);
    expect(normalize360(360)).toBe(0);
    expect(normalize360(725)).toBe(5);
    expect(normalize360(-10)).toBe(350);
    expect(normalize360(-370)).toBe(350);
  });

  it('normaliza para (-180, 180]', () => {
    expect(normalize180(0)).toBe(0);
    expect(normalize180(180)).toBe(180);
    expect(normalize180(-180)).toBe(180);
    expect(normalize180(190)).toBe(-170);
    expect(normalize180(-190)).toBe(170);
    expect(normalize180(540)).toBe(180);
  });

  it('calcula separação angular mínima', () => {
    expect(angularSeparation(359, 1)).toBeCloseTo(2, 10);
    expect(angularSeparation(10, 190)).toBeCloseTo(180, 10);
    expect(angularSeparation(90, 270)).toBeCloseTo(180, 10);
    expect(angularSeparation(54.6, 54.6)).toBe(0);
  });
});

describe('posições zodiacais', () => {
  it('formata graus e minutos sem atravessar o signo', () => {
    expect(formatDegreeInSign(0)).toBe('0°00′');
    expect(formatDegreeInSign(12.5)).toBe('12°30′');
    expect(formatDegreeInSign(29.99999)).toBe('29°59′');
    expect(formatDegreeInSign(29.5)).toBe('29°30′');
  });

  it('monta posição a partir da longitude', () => {
    const aries = makePosition(0);
    expect(aries.sign).toBe('aries');
    expect(aries.signIndex).toBe(0);
    expect(aries.positionText).toBe('0°00′ de Áries');

    const pisces = makePosition(359.99999);
    expect(pisces.sign).toBe('pisces');
    expect(pisces.signIndex).toBe(11);
    expect(pisces.positionText).toBe('29°59′ de Peixes');

    const wrapped = makePosition(-30);
    expect(wrapped.sign).toBe('pisces');
    expect(wrapped.longitude).toBe(330);
    expect(wrapped.degreeInSign).toBe(0);
  });

  it('identifica o signo pela longitude', () => {
    expect(signIdFromLongitude(54.6)).toBe('taurus');
    expect(signIdFromLongitude(299.99)).toBe('capricorn');
    expect(signIdFromLongitude(359.99)).toBe('pisces');
    expect(signIdFromLongitude(360)).toBe('aries');
  });
});

describe('aspectos e regência', () => {
  it('define alvos de longitude por aspecto', () => {
    expect(aspectTargetOffsets('conjunction')).toEqual([0]);
    expect(aspectTargetOffsets('sextile')).toEqual([60, 300]);
    expect(aspectTargetOffsets('square')).toEqual([90, 270]);
    expect(aspectTargetOffsets('trine')).toEqual([120, 240]);
    expect(aspectTargetOffsets('opposition')).toEqual([180]);
  });

  it('aplica bônus de luminar ao orbe', () => {
    const profile = DEFAULT_ORB_SETTINGS.transit;
    expect(orbForAspect(profile, 'conjunction', false)).toBe(6);
    expect(orbForAspect(profile, 'conjunction', true)).toBe(7);
    expect(orbForAspect(profile, 'sextile', false)).toBe(3);
    expect(orbForAspect(profile, 'sextile', true)).toBe(4);
    for (const aspect of ASPECT_IDS) {
      expect(orbForAspect(profile, aspect, true)).toBeGreaterThan(orbForAspect(profile, aspect, false));
    }
  });

  it('usa regência tradicional em todos os signos', () => {
    const expected: Record<string, BodyId> = {
      aries: 'mars',
      taurus: 'venus',
      gemini: 'mercury',
      cancer: 'moon',
      leo: 'sun',
      virgo: 'mercury',
      libra: 'venus',
      scorpio: 'mars',
      sagittarius: 'jupiter',
      capricorn: 'saturn',
      aquarius: 'saturn',
      pisces: 'jupiter',
    };
    for (const sign of SIGN_IDS) {
      expect(traditionalRuler(sign)).toBe(expected[sign]);
    }
  });
});
