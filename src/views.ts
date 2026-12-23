import type { EphemerisProvider } from './ephemeris.js';
import { buildChart } from './houses.js';
import {
  solarYearContaining,
  solarYearInfoForAnniversaryYear,
  solarYearsIntersectingRange,
} from './profections.js';
import { buildTimelineForNatalChart } from './timeline.js';
import {
  activeTransitsToDto,
  annualProfectionToDto,
  birthToDto,
  chartToDto,
  eventsInRangeToDto,
  monthlyProfectionToDto,
  provenanceToDto,
  solarYearToProfectionDtos,
} from './serialize.js';
import {
  dateInZone,
  durationDays,
  formatDateBR,
  formatLocalDateTime,
  isoLocal,
  isoUtc,
  localDayRange,
  localWeekRange,
  parseLocalDateTime,
} from './time.js';
import type {
  ActiveTransitDto,
  DetailsDto,
  EventDto,
  MonthDetailsDto,
  NatalDocumentDto,
  PeriodDto,
  PeriodType,
  ProfectionDto,
  ViewDto,
} from './dto.js';
import type {
  ChartData,
  GeoLocation,
  MonthlyProfection,
  NormalizedBirth,
  OrbSettings,
  SolarYearInfo,
  SolarYearTimeline,
} from './types.js';
import { roundNumber } from './zodiac.js';

export interface AstroContext {
  natal: NormalizedBirth;
  natalChart: ChartData;
  natalSunLongitude: number;
  natalAscSignIndex: number;
  provider: EphemerisProvider;
  orbSettings: OrbSettings;
  readingTimezone: string;
  returnLocation: GeoLocation;
  generatedAt: string;
}

export interface CreateContextParams {
  natal: NormalizedBirth;
  provider: EphemerisProvider;
  orbSettings: OrbSettings;
  readingTimezone?: string;
  returnLocation?: GeoLocation;
  generatedAt?: string;
}

export function createAstroContext(params: CreateContextParams): AstroContext {
  const readingTimezone = params.readingTimezone ?? params.natal.timezone;
  const natalChart = buildChart(params.natal.instantMs, params.natal, params.provider, params.orbSettings);
  return {
    natal: params.natal,
    natalChart,
    natalSunLongitude: params.provider.bodyLongitude('sun', params.natal.instantMs),
    natalAscSignIndex: natalChart.angles.asc.signIndex,
    provider: params.provider,
    orbSettings: params.orbSettings,
    readingTimezone,
    returnLocation:
      params.returnLocation ?? {
        latitude: params.natal.latitude,
        longitude: params.natal.longitude,
        ...(params.natal.place ? { place: params.natal.place } : {}),
      },
    generatedAt: params.generatedAt ?? new Date().toISOString(),
  };
}

export class TimelineStore {
  private readonly cache = new Map<number, SolarYearTimeline>();

  constructor(private readonly ctx: AstroContext) {}

  get(info: SolarYearInfo): SolarYearTimeline {
    const cached = this.cache.get(info.anniversaryYear);
    if (cached) return cached;
    const timeline = buildTimelineForNatalChart({
      natal: this.ctx.natal,
      natalChart: this.ctx.natalChart,
      natalSunLongitude: this.ctx.natalSunLongitude,
      solarYear: info,
      provider: this.ctx.provider,
      orbSettings: this.ctx.orbSettings,
      returnLocation: this.ctx.returnLocation,
    });
    this.cache.set(info.anniversaryYear, timeline);
    return timeline;
  }
}

function makePeriodDto(
  type: PeriodType,
  label: string,
  startMs: number,
  endMs: number,
  timezone: string,
  extra: Partial<PeriodDto> = {},
): PeriodDto {
  return {
    tipo: type,
    rotulo: label,
    inicioUtc: isoUtc(startMs),
    fimUtc: isoUtc(endMs),
    inicioLocal: isoLocal(startMs, timezone),
    fimLocal: isoLocal(endMs, timezone),
    duracaoDias: roundNumber(durationDays(startMs, endMs), 6),
    ...extra,
  };
}

function baseFields(ctx: AstroContext) {
  return {
    versaoSchema: '1.0' as const,
    geradoEm: ctx.generatedAt,
    proveniencia: provenanceToDto(ctx.provider, ctx.orbSettings, ctx.readingTimezone),
    fusoLeitura: ctx.readingTimezone,
    nascimento: birthToDto(ctx.natal),
    mapaNatal: chartToDto(ctx.natalChart),
  };
}

