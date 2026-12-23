import type {
  ActiveTransitDto,
  AspectDto,
  BirthDto,
  BodyDto,
  ChartDto,
  EventDto,
  HouseDto,
  InstantChartDto,
  MonthDetailsDto,
  NatalDocumentDto,
  PeriodDto,
  ProfectionDto,
  SolarReturnDetailDto,
  ViewDto,
} from '../../src/dto.js';

export type {
  ActiveTransitDto,
  AspectDto,
  BirthDto,
  BodyDto,
  ChartDto,
  EventDto,
  HouseDto,
  InstantChartDto,
  MonthDetailsDto,
  NatalDocumentDto,
  PeriodDto,
  ProfectionDto,
  SolarReturnDetailDto,
  ViewDto,
};

export type TipoRecorte = 'natal' | 'ano' | 'civil' | 'mes' | 'semana' | 'dia';

export interface LocationValue {
  latitude: number | null;
  longitude: number | null;
  nome?: string;
}

export interface BirthFormValues {
  nome: string;
  data: string;
  hora: string;
  fuso: string;
  latitude: number | null;
  longitude: number | null;
  local: string;
}

export interface RecorteFormValues {
  tipo: TipoRecorte;
  ano: string;
  data: string;
  hora: string;
  /** Só no ano civil. */
  divisao?: 'meses' | 'semanas';
}

export interface GeocodeResult {
  id: string;
  rotulo: string;
  nome: string;
  descricao?: string;
  latitude: number;
  longitude: number;
  fuso?: string;
}

export interface ReverseResult {
  rotulo: string;
  nome?: string;
  latitude: number;
  longitude: number;
  fuso?: string;
}

export interface TimeOption {
  offsetMinutes: number;
  localIso: string;
  utcIso: string;
}

export interface TimeInspection {
  status: 'ok' | 'nonexistent' | 'ambiguous';
  mensagem?: string;
  data: string;
  hora: string;
  fuso: string;
  opcao?: TimeOption;
  opcoes?: TimeOption[];
}

export interface BirthRequest {
  nome?: string;
  data: string;
  hora: string;
  fuso: string;
  latitude: number;
  longitude: number;
  local?: string;
  utcOffsetMinutes?: number;
}

export type RecorteRequest =
  | { tipo: 'natal' }
  | { tipo: 'ano'; ano?: number }
  | { tipo: 'civil'; ano?: number; divisao?: 'meses' | 'semanas' }
  | { tipo: 'mes'; data?: string }
  | { tipo: 'semana'; data?: string }
  | { tipo: 'dia'; data?: string; hora?: string; utcOffsetMinutes?: number };

export interface GenerateRequest {
  nascimento: BirthRequest;
  recorte: RecorteRequest;
  opcoes?: {
    fusoLeitura?: string;
    localRetorno?: {
      latitude: number;
      longitude: number;
      nome?: string;
    };
  };
}

export interface PromptMonth {
  numeroMes: number;
  rotulo: string;
  arquivo: string;
  conteudo: string;
}

export interface GenerateResponse {
  tipo: TipoRecorte;
  documento: NatalDocumentDto | ViewDto;
  prompts: {
    principal: string;
    arquivoPrincipal: string;
    meses?: PromptMonth[];
  };
  arquivos: {
    json: string;
    prompt: string;
    promptsMensais?: string[];
  };
}

export interface ApiErrorPayload {
  erro?: {
    codigo?: string;
    mensagem?: string;
    detalhes?: unknown;
  };
}
