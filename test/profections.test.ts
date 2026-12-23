import { describe, expect, it } from 'vitest';
import { createProvider } from '../src/ephemeris.js';
import {
  computeAnnualProfection,
  computeMonthlyProfections,
  solarReturnForAnniversaryYear,
  solarYearContaining,
  solarYearInfoForAnniversaryYear,
  solarYearsIntersectingRange,
} from '../src/profections.js';
import { normalize180 } from '../src/zodiac.js';
import { exampleBirth } from './helpers.js';

const provider = createProvider();
const natal = exampleBirth();
const natalSunLongitude = provider.bodyLongitude('sun', natal.instantMs);
// Ascendente do exemplo em Virgem (índice 5).
const natalAscSignIndex = 5;

describe('retorno solar', () => {
  it('no ano de nascimento, o ano solar começa no próprio nascimento', () => {
    expect(solarReturnForAnniversaryYear(natal, natalSunLongitude, 1990, provider)).toBe(
      natal.instantMs,
    );
  });

  it('encontra o instante em que o Sol retorna à longitude natal', () => {
    for (const year of [2026, 2027, 2030]) {
      const returnMs = solarReturnForAnniversaryYear(natal, natalSunLongitude, year, provider);
      const sunLon = provider.bodyLongitude('sun', returnMs);
      expect(Math.abs(normalize180(sunLon - natalSunLongitude))).toBeLessThan(2e-4);
      expect(returnMs % 1000).toBe(0);
      expect(returnMs).toBeGreaterThan(natal.instantMs);
      // O retorno cai perto do aniversário (15 de maio), nunca no ano anterior.
      const localYear = new Date(returnMs).getUTCFullYear();
      expect([year, year - 1]).toContain(localYear);
      const anniversaryWindow = Date.UTC(year, 4, 15);
      expect(Math.abs(returnMs - anniversaryWindow)).toBeLessThan(3 * 86_400_000);
    }
  });

  it('rejeita ano anterior ao nascimento e ano não inteiro', () => {
    expect(() => solarReturnForAnniversaryYear(natal, natalSunLongitude, 1989, provider)).toThrow(
      /anterior ao nascimento/,
    );
    expect(() =>
      solarReturnForAnniversaryYear(natal, natalSunLongitude, 2026.5, provider),
    ).toThrow(/inteiro/);
  });

  it('retornos de anos consecutivos são estritamente crescentes', () => {
    const r2025 = solarReturnForAnniversaryYear(natal, natalSunLongitude, 2025, provider);
    const r2026 = solarReturnForAnniversaryYear(natal, natalSunLongitude, 2026, provider);
    const r2027 = solarReturnForAnniversaryYear(natal, natalSunLongitude, 2027, provider);
    expect(r2025).toBeLessThan(r2026);
    expect(r2026).toBeLessThan(r2027);
    // Duração de um ano solar fica entre 365 e 366 dias.
    expect((r2026 - r2025) / 86_400_000).toBeGreaterThan(365);
    expect((r2026 - r2025) / 86_400_000).toBeLessThan(366);
  });
});

describe('profecções anuais e mensais', () => {
  it('idade 0 ativa a casa 1 e o signo do Ascendente', () => {
    const p = computeAnnualProfection(5, 0, 0, 100);
    expect(p.house).toBe(1);
    expect(p.sign).toBe('virgo');
    expect(p.lord).toBe('mercury');
    expect(p.age).toBe(0);
  });

  it('a cada 12 anos a profecção anual se repete', () => {
    const p12 = computeAnnualProfection(5, 12, 0, 100);
    const p24 = computeAnnualProfection(5, 24, 0, 100);
    const p36 = computeAnnualProfection(5, 36, 0, 100);
    expect(p12).toMatchObject({ house: 1, sign: 'virgo', lord: 'mercury' });
    expect(p24).toMatchObject({ house: 1, sign: 'virgo', lord: 'mercury' });
    expect(p36).toMatchObject({ house: 1, sign: 'virgo', lord: 'mercury' });
  });

  it('avança casa e signo em idade 37 (casa 2, Libra, Vênus)', () => {
    const p = computeAnnualProfection(5, 37, 0, 100);
    expect(p.house).toBe(2);
    expect(p.sign).toBe('libra');
    expect(p.lord).toBe('venus');
  });

  it('gera 12 meses contíguos de duração igual, avançando casa e signo', () => {
    const months = computeMonthlyProfections(5, 10, 1000, 1000 + 12 * 86_400_000);
    expect(months).toHaveLength(12);
    expect(months[0].startMs).toBe(1000);
    expect(months[11].endMs).toBe(1000 + 12 * 86_400_000);
    const expectedHouses = [10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = 0; i < 12; i++) {
      const month = months[i];
      expect(month.number).toBe(i + 1);
      expect(month.index).toBe(i);
      expect(month.house).toBe(expectedHouses[i]);
      // Signo da casa H = Ascendente + (H - 1)
      expect(month.signIndex).toBe((5 + month.house - 1) % 12);
      if (i > 0) expect(month.startMs).toBe(months[i - 1].endMs);
      expect(month.endMs - month.startMs).toBeCloseTo(86_400_000, -2);
    }
    expect(months[0].sign).toBe('gemini');
    expect(months[0].lord).toBe('mercury');
    expect(months[11].sign).toBe('taurus');
    expect(months[11].lord).toBe('venus');
  });
});

