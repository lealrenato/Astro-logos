import { beforeAll, describe, expect, it } from 'vitest';
import { normalizeBirth } from '../src/config.js';
import { createProvider } from '../src/ephemeris.js';
import { houseOfLongitude } from '../src/houses.js';
import {
  renderNatalPrompt,
  renderPeriodPrompt,
  renderPromptForView,
  renderYearPrompts,
} from '../src/prompt.js';
import { solarReturnForAnniversaryYear } from '../src/profections.js';
import { DAY_MS, localDayRange } from '../src/time.js';
import {
  buildDayView,
  buildMonthView,
  buildNatalDocument,
  buildWeekView,
  buildYearView,
  createAstroContext,
  resolveSolarMonthForDate,
  TimelineStore,
  type AstroContext,
} from '../src/views.js';
import { ASPECT_DEFS, type ViewDto } from '../src/index.js';
import { exampleContext, exampleOrbs } from './helpers.js';

let ctx: AstroContext;
let store: TimelineStore;
let yearView: ViewDto;

beforeAll(() => {
  ctx = exampleContext();
  store = new TimelineStore(ctx);
  yearView = buildYearView(ctx, 2026, store);
});

function eventIds(view: ViewDto): string[] {
  return view.eventos.map((e) => e.id);
}

function transitIdentity(t: ViewDto['transitosAtivos'][number]): string {
  return `${t.transitante}|${t.alvo}|${t.aspecto}|${t.janelaCompletaInicioLocal}|${t.janelaCompletaFimLocal}`;
}

describe('mapa natal', () => {
  it('monta casas Whole Sign, corpos, ângulos e aspectos coerentes', () => {
    const doc = buildNatalDocument(ctx);
    expect(doc.tipo).toBe('natal');
    expect(doc.versaoSchema).toBe('1.0');
    expect(doc.mapaNatal.corpos).toHaveLength(10);
    expect(doc.mapaNatal.casas).toHaveLength(12);
    expect(doc.mapaNatal.angulos.ascendente.casa).toBe(1);
    const asc = doc.mapaNatal.angulos.ascendente;
    doc.mapaNatal.casas.forEach((house, index) => {
      expect(house.numero).toBe(index + 1);
      expect(house.indiceSigno).toBe((asc.indiceSigno + index) % 12);
      expect(house.cuspide).toBe(house.indiceSigno * 30);
    });
    for (const body of doc.mapaNatal.corpos) {
      expect(body.casa).toBe(houseOfLongitude(body.longitude, asc.longitude));
      expect(body.retrogrado).toBe(body.velocidadeGrausDia < 0);
      expect(body.posicaoFormatada.endsWith(body.signo)).toBe(true);
    }
    // Aspectos dentro dos orbes natais e com separação coerente.
    for (const aspect of doc.mapaNatal.aspectos) {
      const a = doc.mapaNatal.corpos.find((b) => b.corpo === aspect.corpoA)!;
      const b = doc.mapaNatal.corpos.find((c) => c.corpo === aspect.corpoB)!;
      const separation = Math.abs(((a.longitude - b.longitude + 540) % 360) - 180);
      expect(Math.abs(separation - aspect.angulo)).toBeCloseTo(aspect.orbe, 3);
      const hasLuminary = ['Sol', 'Lua'].includes(a.corpo) || ['Sol', 'Lua'].includes(b.corpo);
      const key = Object.entries(ASPECT_DEFS).find(([, def]) => def.label === aspect.aspecto)![0] as keyof typeof ASPECT_DEFS;
      const limit = ctx.orbSettings.natal[key] + (hasLuminary ? ctx.orbSettings.natal.luminaryBonus : 0);
      expect(aspect.orbe).toBeLessThanOrEqual(limit + 1e-4);
    }
    expect(doc.nascimento.dataLocal).toBe('1990-05-15');
    expect(doc.nascimento.horaLocal).toBe('14:30:00');
    expect(doc.nascimento.utcOffsetMinutos).toBe(-180);
    expect(doc.proveniencia.efemeride).toBe('astronomy-engine');
  });
});

