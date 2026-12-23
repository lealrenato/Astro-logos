import { DateTime } from 'luxon';
import type { EphemerisProvider } from './ephemeris.js';
import { findRoots } from './root.js';
import { DAY_MS, roundToSecond, yearInZone } from './time.js';
import {
  BODY_NAMES_PT,
  type AnnualProfection,
  type MonthlyProfection,
  type NormalizedBirth,
  type SignId,
  type SolarYearInfo,
} from './types.js';
import { normalize180, signIdFromIndex, traditionalRuler } from './zodiac.js';

function daysInMonth(year: number, month: number): number {
  return DateTime.fromObject({ year, month, day: 1 }, { zone: 'UTC' }).daysInMonth ?? 28;
}

/**
 * Instante aproximado do retorno solar no "ano de aniversário" informado,
 * construído na data/hora local de nascimento. A busca real cobre ±4 dias.
 */
export function approximateSolarReturnMs(natal: NormalizedBirth, anniversaryYear: number): number {
  const day = Math.min(natal.day, daysInMonth(anniversaryYear, natal.month));
  const approx = DateTime.fromObject(
    {
      year: anniversaryYear,
      month: natal.month,
      day,
      hour: natal.hour,
      minute: natal.minute,
      second: natal.second,
      millisecond: 0,
    },
    { zone: natal.timezone },
  );
  if (!approx.isValid) {
    throw new Error(`Não foi possível montar a data aproximada do retorno solar para ${anniversaryYear}.`);
  }
  return approx.toMillis();
}

/**
 * Retorno solar exato no ano de aniversário informado.
 * O ano de aniversário é apenas o índice: o instante é o retorno mais próximo
 * da data de nascimento naquele ano civil, mesmo que caia na virada do ano.
 */
export function solarReturnForAnniversaryYear(
  natal: NormalizedBirth,
  natalSunLongitude: number,
  anniversaryYear: number,
  provider: EphemerisProvider,
): number {
  if (!Number.isInteger(anniversaryYear)) {
    throw new Error('Ano de aniversário deve ser inteiro.');
  }
  if (anniversaryYear < natal.year) {
    throw new Error(
      `Ano solar ${anniversaryYear} é anterior ao nascimento (${natal.year}).`,
    );
  }
  if (anniversaryYear === natal.year) {
    return natal.instantMs;
  }

  const approxMs = approximateSolarReturnMs(natal, anniversaryYear);
  const halfWindowMs = 4 * DAY_MS;
  const fn = (t: number) => normalize180(provider.bodyLongitude('sun', t) - natalSunLongitude);
  const roots = findRoots(fn, approxMs - halfWindowMs, approxMs + halfWindowMs, 0.25 * DAY_MS, {
    maxResidual: 1e-4,
    tolMs: 100,
  });
  if (roots.length === 0) {
    throw new Error(`Não foi encontrado retorno solar para o ano de aniversário ${anniversaryYear}.`);
  }
  let best = roots[0];
  for (const root of roots) {
    if (Math.abs(root - approxMs) < Math.abs(best - approxMs)) best = root;
  }
  const rounded = roundToSecond(best);
  if (rounded <= natal.instantMs) {
    throw new Error(`Retorno solar de ${anniversaryYear} não é posterior ao nascimento.`);
  }
  return rounded;
}

export function computeAnnualProfection(
  natalAscSignIndex: number,
  age: number,
  startMs: number,
  endMs: number,
): AnnualProfection {
  const house = (age % 12) + 1;
  const signIndex = (natalAscSignIndex + age) % 12;
  const sign = signIdFromIndex(signIndex);
  const lord = traditionalRuler(sign);
  return {
    age,
    house,
    sign,
    signIndex,
    lord,
    lordName: BODY_NAMES_PT[lord],
    startMs,
    endMs,
  };
}