describe('ano solar do exemplo (nascimento 1990-05-15, Ascendente em Virgem)', () => {
  it('monta o ano solar de 2026 com idade 36 e 12 meses', () => {
    const info = solarYearInfoForAnniversaryYear(
      natal,
      natalAscSignIndex,
      natalSunLongitude,
      2026,
      provider,
    );
    expect(info.anniversaryYear).toBe(2026);
    expect(info.age).toBe(36);
    expect(info.annualProfection).toMatchObject({
      age: 36,
      house: 1,
      sign: 'virgo',
      lord: 'mercury',
      lordName: 'Mercúrio',
    });
    expect(info.startMs).toBe(
      solarReturnForAnniversaryYear(natal, natalSunLongitude, 2026, provider),
    );
    expect(info.endMs).toBe(
      solarReturnForAnniversaryYear(natal, natalSunLongitude, 2027, provider),
    );

    expect(info.monthlyProfections).toHaveLength(12);
    expect(info.monthlyProfections[0].startMs).toBe(info.startMs);
    expect(info.monthlyProfections[11].endMs).toBe(info.endMs);
    const signs = ['virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces', 'aries', 'taurus', 'gemini', 'cancer', 'leo'];
    for (let i = 0; i < 12; i++) {
      const month = info.monthlyProfections[i];
      expect(month.house).toBe(i + 1);
      expect(month.sign).toBe(signs[i]);
      expect(month.startMs).toBeLessThan(month.endMs);
      if (i > 0) expect(month.startMs).toBe(info.monthlyProfections[i - 1].endMs);
      const expectedDuration = (info.endMs - info.startMs) / 12;
      expect(Math.abs(month.endMs - month.startMs - expectedDuration)).toBeLessThanOrEqual(1000);
    }
  });

  it('em 2027 a profecção anual é casa 2, Libra, Vênus', () => {
    const info = solarYearInfoForAnniversaryYear(
      natal,
      natalAscSignIndex,
      natalSunLongitude,
      2027,
      provider,
    );
    expect(info.age).toBe(37);
    expect(info.annualProfection).toMatchObject({ house: 2, sign: 'libra', lord: 'venus' });
    expect(info.monthlyProfections[0]).toMatchObject({ house: 2, sign: 'libra' });
    expect(info.monthlyProfections[11]).toMatchObject({ house: 1, sign: 'virgo' });
  });

  it('em 1990 (ano do nascimento) a idade é 0 e o ano começa no nascimento', () => {
    const info = solarYearInfoForAnniversaryYear(
      natal,
      natalAscSignIndex,
      natalSunLongitude,
      1990,
      provider,
    );
    expect(info.startMs).toBe(natal.instantMs);
    expect(info.age).toBe(0);
    expect(info.annualProfection.house).toBe(1);
  });
});

describe('localização do ano solar por instante', () => {
  const r2026 = solarReturnForAnniversaryYear(natal, natalSunLongitude, 2026, provider);

  it('antes do retorno ainda pertence ao ano solar anterior', () => {
    const before = solarYearContaining(
      r2026 - 1000,
      natal,
      natalAscSignIndex,
      natalSunLongitude,
      'America/Sao_Paulo',
      provider,
    );
    expect(before.anniversaryYear).toBe(2025);
    expect(before.age).toBe(35);
  });

  it('no instante exato do retorno já pertence ao novo ano solar', () => {
    const at = solarYearContaining(
      r2026,
      natal,
      natalAscSignIndex,
      natalSunLongitude,
      'America/Sao_Paulo',
      provider,
    );
    expect(at.anniversaryYear).toBe(2026);
    expect(at.startMs).toBe(r2026);
  });

  it('datas do início do ano civil ainda pertencem ao ano solar iniciado no ano anterior', () => {
    const info = solarYearContaining(
      Date.parse('2026-01-10T12:00:00Z'),
      natal,
      natalAscSignIndex,
      natalSunLongitude,
      'America/Sao_Paulo',
      provider,
    );
    expect(info.anniversaryYear).toBe(2025);
    expect(info.startMs).toBeLessThan(Date.parse('2026-01-10T12:00:00Z'));
    expect(info.endMs).toBe(r2026);
  });

  it('rejeita instante anterior ao nascimento', () => {
    expect(() =>
      solarYearContaining(
        natal.instantMs - 1,
        natal,
        natalAscSignIndex,
        natalSunLongitude,
        'America/Sao_Paulo',
        provider,
      ),
    ).toThrow(/anterior ao nascimento/);
  });

  it('lista os dois anos solares que cruzam o dia do retorno', () => {
    const dayStart = Date.parse('2026-05-15T03:00:00Z'); // 00:00 em São Paulo
    const dayEnd = Date.parse('2026-05-16T03:00:00Z');
    const years = solarYearsIntersectingRange(
      dayStart,
      dayEnd,
      natal,
      natalAscSignIndex,
      natalSunLongitude,
      'America/Sao_Paulo',
      provider,
    );
    expect(years.map((y) => y.anniversaryYear)).toEqual([2025, 2026]);
    expect(years[0].endMs).toBe(years[1].startMs);
  });
});
