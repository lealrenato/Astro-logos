import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import type { ErrorObject, ValidateFunction } from 'ajv';
import { beforeAll, describe, expect, it } from 'vitest';
import { renderNatalPrompt, renderPromptForView, renderYearPrompts } from '../src/prompt.js';
import {
  buildDayView,
  buildMonthView,
  buildNatalDocument,
  buildWeekView,
  buildYearView,
  TimelineStore,
  type AstroContext,
} from '../src/views.js';
import { exampleContext } from './helpers.js';

let ctx: AstroContext;
let store: TimelineStore;
let validate: ValidateFunction;

function formatErrors(errors: ErrorObject[] | null | undefined): string {
  return (errors ?? [])
    .map((error) => `${error.instancePath || '/'} ${error.message ?? ''} ${JSON.stringify(error.params)}`)
    .join('\n');
}

function expectValid(document: unknown, label: string): void {
  const ok = validate(document);
  if (!ok) {
    throw new Error(`Documento ${label} inválido no schema:\n${formatErrors(validate.errors)}`);
  }
  expect(ok).toBe(true);
}

beforeAll(() => {
  ctx = exampleContext();
  store = new TimelineStore(ctx);
  const schema = JSON.parse(
    readFileSync(resolve('schemas/visao.schema.json'), 'utf8'),
  ) as Record<string, unknown>;
  const ajv = new Ajv2020({ strict: true, strictRequired: false, allErrors: true });
  validate = ajv.compile(schema);
});

describe('schema JSON das saídas', () => {
  it('valida o documento natal', () => {
    expectValid(buildNatalDocument(ctx), 'natal');
  });

  it('valida a visão anual completa, com 12 meses', () => {
    const year = buildYearView(ctx, 2026, store);
    expectValid(year, 'ano 2026');
    expect(year.detalhes.meses).toHaveLength(12);
    expectValid(buildYearView(ctx, 1990, store), 'ano do nascimento');
  });

  it('valida a visão mensal', () => {
    expectValid(buildMonthView(ctx, '2026-06-15', store), 'mês solar');
  });

  it('valida a visão semanal', () => {
    expectValid(buildWeekView(ctx, '2026-06-14', store), 'semana');
    expectValid(buildWeekView(ctx, '2026-05-15', store), 'semana recortada no retorno solar');
  });

  it('valida a visão diária com e sem hora', () => {
    expectValid(buildDayView(ctx, '2026-05-14', store), 'dia sem hora');
    expectValid(buildDayView(ctx, '2026-05-15', store), 'dia do retorno solar');
    expectValid(buildDayView(ctx, '2026-05-15', store, { hour: '08:00' }), 'dia com hora');
    expectValid(buildDayView(ctx, '1990-05-15', store), 'dia do nascimento');
  });

  it('rejeita um documento com campo obrigatório ausente ou tipo errado', () => {
    const year = structuredClone(buildYearView(ctx, 2026, store)) as Record<string, unknown>;
    delete year.periodo;
    expect(validate(year)).toBe(false);

    const month = structuredClone(buildMonthView(ctx, '2026-06-15', store)) as Record<string, any>;
    month.profeccoes.mensais[0].casa = 'um';
    expect(validate(month)).toBe(false);

    const natal = structuredClone(buildNatalDocument(ctx)) as Record<string, any>;
    natal.mapaNatal.casas[0].numero = 0;
    expect(validate(natal)).toBe(false);
  });
});

describe('prompts gerados', () => {
  it('nenhum prompt contém marcadores inválidos', () => {
    const year = buildYearView(ctx, 2026, store);
    const yearPrompts = renderYearPrompts(year);
    const prompts = [
      renderNatalPrompt(buildNatalDocument(ctx)),
      yearPrompts.anual,
      ...yearPrompts.meses,
      renderPromptForView(buildMonthView(ctx, '2026-06-15', store)),
      renderPromptForView(buildWeekView(ctx, '2026-06-14', store)),
      renderPromptForView(buildWeekView(ctx, '2026-05-15', store)),
      renderPromptForView(buildDayView(ctx, '2026-05-15', store)),
      renderPromptForView(buildDayView(ctx, '2026-05-15', store, { hour: '08:00' })),
    ];
    for (const prompt of prompts) {
      expect(prompt.length).toBeGreaterThan(200);
      expect(prompt).not.toMatch(/undefined|NaN|\[object|Infinity/);
      expect(prompt).toContain('português do Brasil');
    }
  });
});
