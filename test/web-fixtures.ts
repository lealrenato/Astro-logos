import type {
  ActiveTransitDto,
  BirthDto,
  ChartDto,
  ExactTransitEventDto,
  GenerateResponse,
  MonthDetailsDto,
  NatalDocumentDto,
  PositionDto,
  ProfectionDto,
  ViewDto,
} from '../web/src/types';

const SIGNS = [
  'Áries',
  'Touro',
  'Gêmeos',
  'Câncer',
  'Leão',
  'Virgem',
  'Libra',
  'Escorpião',
  'Sagitário',
  'Capricórnio',
  'Aquário',
  'Peixes',
];

function position(signIndex: number, degree: number): PositionDto {
  const longitude = signIndex * 30 + degree;
  const grauFormatado = `${degree}°`;
  return {
    longitude,
    signo: SIGNS[signIndex],
    indiceSigno: signIndex,
    grauNoSigno: degree,
    grauFormatado,
    posicaoFormatada: `${grauFormatado} de ${SIGNS[signIndex]}`,
  };
}

const sun = { ...position(1, 24), corpo: 'Sol', velocidadeGrausDia: 0.96, retrogrado: false, latitudeEcliptica: 0, casa: 9 };
const moon = { ...position(8, 12), corpo: 'Lua', velocidadeGrausDia: 13.2, retrogrado: false, latitudeEcliptica: 1.2, casa: 4 };
const mercury = { ...position(1, 2), corpo: 'Mercúrio', velocidadeGrausDia: -0.4, retrogrado: true, latitudeEcliptica: 0.3, casa: 9 };
const asc = { ...position(5, 14), angulo: 'Ascendente', casa: 1 };
const mc = { ...position(2, 20), angulo: 'Meio do Céu', casa: 10 };
const dsc = { ...position(11, 14), angulo: 'Descendente', casa: 7 };
const ic = { ...position(8, 20), angulo: 'Fundo do Céu', casa: 4 };

export function makeChart(): ChartDto {
  return {
    corpos: [sun, moon, mercury],
    angulos: { ascendente: asc, meioDoCeu: mc, descendente: dsc, fundoDoCeu: ic },
    casas: Array.from({ length: 12 }, (_, index) => ({
      numero: index + 1,
      signo: SIGNS[(5 + index) % 12],
      indiceSigno: (5 + index) % 12,
      cuspide: ((5 + index) % 12) * 30,
      cuspideFormatada: `0° de ${SIGNS[(5 + index) % 12]}`,
    })),
    aspectos: [
      {
        corpoA: 'Sol',
        corpoB: 'Lua',
        aspecto: 'trígono',
        angulo: 120,
        orbe: 1.75,
        aplicacao: 'separativo',
      },
    ],
  };
}

const birth: BirthDto = {
  nome: 'Pessoa de Exemplo',
  dataLocal: '1990-05-15',
  horaLocal: '14:30',
  fuso: 'America/Sao_Paulo',
  utcOffsetMinutos: -180,
  instanteUtc: '1990-05-15T17:30:00.000Z',
  latitude: -23.5505,
  longitude: -46.6333,
  local: 'São Paulo, SP',
};

const provenance = {
  efemeride: 'astronomy-engine',
  versaoEfemeride: '2.1.19',
  regras: 'tropical-geocentrico-whole-sign-regencia-tradicional-v1',
  orbes: { natal: { conjuncao: 8 }, transito: { conjuncao: 5 } },
  baseFusos: '2026a',
  icu: '77.1',
};

function profection(tipo: 'anual' | 'mensal', numeroMes?: number): ProfectionDto {
  return {
    tipo,
    inicioUtc: '2026-05-15T10:34:03.000Z',
    fimUtc: '2027-05-15T16:08:00.000Z',
    inicioLocal: '2026-05-15T07:34:03.000-03:00',
    fimLocal: '2027-05-15T13:08:00.000-03:00',
    inicioSolarUtc: '2026-05-15T10:34:03.000Z',
    fimSolarUtc: '2027-05-15T16:08:00.000Z',
    inicioSolarLocal: '2026-05-15T07:34:03.000-03:00',
    fimSolarLocal: '2027-05-15T13:08:00.000-03:00',
    signo: numeroMes ? 'Libra' : 'Virgem',
    casa: numeroMes ?? 1,
    senhor: numeroMes ? 'Vênus' : 'Mercúrio',
    idade: 36,
    ...(numeroMes ? { numeroMes } : {}),
  };
}

function makeEvent(): ExactTransitEventDto {
  return {
    id: 'transito-exato-1',
    tipo: 'transitoExato',
    instanteUtc: '2026-05-20T15:00:00.000Z',
    instanteLocal: '2026-05-20T12:00:00.000-03:00',
    descricao: 'Júpiter em trígono ao Sol natal',
    transitante: 'Júpiter',
    alvo: 'Sol',
    tipoAlvo: 'planeta',
    aspecto: 'trígono',
    anguloAspecto: 120,
    posicaoTransitante: position(5, 24),
    casaNatal: 1,
    retrogrado: false,
    acertoNoAno: 1,
    totalAcertosNoAno: 1,
  };
}