describe('visão anual', () => {
  it('descreve o período, profecções e retorno solar', () => {
    expect(yearView.tipo).toBe('ano');
    expect(yearView.periodo.tipo).toBe('ano');
    expect(yearView.periodo.anoAniversario).toBe(2026);
    expect(yearView.periodo.rotulo).toContain('36 anos');
    expect(yearView.periodo.inicioUtc).toBe(new Date(yearView.detalhes.retornoSolar!.instanteUtc).toISOString());
    expect(yearView.periodo.duracaoDias).toBeGreaterThan(365);
    expect(yearView.periodo.duracaoDias).toBeLessThan(366);

    expect(yearView.profeccoes.anuais).toHaveLength(1);
    expect(yearView.profeccoes.anuais[0]).toMatchObject({
      tipo: 'anual',
      casa: 1,
      signo: 'Virgem',
      senhor: 'Mercúrio',
      idade: 36,
    });
    expect(yearView.profeccoes.mensais).toHaveLength(12);
    yearView.profeccoes.mensais.forEach((month, index) => {
      expect(month.tipo).toBe('mensal');
      expect(month.numeroMes).toBe(index + 1);
      expect(month.casa).toBe(index + 1);
      expect(month.inicioLocal).toBe(index === 0 ? yearView.periodo.inicioLocal : yearView.profeccoes.mensais[index - 1].fimLocal);
      expect(month.inicioSolarLocal).toBe(month.inicioLocal);
      expect(month.fimSolarLocal).toBe(month.fimLocal);
    });
    expect(yearView.profeccoes.mensais[0].signo).toBe('Virgem');
    expect(yearView.profeccoes.mensais[11]).toMatchObject({ signo: 'Leão', senhor: 'Sol' });

    const sr = yearView.detalhes.retornoSolar!;
    expect(sr.local.latitude).toBe(ctx.natal.latitude);
    expect(sr.local.longitude).toBe(ctx.natal.longitude);
    expect(sr.local.nome).toBe('São Paulo, SP');
    expect(sr.mapa.corpos).toHaveLength(10);
    const natalSun = ctx.natalChart.bodies.find((b) => b.body === 'sun')!.longitude;
    const returnSun = sr.mapa.corpos.find((b) => b.corpo === 'Sol')!;
    expect(Math.abs(((returnSun.longitude - natalSun + 540) % 360) - 180)).toBeLessThan(2e-4);
  });

  it('divide o ano em 12 meses contíguos sem lacunas', () => {
    const months = yearView.detalhes.meses!;
    expect(months).toHaveLength(12);
    expect(months[0].periodo.inicioUtc).toBe(yearView.periodo.inicioUtc);
    expect(months[11].periodo.fimUtc).toBe(yearView.periodo.fimUtc);
    months.forEach((month, index) => {
      expect(month.numeroMes).toBe(index + 1);
      expect(month.totalMeses).toBe(12);
      expect(month.periodo.tipo).toBe('mes');
      expect(month.periodo.numeroMes).toBe(index + 1);
      expect(month.periodo.totalMeses).toBe(12);
      expect(month.periodo.anoAniversario).toBe(2026);
      expect(month.profeccaoAnual.tipo).toBe('anual');
      expect(month.profeccaoMensal.tipo).toBe('mensal');
      expect(month.profeccaoMensal.numeroMes).toBe(index + 1);
      if (index > 0) expect(month.periodo.inicioUtc).toBe(months[index - 1].periodo.fimUtc);
    });
  });

  it('cada evento exato do ano aparece em exatamente um mês solar', () => {
    const annualIds = eventIds(yearView);
    expect(new Set(annualIds).size).toBe(annualIds.length);
    expect(annualIds.length).toBeGreaterThan(300);

    const allMonthIds: string[] = [];
    for (const month of yearView.detalhes.meses!) {
      const monthStart = Date.parse(month.periodo.inicioUtc);
      const monthEnd = Date.parse(month.periodo.fimUtc);
      for (const event of month.eventos) {
        const ms = Date.parse(event.instanteUtc);
        expect(ms).toBeGreaterThanOrEqual(monthStart);
        expect(ms).toBeLessThan(monthEnd);
        allMonthIds.push(event.id);
      }
      const expectedIds = yearView.eventos
        .filter((event) => {
          const ms = Date.parse(event.instanteUtc);
          return ms >= monthStart && ms < monthEnd;
        })
        .map((event) => event.id);
      expect(month.eventos.map((e) => e.id)).toEqual(expectedIds);
    }
    expect(allMonthIds).toHaveLength(annualIds.length);
    expect(new Set(allMonthIds).size).toBe(annualIds.length);
    expect([...allMonthIds].sort()).toEqual([...annualIds].sort());
  });

  it('trânsitos ativos do ano são a união dos trânsitos ativos dos meses', () => {
    const annualTransits = yearView.transitosAtivos;
    expect(annualTransits.length).toBeGreaterThan(100);
    expect(new Set(annualTransits.map(transitIdentity)).size).toBe(annualTransits.length);
    for (const t of annualTransits) {
      expect(t.tipo).toBe('transitoAtivo');
      expect(t.transitante).not.toBe('Lua');
      expect(Date.parse(t.inicioUtc)).toBeLessThan(Date.parse(t.fimUtc));
      expect(Date.parse(t.inicioUtc)).toBeGreaterThanOrEqual(Date.parse(yearView.periodo.inicioUtc));
      expect(Date.parse(t.fimUtc)).toBeLessThanOrEqual(Date.parse(yearView.periodo.fimUtc));
      for (const hit of t.acertosNoPeriodo) {
        expect(Date.parse(hit)).toBeGreaterThanOrEqual(Date.parse(t.inicioUtc));
        expect(Date.parse(hit)).toBeLessThan(Date.parse(t.fimUtc));
      }
      if (t.ativoAntesDoPeriodo) {
        expect(t.janelaCompletaInicioLocal).not.toBe(t.inicioLocal);
      }
      if (t.ativoDepoisDoPeriodo) {
        expect(t.janelaCompletaFimLocal).not.toBe(t.fimLocal);
      }
    }

    const monthIdentities = new Set<string>();
    for (const month of yearView.detalhes.meses!) {
      const monthStart = Date.parse(month.periodo.inicioUtc);
      const monthEnd = Date.parse(month.periodo.fimUtc);
      for (const t of month.transitosAtivos) {
        expect(Date.parse(t.inicioUtc)).toBeGreaterThanOrEqual(monthStart);
        expect(Date.parse(t.fimUtc)).toBeLessThanOrEqual(monthEnd);
        expect(Date.parse(t.inicioUtc)).toBeLessThan(Date.parse(t.fimUtc));
        monthIdentities.add(transitIdentity(t));
      }
    }
    expect(monthIdentities).toEqual(new Set(annualTransits.map(transitIdentity)));
  });

  it('o ano do nascimento começa no instante do nascimento e tem idade 0', () => {
    const birthYear = buildYearView(ctx, 1990, store);
    expect(birthYear.periodo.inicioUtc).toBe(ctx.natal.utcIso);
    expect(birthYear.profeccoes.anuais[0]).toMatchObject({ casa: 1, signo: 'Virgem', idade: 0 });
    expect(birthYear.detalhes.meses![0].periodo.inicioUtc).toBe(ctx.natal.utcIso);
    expect(birthYear.detalhes.retornoSolar!.instanteUtc).toBe(ctx.natal.utcIso);
    expect(birthYear.detalhes.retornoSolar!.mapa.angulos.ascendente.longitude).toBeCloseTo(
      ctx.natalChart.angles.asc.longitude,
      6,
    );
  });

  it('rejeita ano anterior ao nascimento', () => {
    expect(() => buildYearView(ctx, 1989, store)).toThrow(/anterior ao nascimento/);
  });
});

