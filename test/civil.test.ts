import { readFileSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { interpretar } from '../src/interpretation.js';
import { renderPeriodPrompt } from '../src/prompt.js';
import { buildCivilYearView, buildDayView, buildMonthView, buildWeekView, TimelineStore } from '../src/views.js';
import { exampleContext } from './helpers.js';

describe('ano civil', () => {
  const ctx = exampleContext();
  const view = buildCivilYearView(ctx, 2027, new TimelineStore(ctx));

  it('vai de janeiro a dezembro cruzando dois anos solares, sem repetir eventos', () => {
    expect(view.periodo.inicioLocal.startsWith('2027-01-01T00:00')).toBe(true);
    expect(view.periodo.fimLocal.startsWith('2028-01-01T00:00')).toBe(true);
    expect(view.profeccoes.anuais).toHaveLength(2);
    expect(new Set(view.eventos.map((e) => e.id)).size).toBe(view.eventos.length);
    const janelas = view.transitosAtivos.map(
      (t) => `${t.transitante}|${t.alvo}|${t.aspecto}|${t.janelaCompletaInicioLocal.slice(0, 10)}`,
    );
    expect(new Set(janelas).size).toBe(janelas.length);
  });

  it('traz o mapa do céu do começo de cada período', () => {
    const store = new TimelineStore(ctx);
    for (const item of [buildWeekView(ctx, '2027-06-16', store), buildMonthView(ctx, '2027-06-16', store)]) {
      expect(item.detalhes.mapaDoPeriodo!.instanteUtc).toBe(item.periodo.inicioUtc);
    }
    expect(view.detalhes.mapasDoRecorte!.map((m) => m.instanteLocal.slice(0, 10))).toEqual(
      Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}-01`),
    );
    const dia = buildDayView(ctx, '2027-06-16', store);
    expect(dia.detalhes.mapaDoPeriodo!.instanteLocal).toContain('2027-06-16T12:00');
    expect(buildDayView(ctx, '2027-06-16', store, { hour: '08:00' }).detalhes.mapaDoPeriodo).toBeUndefined();
  });

  it('segue o schema e gera prompt e leitura mês a mês', () => {
    const schema = JSON.parse(readFileSync('schemas/visao.schema.json', 'utf8'));
    const validate = new (Ajv as unknown as typeof import('ajv/dist/2020.js').Ajv2020)({
      strict: false,
      validateFormats: false,
    }).compile(schema);
    expect(validate(view), JSON.stringify(validate.errors)).toBe(true);
    expect(renderPeriodPrompt(view)).toContain('Ano 2027 — janeiro a dezembro');
  });

  it('a leitura tem só os 12 meses do calendário, sem datas de fora do ano', () => {
    const { secoes } = interpretar(view);
    expect(secoes.map((s) => s.titulo)).toHaveLength(12);
    expect(secoes[0].titulo).toBe('Janeiro de 2027');
    for (const secao of secoes) {
      expect(secao.itens.filter((i) => /^(Amor|Dinheiro|Trabalho): /.test(i.titulo))).toHaveLength(3);
    }
    expect(secoes[11].titulo).toBe('Dezembro de 2027');
    const datas = JSON.stringify(secoes).match(/\d{2}\/\d{2}\/\d{4}/g)!;
    expect(datas.filter((d) => !d.endsWith('2027'))).toEqual([]);
  });

  it('semana a semana: semanas de segunda a domingo, cada uma com sua roda e leitura', () => {
    const semanal = buildCivilYearView(ctx, 2027, new TimelineStore(ctx), 'semanas');
    const rodas = semanal.detalhes.mapasDoRecorte!;
    expect(rodas).toHaveLength(53);
    expect(rodas[0].rotulo).toBe('01/01 a 03/01');
    expect(rodas[1].rotulo).toBe('04/01 a 10/01');
    expect(rodas[52].rotulo).toBe('27/12 a 31/12');
    const { secoes } = interpretar(semanal);
    expect(secoes.map((s) => s.id)).toEqual(rodas.map((r) => r.id));
    const datas = JSON.stringify(secoes).match(/\d{2}\/\d{2}\/\d{4}/g)!;
    expect(datas.filter((d) => !d.endsWith('2027'))).toEqual([]);
  });

  it('não lista o mesmo dia como bom e de atenção', () => {
    for (const divisao of ['meses', 'semanas'] as const) {
      const { secoes } = interpretar(buildCivilYearView(ctx, 2027, new TimelineStore(ctx), divisao));
      for (const item of secoes.flatMap((s) => s.itens)) {
        const lista = (rotulo: string) =>
          item.texto.match(new RegExp(`${rotulo}: ([\\d/, ]+)`))?.[1].split(', ') ?? [];
        const atencao = lista('Dias de atenção');
        expect(lista('Dias bons').filter((d) => atencao.includes(d))).toEqual([]);
      }
    }
  });

  it('recusa ano anterior ao nascimento', () => {
    expect(() => buildCivilYearView(ctx, 1980, new TimelineStore(ctx))).toThrow(/anterior ao nascimento/);
  });
});
