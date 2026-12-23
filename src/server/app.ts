import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express, {
  type ErrorRequestHandler,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { z } from 'zod';
import { normalizeBirth, parseBirthInput } from '../config.js';
import { createProvider, type EphemerisProvider } from '../ephemeris.js';
import {
  renderNatalPrompt,
  renderPeriodPrompt,
  renderYearPrompts,
} from '../prompt.js';
import {
  assertTimezone,
  currentYearInZone,
  inspectLocalDateTime,
  todayInZone,
} from '../time.js';
import { DEFAULT_ORB_SETTINGS, type GeoLocation, type OrbSettings } from '../types.js';
import {
  buildCivilYearView,
  buildDayView,
  buildMonthView,
  buildNatalDocument,
  buildWeekView,
  buildYearView,
  createAstroContext,
  TimelineStore,
} from '../views.js';
import { NominatimGeocoder, type Geocoder } from './geocoding.js';

class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    message: string,
    readonly detalhes?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function sendError(
  res: Response,
  status: number,
  codigo: string,
  mensagem: string,
  detalhes?: unknown,
): void {
  res.status(status).json({
    erro: {
      codigo,
      mensagem,
      ...(detalhes !== undefined ? { detalhes } : {}),
    },
  });
}

const birthRequestSchema = z.object({
  nome: z.string().trim().max(120, 'O nome deve ter no máximo 120 caracteres.').optional(),
  data: z.string().min(1, 'Informe a data de nascimento.'),
  hora: z.string().min(1, 'Informe a hora de nascimento.'),
  fuso: z.string().min(1, 'Informe o fuso horário.'),
  latitude: z.number().finite('Informe uma latitude válida.'),
  longitude: z.number().finite('Informe uma longitude válida.'),
  local: z.string().trim().max(200, 'O nome do local deve ter no máximo 200 caracteres.').optional(),
  utcOffsetMinutes: z.number().int().min(-840).max(840).optional(),
});

const recorteSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('natal') }),
  z.object({
    tipo: z.literal('ano'),
    ano: z.number().int().min(1900).max(2200).optional(),
  }),
  z.object({
    tipo: z.literal('civil'),
    ano: z.number().int().min(1900).max(2200).optional(),
    divisao: z.enum(['meses', 'semanas']).optional(),
  }),
  z.object({
    tipo: z.literal('mes'),
    data: z.string().optional(),
  }),
  z.object({
    tipo: z.literal('semana'),
    data: z.string().optional(),
  }),
  z.object({
    tipo: z.literal('dia'),
    data: z.string().optional(),
    hora: z.string().optional(),
    utcOffsetMinutes: z.number().int().min(-840).max(840).optional(),
  }),
]);

const generateSchema = z.object({
  nascimento: birthRequestSchema,
  recorte: recorteSchema,
  opcoes: z
    .object({
      fusoLeitura: z.string().min(1).optional(),
      localRetorno: z
        .object({
          latitude: z.number().finite(),
          longitude: z.number().finite(),
          nome: z.string().trim().max(200).optional(),
        })
        .optional(),
    })
    .optional(),
});

const timeValidateSchema = z.object({
  data: z.string().min(1),
  hora: z.string().min(1),
  fuso: z.string().min(1),
  utcOffsetMinutes: z.number().int().min(-840).max(840).optional(),
});

function formatZodIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join('.');
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join('; ');
}

function parseJsonBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(
      400,
      'ENTRADA_INVALIDA',
      `Dados inválidos: ${formatZodIssues(parsed.error)}`,
    );
  }
  return parsed.data;
}

function cleanOptionalText(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function classifyGenerationError(error: unknown): ApiError | undefined {
  if (error instanceof ApiError) return error;
  const message = error instanceof Error ? error.message : String(error);
  if (/^Horário ambíguo/.test(message)) {
    return new ApiError(400, 'HORARIO_AMBIGUO', message);
  }
  if (/^Horário inexistente/.test(message)) {
    return new ApiError(400, 'HORARIO_INEXISTENTE', message);
  }
  const domainPatterns = [
    /anterior ao nascimento/,
    /^Ano inválido/,
    /^Fuso IANA inválido/,
    /^Data inválida/,
    /^Hora inválida/,
    /^Data\/hora local inválida/,
    /^utcOffsetMinutes=/,
    /fora da janela do dia/,
    /não possui trecho dentro do ano solar/,
    /^Não foi possível localizar o mês solar/,
    /^Latitude fora/,
    /^Longitude deve/,
    /^Configuração de orbes/,
    /^A data consultada/,
    /^A semana consultada/,
  ];
  if (domainPatterns.some((pattern) => pattern.test(message))) {
    return new ApiError(400, 'DADOS_INVALIDOS', message);
  }
  return undefined;
}

interface GenerateArtifacts {
  tipo: 'natal' | 'ano' | 'civil' | 'mes' | 'semana' | 'dia';
  documento: unknown;
  prompts: {
    principal: string;
    arquivoPrincipal: string;
    meses?: Array<{
      numeroMes: number;
      rotulo: string;
      arquivo: string;
      conteudo: string;
    }>;
  };
  arquivos: {
    json: string;
    prompt: string;
    promptsMensais?: string[];
  };
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export interface CreateAppOptions {
  geocoder?: Geocoder;
  staticDir?: string;
  provider?: EphemerisProvider;
  orbSettings?: OrbSettings;
}

type AsyncRoute = (req: Request, res: Response) => Promise<void> | void;

function asyncRoute(handler: AsyncRoute) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(handler(req, res)).catch(next);
  };
}