describe('visão mensal', () => {
  it('em dia de virada, escolhe o mês solar que ocupa a maior parte do dia', () => {
    // Fronteira mês 1 → 2 no exemplo: 14/06/2026 18:01 (mês 1 fica com ~18h do dia).
    const boundary12 = yearView.detalhes.meses![1].periodo.inicioLocal;
    expect(boundary12.startsWith('2026-06-14T18:')).toBe(true);
    const date1 = '2026-06-14';
    const month1 = buildMonthView(ctx, date1, store);
    expect(month1.periodo.numeroMes).toBe(1);
    expect(resolveSolarMonthForDate(ctx, date1, store).monthly.number).toBe(1);

    // Fronteira mês 2 → 3: madrugada; o dia pertence majoritariamente ao mês 3.
    const boundary23 = yearView.detalhes.meses![2].periodo.inicioLocal;
    expect(Number(boundary23.slice(11, 13))).toBeLessThan(12);
    const date2 = boundary23.slice(0, 10);
    const month3 = buildMonthView(ctx, date2, store);
    expect(month3.periodo.numeroMes).toBe(3);
    expect(month3.periodo.anoAniversario).toBe(2026);
  });

  it('mês solar é idêntico ao bloco correspondente do ano, sem recorte no dia', () => {
    const month2 = buildMonthView(ctx, '2026-06-15', store);
    expect(month2.tipo).toBe('mes');
    expect(month2.periodo.numeroMes).toBe(2);
    const yearMonth = yearView.detalhes.meses![1];
    expect(month2.periodo).toEqual(yearMonth.periodo);
    expect(month2.profeccoes).toEqual({
      anuais: [yearMonth.profeccaoAnual],
      mensais: [yearMonth.profeccaoMensal],
    });
    expect(eventIds(month2)).toEqual(yearMonth.eventos.map((e) => e.id));
    expect(month2.transitosAtivos.map(transitIdentity)).toEqual(
      yearMonth.transitosAtivos.map(transitIdentity),
    );
    expect(month2.detalhes).toMatchObject({ numeroMes: 2, totalMeses: 12 });
    expect(month2.detalhes.mapaDoPeriodo!.instanteUtc).toBe(month2.periodo.inicioUtc);
  });

  it('rejeita data anterior ao nascimento', () => {
    expect(() => buildMonthView(ctx, '1990-05-14', store)).toThrow(/anterior ao nascimento/);
  });
});

