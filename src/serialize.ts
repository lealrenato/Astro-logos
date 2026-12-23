import { houseFromCusps } from './houses.js';
import type { EphemerisProvider } from './ephemeris.js';
import {
  ASPECT_DEFS,
  BODY_NAMES_PT,
  SIGN_NAMES_PT,
  type ActiveTransit,
  type AnglePosition,
  type AnnualProfection,
  type AstroEvent,
  type BodyPosition,
  type ChartData,
  type ExactTransitEvent,
  type MonthlyProfection,
  type NormalizedBirth,
  type OrbSettings,
  type Position,
  type SolarYearInfo,
} from './types.js';
import {
  aspectAngle,
  aspectLabel,
  bodyName,
  formatDegreeInSign,
  makePosition,
  normalize360,
  roundNumber,
  signIdFromIndex,
  signName,
} from './zodiac.js';
import { houseOfLongitude } from './houses.js';
import { isoLocal, isoUtc, roundToSecond } from './time.js';
import type {
  ActiveTransitDto,
  AngleDto,
  AspectDto,
  BirthDto,
  BodyDto,
  ChartDto,
  EventDto,
  ExactTransitEventDto,
  HouseDto,
  IngressEventDto,
  LunationEventDto,
  PointAspectDto,
  PositionDto,
  ProfectionDto,
  ProvenanceDto,
  SolarReturnEventDto,
  StationEventDto,
} from './dto.js';

export const RULESET_ID = 'tropical-geocentrico-whole-sign-regencia-tradicional-v1';

const APPLYING_LABELS: Record<string, string> = {
  applying: 'aplicativo',
  separating: 'separativo',
  exact: 'exato',
  stationary: 'estacionario',
};

export function positionToDto(position: Position): PositionDto {
  // Todos os campos derivam da longitude arredondada, garantindo coerência
  // entre longitude, signo e grau mesmo em fronteiras de signo.
  const longitude = roundNumber(normalize360(position.longitude), 6) % 360;
  const signIndex = Math.min(11, Math.max(0, Math.floor(longitude / 30)));
  const sign = signIdFromIndex(signIndex);
  const grauNoSigno = roundNumber(longitude - signIndex * 30, 6);
  const grauFormatado = formatDegreeInSign(grauNoSigno);
  return {
    longitude,
    signo: SIGN_NAMES_PT[sign],
    indiceSigno: signIndex,
    grauNoSigno,
    grauFormatado,
    posicaoFormatada: `${grauFormatado} de ${SIGN_NAMES_PT[sign]}`,
  };
}

function angleToDto(angle: AnglePosition, ascLongitude: number): AngleDto {
  const labels: Record<string, string> = {
    asc: 'Ascendente',
    mc: 'Meio do Céu',
    dsc: 'Descendente',
    ic: 'Fundo do Céu',
  };
  return {
    ...positionToDto(angle),
    angulo: labels[angle.angle],
    casa: houseOfLongitude(angle.longitude, ascLongitude),
  };
}

function bodyToDto(body: BodyPosition, ascLongitude: number): BodyDto {
  return {
    ...positionToDto(body),
    corpo: BODY_NAMES_PT[body.body],
    velocidadeGrausDia: roundNumber(body.speed, 6),
    retrogrado: body.retrograde,
    latitudeEcliptica: roundNumber(body.eclipticLatitude, 6),
    casa: houseOfLongitude(body.longitude, ascLongitude),
  };
}

function aspectToDto(aspect: ChartData['aspects'][number]): AspectDto {
  return {
    corpoA: BODY_NAMES_PT[aspect.bodyA],
    corpoB: BODY_NAMES_PT[aspect.bodyB],
    aspecto: aspectLabel(aspect.aspect),
    angulo: aspect.angle,
    orbe: roundNumber(aspect.orb, 4),
    aplicacao: APPLYING_LABELS[aspect.applying] ?? aspect.applying,
  };
}

