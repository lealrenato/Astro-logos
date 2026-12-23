import type {
  ApiErrorPayload,
  GenerateRequest,
  GenerateResponse,
  GeocodeResult,
  ReverseResult,
  TimeInspection,
} from './types';

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly codigo: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as ApiErrorPayload;
    if (payload?.erro?.mensagem) return payload.erro.mensagem;
  } catch {
    // resposta sem JSON válido
  }
  if (response.status === 502) {
    return 'O serviço de busca de locais está indisponível no momento.';
  }
  return `O servidor respondeu com erro (${response.status}).`;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiClientError(
      'Não foi possível conectar ao servidor local. Verifique se o app está rodando (npm run web).',
      0,
      'SEM_CONEXAO',
    );
  }
  if (!response.ok) {
    const message = await readErrorMessage(response);
    let codigo = 'ERRO_SERVIDOR';
    try {
      const payload = (await response.clone().json()) as ApiErrorPayload;
      codigo = payload?.erro?.codigo ?? codigo;
    } catch {
      // mantém código padrão
    }
    throw new ApiClientError(message, response.status, codigo);
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiClientError('Resposta inválida do servidor local.', response.status, 'RESPOSTA_INVALIDA');
  }
}

export async function geocode(query: string, signal?: AbortSignal): Promise<GeocodeResult[]> {
  const params = new URLSearchParams({ q: query });
  const data = await requestJson<{ resultados: GeocodeResult[] }>(`/api/geocode?${params.toString()}`, {
    signal,
  });
  return data.resultados ?? [];
}

export async function reverseGeocode(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<ReverseResult> {
  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
  });
  const data = await requestJson<{ local: ReverseResult }>(`/api/reverse?${params.toString()}`, {
    signal,
  });
  return data.local;
}

export async function validateTime(payload: {
  data: string;
  hora: string;
  fuso: string;
  utcOffsetMinutes?: number;
}): Promise<TimeInspection> {
  return requestJson<TimeInspection>('/api/time/validate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function generateMap(payload: GenerateRequest): Promise<GenerateResponse> {
  return requestJson<GenerateResponse>('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
