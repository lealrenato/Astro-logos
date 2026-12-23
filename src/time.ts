import { DateTime, IANAZone } from 'luxon';

export const DAY_MS = 86_400_000;

export function assertTimezone(timezone: string): void {
  if (!timezone || !IANAZone.isValidZone(timezone)) {
    throw new Error(`Fuso IANA inválido: "${timezone}".`);
  }
}

export function isValidDateString(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const dt = DateTime.fromISO(date, { zone: 'UTC' });
  return dt.isValid && dt.toISODate() === date;
}

export function assertDateString(date: string): void {
  if (!isValidDateString(date)) {
    throw new Error(`Data inválida: "${date}". Use o formato YYYY-MM-DD.`);
  }
}

export function normalizeTimeString(time: string): string {
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(time)) {
    throw new Error(`Hora inválida: "${time}". Use HH:mm ou HH:mm:ss.`);
  }
  return time.length === 5 ? `${time}:00` : time;
}

export interface ParsedLocalDateTime {
  ms: number;
  localIso: string;
  utcIso: string;
  offsetMinutes: number;
  date: string;
  time: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export type LocalTimeStatus = 'ok' | 'nonexistent' | 'ambiguous';

export interface LocalTimeOption {
  offsetMinutes: number;
  localIso: string;
  utcIso: string;
}

export interface LocalTimeInspection {
  status: LocalTimeStatus;
  mensagem?: string;
  data: string;
  hora: string;
  fuso: string;
  /** Preenchido quando status === 'ok'. */
  opcao?: LocalTimeOption;
  /** Preenchido quando status === 'ambiguous' (uma opção por ocorrência). */
  opcoes?: LocalTimeOption[];
}

function makeTimeOption(dt: DateTime): LocalTimeOption {
  return {
    offsetMinutes: dt.offset,
    localIso: dt.toISO()!,
    utcIso: dt.toUTC().toISO()!,
  };
}

function formatOffset(offsetMinutes: number): string {
  const sign = offsetMinutes < 0 ? '-' : '+';
  const abs = Math.abs(offsetMinutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, '0');
  const minutes = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hours}:${minutes}`;
}

/**
 * Classifica uma data/hora local como válida, inexistente ou ambígua (DST),
 * devolvendo as ocorrências possíveis sem lançar erro para casos de DST.
 * Entradas estruturalmente inválidas (data, hora, fuso ou offset incompatível)
 * continuam lançando erro.
 */
export function inspectLocalDateTime(
  date: string,
  time: string,
  timezone: string,
  utcOffsetMinutes?: number,
): LocalTimeInspection {
  assertDateString(date);
  assertTimezone(timezone);
  const normalizedTime = normalizeTimeString(time);

  const base = DateTime.fromISO(`${date}T${normalizedTime}`, { zone: timezone, setZone: true });
  if (!base.isValid) {
    throw new Error(`Data/hora local inválida: ${date} ${normalizedTime} (${timezone}).`);
  }

  // Luxon desloca horários inexistentes (início de DST) silenciosamente.
  if (base.toFormat('yyyy-MM-dd') !== date || base.toFormat('HH:mm:ss') !== normalizedTime) {
    return {
      status: 'nonexistent',
      mensagem: `Horário inexistente em ${timezone}: ${date} ${normalizedTime} (provavelmente início de horário de verão).`,
      data: date,
      hora: normalizedTime,
      fuso: timezone,
    };
  }

  const possible = base.getPossibleOffsets();
  if (possible.length > 1) {
    const opcoes = possible.map(makeTimeOption);
    if (utcOffsetMinutes === undefined) {
      const labels = opcoes
        .map(
          (opt, index) =>
            `${formatOffset(opt.offsetMinutes)} (${opt.offsetMinutes} min, ${opt.localIso})${index === 0 ? ' — primeira ocorrência' : index === 1 ? ' — segunda ocorrência' : ''}`,
        )
        .join(' ou ');
      return {
        status: 'ambiguous',
        mensagem:
          `Horário ambíguo em ${timezone}: ${date} ${normalizedTime} ocorre duas vezes. ` +
          `Informe utcOffsetMinutes para escolher: ${labels}.`,
        data: date,
        hora: normalizedTime,
        fuso: timezone,
        opcoes,
      };
    }
    const match = possible.find((d) => d.offset === utcOffsetMinutes);
    if (!match) {
      throw new Error(
        `utcOffsetMinutes=${utcOffsetMinutes} não corresponde a nenhuma ocorrência de ${date} ${normalizedTime} em ${timezone}.`,
      );
    }
    return {
      status: 'ok',
      data: date,
      hora: normalizedTime,
      fuso: timezone,
      opcao: makeTimeOption(match),
    };
  }

  if (utcOffsetMinutes !== undefined && utcOffsetMinutes !== base.offset) {
    throw new Error(
      `utcOffsetMinutes=${utcOffsetMinutes} não corresponde ao fuso ${timezone} em ${date} ${normalizedTime} (offset esperado: ${base.offset}).`,
    );
  }
  return {
    status: 'ok',
    data: date,
    hora: normalizedTime,
    fuso: timezone,
    opcao: makeTimeOption(base),
  };
}

/**
 * Converte data/hora local em instante UTC, rejeitando horários inexistentes
 * e exigindo desambiguação explícita em horários repetidos de DST.
 */
export function parseLocalDateTime(
  date: string,
  time: string,
  timezone: string,
  utcOffsetMinutes?: number,
): ParsedLocalDateTime {
  const inspection = inspectLocalDateTime(date, time, timezone, utcOffsetMinutes);
  if (inspection.status !== 'ok' || !inspection.opcao) {
    throw new Error(inspection.mensagem ?? `Data/hora local inválida: ${date} ${time} (${timezone}).`);
  }
  const chosen = DateTime.fromISO(inspection.opcao.localIso, { setZone: true });
  const normalizedTime = inspection.hora;
  return {
    ms: chosen.toMillis(),
    localIso: chosen.toISO()!,
    utcIso: chosen.toUTC().toISO()!,
    offsetMinutes: chosen.offset,
    date,
    time: normalizedTime,
    year: chosen.year,
    month: chosen.month,
    day: chosen.day,
    hour: chosen.hour,
    minute: chosen.minute,
    second: chosen.second,
  };
}

/** Início do dia civil local (lida corretamente com DST, inclusive virada à meia-noite). */
export function localDayStart(date: string, timezone: string): number {
  assertDateString(date);
  assertTimezone(timezone);
  const dt = DateTime.fromISO(date, { zone: timezone, setZone: true });
  if (!dt.isValid) throw new Error(`Data local inválida: ${date} (${timezone}).`);
  return dt.startOf('day').toMillis();
}

export function addDaysToDate(date: string, days: number): string {
  assertDateString(date);
  const result = DateTime.fromISO(date, { zone: 'UTC' }).plus({ days }).toISODate()!;
  if (!isValidDateString(result)) {
    throw new Error(`Data inválida: "${date}" está fora do intervalo suportado.`);
  }
  return result;
}

export function localDayRange(date: string, timezone: string): { startMs: number; endMs: number; nextDate: string } {
  const nextDate = addDaysToDate(date, 1);
  return {
    startMs: localDayStart(date, timezone),
    endMs: localDayStart(nextDate, timezone),
    nextDate,
  };
}

export function dateInZone(instantMs: number, timezone: string): string {
  return DateTime.fromMillis(instantMs, { zone: timezone }).toISODate()!;
}

export function yearInZone(instantMs: number, timezone: string): number {
  return DateTime.fromMillis(instantMs, { zone: timezone }).year;
}

export function todayInZone(timezone: string): string {
  return DateTime.now().setZone(timezone).toISODate()!;
}

export function currentYearInZone(timezone: string): number {
  return DateTime.now().setZone(timezone).year;
}

export interface LocalWeek {
  mondayDate: string;
  startMs: number;
  endMs: number;
}

/** Semana de calendário segunda–domingo que contém a data informada. */
export function localWeekRange(date: string, timezone: string): LocalWeek {
  assertDateString(date);
  assertTimezone(timezone);
  const noonUtc = DateTime.fromISO(date, { zone: 'UTC' }).set({ hour: 12 });
  const weekday = noonUtc.weekday; // 1 = segunda ... 7 = domingo
  const mondayDate = noonUtc.minus({ days: weekday - 1 }).toISODate()!;
  return {
    mondayDate,
    startMs: localDayStart(mondayDate, timezone),
    endMs: localDayStart(addDaysToDate(mondayDate, 7), timezone),
  };
}

export function roundToSecond(ms: number): number {
  return Math.round(ms / 1000) * 1000;
}

export interface InstantFields {
  instanteUtc: string;
  instanteLocal: string;
}

export function toInstantFields(instantMs: number, timezone: string): InstantFields {
  return {
    instanteUtc: new Date(instantMs).toISOString(),
    instanteLocal: DateTime.fromMillis(instantMs, { zone: timezone }).toISO()!,
  };
}

export function isoLocal(instantMs: number, timezone: string): string {
  return DateTime.fromMillis(instantMs, { zone: timezone }).toISO()!;
}

export function isoUtc(instantMs: number): string {
  return new Date(instantMs).toISOString();
}

export function formatLocalShort(iso: string): string {
  const dt = DateTime.fromISO(iso);
  return dt.isValid ? dt.toFormat('dd/MM/yyyy HH:mm') : iso;
}

export function formatLocalDateTime(instantMs: number, timezone: string): string {
  return DateTime.fromMillis(instantMs, { zone: timezone }).toFormat('dd/MM/yyyy HH:mm');
}

export function formatDateBR(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

export function durationDays(startMs: number, endMs: number): number {
  return (endMs - startMs) / DAY_MS;
}