export function chartToDto(chart: ChartData): ChartDto {
  const ascLongitude = chart.angles.asc.longitude;
  const houses: HouseDto[] = chart.houses.map((house) => ({
    numero: house.number,
    signo: SIGN_NAMES_PT[house.sign],
    indiceSigno: house.signIndex,
    cuspide: roundNumber(house.cusp, 6),
    cuspideFormatada: makePosition(house.cusp).positionText,
  }));
  const cusps = chart.placidus;
  const dto: ChartDto = {
    corpos: chart.bodies.map((body) => bodyToDto(body, ascLongitude)),
    angulos: {
      ascendente: angleToDto(chart.angles.asc, ascLongitude),
      meioDoCeu: angleToDto(chart.angles.mc, ascLongitude),
      descendente: angleToDto(chart.angles.dsc, ascLongitude),
      fundoDoCeu: angleToDto(chart.angles.ic, ascLongitude),
    },
    casas: houses,
    aspectos: chart.aspects.map(aspectToDto),
  };
  if (cusps) {
    dto.cuspidesPlacidus = cusps.map((value) => roundNumber(value, 6));
    for (const body of dto.corpos) body.casaPlacidus = houseFromCusps(body.longitude, cusps);
    const angulos = dto.angulos;
    angulos.ascendente.casaPlacidus = 1;
    angulos.fundoDoCeu.casaPlacidus = 4;
    angulos.descendente.casaPlacidus = 7;
    angulos.meioDoCeu.casaPlacidus = 10;
  }
  return dto;
}

export function birthToDto(natal: NormalizedBirth): BirthDto {
  return {
    ...(natal.name ? { nome: natal.name } : {}),
    dataLocal: natal.date,
    horaLocal: natal.time,
    fuso: natal.timezone,
    utcOffsetMinutos: natal.utcOffsetMinutes,
    instanteUtc: natal.utcIso,
    latitude: roundNumber(natal.latitude, 6),
    longitude: roundNumber(natal.longitude, 6),
    ...(natal.place ? { local: natal.place } : {}),
  };
}

export function provenanceToDto(
  provider: EphemerisProvider,
  orbSettings: OrbSettings,
  readingTimezone: string,
): ProvenanceDto {
  return {
    efemeride: provider.name,
    versaoEfemeride: provider.version,
    regras: RULESET_ID,
    orbes: {
      natal: {
        conjuncao: orbSettings.natal.conjunction,
        oposicao: orbSettings.natal.opposition,
        trigono: orbSettings.natal.trine,
        quadratura: orbSettings.natal.square,
        sextil: orbSettings.natal.sextile,
        bonusLuminar: orbSettings.natal.luminaryBonus,
      },
      transito: {
        conjuncao: orbSettings.transit.conjunction,
        oposicao: orbSettings.transit.opposition,
        trigono: orbSettings.transit.trine,
        quadratura: orbSettings.transit.square,
        sextil: orbSettings.transit.sextile,
        bonusLuminar: orbSettings.transit.luminaryBonus,
      },
    },
    baseFusos: process.versions.tz ?? 'desconhecida',
    icu: process.versions.icu ?? 'desconhecida',
  };
}

function clipRange(periodStartMs: number, periodEndMs: number, startMs: number, endMs: number) {
  return {
    startMs: Math.max(periodStartMs, startMs),
    endMs: Math.min(periodEndMs, endMs),
  };
}

function profectionBaseDto(
  periodStartMs: number,
  periodEndMs: number,
  solarStartMs: number,
  solarEndMs: number,
  timezone: string,
): Pick<
  ProfectionDto,
  | 'inicioUtc'
  | 'fimUtc'
  | 'inicioLocal'
  | 'fimLocal'
  | 'inicioSolarUtc'
  | 'fimSolarUtc'
  | 'inicioSolarLocal'
  | 'fimSolarLocal'
> {
  const clipped = clipRange(periodStartMs, periodEndMs, solarStartMs, solarEndMs);
  return {
    inicioUtc: isoUtc(clipped.startMs),
    fimUtc: isoUtc(clipped.endMs),
    inicioLocal: isoLocal(clipped.startMs, timezone),
    fimLocal: isoLocal(clipped.endMs, timezone),
    inicioSolarUtc: isoUtc(solarStartMs),
    fimSolarUtc: isoUtc(solarEndMs),
    inicioSolarLocal: isoLocal(solarStartMs, timezone),
    fimSolarLocal: isoLocal(solarEndMs, timezone),
  };
}