function profectionsForYears(
  infos: SolarYearInfo[],
  periodStartMs: number,
  periodEndMs: number,
  timezone: string,
): { anuais: ProfectionDto[]; mensais: ProfectionDto[] } {
  const anuais = infos
    .filter((info) => info.annualProfection.endMs > periodStartMs && info.annualProfection.startMs < periodEndMs)
    .map((info) => annualProfectionToDto(info.annualProfection, periodStartMs, periodEndMs, timezone))
    .sort((a, b) => a.inicioSolarUtc.localeCompare(b.inicioSolarUtc));
  const mensais: ProfectionDto[] = [];
  for (const info of infos) {
    for (const monthly of info.monthlyProfections) {
      if (monthly.endMs > periodStartMs && monthly.startMs < periodEndMs) {
        mensais.push(monthlyProfectionToDto(monthly, periodStartMs, periodEndMs, timezone));
      }
    }
  }
  mensais.sort((a, b) => a.inicioSolarUtc.localeCompare(b.inicioSolarUtc));
  return { anuais, mensais };
}

function sortEventsDto(events: EventDto[]): EventDto[] {
  return events.sort((a, b) => {
    if (a.instanteUtc !== b.instanteUtc) return a.instanteUtc.localeCompare(b.instanteUtc);
    return a.id.localeCompare(b.id);
  });
}

function activeTransitIdentity(dto: ActiveTransitDto): string {
  return `${dto.transitante}|${dto.alvo}|${dto.aspecto}|${dto.janelaCompletaInicioLocal}|${dto.janelaCompletaFimLocal}`;
}

const ACTIVE_TRANSIT_TOLERANCE_MS = 3000;

function mergeActiveTransitDtos(lists: ActiveTransitDto[][]): ActiveTransitDto[] {
  const merged: ActiveTransitDto[] = [];
  for (const list of lists) {
    for (const dto of list) {
      // Janelas iguais calculadas a partir de anos solares distintos podem diferir
      // em alguns milissegundos na bisseção das fronteiras; tratamos como a mesma.
      const existing = merged.find(
        (item) =>
          item.transitante === dto.transitante &&
          item.alvo === dto.alvo &&
          item.aspecto === dto.aspecto &&
          Math.abs(Date.parse(item.janelaCompletaInicioLocal) - Date.parse(dto.janelaCompletaInicioLocal)) <=
            ACTIVE_TRANSIT_TOLERANCE_MS &&
          Math.abs(Date.parse(item.janelaCompletaFimLocal) - Date.parse(dto.janelaCompletaFimLocal)) <=
            ACTIVE_TRANSIT_TOLERANCE_MS,
      );
      if (!existing) {
        merged.push({
          ...dto,
          acertosNoPeriodo: [...dto.acertosNoPeriodo],
          acertosNaJanela: [...dto.acertosNaJanela],
        });
        continue;
      }
      existing.ativoAntesDoPeriodo = existing.ativoAntesDoPeriodo || dto.ativoAntesDoPeriodo;
      existing.ativoDepoisDoPeriodo = existing.ativoDepoisDoPeriodo || dto.ativoDepoisDoPeriodo;
      existing.acertosNoPeriodo = [...new Set([...existing.acertosNoPeriodo, ...dto.acertosNoPeriodo])].sort();
      existing.acertosNaJanela = [...new Set([...existing.acertosNaJanela, ...dto.acertosNaJanela])].sort();
    }
  }
  return merged.sort((a, b) => {
    if (a.inicioUtc !== b.inicioUtc) return a.inicioUtc.localeCompare(b.inicioUtc);
    return activeTransitIdentity(a).localeCompare(activeTransitIdentity(b));
  });
}

function yearLabel(info: SolarYearInfo): string {
  return info.age === 0
    ? `Ano solar ${info.anniversaryYear} — nascimento`
    : `Ano solar ${info.anniversaryYear} — ${info.age} anos`;
}

function monthLabel(info: SolarYearInfo, monthly: MonthlyProfection): string {
  return `Mês solar ${monthly.number} de 12 — ano solar ${info.anniversaryYear}`;
}

