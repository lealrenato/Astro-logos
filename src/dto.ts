export type PeriodType = 'ano' | 'civil' | 'mes' | 'semana' | 'dia';

export interface InstantDto {
  instanteUtc: string;
  instanteLocal: string;
}

export interface PeriodDto {
  tipo: PeriodType;
  rotulo: string;
  inicioUtc: string;
  fimUtc: string;
  inicioLocal: string;
  fimLocal: string;
  duracaoDias: number;
  anoAniversario?: number;
  numeroMes?: number;
  totalMeses?: number;
  dataLocal?: string;
}

export interface BirthDto {
  nome?: string;
  dataLocal: string;
  horaLocal: string;
  fuso: string;
  utcOffsetMinutos: number;
  instanteUtc: string;
  latitude: number;
  longitude: number;
  local?: string;
}

export interface ProvenanceDto {
  efemeride: string;
  versaoEfemeride: string;
  regras: string;
  orbes: {
    natal: Record<string, number>;
    transito: Record<string, number>;
  };
  baseFusos: string;
  icu: string;
}

export interface PositionDto {
  longitude: number;
  signo: string;
  indiceSigno: number;
  grauNoSigno: number;
  grauFormatado: string;
  posicaoFormatada: string;
}

export interface BodyDto extends PositionDto {
  corpo: string;
  velocidadeGrausDia: number;
  retrogrado: boolean;
  latitudeEcliptica: number;
  casa: number;
  casaPlacidus?: number;
}

export interface AngleDto extends PositionDto {
  angulo: string;
  casa: number;
  casaPlacidus?: number;
}

export interface HouseDto {
  numero: number;
  signo: string;
  indiceSigno: number;
  cuspide: number;
  cuspideFormatada: string;
}

export interface AspectDto {
  corpoA: string;
  corpoB: string;
  aspecto: string;
  angulo: number;
  orbe: number;
  aplicacao: string;
}

export interface ChartDto {
  corpos: BodyDto[];
  angulos: {
    ascendente: AngleDto;
    meioDoCeu: AngleDto;
    descendente: AngleDto;
    fundoDoCeu: AngleDto;
  };
  casas: HouseDto[];
  cuspidesPlacidus?: number[];
  aspectos: AspectDto[];
}

export interface ProfectionDto {
  tipo: 'anual' | 'mensal';
  inicioUtc: string;
  fimUtc: string;
  inicioLocal: string;
  fimLocal: string;
  inicioSolarUtc: string;
  fimSolarUtc: string;
  inicioSolarLocal: string;
  fimSolarLocal: string;
  signo: string;
  casa: number;
  senhor: string;
  idade?: number;
  numeroMes?: number;
}

export interface SolarReturnEventDto extends InstantDto {
  id: string;
  tipo: 'retornoSolar';
  descricao: string;
  posicao: PositionDto;
  casaNatal: number;
  idade: number;
}

export interface PointAspectDto {
  alvo: string;
  tipoAlvo: 'planeta' | 'angulo';
  aspecto: string;
  orbe: number;
}

export interface LunationEventDto extends InstantDto {
  id: string;
  tipo: 'luaNova' | 'luaCheia';
  descricao: string;
  posicao: PositionDto;
  casaNatal: number;
  aspectosAosPontosNatais: PointAspectDto[];
}

export interface IngressEventDto extends InstantDto {
  id: string;
  tipo: 'ingresso';
  descricao: string;
  corpo: string;
  signoAnterior: string;
  signoNovo: string;
  posicao: PositionDto;
  casaNatal: number;
  retrogrado: boolean;
}

export interface StationEventDto extends InstantDto {
  id: string;
  tipo: 'estacao';
  descricao: string;
  corpo: string;
  estacao: 'retrograda' | 'direta';
  posicao: PositionDto;
  casaNatal: number;
}

export interface ExactTransitEventDto extends InstantDto {
  id: string;
  tipo: 'transitoExato';
  descricao: string;
  transitante: string;
  alvo: string;
  tipoAlvo: 'planeta' | 'angulo';
  aspecto: string;
  anguloAspecto: number;
  posicaoTransitante: PositionDto;
  casaNatal: number;
  retrogrado: boolean;
  acertoNoAno: number;
  totalAcertosNoAno: number;
}

export type EventDto =
  | SolarReturnEventDto
  | LunationEventDto
  | IngressEventDto
  | StationEventDto
  | ExactTransitEventDto;

export interface ActiveTransitDto {
  tipo: 'transitoAtivo';
  transitante: string;
  alvo: string;
  tipoAlvo: 'planeta' | 'angulo';
  aspecto: string;
  anguloAspecto: number;
  orbe: number;
  inicioUtc: string;
  fimUtc: string;
  inicioLocal: string;
  fimLocal: string;
  janelaCompletaInicioLocal: string;
  janelaCompletaFimLocal: string;
  ativoAntesDoPeriodo: boolean;
  ativoDepoisDoPeriodo: boolean;
  acertosNoPeriodo: string[];
  acertosNaJanela: string[];
}

export interface LocalDto {
  latitude: number;
  longitude: number;
  nome?: string;
}

export interface SolarReturnDetailDto extends InstantDto {
  local: LocalDto;
  mapa: ChartDto;
}

export interface MonthDetailsDto {
  numeroMes: number;
  totalMeses: number;
  periodo: PeriodDto;
  profeccaoAnual: ProfectionDto;
  profeccaoMensal: ProfectionDto;
  eventos: EventDto[];
  transitosAtivos: ActiveTransitDto[];
}

export interface InstantChartDto extends InstantDto {
  local: LocalDto;
  mapa: ChartDto;
  profeccaoAnual: ProfectionDto | null;
  profeccaoMensal: ProfectionDto | null;
}

export interface DetailsDto {
  retornoSolar?: SolarReturnDetailDto;
  meses?: MonthDetailsDto[];
  numeroMes?: number;
  totalMeses?: number;
  semanaCalendario?: {
    inicioUtc: string;
    fimUtc: string;
    inicioLocal: string;
    fimLocal: string;
  };
  mapaDoInstante?: InstantChartDto;
  /** Céu do começo do período (meio do dia, no recorte diário sem hora). */
  mapaDoPeriodo?: InstantDto & { local: LocalDto; mapa: ChartDto };
  /** Um céu por mês ou semana (ano civil) ou por mês solar (ano solar). */
  mapasDoRecorte?: Array<InstantDto & { id: string; rotulo: string; local: LocalDto; mapa: ChartDto }>;
  horaInformada?: boolean;
}

export interface ViewDto {
  versaoSchema: '1.0';
  tipo: PeriodType;
  geradoEm: string;
  proveniencia: ProvenanceDto;
  fusoLeitura: string;
  nascimento: BirthDto;
  periodo: PeriodDto;
  mapaNatal: ChartDto;
  profeccoes: {
    anuais: ProfectionDto[];
    mensais: ProfectionDto[];
  };
  eventos: EventDto[];
  transitosAtivos: ActiveTransitDto[];
  detalhes: DetailsDto;
}

export interface NatalDocumentDto {
  versaoSchema: '1.0';
  tipo: 'natal';
  geradoEm: string;
  proveniencia: ProvenanceDto;
  nascimento: BirthDto;
  mapaNatal: ChartDto;
}