function makeActiveTransit(): ActiveTransitDto {
  return {
    tipo: 'transitoAtivo',
    transitante: 'Saturno',
    alvo: 'Lua',
    tipoAlvo: 'planeta',
    aspecto: 'quadratura',
    anguloAspecto: 90,
    orbe: 2.1,
    inicioUtc: '2026-05-01T00:00:00.000Z',
    fimUtc: '2026-06-10T00:00:00.000Z',
    inicioLocal: '2026-04-30T21:00:00.000-03:00',
    fimLocal: '2026-06-09T21:00:00.000-03:00',
    janelaCompletaInicioLocal: '2026-04-30T21:00:00.000-03:00',
    janelaCompletaFimLocal: '2026-06-09T21:00:00.000-03:00',
    ativoAntesDoPeriodo: true,
    ativoDepoisDoPeriodo: false,
    acertosNoPeriodo: ['2026-05-20T12:00:00.000-03:00'],
    acertosNaJanela: ['2026-05-20T12:00:00.000-03:00'],
  };
}

function makeMonth(numeroMes: number): MonthDetailsDto {
  return {
    numeroMes,
    totalMeses: 12,
    periodo: {
      tipo: 'mes',
      rotulo: `Mês solar ${numeroMes} de 12 — ano solar 2026`,
      inicioUtc: '2026-05-15T10:34:03.000Z',
      fimUtc: '2026-06-15T00:00:00.000Z',
      inicioLocal: '2026-05-15T07:34:03.000-03:00',
      fimLocal: '2026-06-14T21:00:00.000-03:00',
      duracaoDias: 30.5,
      anoAniversario: 2026,
      numeroMes,
      totalMeses: 12,
    },
    profeccaoAnual: profection('anual'),
    profeccaoMensal: profection('mensal', numeroMes),
    eventos: numeroMes === 1 ? [makeEvent()] : [],
    transitosAtivos: numeroMes === 1 ? [makeActiveTransit()] : [],
  };
}

export function makeYearView(): ViewDto {
  return {
    versaoSchema: '1.0',
    tipo: 'ano',
    geradoEm: '2026-12-22T00:00:00.000Z',
    proveniencia: provenance,
    fusoLeitura: 'America/Sao_Paulo',
    nascimento: birth,
    periodo: {
      tipo: 'ano',
      rotulo: 'Ano solar 2026 — 36 anos',
      inicioUtc: '2026-05-15T10:34:03.000Z',
      fimUtc: '2027-05-15T16:08:00.000Z',
      inicioLocal: '2026-05-15T07:34:03.000-03:00',
      fimLocal: '2027-05-15T13:08:00.000-03:00',
      duracaoDias: 365.23,
      anoAniversario: 2026,
    },
    mapaNatal: makeChart(),
    profeccoes: {
      anuais: [profection('anual')],
      mensais: Array.from({ length: 12 }, (_, index) => profection('mensal', index + 1)),
    },
    eventos: [makeEvent()],
    transitosAtivos: [makeActiveTransit()],
    detalhes: {
      retornoSolar: {
        instanteUtc: '2026-05-15T10:34:03.000Z',
        instanteLocal: '2026-05-15T07:34:03.000-03:00',
        local: { latitude: -23.5505, longitude: -46.6333, nome: 'São Paulo, SP' },
        mapa: makeChart(),
      },
      meses: Array.from({ length: 12 }, (_, index) => makeMonth(index + 1)),
    },
  };
}

export function makeYearResponse(): GenerateResponse {
  const documento = makeYearView();
  const months = Array.from({ length: 12 }, (_, index) => {
    const numeroMes = index + 1;
    return {
      numeroMes,
      rotulo: `Mês solar ${numeroMes} de 12 — ano solar 2026`,
      arquivo: `prompt-mes-${String(numeroMes).padStart(2, '0')}.md`,
      conteudo: `# Leitura astrológica — Mês solar ${numeroMes}\n\nPrompt mensal de teste ${numeroMes}.`,
    };
  });
  return {
    tipo: 'ano',
    documento,
    prompts: {
      principal: '# Leitura astrológica — Ano solar 2026 — 36 anos\n\nPrompt anual de teste.',
      arquivoPrincipal: 'prompt-ano.md',
      meses: months,
    },
    arquivos: {
      json: 'ano.json',
      prompt: 'prompt-ano.md',
      promptsMensais: months.map((month) => month.arquivo),
    },
  };
}

export function makeNatalResponse(): GenerateResponse {
  const documento: NatalDocumentDto = {
    versaoSchema: '1.0',
    tipo: 'natal',
    geradoEm: '2026-12-22T00:00:00.000Z',
    proveniencia: provenance,
    nascimento: birth,
    mapaNatal: makeChart(),
  };
  return {
    tipo: 'natal',
    documento,
    prompts: {
      principal: '# Leitura astrológica — Mapa natal\n\nPrompt natal de teste.',
      arquivoPrincipal: 'prompt-natal.md',
    },
    arquivos: { json: 'natal.json', prompt: 'prompt-natal.md' },
  };
}