export function buildNatalDocument(ctx: AstroContext): NatalDocumentDto {
  return {
    versaoSchema: '1.0',
    tipo: 'natal',
    geradoEm: ctx.generatedAt,
    proveniencia: provenanceToDto(ctx.provider, ctx.orbSettings, ctx.readingTimezone),
    nascimento: birthToDto(ctx.natal),
    mapaNatal: chartToDto(ctx.natalChart),
  };
}

export function buildYearView(ctx: AstroContext, anniversaryYear: number, store: TimelineStore): ViewDto {
  const info = solarYearInfoForAnniversaryYear(
    ctx.natal,
    ctx.natalAscSignIndex,
    ctx.natalSunLongitude,
    anniversaryYear,
    ctx.provider,
  );
  const timeline = store.get(info);
  const tz = ctx.readingTimezone;
  const period = makePeriodDto('ano', yearLabel(info), info.startMs, info.endMs, tz, {
    anoAniversario: anniversaryYear,
  });

  const profeccoes = {
    anuais: [annualProfectionToDto(info.annualProfection, info.startMs, info.endMs, tz)],
    mensais: info.monthlyProfections.map((m) => monthlyProfectionToDto(m, info.startMs, info.endMs, tz)),
  };

  const meses: MonthDetailsDto[] = info.monthlyProfections.map((monthly) => {
    const monthPeriod = makePeriodDto('mes', monthLabel(info, monthly), monthly.startMs, monthly.endMs, tz, {
      anoAniversario: anniversaryYear,
      numeroMes: monthly.number,
      totalMeses: 12,
    });
    return {
      numeroMes: monthly.number,
      totalMeses: 12,
      periodo: monthPeriod,
      profeccaoAnual: annualProfectionToDto(info.annualProfection, monthly.startMs, monthly.endMs, tz),
      profeccaoMensal: monthlyProfectionToDto(monthly, monthly.startMs, monthly.endMs, tz),
      eventos: eventsInRangeToDto(timeline.events, monthly.startMs, monthly.endMs, tz),
      transitosAtivos: activeTransitsToDto(timeline.activeTransits, monthly.startMs, monthly.endMs, tz),
    };
  });

  const details: DetailsDto = {
    retornoSolar: {
      instanteUtc: isoUtc(info.startMs),
      instanteLocal: isoLocal(info.startMs, tz),
      local: {
        latitude: roundNumber(ctx.returnLocation.latitude, 6),
        longitude: roundNumber(ctx.returnLocation.longitude, 6),
        ...(ctx.returnLocation.place ? { nome: ctx.returnLocation.place } : {}),
      },
      mapa: chartToDto(timeline.solarReturnChart),
    },
    meses,
    mapasDoRecorte: info.monthlyProfections.map((monthly) => ({
      id: `solar-${String(monthly.number).padStart(2, '0')}`,
      rotulo: `Mês solar ${monthly.number}`,
      ...periodChart(ctx, monthly.startMs),
    })),
  };

  return {
    ...baseFields(ctx),
    tipo: 'ano',
    periodo: period,
    profeccoes,
    eventos: eventsInRangeToDto(timeline.events, info.startMs, info.endMs, tz),
    transitosAtivos: activeTransitsToDto(timeline.activeTransits, info.startMs, info.endMs, tz),
    detalhes: details,
  };
}

function periodChart(ctx: AstroContext, instantMs: number): NonNullable<DetailsDto['mapaDoPeriodo']> {
  return {
    instanteUtc: isoUtc(instantMs),
    instanteLocal: isoLocal(instantMs, ctx.readingTimezone),
    local: {
      latitude: roundNumber(ctx.returnLocation.latitude, 6),
      longitude: roundNumber(ctx.returnLocation.longitude, 6),
      ...(ctx.returnLocation.place ? { nome: ctx.returnLocation.place } : {}),
    },
    mapa: chartToDto(buildChart(instantMs, ctx.returnLocation, ctx.provider, ctx.orbSettings)),
  };
}

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

/** Céu do dia 1º de cada mês do calendário (no ano do nascimento, a partir dele). */
function calendarMonthCharts(ctx: AstroContext, year: number, startMs: number): NonNullable<DetailsDto['mapasDoRecorte']> {
  return MONTH_NAMES.flatMap((rotulo, index) => {
    const mm = String(index + 1).padStart(2, '0');
    const lastDay = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
    const tz = ctx.readingTimezone;
    if (localDayRange(`${year}-${mm}-${lastDay}`, tz).endMs <= startMs) return [];
    const instantMs = Math.max(localDayRange(`${year}-${mm}-01`, tz).startMs, startMs);
    return [{ id: `mes-${mm}`, rotulo, ...periodChart(ctx, instantMs) }];
  });
}