describe('visão semanal', () => {
  it('vai de segunda a domingo e mostra dois senhores mensais na virada de mês solar', () => {
    const week = buildWeekView(ctx, '2026-06-14', store);
    expect(week.tipo).toBe('semana');
    expect(week.periodo.rotulo).toBe('Semana de 08/06/2026 a 14/06/2026');
    expect(week.periodo.inicioLocal).toBe('2026-06-08T00:00:00.000-03:00');
    expect(week.periodo.fimLocal).toBe('2026-06-15T00:00:00.000-03:00');
    expect(week.periodo.duracaoDias).toBe(7);
    expect(week.detalhes.semanaCalendario).toEqual({
      inicioUtc: week.periodo.inicioUtc,
      fimUtc: week.periodo.fimUtc,
      inicioLocal: week.periodo.inicioLocal,
      fimLocal: week.periodo.fimLocal,
    });

    expect(week.profeccoes.anuais).toHaveLength(1);
    expect(week.profeccoes.anuais[0]).toMatchObject({ casa: 1, senhor: 'Mercúrio', idade: 36 });
    expect(week.profeccoes.mensais).toHaveLength(2);
    expect(week.profeccoes.mensais.map((p) => p.numeroMes)).toEqual([1, 2]);
    expect(week.profeccoes.mensais.map((p) => p.senhor)).toEqual(['Mercúrio', 'Vênus']);
    const [first, second] = week.profeccoes.mensais;
    expect(first.inicioLocal).toBe(week.periodo.inicioLocal);
    expect(first.fimLocal).toBe(second.inicioLocal);
    expect(second.fimLocal).toBe(week.periodo.fimLocal);
    expect(first.inicioSolarLocal).toBe(yearView.profeccoes.mensais[0].inicioLocal);
    expect(second.fimSolarLocal).toBe(yearView.profeccoes.mensais[1].fimLocal);

    // Eventos e trânsitos ficam dentro da janela recortada.
    for (const event of week.eventos) {
      expect(Date.parse(event.instanteUtc)).toBeGreaterThanOrEqual(Date.parse(week.periodo.inicioUtc));
      expect(Date.parse(event.instanteUtc)).toBeLessThan(Date.parse(week.periodo.fimUtc));
    }
    const prompt = renderPeriodPrompt(week);
    expect(prompt).not.toContain('semana de calendário completa seria');
  });

  it('a semana de segunda a domingo é a mesma para qualquer dia dela', () => {
    const sunday = buildWeekView(ctx, '2026-06-14', store);
    const monday = buildWeekView(ctx, '2026-06-08', store);
    const saturday = buildWeekView(ctx, '2026-06-13', store);
    expect(monday.periodo.inicioUtc).toBe(sunday.periodo.inicioUtc);
    expect(saturday.periodo.inicioUtc).toBe(sunday.periodo.inicioUtc);
    expect(monday.periodo.fimUtc).toBe(sunday.periodo.fimUtc);
  });

  it('é recortada no ano solar da data de referência quando atravessa o retorno solar', () => {
    const r2026 = solarReturnForAnniversaryYear(ctx.natal, ctx.natalSunLongitude, 2026, ctx.provider);
    const returnIso = new Date(r2026).toISOString();

    // Sexta 15/05/2026: o dia começa antes do retorno (07:34), então a referência
    // ainda pertence ao ano solar de 2025; a semana termina no instante do retorno.
    const before = buildWeekView(ctx, '2026-05-15', store);
    expect(before.periodo.inicioLocal).toBe('2026-05-11T00:00:00.000-03:00');
    expect(before.periodo.fimUtc).toBe(returnIso);
    expect(before.detalhes.semanaCalendario).toEqual({
      inicioUtc: '2026-05-11T03:00:00.000Z',
      fimUtc: '2026-05-18T03:00:00.000Z',
      inicioLocal: '2026-05-11T00:00:00.000-03:00',
      fimLocal: '2026-05-18T00:00:00.000-03:00',
    });
    expect(before.profeccoes.anuais).toHaveLength(1);
    expect(before.profeccoes.anuais[0]).toMatchObject({ casa: 12, signo: 'Leão', senhor: 'Sol', idade: 35 });
    expect(before.profeccoes.mensais).toHaveLength(1);
    expect(before.profeccoes.mensais[0]).toMatchObject({ numeroMes: 12, casa: 11, signo: 'Câncer', senhor: 'Lua' });
    expect(before.eventos.some((e) => e.tipo === 'retornoSolar')).toBe(false);
    expect(before.eventos.every((e) => Date.parse(e.instanteUtc) < r2026)).toBe(true);
    const promptBefore = renderPeriodPrompt(before);
    expect(promptBefore).toContain('semana de calendário completa seria 11/05/2026 00:00 a 18/05/2026 00:00');
    expect(promptBefore).toContain('limitado ao ano solar');

    // Sábado 16/05/2026: a referência já pertence ao ano solar de 2026;
    // a semana começa no instante do retorno e inclui o evento.
    const after = buildWeekView(ctx, '2026-05-16', store);
    expect(after.periodo.inicioUtc).toBe(returnIso);
    expect(after.periodo.fimLocal).toBe('2026-05-18T00:00:00.000-03:00');
    expect(after.profeccoes.anuais).toHaveLength(1);
    expect(after.profeccoes.anuais[0]).toMatchObject({ casa: 1, signo: 'Virgem', idade: 36 });
    expect(after.profeccoes.mensais).toHaveLength(1);
    expect(after.profeccoes.mensais[0]).toMatchObject({ numeroMes: 1, casa: 1, senhor: 'Mercúrio' });
    const solarReturn = after.eventos.find((e) => e.tipo === 'retornoSolar');
    expect(solarReturn).toBeDefined();
    expect(solarReturn!.instanteUtc).toBe(returnIso);
    expect(after.eventos[0].tipo).toBe('retornoSolar');
  });

  it('na semana do nascimento começa no instante do nascimento', () => {
    expect(() => buildWeekView(ctx, '1990-05-13', store)).toThrow(/anterior ao nascimento/);
    const week = buildWeekView(ctx, '1990-05-15', store);
    expect(week.periodo.inicioUtc).toBe(ctx.natal.utcIso);
    expect(week.periodo.fimLocal).toBe('1990-05-21T00:00:00.000-03:00');
    expect(week.profeccoes.anuais[0]).toMatchObject({ casa: 1, idade: 0 });
  });
});

