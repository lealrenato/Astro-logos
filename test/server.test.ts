import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/server/app.js';
import {
  NominatimGeocoder,
  lookupTimezone,
  type Geocoder,
  type GeocodingResult,
  type ReverseResult,
} from '../src/server/geocoding.js';

const EXAMPLE_BIRTH = {
  nome: 'Pessoa de Exemplo',
  data: '1990-05-15',
  hora: '14:30',
  fuso: 'America/Sao_Paulo',
  latitude: -23.5505,
  longitude: -46.6333,
  local: 'São Paulo, SP',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('NominatimGeocoder', () => {
  it('busca endereços, simplifica o resultado, deriva o fuso e usa cache', async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return jsonResponse([
        {
          place_id: 10,
          lat: '-23.5505',
          lon: '-46.6333',
          display_name: 'São Paulo, Região Metropolitana de São Paulo, São Paulo, Brasil',
          name: 'São Paulo',
          address: { city: 'São Paulo', state: 'São Paulo', country: 'Brasil' },
        },
      ]);
    }) as typeof fetch;

    const geocoder = new NominatimGeocoder({ fetchImpl, minIntervalMs: 0, now: () => 1_000 });
    const first = await geocoder.search('São Paulo');
    const second = await geocoder.search('são paulo');

    expect(calls).toBe(1);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({
      id: '10',
      nome: 'São Paulo',
      latitude: -23.5505,
      longitude: -46.6333,
      fuso: 'America/Sao_Paulo',
    });
    expect(first[0]?.descricao).toContain('Região Metropolitana');
    expect(second).toEqual(first);
  });

  it('ignora buscas muito curtas e traduz falhas do serviço externo', async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return jsonResponse({}, 503);
    }) as typeof fetch;
    const geocoder = new NominatimGeocoder({ fetchImpl, minIntervalMs: 0 });

    expect(await geocoder.search('a')).toEqual([]);
    expect(calls).toBe(0);
    await expect(geocoder.search('Recife')).rejects.toThrow(/respondeu com erro \(503\)/);
  });

  it('faz reverse geocoding com nome amigável e fuso', async () => {
    const fetchImpl = (async () =>
      jsonResponse({
        display_name: 'Avenida Paulista, Bela Vista, São Paulo, Brasil',
        name: 'Avenida Paulista',
        address: { city: 'São Paulo', state: 'São Paulo', country: 'Brasil' },
      })) as typeof fetch;
    const geocoder = new NominatimGeocoder({ fetchImpl, minIntervalMs: 0 });

    const result = await geocoder.reverse(-23.5614, -46.6559);
    expect(result).toMatchObject({
      nome: 'Avenida Paulista',
      latitude: -23.5614,
      longitude: -46.6559,
      fuso: 'America/Sao_Paulo',
    });
    expect(result.rotulo).toContain('Avenida Paulista');
  });

  it('retorna erro amigável quando a rede falha', async () => {
    const fetchImpl = (async () => {
      throw new TypeError('fetch failed');
    }) as typeof fetch;
    const geocoder = new NominatimGeocoder({ fetchImpl, minIntervalMs: 0 });
    await expect(geocoder.search('Salvador')).rejects.toThrow(/Verifique sua conexão/);
  });
});

describe('lookupTimezone', () => {
  it('deriva fusos IANA a partir das coordenadas', () => {
    expect(lookupTimezone(-23.5505, -46.6333)).toBe('America/Sao_Paulo');
    expect(lookupTimezone(40.7128, -74.006)).toBe('America/New_York');
    expect(lookupTimezone(48.8566, 2.3522)).toBe('Europe/Paris');
  });
});

class FakeGeocoder implements Geocoder {
  async search(query: string): Promise<GeocodingResult[]> {
    return [
      {
        id: '1',
        rotulo: `${query}, Brasil`,
        nome: query,
        descricao: 'Brasil',
        latitude: -8.0476,
        longitude: -34.877,
        fuso: 'America/Recife',
      },
    ];
  }

  async reverse(latitude: number, longitude: number): Promise<ReverseResult> {
    return {
      rotulo: 'Local marcado',
      nome: 'Local marcado',
      latitude,
      longitude,
      fuso: lookupTimezone(latitude, longitude),
    };
  }
}