/** Céu do primeiro dia de cada semana (segunda a domingo), recortada ao ano do calendário. */
function calendarWeekCharts(ctx: AstroContext, year: number, startMs: number): NonNullable<DetailsDto['mapasDoRecorte']> {
  const tz = ctx.readingTimezone;
  const iso = (day: number) => new Date(Date.UTC(year, 0, day)).toISOString().slice(0, 10);
  const shortDate = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
  const mondayOffset = (new Date(Date.UTC(year, 0, 1)).getUTCDay() + 6) % 7;
  const daysInYear = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000;
  const weeks: NonNullable<DetailsDto['mapasDoRecorte']> = [];
  for (let monday = 1 - mondayOffset; monday <= daysInYear; monday += 7) {
    const first = iso(Math.max(monday, 1));
    const last = iso(Math.min(monday + 6, daysInYear));
    if (localDayRange(last, tz).endMs <= startMs) continue;
    weeks.push({
      id: `sem-${String(weeks.length + 1).padStart(2, '0')}`,
      rotulo: `${shortDate(first)} a ${shortDate(last)}`,
      ...periodChart(ctx, Math.max(localDayRange(first, tz).startMs, startMs)),
    });
  }
  return weeks;
}

function buildMonthViewFromInfo(
  ctx: AstroContext,
  info: SolarYearInfo,
  monthly: MonthlyProfection,
  store: TimelineStore,
): ViewDto {
  const timeline = store.get(info);
  const tz = ctx.readingTimezone;
  const period = makePeriodDto('mes', monthLabel(info, monthly), monthly.startMs, monthly.endMs, tz, {
    anoAniversario: info.anniversaryYear,
    numeroMes: monthly.number,
    totalMeses: 12,
  });
  return {
    ...baseFields(ctx),
    tipo: 'mes',
    periodo: period,
    profeccoes: {
      anuais: [annualProfectionToDto(info.annualProfection, monthly.startMs, monthly.endMs, tz)],
      mensais: [monthlyProfectionToDto(monthly, monthly.startMs, monthly.endMs, tz)],
    },
    eventos: eventsInRangeToDto(timeline.events, monthly.startMs, monthly.endMs, tz),
    transitosAtivos: activeTransitsToDto(timeline.activeTransits, monthly.startMs, monthly.endMs, tz),
    detalhes: { numeroMes: monthly.number, totalMeses: 12, mapaDoPeriodo: periodChart(ctx, monthly.startMs) },
  };
}

function assertDayNotBeforeBirth(date: string, timezone: string, natal: NormalizedBirth): { startMs: number; endMs: number; nextDate: string } {
  const range = localDayRange(date, timezone);
  if (range.endMs <= natal.instantMs) {
    throw new Error('A data consultada é anterior ao nascimento.');
  }
  return range;
}

interface MonthResolution {
  info: SolarYearInfo;
  monthly: MonthlyProfection;
}

/**
 * Escolhe o mês solar que contém a data. Em dia de virada entre meses,
 * fica com o mês que ocupa a maior parte do dia local.
 */
export function resolveSolarMonthForDate(
  ctx: AstroContext,
  date: string,
  store: TimelineStore,
): MonthResolution {
  const tz = ctx.readingTimezone;
  const day = assertDayNotBeforeBirth(date, tz, ctx.natal);
  const dayStart = Math.max(day.startMs, ctx.natal.instantMs);
  const dayEnd = day.endMs;

  const first = solarYearContaining(
    dayStart,
    ctx.natal,
    ctx.natalAscSignIndex,
    ctx.natalSunLongitude,
    tz,
    ctx.provider,
  );
  const last = solarYearContaining(
    dayEnd - 1,
    ctx.natal,
    ctx.natalAscSignIndex,
    ctx.natalSunLongitude,
    tz,
    ctx.provider,
  );
  const infos = first.anniversaryYear === last.anniversaryYear ? [first] : [first, last];

  let best: { info: SolarYearInfo; monthly: MonthlyProfection; overlap: number } | undefined;
  for (const info of infos) {
    for (const monthly of info.monthlyProfections) {
      const overlap = Math.min(monthly.endMs, dayEnd) - Math.max(monthly.startMs, dayStart);
      if (overlap > 0 && (!best || overlap > best.overlap)) {
        best = { info, monthly, overlap };
      }
    }
  }
  if (!best) throw new Error('Não foi possível localizar o mês solar da data informada.');
  return { info: best.info, monthly: best.monthly };
}