describe('visão diária', () => {
  it('dia comum tem 24 h, sem mapa de instante quando a hora não é informada', () => {
    const day = buildDayView(ctx, '2026-05-14', store);
    expect(day.tipo).toBe('dia');
    expect(day.periodo.inicioLocal).toBe('2026-05-14T00:00:00.000-03:00');
    expect(day.periodo.fimLocal).toBe('2026-05-15T00:00:00.000-03:00');
    expect(day.periodo.duracaoDias).toBe(1);
    expect(day.detalhes.horaInformada).toBe(false);
    expect(day.detalhes.mapaDoInstante).toBeUndefined();
    expect(day.profeccoes.anuais).toHaveLength(1);
    expect(day.profeccoes.anuais[0]).toMatchObject({ casa: 12, signo: 'Leão', idade: 35 });
    expect(day.profeccoes.mensais).toHaveLength(1);
    expect(day.profeccoes.mensais[0]).toMatchObject({ numeroMes: 12, casa: 11, signo: 'Câncer' });
    expect(day.eventos.some((e) => e.tipo === 'retornoSolar')).toBe(false);
    const prompt = renderPeriodPrompt(day);
    expect(prompt).not.toContain('## Mapa do instante');
    expect(prompt).toContain('nenhum mapa de instante foi calculado');
  });

  it('dia do retorno solar contém os dois anos solares e as duas profecções mensais', () => {
    const day = buildDayView(ctx, '2026-05-15', store);
    expect(day.periodo.duracaoDias).toBe(1);
    expect(day.detalhes.horaInformada).toBe(false);
    expect(day.profeccoes.anuais).toHaveLength(2);
    expect(day.profeccoes.anuais.map((p) => p.idade)).toEqual([35, 36]);
    expect(day.profeccoes.anuais.map((p) => p.casa)).toEqual([12, 1]);
    expect(day.profeccoes.anuais[0].fimLocal).toBe(day.profeccoes.anuais[1].inicioLocal);
    expect(day.profeccoes.mensais).toHaveLength(2);
    expect(day.profeccoes.mensais.map((p) => p.numeroMes)).toEqual([12, 1]);
    expect(day.profeccoes.mensais[0].fimLocal).toBe(day.profeccoes.mensais[1].inicioLocal);
    expect(day.profeccoes.mensais[1].inicioLocal).toBe(day.profeccoes.anuais[1].inicioLocal);

    const sr = day.eventos.find((e) => e.tipo === 'retornoSolar');
    expect(sr).toBeDefined();
    expect(sr!.instanteLocal).toBe(day.profeccoes.anuais[1].inicioLocal);

    // Sem duplicatas de eventos nem de trânsitos ativos vindos dos dois anos.
    const ids = eventIds(day);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(day.transitosAtivos.map(transitIdentity)).size).toBe(day.transitosAtivos.length);
    for (let i = 1; i < day.eventos.length; i++) {
      expect(Date.parse(day.eventos[i].instanteUtc)).toBeGreaterThanOrEqual(
        Date.parse(day.eventos[i - 1].instanteUtc),
      );
    }
    for (const t of day.transitosAtivos) {
      expect(Date.parse(t.inicioUtc)).toBeGreaterThanOrEqual(Date.parse(day.periodo.inicioUtc));
      expect(Date.parse(t.fimUtc)).toBeLessThanOrEqual(Date.parse(day.periodo.fimUtc));
    }
  });

  it('dia seguinte ao retorno tem apenas o novo ano solar', () => {
    const day = buildDayView(ctx, '2026-05-16', store);
    expect(day.profeccoes.anuais).toHaveLength(1);
    expect(day.profeccoes.anuais[0]).toMatchObject({ casa: 1, idade: 36 });
    expect(day.profeccoes.mensais).toHaveLength(1);
    expect(day.profeccoes.mensais[0]).toMatchObject({ numeroMes: 1 });
  });

  it('com --hora gera o mapa do instante e a profecção vigente naquele momento', () => {
    const day = buildDayView(ctx, '2026-05-15', store, { hour: '08:00' });
    expect(day.detalhes.horaInformada).toBe(true);
    const instant = day.detalhes.mapaDoInstante!;
    expect(instant.instanteLocal).toBe('2026-05-15T08:00:00.000-03:00');
    expect(instant.instanteUtc).toBe('2026-05-15T11:00:00.000Z');
    expect(instant.local.nome).toBe('São Paulo, SP');
    expect(instant.mapa.corpos).toHaveLength(10);
    expect(instant.mapa.casas).toHaveLength(12);
    expect(instant.profeccaoAnual).toMatchObject({ casa: 1, signo: 'Virgem', idade: 36 });
    expect(instant.profeccaoMensal).toMatchObject({ numeroMes: 1, casa: 1 });
    const expectedAngles = ctx.provider.angles(Date.parse(instant.instanteUtc), ctx.natal.latitude, ctx.natal.longitude);
    expect(instant.mapa.angulos.ascendente.longitude).toBeCloseTo(expectedAngles.asc, 5);

    // Às 06:00 ainda vale o ano solar anterior.
    const early = buildDayView(ctx, '2026-05-15', store, { hour: '06:00' });
    expect(early.detalhes.mapaDoInstante!.profeccaoAnual).toMatchObject({ casa: 12, idade: 35 });
    expect(early.detalhes.mapaDoInstante!.profeccaoMensal).toMatchObject({ numeroMes: 12, casa: 11 });

    const prompt = renderPeriodPrompt(day);
    expect(prompt).toContain('## Mapa do instante');
    expect(prompt).toContain('Céu do instante');
  });

  it('no dia do nascimento o dia começa no nascimento e a hora anterior é rejeitada', () => {
    expect(() => buildDayView(ctx, '1990-05-14', store)).toThrow(/anterior ao nascimento/);
    const day = buildDayView(ctx, '1990-05-15', store);
    expect(day.periodo.inicioUtc).toBe(ctx.natal.utcIso);
    expect(day.periodo.fimLocal).toBe('1990-05-16T00:00:00.000-03:00');
    expect(day.profeccoes.anuais[0]).toMatchObject({ casa: 1, idade: 0 });
    expect(() => buildDayView(ctx, '1990-05-15', store, { hour: '14:00' })).toThrow(
      /fora da janela do dia/,
    );
    const exact = buildDayView(ctx, '1990-05-15', store, { hour: '14:30' });
    expect(exact.detalhes.mapaDoInstante!.instanteUtc).toBe(ctx.natal.utcIso);
    expect(exact.detalhes.mapaDoInstante!.profeccaoAnual).toMatchObject({ casa: 1, idade: 0 });
  });

  it('usa o fuso de leitura para as janelas locais, mantendo o nascimento no fuso original', () => {
    const tokyoCtx = createAstroContext({
      natal: ctx.natal,
      provider: ctx.provider,
      orbSettings: exampleOrbs(),
      readingTimezone: 'Asia/Tokyo',
    });
    const tokyoStore = new TimelineStore(tokyoCtx);
    const day = buildDayView(tokyoCtx, '2026-05-15', tokyoStore);
    expect(day.fusoLeitura).toBe('Asia/Tokyo');
    expect(day.nascimento.fuso).toBe('America/Sao_Paulo');
    expect(day.periodo.inicioLocal).toBe('2026-05-15T00:00:00.000+09:00');
    expect(day.periodo.fimLocal).toBe('2026-05-16T00:00:00.000+09:00');
    // O retorno (10:34Z) cai às 19:34 em Tóquio, ainda dentro do dia 15 local.
    expect(day.profeccoes.anuais).toHaveLength(2);
    expect(day.profeccoes.anuais[1].inicioLocal).toBe('2026-05-15T19:34:03.000+09:00');
  });
});