export function annualProfectionToDto(
  annual: AnnualProfection,
  periodStartMs: number,
  periodEndMs: number,
  timezone: string,
): ProfectionDto {
  return {
    tipo: 'anual',
    ...profectionBaseDto(periodStartMs, periodEndMs, annual.startMs, annual.endMs, timezone),
    signo: SIGN_NAMES_PT[annual.sign],
    casa: annual.house,
    senhor: annual.lordName,
    idade: annual.age,
  };
}

export function monthlyProfectionToDto(
  monthly: MonthlyProfection,
  periodStartMs: number,
  periodEndMs: number,
  timezone: string,
): ProfectionDto {
  return {
    tipo: 'mensal',
    ...profectionBaseDto(periodStartMs, periodEndMs, monthly.startMs, monthly.endMs, timezone),
    signo: SIGN_NAMES_PT[monthly.sign],
    casa: monthly.house,
    senhor: monthly.lordName,
    numeroMes: monthly.number,
  };
}

export function solarYearToProfectionDtos(
  info: SolarYearInfo,
  periodStartMs: number,
  periodEndMs: number,
  timezone: string,
): { anuais: ProfectionDto[]; mensais: ProfectionDto[] } {
  return {
    anuais: [annualProfectionToDto(info.annualProfection, periodStartMs, periodEndMs, timezone)],
    mensais: info.monthlyProfections
      .filter((m) => m.endMs > periodStartMs && m.startMs < periodEndMs)
      .map((m) => monthlyProfectionToDto(m, periodStartMs, periodEndMs, timezone)),
  };
}

function eventId(event: AstroEvent): string {
  switch (event.kind) {
    case 'solarReturn':
      return `retorno-solar-${event.instantMs}`;
    case 'lunation':
      return `${event.phase === 'new' ? 'lua-nova' : 'lua-cheia'}-${event.instantMs}`;
    case 'ingress':
      return `ingresso-${event.body}-${event.instantMs}`;
    case 'station':
      return `estacao-${event.body}-${event.instantMs}`;
    case 'exactTransit':
      return `transito-exato-${event.transitingBody}-${event.targetId}-${event.aspect}-${event.targetOffset}-${event.instantMs}`;
  }
}

function targetKindToDto(kind: 'planet' | 'angle'): 'planeta' | 'angulo' {
  return kind === 'angle' ? 'angulo' : 'planeta';
}

/** Preposição + artigo adequados ao nome do ponto natal. */
export function targetWithPreposition(name: string): string {
  if (name === 'Lua') return `à ${name}`;
  if (name === 'Sol' || name === 'Ascendente' || name === 'Meio do Céu') return `ao ${name}`;
  return `a ${name}`;
}

function pointAspectsToDto(aspects: LunationEventDto['aspectosAosPontosNatais']): PointAspectDto[] {
  return aspects.map((a) => ({
    alvo: a.alvo,
    tipoAlvo: a.tipoAlvo,
    aspecto: a.aspecto,
    orbe: roundNumber(a.orbe, 4),
  }));
}