export function buildMonthView(ctx: AstroContext, date: string, store: TimelineStore): ViewDto {
  const { info, monthly } = resolveSolarMonthForDate(ctx, date, store);
  return buildMonthViewFromInfo(ctx, info, monthly, store);
}

export function buildWeekView(ctx: AstroContext, date: string, store: TimelineStore): ViewDto {
  const tz = ctx.readingTimezone;
  assertDayNotBeforeBirth(date, tz, ctx.natal);
  const week = localWeekRange(date, tz);
  if (week.endMs <= ctx.natal.instantMs) {
    throw new Error('A semana consultada é anterior ao nascimento.');
  }
  const referenceMs = Math.max(localDayRange(date, tz).startMs, ctx.natal.instantMs);
  const info = solarYearContaining(
    referenceMs,
    ctx.natal,
    ctx.natalAscSignIndex,
    ctx.natalSunLongitude,
    tz,
    ctx.provider,
  );
  const periodStartMs = Math.max(week.startMs, info.startMs, ctx.natal.instantMs);
  const periodEndMs = Math.min(week.endMs, info.endMs);
  if (periodEndMs <= periodStartMs) {
    throw new Error('A semana consultada não possui trecho dentro do ano solar correspondente.');
  }
  const timeline = store.get(info);
  const weekStartDate = dateInZone(week.startMs, tz);
  const weekEndDate = dateInZone(week.endMs - 1, tz);
  const label = `Semana de ${formatDateBR(weekStartDate)} a ${formatDateBR(weekEndDate)}`;
  const period = makePeriodDto('semana', label, periodStartMs, periodEndMs, tz, {
    dataLocal: weekStartDate,
  });
  const profeccoes = solarYearToProfectionDtos(info, periodStartMs, periodEndMs, tz);

  return {
    ...baseFields(ctx),
    tipo: 'semana',
    periodo: period,
    profeccoes,
    eventos: eventsInRangeToDto(timeline.events, periodStartMs, periodEndMs, tz),
    transitosAtivos: activeTransitsToDto(timeline.activeTransits, periodStartMs, periodEndMs, tz),
    detalhes: {
      mapaDoPeriodo: periodChart(ctx, periodStartMs),
      semanaCalendario: {
        inicioUtc: isoUtc(week.startMs),
        fimUtc: isoUtc(week.endMs),
        inicioLocal: isoLocal(week.startMs, tz),
        fimLocal: isoLocal(week.endMs, tz),
      },
    },
  };
}

/** Ano do calendário (1º de janeiro a 31 de dezembro), que cruza dois anos solares. */
export type CivilDivision = 'meses' | 'semanas';

export function buildCivilYearView(
  ctx: AstroContext,
  year: number,
  store: TimelineStore,
  division: CivilDivision = 'meses',
): ViewDto {
  const tz = ctx.readingTimezone;
  if (year < 1900 || year > 2200) throw new Error(`Ano inválido: "${year}". Use um ano entre 1900 e 2200.`);
  const startMs = Math.max(localDayRange(`${year}-01-01`, tz).startMs, ctx.natal.instantMs);
  const endMs = localDayRange(`${year}-12-31`, tz).endMs;
  if (endMs <= ctx.natal.instantMs) throw new Error(`O ano ${year} é anterior ao nascimento.`);

  const infos = solarYearsIntersectingRange(
    startMs,
    endMs,
    ctx.natal,
    ctx.natalAscSignIndex,
    ctx.natalSunLongitude,
    tz,
    ctx.provider,
  );
  const events: EventDto[] = [];
  const activeLists: ActiveTransitDto[][] = [];
  for (const info of infos) {
    const timeline = store.get(info);
    events.push(...eventsInRangeToDto(timeline.events, startMs, endMs, tz));
    activeLists.push(activeTransitsToDto(timeline.activeTransits, startMs, endMs, tz));
  }

  return {
    ...baseFields(ctx),
    tipo: 'civil',
    periodo: makePeriodDto('civil', `Ano ${year} — janeiro a dezembro`, startMs, endMs, tz),
    profeccoes: profectionsForYears(infos, startMs, endMs, tz),
    eventos: sortEventsDto(events),
    transitosAtivos: mergeActiveTransitDtos(activeLists),
    detalhes: {
      mapasDoRecorte:
        division === 'semanas' ? calendarWeekCharts(ctx, year, startMs) : calendarMonthCharts(ctx, year, startMs),
    },
  };
}