describe('horário de verão no fuso de leitura', () => {
  let nyCtx: AstroContext;
  let nyStore: TimelineStore;

  beforeAll(() => {
    const natal = normalizeBirth({
      name: 'Pessoa de Nova York',
      date: '1990-05-15',
      time: '14:30',
      timezone: 'America/New_York',
      latitude: 40.7128,
      longitude: -74.006,
      place: 'Nova York, NY',
    });
    nyCtx = createAstroContext({
      natal,
      provider: createProvider(),
      orbSettings: exampleOrbs(),
      readingTimezone: 'America/New_York',
    });
    nyStore = new TimelineStore(nyCtx);
  });

  it('dia de início do horário de verão tem 23 horas', () => {
    const day = buildDayView(nyCtx, '2026-03-08', nyStore);
    expect(day.periodo.duracaoDias).toBeCloseTo(23 / 24, 5);
    expect(day.periodo.inicioLocal).toBe('2026-03-08T00:00:00.000-05:00');
    expect(day.periodo.fimLocal).toBe('2026-03-09T00:00:00.000-04:00');
    expect(Date.parse(day.periodo.fimUtc) - Date.parse(day.periodo.inicioUtc)).toBe(23 * 3_600_000);
  });

  it('dia de fim do horário de verão tem 25 horas', () => {
    const day = buildDayView(nyCtx, '2026-11-01', nyStore);
    expect(day.periodo.duracaoDias).toBeCloseTo(25 / 24, 5);
    expect(day.periodo.inicioLocal).toBe('2026-11-01T00:00:00.000-04:00');
    expect(day.periodo.fimLocal).toBe('2026-11-02T00:00:00.000-05:00');
    expect(Date.parse(day.periodo.fimUtc) - Date.parse(day.periodo.inicioUtc)).toBe(25 * 3_600_000);
  });

  it('hora inexistente no início do horário de verão é rejeitada', () => {
    expect(() => buildDayView(nyCtx, '2026-03-08', nyStore, { hour: '02:30' })).toThrow(
      /inexistente/,
    );
    // 01:30 e 03:30 existem normalmente.
    const valid = buildDayView(nyCtx, '2026-03-08', nyStore, { hour: '01:30' });
    expect(valid.detalhes.mapaDoInstante!.instanteLocal).toBe('2026-03-08T01:30:00.000-05:00');
  });

  it('hora repetida no fim do horário de verão exige desambiguação', () => {
    expect(() => buildDayView(nyCtx, '2026-11-01', nyStore, { hour: '01:30' })).toThrow(
      /ambíguo/,
    );
    const first = buildDayView(nyCtx, '2026-11-01', nyStore, {
      hour: '01:30',
      utcOffsetMinutes: -240,
    });
    const second = buildDayView(nyCtx, '2026-11-01', nyStore, {
      hour: '01:30',
      utcOffsetMinutes: -300,
    });
    expect(first.detalhes.mapaDoInstante!.instanteLocal).toBe('2026-11-01T01:30:00.000-04:00');
    expect(second.detalhes.mapaDoInstante!.instanteLocal).toBe('2026-11-01T01:30:00.000-05:00');
    expect(
      Date.parse(second.detalhes.mapaDoInstante!.instanteUtc) -
        Date.parse(first.detalhes.mapaDoInstante!.instanteUtc),
    ).toBe(3_600_000);
    // O mapa do instante muda porque o céu é diferente uma hora depois.
    expect(first.detalhes.mapaDoInstante!.mapa.angulos.ascendente.longitude).not.toBeCloseTo(
      second.detalhes.mapaDoInstante!.mapa.angulos.ascendente.longitude,
      1,
    );
    expect(() =>
      buildDayView(nyCtx, '2026-11-01', nyStore, { hour: '01:30', utcOffsetMinutes: -180 }),
    ).toThrow(/não corresponde/);
  });
});