function eventToDto(event: AstroEvent, timezone: string): EventDto {
  const base = {
    id: eventId(event),
    instanteUtc: isoUtc(event.instantMs),
    instanteLocal: isoLocal(event.instantMs, timezone),
  };
  switch (event.kind) {
    case 'solarReturn': {
      const dto: SolarReturnEventDto = {
        ...base,
        tipo: 'retornoSolar',
        descricao: `Retorno solar — Sol em ${event.position.positionText} (casa natal ${event.natalHouse})`,
        posicao: positionToDto(event.position),
        casaNatal: event.natalHouse,
        idade: event.age,
      };
      return dto;
    }
    case 'lunation': {
      const label = event.phase === 'new' ? 'Lua nova' : 'Lua cheia';
      const dto: LunationEventDto = {
        ...base,
        tipo: event.phase === 'new' ? 'luaNova' : 'luaCheia',
        descricao: `${label} em ${event.position.positionText} (casa natal ${event.natalHouse})`,
        posicao: positionToDto(event.position),
        casaNatal: event.natalHouse,
        aspectosAosPontosNatais: pointAspectsToDto(
          event.natalAspects.map((a) => ({
            alvo: a.targetName,
            tipoAlvo: targetKindToDto(a.targetKind),
            aspecto: aspectLabel(a.aspect),
            orbe: a.orb,
          })),
        ),
      };
      return dto;
    }
    case 'ingress': {
      const dto: IngressEventDto = {
        ...base,
        tipo: 'ingresso',
        descricao: `${bodyName(event.body)} ${event.retrograde ? 'retrocede para' : 'entra em'} ${signName(event.toSign)} — ${event.position.positionText} (casa natal ${event.natalHouse})`,
        corpo: bodyName(event.body),
        signoAnterior: SIGN_NAMES_PT[event.fromSign],
        signoNovo: SIGN_NAMES_PT[event.toSign],
        posicao: positionToDto(event.position),
        casaNatal: event.natalHouse,
        retrogrado: event.retrograde,
      };
      return dto;
    }
    case 'station': {
      const dto: StationEventDto = {
        ...base,
        tipo: 'estacao',
        descricao: `${bodyName(event.body)} estaciona e inicia movimento ${event.stationType === 'retrograde' ? 'retrógrado' : 'direto'} — ${event.position.positionText} (casa natal ${event.natalHouse})`,
        corpo: bodyName(event.body),
        estacao: event.stationType === 'retrograde' ? 'retrograda' : 'direta',
        posicao: positionToDto(event.position),
        casaNatal: event.natalHouse,
      };
      return dto;
    }
    case 'exactTransit': {
      const dto: ExactTransitEventDto = {
        ...base,
        tipo: 'transitoExato',
        descricao: `${bodyName(event.transitingBody)} em ${aspectLabel(event.aspect)} ${targetWithPreposition(event.targetName)} natal — ${event.transitingPosition.positionText} (casa natal ${event.natalHouse})${event.retrograde ? ' [retrógrado]' : ''} (acerto ${event.hitNumber} de ${event.hitCount} no ano)`,
        transitante: bodyName(event.transitingBody),
        alvo: event.targetName,
        tipoAlvo: targetKindToDto(event.targetKind),
        aspecto: aspectLabel(event.aspect),
        anguloAspecto: aspectAngle(event.aspect),
        posicaoTransitante: positionToDto(event.transitingPosition),
        casaNatal: event.natalHouse,
        retrogrado: event.retrograde,
        acertoNoAno: event.hitNumber,
        totalAcertosNoAno: event.hitCount,
      };
      return dto;
    }
  }
}

export function eventsInRangeToDto(
  events: AstroEvent[],
  periodStartMs: number,
  periodEndMs: number,
  timezone: string,
): EventDto[] {
  return events
    .filter((event) => event.instantMs >= periodStartMs && event.instantMs < periodEndMs)
    .map((event) => eventToDto(event, timezone));
}

export function activeTransitsToDto(
  windows: ActiveTransit[],
  periodStartMs: number,
  periodEndMs: number,
  timezone: string,
): ActiveTransitDto[] {
  const result: ActiveTransitDto[] = [];
  for (const window of windows) {
    const startMs = Math.max(window.startMs, periodStartMs);
    const endMs = Math.min(window.endMs, periodEndMs);
    if (endMs <= startMs) continue;
    const hitsInPeriod = window.exactHitMs.filter((ms) => ms >= startMs && ms < endMs);
    result.push({
      tipo: 'transitoAtivo',
      transitante: BODY_NAMES_PT[window.transitingBody],
      alvo: window.targetName,
      tipoAlvo: targetKindToDto(window.targetKind),
      aspecto: aspectLabel(window.aspect),
      anguloAspecto: aspectAngle(window.aspect),
      orbe: roundNumber(window.orb, 4),
      inicioUtc: isoUtc(startMs),
      fimUtc: isoUtc(endMs),
      inicioLocal: isoLocal(startMs, timezone),
      fimLocal: isoLocal(endMs, timezone),
      janelaCompletaInicioLocal: isoLocal(window.startMs, timezone),
      janelaCompletaFimLocal: isoLocal(window.endMs, timezone),
      ativoAntesDoPeriodo: window.startMs < periodStartMs,
      ativoDepoisDoPeriodo: window.endMs > periodEndMs,
      acertosNoPeriodo: hitsInPeriod.map((ms) => isoLocal(ms, timezone)),
      acertosNaJanela: window.exactHitMs.map((ms) => isoLocal(ms, timezone)),
    });
  }
  return result;
}

export { ASPECT_DEFS, roundToSecond };