export function createApp(options: CreateAppOptions = {}): express.Express {
  const app = express();
  const geocoder = options.geocoder ?? new NominatimGeocoder();
  const provider = options.provider ?? createProvider();
  const orbSettings = options.orbSettings ?? DEFAULT_ORB_SETTINGS;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, nome: 'astrologos', versao: '1.0' });
  });

  app.get(
    '/api/geocode',
    asyncRoute(async (req, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (q.length < 2) {
        res.json({ resultados: [] });
        return;
      }
      if (q.length > 200) {
        sendError(res, 400, 'ENTRADA_INVALIDA', 'A busca deve ter no máximo 200 caracteres.');
        return;
      }
      try {
        const resultados = await geocoder.search(q);
        res.json({ resultados });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        sendError(res, 502, 'SERVICO_EXTERNO_INDISPONIVEL', message);
      }
    }),
  );

  app.get(
    '/api/reverse',
    asyncRoute(async (req, res) => {
      const lat = Number(req.query.lat);
      const lon = Number(req.query.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        sendError(res, 400, 'ENTRADA_INVALIDA', 'Informe latitude e longitude válidas.');
        return;
      }
      try {
        const local = await geocoder.reverse(lat, lon);
        res.json({ local });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        sendError(res, 502, 'SERVICO_EXTERNO_INDISPONIVEL', message);
      }
    }),
  );

  app.post(
    '/api/time/validate',
    asyncRoute((req, res) => {
      const body = parseJsonBody(timeValidateSchema, req.body);
      try {
        const inspection = inspectLocalDateTime(
          body.data,
          body.hora,
          body.fuso,
          body.utcOffsetMinutes,
        );
        res.json(inspection);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new ApiError(400, 'ENTRADA_INVALIDA', message);
      }
    }),
  );

  app.post(
    '/api/generate',
    asyncRoute((req, res) => {
      const body = parseJsonBody(generateSchema, req.body);
      const { nascimento: birthReq, recorte, opcoes } = body;

      let birth;
      try {
        const rawBirth = {
          ...(cleanOptionalText(birthReq.nome) ? { nome: cleanOptionalText(birthReq.nome) } : {}),
          data: birthReq.data,
          hora: birthReq.hora,
          fuso: birthReq.fuso,
          latitude: birthReq.latitude,
          longitude: birthReq.longitude,
          ...(cleanOptionalText(birthReq.local) ? { local: cleanOptionalText(birthReq.local) } : {}),
          ...(birthReq.utcOffsetMinutes !== undefined
            ? { utcOffsetMinutes: birthReq.utcOffsetMinutes }
            : {}),
        };
        birth = normalizeBirth(parseBirthInput(rawBirth));
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new ApiError(400, 'FICHA_INVALIDA', message);
      }

      const readingTimezone = opcoes?.fusoLeitura ?? birth.timezone;
      try {
        assertTimezone(readingTimezone);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new ApiError(400, 'FUSO_INVALIDO', message);
      }

      let returnLocation: GeoLocation | undefined;
      if (opcoes?.localRetorno) {
        const local = opcoes.localRetorno;
        if (local.latitude < -89.5 || local.latitude > 89.5) {
          throw new ApiError(
            400,
            'LOCAL_INVALIDO',
            'Latitude do local de retorno fora do limite suportado (±89,5°).',
          );
        }
        if (local.longitude < -180 || local.longitude > 180) {
          throw new ApiError(400, 'LOCAL_INVALIDO', 'Longitude do local de retorno deve estar entre -180 e 180.');
        }
        returnLocation = {
          latitude: local.latitude,
          longitude: local.longitude,
          ...(cleanOptionalText(local.nome) ? { place: cleanOptionalText(local.nome) } : {}),
        };
      }

      const ctx = createAstroContext({
        natal: birth,
        provider,
        orbSettings,
        readingTimezone,
        ...(returnLocation ? { returnLocation } : {}),
      });

      let artifacts: GenerateArtifacts;
      try {
        const store = new TimelineStore(ctx);
        if (recorte.tipo === 'natal') {
          const doc = buildNatalDocument(ctx);
          artifacts = {
            tipo: 'natal',
            documento: doc,
            prompts: {
              principal: renderNatalPrompt(doc),
              arquivoPrincipal: 'prompt-natal.md',
            },
            arquivos: { json: 'natal.json', prompt: 'prompt-natal.md' },
          };
        } else if (recorte.tipo === 'ano') {
          const year = recorte.ano ?? currentYearInZone(ctx.readingTimezone);
          const view = buildYearView(ctx, year, store);
          const prompts = renderYearPrompts(view);
          const months = (view.detalhes.meses ?? []).map((month, index) => ({
            numeroMes: month.numeroMes,
            rotulo: month.periodo.rotulo,
            arquivo: `prompt-mes-${pad2(month.numeroMes)}.md`,
            conteudo: prompts.meses[index],
          }));
          artifacts = {
            tipo: 'ano',
            documento: view,
            prompts: {
              principal: prompts.anual,
              arquivoPrincipal: 'prompt-ano.md',
              meses: months,
            },
            arquivos: {
              json: 'ano.json',
              prompt: 'prompt-ano.md',
              promptsMensais: months.map((month) => month.arquivo),
            },
          };
        } else if (recorte.tipo === 'civil') {
          const year = recorte.ano ?? currentYearInZone(ctx.readingTimezone);
          const view = buildCivilYearView(ctx, year, store, recorte.divisao);
          artifacts = {
            tipo: 'civil',
            documento: view,
            prompts: { principal: renderPeriodPrompt(view), arquivoPrincipal: 'prompt-ano-civil.md' },
            arquivos: { json: 'ano-civil.json', prompt: 'prompt-ano-civil.md' },
          };
        } else if (recorte.tipo === 'mes') {
          const date = recorte.data ?? todayInZone(ctx.readingTimezone);
          const view = buildMonthView(ctx, date, store);
          artifacts = {
            tipo: 'mes',
            documento: view,
            prompts: {
              principal: renderPeriodPrompt(view),
              arquivoPrincipal: 'prompt-mes.md',
            },
            arquivos: { json: 'mes.json', prompt: 'prompt-mes.md' },
          };
        } else if (recorte.tipo === 'semana') {
          const date = recorte.data ?? todayInZone(ctx.readingTimezone);
          const view = buildWeekView(ctx, date, store);
          artifacts = {
            tipo: 'semana',
            documento: view,
            prompts: {
              principal: renderPeriodPrompt(view),
              arquivoPrincipal: 'prompt-semana.md',
            },
            arquivos: { json: 'semana.json', prompt: 'prompt-semana.md' },
          };
        } else {
          const date = recorte.data ?? todayInZone(ctx.readingTimezone);
          const view = buildDayView(ctx, date, store, {
            ...(cleanOptionalText(recorte.hora) ? { hour: cleanOptionalText(recorte.hora) } : {}),
            ...(recorte.utcOffsetMinutes !== undefined
              ? { utcOffsetMinutes: recorte.utcOffsetMinutes }
              : {}),
          });
          artifacts = {
            tipo: 'dia',
            documento: view,
            prompts: {
              principal: renderPeriodPrompt(view),
              arquivoPrincipal: 'prompt-dia.md',
            },
            arquivos: { json: 'dia.json', prompt: 'prompt-dia.md' },
          };
        }
      } catch (error) {
        const classified = classifyGenerationError(error);
        if (classified) throw classified;
        throw error;
      }

      res.json(artifacts);
    }),
  );

  app.use('/api', (_req, res) => {
    sendError(res, 404, 'NAO_ENCONTRADO', 'Endpoint não encontrado.');
  });

  if (options.staticDir) {
    const staticDir = resolve(options.staticDir);
    const indexHtml = resolve(staticDir, 'index.html');
    if (existsSync(staticDir)) {
      app.use(express.static(staticDir));
      app.use((req, res, next) => {
        if (req.method === 'GET' && !req.path.startsWith('/api') && existsSync(indexHtml)) {
          res.sendFile(indexHtml);
          return;
        }
        next();
      });
    }
  }

  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof ApiError) {
      sendError(res, error.status, error.codigo, error.message, error.detalhes);
      return;
    }
    const maybeBodyError = error as { type?: string; status?: number; message?: string };
    if (maybeBodyError?.type === 'entity.too.large') {
      sendError(res, 413, 'CORPO_MUITO_GRANDE', 'A requisição excede o tamanho máximo permitido.');
      return;
    }
    if (maybeBodyError?.type === 'entity.parse.failed') {
      sendError(res, 400, 'JSON_INVALIDO', 'O corpo da requisição não é um JSON válido.');
      return;
    }
    console.error('Erro interno no servidor:', error);
    sendError(res, 500, 'ERRO_INTERNO', 'Ocorreu um erro interno ao processar a solicitação.');
  };
  app.use(errorHandler);

  return app;
}
