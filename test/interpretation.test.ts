import { describe, expect, it } from 'vitest';
import { interpretar, type Reading } from '../src/interpretation.js';
import {
  buildDayView,
  buildMonthView,
  buildNatalDocument,
  buildWeekView,
  buildYearView,
  TimelineStore,
} from '../src/views.js';
import { exampleContext } from './helpers.js';

function expectComplete(leitura: Reading): void {
  const texto = JSON.stringify(leitura);
  expect(texto).not.toMatch(/undefined|NaN|\[object/);
  for (const secao of leitura.secoes) {
    for (const item of secao.itens) expect(item.texto.length).toBeGreaterThan(20);
  }
}

describe('interpretar', () => {
  const ctx = exampleContext();
  const store = new TimelineStore(ctx);

  it('organiza o mapa natal nos 12 temas', () => {
    const leitura = interpretar(buildNatalDocument(ctx));
    expect(leitura.secoes.map((s) => s.id)).toEqual([
      'sintese', 'identidade', 'afetiva', 'emocional', 'temperamento', 'intelecto', 'oportunidades',
      'desafios', 'forca', 'evolucao', 'acumulos', 'medos', 'carreira',
    ]);
    for (const secao of leitura.secoes) expect(secao.itens.length).toBeGreaterThan(0);
    expectComplete(leitura);
  });

  it('mostra a duração completa do trânsito, não o recorte do período', () => {
    const view = buildDayView(ctx, '2026-12-22', store);
    const itens = interpretar(view).secoes.find((s) => s.id === 'momento')!.itens;
    const br = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
    const esperados = view.transitosAtivos.map(
      (t) => `Dura de ${br(t.janelaCompletaInicioLocal)} a ${br(t.janelaCompletaFimLocal)}.`,
    );
    expect(itens.length).toBeGreaterThan(0);
    for (const item of itens) {
      expect(esperados.some((inicio) => item.texto.startsWith(inicio))).toBe(true);
    }
    expect(itens.some((item) => !item.texto.startsWith('Dura de 22/12/2026'))).toBe(true);
  });

  it('explica ano, mês, semana e dia, limitando os trânsitos exibidos', () => {
    const views = [
      buildYearView(ctx, 2026, store),
      buildMonthView(ctx, '2026-12-22', store),
      buildWeekView(ctx, '2026-12-22', store),
      buildDayView(ctx, '2026-12-22', store),
    ];
    for (const view of views) {
      const leitura = interpretar(view);
      expectComplete(leitura);
      expect(leitura.secoes.find((s) => s.id === 'momento')!.itens.length).toBeLessThanOrEqual(8);
    }
    expect(interpretar(views[0]).secoes.find((s) => s.id === 'meses')!.itens).toHaveLength(12);
  });
});
