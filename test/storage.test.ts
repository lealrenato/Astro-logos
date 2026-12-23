// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  clearStoredState,
  createDefaultState,
  loadStoredState,
  parseStoredState,
  saveStoredState,
} from '../web/src/storage';

beforeEach(() => {
  localStorage.clear();
});

describe('armazenamento local da ficha', () => {
  it('cria um estado padrão com recorte anual e local vazio', () => {
    const state = createDefaultState();
    expect(state.birth).toEqual({
      nome: '',
      data: '',
      hora: '',
      fuso: '',
      latitude: null,
      longitude: null,
      local: '',
    });
    expect(state.recorte.tipo).toBe('ano');
    expect(state.recorte.ano).toMatch(/^\d{4}$/);
    expect(state.recorte.data).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(state.sameLocation).toBe(true);
    expect(state.localRetorno).toEqual({ latitude: null, longitude: null });
    expect(state.fusoLeitura).toBe('');
  });

  it('salva, carrega e limpa a ficha', () => {
    const state = {
      birth: {
        nome: 'Maria',
        data: '1988-02-29',
        hora: '23:45',
        fuso: 'America/Recife',
        latitude: -8.0476,
        longitude: -34.877,
        local: 'Recife, PE',
      },
      recorte: { tipo: 'dia' as const, ano: '2026', data: '2026-05-15', hora: '10:00' },
      sameLocation: false,
      localRetorno: { latitude: -22.9068, longitude: -43.1729, nome: 'Rio de Janeiro, RJ' },
      fusoLeitura: 'America/Sao_Paulo',
    };
    saveStoredState(state);
    expect(loadStoredState()).toEqual(state);

    clearStoredState();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadStoredState()).toEqual(createDefaultState());
  });

  it('tolera JSON inválido e campos malformados', () => {
    localStorage.setItem(STORAGE_KEY, '{isso não é json');
    expect(loadStoredState()).toEqual(createDefaultState());

    const parsed = parseStoredState({
      birth: { nome: 123, data: '1990-01-01', latitude: 'x', longitude: -46.6 },
      recorte: { tipo: 'inexistente', ano: 2026, data: null },
      sameLocation: 'sim',
      localRetorno: { latitude: 'a', longitude: null },
      fusoLeitura: 42,
    });
    expect(parsed.birth.nome).toBe('');
    expect(parsed.birth.data).toBe('1990-01-01');
    expect(parsed.birth.latitude).toBeNull();
    expect(parsed.birth.longitude).toBe(-46.6);
    expect(parsed.recorte.tipo).toBe('ano');
    expect(parsed.recorte.ano).toBe('2026');
    expect(parsed.recorte.data).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(parsed.sameLocation).toBe(true);
    expect(parsed.localRetorno).toEqual({ latitude: null, longitude: null });
    expect(parsed.fusoLeitura).toBe('');
  });
});