export function computeMonthlyProfections(
  natalAscSignIndex: number,
  annualHouse: number,
  startMs: number,
  endMs: number,
): MonthlyProfection[] {
  const duration = endMs - startMs;
  const boundaries: number[] = [startMs];
  for (let i = 1; i < 12; i++) {
    boundaries.push(roundToSecond(startMs + (duration * i) / 12));
  }
  boundaries.push(endMs);

  const periods: MonthlyProfection[] = [];
  for (let i = 0; i < 12; i++) {
    const house = ((annualHouse - 1 + i) % 12) + 1;
    const signIndex = (natalAscSignIndex + house - 1) % 12;
    const sign: SignId = signIdFromIndex(signIndex);
    const lord = traditionalRuler(sign);
    periods.push({
      index: i,
      number: i + 1,
      house,
      sign,
      signIndex,
      lord,
      lordName: BODY_NAMES_PT[lord],
      startMs: boundaries[i],
      endMs: boundaries[i + 1],
    });
  }
  return periods;
}

export function solarYearInfoForAnniversaryYear(
  natal: NormalizedBirth,
  natalAscSignIndex: number,
  natalSunLongitude: number,
  anniversaryYear: number,
  provider: EphemerisProvider,
): SolarYearInfo {
  const startMs = solarReturnForAnniversaryYear(natal, natalSunLongitude, anniversaryYear, provider);
  const endMs = solarReturnForAnniversaryYear(natal, natalSunLongitude, anniversaryYear + 1, provider);
  const age = anniversaryYear - natal.year;
  const annualProfection = computeAnnualProfection(natalAscSignIndex, age, startMs, endMs);
  const monthlyProfections = computeMonthlyProfections(
    natalAscSignIndex,
    annualProfection.house,
    startMs,
    endMs,
  );
  return {
    anniversaryYear,
    startMs,
    endMs,
    age,
    annualProfection,
    monthlyProfections,
  };
}

/** Localiza o ano solar que contém um instante, no fuso de leitura. */
export function solarYearContaining(
  instantMs: number,
  natal: NormalizedBirth,
  natalAscSignIndex: number,
  natalSunLongitude: number,
  readingTimezone: string,
  provider: EphemerisProvider,
): SolarYearInfo {
  if (instantMs < natal.instantMs) {
    throw new Error('A data consultada é anterior ao nascimento.');
  }
  const localYear = yearInZone(instantMs, readingTimezone);
  const candidateYears = [localYear - 1, localYear, localYear + 1].filter((y) => y >= natal.year);
  const starts = candidateYears.map((year) => ({
    year,
    startMs: solarReturnForAnniversaryYear(natal, natalSunLongitude, year, provider),
  }));
  starts.sort((a, b) => a.startMs - b.startMs);

  let chosenYear: number | undefined;
  for (const candidate of starts) {
    if (candidate.startMs <= instantMs) chosenYear = candidate.year;
  }
  if (chosenYear === undefined) {
    throw new Error('Não foi possível localizar o ano solar da data informada.');
  }
  return solarYearInfoForAnniversaryYear(
    natal,
    natalAscSignIndex,
    natalSunLongitude,
    chosenYear,
    provider,
  );
}

/** Anos solares cujos intervalos [início, fim) intersectam [rangeStart, rangeEnd). */
export function solarYearsIntersectingRange(
  rangeStartMs: number,
  rangeEndMs: number,
  natal: NormalizedBirth,
  natalAscSignIndex: number,
  natalSunLongitude: number,
  readingTimezone: string,
  provider: EphemerisProvider,
): SolarYearInfo[] {
  if (rangeEndMs <= rangeStartMs) return [];
  const first = solarYearContaining(
    Math.max(rangeStartMs, natal.instantMs),
    natal,
    natalAscSignIndex,
    natalSunLongitude,
    readingTimezone,
    provider,
  );
  const years: SolarYearInfo[] = [first];
  let current = first;
  while (current.endMs < rangeEndMs) {
    const next = solarYearInfoForAnniversaryYear(
      natal,
      natalAscSignIndex,
      natalSunLongitude,
      current.anniversaryYear + 1,
      provider,
    );
    years.push(next);
    current = next;
  }
  return years;
}
