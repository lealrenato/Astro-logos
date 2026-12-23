import { describe, expect, it } from 'vitest';
import {
  addDaysToDate,
  dateInZone,
  DAY_MS,
  localDayRange,
  localWeekRange,
  parseLocalDateTime,
  roundToSecond,
  toInstantFields,
} from '../src/time.js';

describe('parseLocalDateTime', () => {
  it('converte data/hora local em instante UTC', () => {
    const parsed = parseLocalDateTime('1990-05-15', '14:30', 'America/Sao_Paulo');
    expect(parsed.ms).toBe(Date.UTC(1990, 4, 15, 17, 30, 0));
    expect(parsed.offsetMinutes).toBe(-180);
    expect(parsed.utcIso).toBe('1990-05-15T17:30:00.000Z');
    expect(parsed.localIso).toBe('1990-05-15T14:30:00.000-03:00');
    expect(parsed.time).toBe('14:30:00');
    expect(parsed.hour).toBe(14);
    expect(parsed.minute).toBe(30);
  });

  it('aceita segundos opcionais', () => {
    const parsed = parseLocalDateTime('2026-12-22', '10:20:30', 'UTC');
    expect(parsed.utcIso).toBe('2026-12-22T10:20:30.000Z');
    expect(parsed.time).toBe('10:20:30');
  });

  it('rejeita horário inexistente no início do horário de verão', () => {
    // Em 2018-11-04 os relógios de São Paulo saltaram de 00:00 para 01:00.
    expect(() => parseLocalDateTime('2018-11-04', '00:30', 'America/Sao_Paulo')).toThrow(
      /inexistente/,
    );
    expect(() => parseLocalDateTime('2026-03-08', '02:30', 'America/New_York')).toThrow(
      /inexistente/,
    );
    // 01:30 local é horário válido no mesmo dia.
    const valid = parseLocalDateTime('2026-03-08', '01:30', 'America/New_York');
    expect(valid.offsetMinutes).toBe(-300);
  });

  it('rejeita horário ambíguo sem desambiguação explícita', () => {
    // Em 2026-11-01 01:30 ocorre duas vezes em Nova York (-04:00 e -05:00).
    expect(() => parseLocalDateTime('2026-11-01', '01:30', 'America/New_York')).toThrow(
      /ambíguo/,
    );
  });

  it('desambigua horário repetido pelo offset em minutos', () => {
    const edt = parseLocalDateTime('2026-11-01', '01:30', 'America/New_York', -240);
    const est = parseLocalDateTime('2026-11-01', '01:30', 'America/New_York', -300);
    expect(edt.offsetMinutes).toBe(-240);
    expect(est.offsetMinutes).toBe(-300);
    expect(est.ms - edt.ms).toBe(3_600_000);
    expect(edt.utcIso).toBe('2026-11-01T05:30:00.000Z');
    expect(est.utcIso).toBe('2026-11-01T06:30:00.000Z');
  });

  it('rejeita offset incompatível', () => {
    expect(() => parseLocalDateTime('2026-11-01', '01:30', 'America/New_York', -180)).toThrow(
      /não corresponde/,
    );
    expect(() => parseLocalDateTime('1990-05-15', '14:30', 'America/Sao_Paulo', -120)).toThrow(
      /não corresponde/,
    );
  });

  it('rejeita datas, horas e fusos inválidos', () => {
    expect(() => parseLocalDateTime('2026-02-30', '10:00', 'UTC')).toThrow(/Data inválida/);
    expect(() => parseLocalDateTime('2026-1-5', '10:00', 'UTC')).toThrow(/Data inválida/);
    expect(() => parseLocalDateTime('2026-01-05', '25:00', 'UTC')).toThrow(/inválida/);
    expect(() => parseLocalDateTime('2026-01-05', '10:60', 'UTC')).toThrow(/inválida/);
    expect(() => parseLocalDateTime('2026-01-05', '10:00', 'Marte/Olympus')).toThrow(
      /Fuso IANA inválido/,
    );
  });
});

describe('janelas locais e DST', () => {
  it('dia de início de horário de verão tem 23 horas', () => {
    const range = localDayRange('2026-03-08', 'America/New_York');
    expect((range.endMs - range.startMs) / 3_600_000).toBe(23);
    expect(range.nextDate).toBe('2026-03-09');
  });

  it('dia de fim de horário de verão tem 25 horas', () => {
    const range = localDayRange('2026-11-01', 'America/New_York');
    expect((range.endMs - range.startMs) / 3_600_000).toBe(25);
  });

  it('dia comum tem 24 horas', () => {
    const range = localDayRange('2026-12-22', 'America/Sao_Paulo');
    expect((range.endMs - range.startMs) / DAY_MS).toBe(1);
  });

  it('lida com virada de meia-noite inexistente (São Paulo 2018-11-04)', () => {
    const range = localDayRange('2018-11-04', 'America/Sao_Paulo');
    expect((range.endMs - range.startMs) / 3_600_000).toBe(23);
    expect(toInstantFields(range.startMs, 'America/Sao_Paulo').instanteLocal).toBe(
      '2018-11-04T01:00:00.000-02:00',
    );
  });

  it('semana começa na segunda-feira e termina na segunda seguinte', () => {
    const sunday = localWeekRange('2026-06-14', 'America/Sao_Paulo');
    expect(sunday.mondayDate).toBe('2026-06-08');
    expect(dateInZone(sunday.startMs, 'America/Sao_Paulo')).toBe('2026-06-08');
    expect(dateInZone(sunday.endMs - 1, 'America/Sao_Paulo')).toBe('2026-06-14');

    const monday = localWeekRange('2026-06-08', 'America/Sao_Paulo');
    expect(monday.mondayDate).toBe('2026-06-08');
    expect(monday.startMs).toBe(sunday.startMs);

    const saturday = localWeekRange('2026-06-13', 'America/Sao_Paulo');
    expect(saturday.mondayDate).toBe('2026-06-08');
  });

  it('semana com mudança de horário continua tendo 7 dias civis', () => {
    const week = localWeekRange('2026-03-08', 'America/New_York');
    expect(week.mondayDate).toBe('2026-03-02');
    expect((week.endMs - week.startMs) / 3_600_000).toBe(7 * 24 - 1);
  });

  it('soma dias no calendário', () => {
    expect(addDaysToDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDate('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDaysToDate('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('arredonda para o segundo mais próximo', () => {
    expect(roundToSecond(1000.4)).toBe(1000);
    expect(roundToSecond(1000.6)).toBe(1000);
    expect(roundToSecond(1499)).toBe(1000);
    expect(roundToSecond(1500)).toBe(2000);
  });
});

describe('limite do calendário', () => {
  it('recusa o dia seguinte a 9999-12-31 citando a data informada', () => {
    expect(() => localDayRange('9999-12-31', 'UTC')).toThrow('Data inválida: "9999-12-31"');
  });
});