describe('local do retorno solar e do mapa do instante', () => {
  it('permite sobrescrever o local sem alterar o mapa natal', () => {
    const rio = { latitude: -22.9068, longitude: -43.1729, place: 'Rio de Janeiro' };
    const rioCtx = exampleContext({ returnLocation: rio });
    const rioStore = new TimelineStore(rioCtx);
    const view = buildYearView(rioCtx, 2026, rioStore);
    expect(view.detalhes.retornoSolar!.local).toEqual({
      latitude: -22.9068,
      longitude: -43.1729,
      nome: 'Rio de Janeiro',
    });
    const expected = rioCtx.provider.angles(
      Date.parse(view.periodo.inicioUtc),
      rio.latitude,
      rio.longitude,
    );
    expect(view.detalhes.retornoSolar!.mapa.angulos.ascendente.longitude).toBeCloseTo(expected.asc, 5);
    expect(view.mapaNatal.angulos.ascendente.longitude).toBeCloseTo(
      ctx.natalChart.angles.asc.longitude,
      5,
    );

    const day = buildDayView(rioCtx, '2026-05-15', rioStore, { hour: '08:00' });
    expect(day.detalhes.mapaDoInstante!.local.nome).toBe('Rio de Janeiro');
    const instantExpected = rioCtx.provider.angles(
      Date.parse('2026-05-15T11:00:00Z'),
      rio.latitude,
      rio.longitude,
    );
    expect(day.detalhes.mapaDoInstante!.mapa.angulos.ascendente.longitude).toBeCloseTo(
      instantExpected.asc,
      5,
    );
  });
});

