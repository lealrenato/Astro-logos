import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import {
  applyOrbConfig,
  loadBirthFile,
  loadOrbConfigFile,
  normalizeBirth,
  parseBirthInput,
} from '../src/config.js';
import { DEFAULT_ORB_SETTINGS, type BirthInput } from '../src/types.js';

const rawBirth = {
  nome: 'Teste',
  data: '1990-05-15',
  hora: '14:30',
  fuso: 'America/Sao_Paulo',
  latitude: -23.5505,
  longitude: -46.6333,
  local: 'São Paulo, SP',
};

const baseBirth: BirthInput = {
  name: 'Teste',
  date: '1990-05-15',
  time: '14:30',
  timezone: 'America/Sao_Paulo',
  latitude: -23.5505,
  longitude: -46.6333,
  place: 'São Paulo, SP',
};

describe('ficha de nascimento', () => {
  it('valida e normaliza uma ficha completa', () => {
    const input = parseBirthInput(rawBirth);
    const birth = normalizeBirth(input);
    expect(birth.instantMs).toBe(Date.UTC(1990, 4, 15, 17, 30));
    expect(birth.time).toBe('14:30:00');
    expect(birth.utcOffsetMinutes).toBe(-180);
    expect(birth.utcIso).toBe('1990-05-15T17:30:00.000Z');
    expect(birth.localIso).toBe('1990-05-15T14:30:00.000-03:00');
    expect(birth.year).toBe(1990);
    expect(birth.month).toBe(5);
    expect(birth.day).toBe(15);
    expect(birth.name).toBe('Teste');
    expect(birth.place).toBe('São Paulo, SP');
  });

  it('rejeita nascimento no futuro', () => {
    expect(() => normalizeBirth({ ...baseBirth, date: '2090-05-15' })).toThrow(/não pode estar no futuro/);
  });

  it('exige os campos obrigatórios', () => {
    expect(() => parseBirthInput({ data: '1990-05-15' })).toThrow(/Ficha de nascimento inválida/);
    expect(() =>
      parseBirthInput({ data: '1990-05-15', fuso: 'UTC', latitude: -23, longitude: -46 }),
    ).toThrow(/hora/);
  });

  it('rejeita latitude e longitude fora dos limites', () => {
    expect(() => parseBirthInput({ ...rawBirth, latitude: 89.6 })).toThrow(/Latitude fora/);
    expect(() => parseBirthInput({ ...rawBirth, longitude: 181 })).toThrow(/Longitude deve/);
    expect(() => parseBirthInput({ ...rawBirth, utcOffsetMinutes: 900 })).toThrow(
      /Ficha de nascimento inválida/,
    );
  });

  it('propaga erros de horário inexistente e ambíguo', () => {
    expect(() =>
      normalizeBirth({ ...baseBirth, date: '2018-11-04', time: '00:30' }),
    ).toThrow(/inexistente/);
    const ambiguous: BirthInput = {
      ...baseBirth,
      date: '2026-11-01',
      time: '01:30',
      timezone: 'America/New_York',
      utcOffsetMinutes: -300,
    };
    expect(() => normalizeBirth({ ...ambiguous, utcOffsetMinutes: undefined })).toThrow(/ambíguo/);
    const resolved = normalizeBirth(ambiguous);
    expect(resolved.utcOffsetMinutes).toBe(-300);
    expect(resolved.utcIso).toBe('2026-11-01T06:30:00.000Z');
  });

  it('carrega a ficha de exemplo do disco', () => {
    const birth = loadBirthFile(resolve('examples/ficha-exemplo.json'));
    expect(birth.name).toBe('Pessoa de Exemplo');
    expect(birth.instantMs).toBe(Date.UTC(1990, 4, 15, 17, 30));
  });

  it('informa erro claro quando o arquivo não existe', () => {
    expect(() => loadBirthFile('/caminho/que/nao/existe.json')).toThrow(
      /Não foi possível ler a ficha de nascimento/,
    );
  });
});

describe('configuração de orbes', () => {
  it('usa os padrões quando não há configuração', () => {
    expect(applyOrbConfig({})).toEqual(DEFAULT_ORB_SETTINGS);
    expect(DEFAULT_ORB_SETTINGS.natal).toEqual({
      conjunction: 8,
      opposition: 8,
      trine: 7,
      square: 7,
      sextile: 5,
      luminaryBonus: 2,
    });
    expect(DEFAULT_ORB_SETTINGS.transit).toEqual({
      conjunction: 6,
      opposition: 6,
      trine: 5,
      square: 5,
      sextile: 3,
      luminaryBonus: 1,
    });
  });

  it('sobrescreve apenas os campos informados', () => {
    const custom = applyOrbConfig({ transito: { conjuncao: 4, sextil: 0 } });
    expect(custom.transit.conjunction).toBe(4);
    expect(custom.transit.sextile).toBe(0);
    expect(custom.transit.opposition).toBe(6);
    expect(custom.natal).toEqual(DEFAULT_ORB_SETTINGS.natal);
    // Não muta os padrões.
    expect(DEFAULT_ORB_SETTINGS.transit.conjunction).toBe(6);
  });

  it('rejeita valores inválidos', () => {
    expect(() => applyOrbConfig({ natal: { conjuncao: -1 } })).toThrow(
      /Configuração de orbes inválida/,
    );
    expect(() => applyOrbConfig({ natal: { conjuncao: 50 } })).toThrow(
      /Configuração de orbes inválida/,
    );
    expect(() => applyOrbConfig({ transito: { sextil: '3' } })).toThrow(
      /Configuração de orbes inválida/,
    );
  });

  it('carrega o exemplo de orbes', () => {
    const orbs = loadOrbConfigFile(resolve('examples/orbes-exemplo.json'));
    expect(orbs).toEqual(DEFAULT_ORB_SETTINGS);
  });
});