describe('API local', () => {
  let server: Server;
  let baseUrl = '';

  beforeAll(async () => {
    const app = createApp({ geocoder: new FakeGeocoder() });
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  async function post(path: string, body: unknown): Promise<{ status: number; data: any }> {
    const response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }

  it('responde health e geocoding', async () => {
    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    expect(health).toMatchObject({ ok: true, nome: 'astrologos' });

    const search = await fetch(`${baseUrl}/api/geocode?q=Recife`).then((r) => r.json());
    expect(search.resultados[0]).toMatchObject({ nome: 'Recife', fuso: 'America/Recife' });

    const empty = await fetch(`${baseUrl}/api/geocode?q=a`).then((r) => r.json());
    expect(empty.resultados).toEqual([]);

    const reverse = await fetch(`${baseUrl}/api/reverse?lat=-23.55&lon=-46.63`).then((r) => r.json());
    expect(reverse.local.fuso).toBe('America/Sao_Paulo');

    const invalid = await fetch(`${baseUrl}/api/reverse?lat=200&lon=-46.63`);
    expect(invalid.status).toBe(400);
    const invalidBody = await invalid.json();
    expect(invalidBody.erro.codigo).toBe('ENTRADA_INVALIDA');
  });

  it('valida horários locais, incluindo DST inexistente e ambíguo', async () => {
    const ok = await post('/api/time/validate', {
      data: '1990-05-15',
      hora: '14:30',
      fuso: 'America/Sao_Paulo',
    });
    expect(ok.status).toBe(200);
    expect(ok.data.status).toBe('ok');
    expect(ok.data.opcao.offsetMinutes).toBe(-180);

    const nonexistent = await post('/api/time/validate', {
      data: '2018-11-04',
      hora: '00:30',
      fuso: 'America/Sao_Paulo',
    });
    expect(nonexistent.data.status).toBe('nonexistent');

    const ambiguous = await post('/api/time/validate', {
      data: '2026-11-01',
      hora: '01:30',
      fuso: 'America/New_York',
    });
    expect(ambiguous.data.status).toBe('ambiguous');
    expect(ambiguous.data.opcoes.map((o: { offsetMinutes: number }) => o.offsetMinutes)).toEqual([-240, -300]);

    const resolved = await post('/api/time/validate', {
      data: '2026-11-01',
      hora: '01:30',
      fuso: 'America/New_York',
      utcOffsetMinutes: -300,
    });
    expect(resolved.data.status).toBe('ok');
    expect(resolved.data.opcao.utcIso).toBe('2026-11-01T06:30:00.000Z');
  });

  it('gera mapa natal com prompts e nomes de arquivo', async () => {
    const { status, data } = await post('/api/generate', {
      nascimento: EXAMPLE_BIRTH,
      recorte: { tipo: 'natal' },
    });
    expect(status).toBe(200);
    expect(data.tipo).toBe('natal');
    expect(data.documento.tipo).toBe('natal');
    expect(data.documento.mapaNatal.corpos).toHaveLength(10);
    expect(data.documento.nascimento.nome).toBe('Pessoa de Exemplo');
    expect(data.prompts.principal).toContain('# Leitura astrológica — Mapa natal');
    expect(data.arquivos).toEqual({ json: 'natal.json', prompt: 'prompt-natal.md' });
  });

  it('gera ano solar com 12 meses e 12 prompts mensais', async () => {
    const { status, data } = await post('/api/generate', {
      nascimento: EXAMPLE_BIRTH,
      recorte: { tipo: 'ano', ano: 2026 },
    });
    expect(status).toBe(200);
    expect(data.tipo).toBe('ano');
    expect(data.documento.periodo.rotulo).toBe('Ano solar 2026 — 36 anos');
    expect(data.documento.detalhes.meses).toHaveLength(12);
    expect(data.documento.detalhes.retornoSolar.mapa.corpos).toHaveLength(10);
    expect(data.prompts.meses).toHaveLength(12);
    expect(data.prompts.meses[0].arquivo).toBe('prompt-mes-01.md');
    expect(data.arquivos.promptsMensais).toHaveLength(12);
  });

  it('gera mês, semana e dia sem hora', async () => {
    const month = await post('/api/generate', {
      nascimento: EXAMPLE_BIRTH,
      recorte: { tipo: 'mes', data: '2026-06-15' },
    });
    expect(month.status).toBe(200);
    expect(month.data.documento.tipo).toBe('mes');
    expect(month.data.arquivos.json).toBe('mes.json');

    const week = await post('/api/generate', {
      nascimento: EXAMPLE_BIRTH,
      recorte: { tipo: 'semana', data: '2026-06-14' },
    });
    expect(week.status).toBe(200);
    expect(week.data.documento.tipo).toBe('semana');
    expect(week.data.documento.periodo.rotulo).toMatch(/^Semana de/);

    const day = await post('/api/generate', {
      nascimento: EXAMPLE_BIRTH,
      recorte: { tipo: 'dia', data: '2026-05-15' },
    });
    expect(day.status).toBe(200);
    expect(day.data.documento.detalhes.horaInformada).toBe(false);
    expect(day.data.documento.detalhes.mapaDoInstante).toBeUndefined();
  });

  it('gera dia com hora e local de retorno sobrescrito', async () => {
    const { status, data } = await post('/api/generate', {
      nascimento: EXAMPLE_BIRTH,
      recorte: { tipo: 'dia', data: '2026-05-15', hora: '10:00' },
      opcoes: {
        localRetorno: { latitude: -22.9068, longitude: -43.1729, nome: 'Rio de Janeiro' },
      },
    });
    expect(status).toBe(200);
    expect(data.documento.detalhes.horaInformada).toBe(true);
    expect(data.documento.detalhes.mapaDoInstante.instanteLocal).toBe('2026-05-15T10:00:00.000-03:00');
    expect(data.documento.detalhes.mapaDoInstante.local).toMatchObject({
      latitude: -22.9068,
      longitude: -43.1729,
      nome: 'Rio de Janeiro',
    });
  });

  it('desambigua hora do dia com utcOffsetMinutes e rejeita DST inválido', async () => {
    const base = {
      nascimento: {
        ...EXAMPLE_BIRTH,
        data: '1990-05-15',
        hora: '14:30',
        fuso: 'America/New_York',
        latitude: 40.7128,
        longitude: -74.006,
        local: 'Nova York',
      },
      recorte: { tipo: 'dia', data: '2026-11-01', hora: '01:30' },
    };

    const ambiguous = await post('/api/generate', base);
    expect(ambiguous.status).toBe(400);
    expect(ambiguous.data.erro.codigo).toBe('HORARIO_AMBIGUO');

    const resolved = await post('/api/generate', {
      ...base,
      recorte: { ...base.recorte, utcOffsetMinutes: -300 },
    });
    expect(resolved.status).toBe(200);
    expect(resolved.data.documento.detalhes.mapaDoInstante.instanteLocal).toBe(
      '2026-11-01T01:30:00.000-05:00',
    );

    const nonexistent = await post('/api/generate', {
      ...base,
      recorte: { tipo: 'dia', data: '2026-03-08', hora: '02:30' },
    });
    expect(nonexistent.status).toBe(400);
    expect(nonexistent.data.erro.codigo).toBe('HORARIO_INEXISTENTE');
  });

  it('devolve erros em português para entrada inválida e rotas desconhecidas', async () => {
    const invalid = await post('/api/generate', {
      nascimento: { ...EXAMPLE_BIRTH, latitude: 'x' },
      recorte: { tipo: 'natal' },
    });
    expect(invalid.status).toBe(400);
    expect(invalid.data.erro.codigo).toBe('ENTRADA_INVALIDA');
    expect(invalid.data.erro.mensagem).toMatch(/Dados inválidos/);

    const badYear = await post('/api/generate', {
      nascimento: EXAMPLE_BIRTH,
      recorte: { tipo: 'ano', ano: 1800 },
    });
    expect(badYear.status).toBe(400);
    expect(badYear.data.erro.codigo).toBe('ENTRADA_INVALIDA');

    const unknown = await fetch(`${baseUrl}/api/nao-existe`);
    expect(unknown.status).toBe(404);
    expect((await unknown.json()).erro.codigo).toBe('NAO_ENCONTRADO');

    const beforeBirth = await post('/api/generate', {
      nascimento: EXAMPLE_BIRTH,
      recorte: { tipo: 'dia', data: '1980-01-01' },
    });
    expect(beforeBirth.status).toBe(400);
    expect(beforeBirth.data.erro.codigo).toBe('DADOS_INVALIDOS');
    expect(beforeBirth.data.erro.mensagem).toMatch(/anterior ao nascimento/);
  });
});
