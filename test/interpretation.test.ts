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

  it('explica o mapa natal começando pela essência', () => {
    const leitura = interpretar(buildNatalDocument(ctx));
    expect(leitura.secoes.map((s) => s.id)).toEqual(['essencia', 'areas', 'aspectos']);
    expect(leitura.secoes[0].itens).toHaveLength(3);
    expect(leitura.secoes[1].itens).toHaveLength(8);
    expectComplete(leitura);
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