export interface BuildDayOptions {
  hour?: string;
  utcOffsetMinutes?: number;
}

export function buildDayView(
  ctx: AstroContext,
  date: string,
  store: TimelineStore,
  options: BuildDayOptions = {},
): ViewDto {
  const tz = ctx.readingTimezone;
  const day = assertDayNotBeforeBirth(date, tz, ctx.natal);
  const periodStartMs = Math.max(day.startMs, ctx.natal.instantMs);
  const periodEndMs = day.endMs;

  const infos = solarYearsIntersectingRange(
    periodStartMs,
    periodEndMs,
    ctx.natal,
    ctx.natalAscSignIndex,
    ctx.natalSunLongitude,
    tz,
    ctx.provider,
  );
  const timelines = infos.map((info) => ({ info, timeline: store.get(info) }));

  const events: EventDto[] = [];
  const activeLists: ActiveTransitDto[][] = [];
  for (const { timeline } of timelines) {
    events.push(...eventsInRangeToDto(timeline.events, periodStartMs, periodEndMs, tz));
    activeLists.push(activeTransitsToDto(timeline.activeTransits, periodStartMs, periodEndMs, tz));
  }
  sortEventsDto(events);
  const transitosAtivos = mergeActiveTransitDtos(activeLists);
  const profeccoes = profectionsForYears(infos, periodStartMs, periodEndMs, tz);

  const period = makePeriodDto('dia', `Dia ${formatDateBR(date)}`, periodStartMs, periodEndMs, tz, {
    dataLocal: date,
  });

  const details: DetailsDto = { horaInformada: Boolean(options.hour) };

  if (!options.hour) {
    details.mapaDoPeriodo = periodChart(ctx, Math.round((periodStartMs + periodEndMs) / 2));
  }

  if (options.hour) {
    const parsed = parseLocalDateTime(date, options.hour, tz, options.utcOffsetMinutes);
    if (parsed.ms < periodStartMs || parsed.ms >= periodEndMs) {
      throw new Error(
        `O horário ${date} ${options.hour} (${tz}) está fora da janela do dia consultado (${formatLocalDateTime(periodStartMs, tz)} a ${formatLocalDateTime(periodEndMs, tz)}).`,
      );
    }
    const instantChart = buildChart(parsed.ms, ctx.returnLocation, ctx.provider, ctx.orbSettings);
    let annualDto: ProfectionDto | null = null;
    let monthlyDto: ProfectionDto | null = null;
    for (const info of infos) {
      const annual = info.annualProfection;
      if (parsed.ms >= annual.startMs && parsed.ms < annual.endMs) {
        annualDto = annualProfectionToDto(annual, annual.startMs, annual.endMs, tz);
        const monthly = info.monthlyProfections.find((m) => parsed.ms >= m.startMs && parsed.ms < m.endMs);
        if (monthly) monthlyDto = monthlyProfectionToDto(monthly, monthly.startMs, monthly.endMs, tz);
        break;
      }
    }
    details.mapaDoInstante = {
      instanteUtc: parsed.utcIso,
      instanteLocal: parsed.localIso,
      local: {
        latitude: roundNumber(ctx.returnLocation.latitude, 6),
        longitude: roundNumber(ctx.returnLocation.longitude, 6),
        ...(ctx.returnLocation.place ? { nome: ctx.returnLocation.place } : {}),
      },
      mapa: chartToDto(instantChart),
      profeccaoAnual: annualDto,
      profeccaoMensal: monthlyDto,
    };
  }

  return {
    ...baseFields(ctx),
    tipo: 'dia',
    periodo: period,
    profeccoes,
    eventos: events,
    transitosAtivos,
    detalhes: details,
  };
}