describe('prompts em português do Brasil', () => {
  it('prompt natal contém mapa, regras e instruções, sem marcadores inválidos', () => {
    const prompt = renderNatalPrompt(buildNatalDocument(ctx));
    expect(prompt.startsWith('# Leitura astrológica — Mapa natal')).toBe(true);
    expect(prompt).toContain('## Mapa natal');
    expect(prompt).toContain('Casas Whole Sign');
    expect(prompt).toContain('## Instruções para a leitura');
    expect(prompt).toContain('português do Brasil');
    expect(prompt).not.toMatch(/undefined|NaN|\[object/);
  });

  it('gera prompt anual e 12 prompts mensais determinísticos e completos', () => {
    const prompts = renderYearPrompts(yearView);
    expect(prompts.meses).toHaveLength(12);
    expect(prompts.anual).toContain('# Leitura astrológica — Ano solar 2026 — 36 anos');
    expect(prompts.anual).toContain('## Retorno solar e profecção anual');
    expect(prompts.anual).toContain('### Mapa do retorno solar');
    expect(prompts.anual).toContain('## Eventos mês a mês');
    expect(prompts.anual).toContain('### Mês solar 1 de 12 — ano solar 2026');
    expect(prompts.anual).toContain('### Mês solar 12 de 12 — ano solar 2026');
    expect(prompts.anual).toContain('## Trânsitos ativos no período');
    expect(prompts.anual).toContain('## Instruções para a leitura');
    expect(renderPromptForView(yearView)).toBe(prompts.anual);
    expect(renderYearPrompts(yearView).anual).toBe(prompts.anual);

    prompts.meses.forEach((prompt, index) => {
      expect(prompt).toContain(`# Leitura astrológica — Mês solar ${index + 1} de 12 — ano solar 2026`);
      expect(prompt).toContain('## Profecções ativas');
      expect(prompt).toContain('## Eventos exatos do período');
      expect(prompt).toContain('## Trânsitos ativos no período');
      expect(prompt).toContain('## Instruções para a leitura');
      expect(prompt).not.toContain('## Mapa do instante');
      expect(prompt).not.toMatch(/undefined|NaN|\[object/);
    });
    expect(prompts.anual).not.toMatch(/undefined|NaN|\[object/);
    expect(prompts.anual).toContain('idade 36');
    expect(prompts.anual).toContain('acerto 1 de');
  });

  it('concorda a preposição com o ponto natal (à Lua, ao Sol, a Vênus)', () => {
    const prompts = renderYearPrompts(yearView);
    const all = [prompts.anual, ...prompts.meses].join('\n');
    expect(all).not.toContain(' ao Lua ');
    expect(all).not.toContain(' ao Lua natal');
    expect(all).toContain(' à Lua natal');
    expect(all).toMatch(/ ao (Sol|Ascendente|Meio do Céu) natal/);
    expect(all).toMatch(/ a (Mercúrio|Vênus|Marte|Júpiter|Saturno|Urano|Netuno|Plutão) natal/);
  });

  it('prompt do dia com hora mostra o mapa do instante; o sem hora explica a ausência', () => {
    const withHour = renderPeriodPrompt(
      buildDayView(ctx, '2026-05-15', store, { hour: '08:00' }),
    );
    expect(withHour).toContain('# Leitura astrológica — Dia 15/05/2026');
    expect(withHour).toContain('## Mapa do instante');
    expect(withHour).toContain('Céu do instante');
    expect(withHour).toContain('Anual: casa 1, signo de Virgem, senhor Mercúrio, idade 36');
    expect(withHour).not.toMatch(/undefined|NaN|\[object/);

    const withoutHour = renderPeriodPrompt(buildDayView(ctx, '2026-05-15', store));
    expect(withoutHour).not.toContain('## Mapa do instante');
    expect(withoutHour).toContain('nenhum mapa de instante foi calculado');
    expect(withoutHour).toContain('Mensal 12');
    expect(withoutHour).toContain('Mensal 1');
    expect(withoutHour).not.toMatch(/undefined|NaN|\[object/);
  });

  it('prompt do mês isolado coincide com o prompt mensal do ano', () => {
    const yearPrompts = renderYearPrompts(yearView);
    const monthView = buildMonthView(ctx, '2026-06-15', store);
    expect(renderPeriodPrompt(monthView)).toBe(yearPrompts.meses[1]);
  });
});

describe('durações e janelas', () => {
  it('localDayRange e visão diária concordam nas bordas', () => {
    const range = localDayRange('2026-05-15', 'America/Sao_Paulo');
    const day = buildDayView(ctx, '2026-05-15', store);
    expect(day.periodo.inicioUtc).toBe(new Date(range.startMs).toISOString());
    expect(day.periodo.fimUtc).toBe(new Date(range.endMs).toISOString());
    expect((range.endMs - range.startMs) / DAY_MS).toBe(1);
  });
});
