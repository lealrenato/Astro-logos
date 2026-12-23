import type { EphemerisProvider } from './ephemeris.js';
import { findPointToNatalAspects, natalPointsFromChart } from './aspects.js';
import { buildChart, houseOfLongitude } from './houses.js';
import { bisectRoot, findRoots, findRootsFromSamples, type SampledFunction } from './root.js';
import { DAY_MS, roundToSecond } from './time.js';
import {
  ASPECT_DEFS,
  ASPECT_IDS,
  TRANSITING_BODY_IDS,
  type ActiveTransit,
  type AspectId,
  type AstroEvent,
  type BodyId,
  type ExactTransitEvent,
  type GeoLocation,
  type IngressEvent,
  type LunationEvent,
  type NatalPoint,
  type NormalizedBirth,
  type OrbSettings,
  type SolarYearInfo,
  type SolarYearTimeline,
  type StationEvent,
} from './types.js';
import {
  aspectTargetOffsets,
  bodyOrder,
  isLuminaryBody,
  makePosition,
  normalize180,
  normalize360,
  orbForAspect,
  signIdFromIndex,
  signIndexFromLongitude,
} from './zodiac.js';

export interface BuildTimelineParams {
  natal: NormalizedBirth;
  natalAscLongitude: number;
  natalPoints: NatalPoint[];
  natalSunLongitude: number;
  solarYear: SolarYearInfo;
  provider: EphemerisProvider;
  orbSettings: OrbSettings;
  returnLocation: GeoLocation;
}

interface BodySamples {
  times: number[];
  longitudes: number[];
}

const SAMPLE_STEP_MS = 0.25 * DAY_MS; // 6 horas
const PAD_MS = DAY_MS;

function buildBodySamples(
  provider: EphemerisProvider,
  body: BodyId,
  startMs: number,
  endMs: number,
): BodySamples {
  const from = startMs - PAD_MS;
  const to = endMs + PAD_MS;
  const times: number[] = [];
  const longitudes: number[] = [];
  for (let t = from; t <= to; t += SAMPLE_STEP_MS) {
    times.push(t);
    longitudes.push(provider.bodyLongitude(body, t));
  }
  return { times, longitudes };
}

function eventTypeOrder(event: AstroEvent): number {
  switch (event.kind) {
    case 'solarReturn':
      return 0;
    case 'lunation':
      return 1;
    case 'station':
      return 2;
    case 'ingress':
      return 3;
    case 'exactTransit':
      return 4;
  }
}

function buildLunations(
  provider: EphemerisProvider,
  natalPoints: NatalPoint[],
  orbSettings: OrbSettings,
  startMs: number,
  endMs: number,
  natalAscLongitude: number,
): LunationEvent[] {
  const events: LunationEvent[] = [];
  const phases: Array<{ phase: 'new' | 'full'; target: number }> = [
    { phase: 'new', target: 0 },
    { phase: 'full', target: 180 },
  ];
  for (const { phase, target } of phases) {
    const fn = (t: number) =>
      normalize180(provider.bodyLongitude('moon', t) - provider.bodyLongitude('sun', t) - target);
    const roots = findRoots(fn, startMs - 2 * DAY_MS, endMs + 2 * DAY_MS, 0.5 * DAY_MS, {
      maxResidual: 1e-4,
      tolMs: 100,
    });
    for (const root of roots) {
      const instantMs = roundToSecond(root);
      if (instantMs < startMs || instantMs >= endMs) continue;
      const moon = provider.bodyPosition('moon', instantMs);
      const sun = provider.bodyPosition('sun', instantMs);
      const position = makePosition(moon.longitude);
      events.push({
        kind: 'lunation',
        instantMs,
        phase,
        position,
        moon,
        sun,
        natalHouse: houseOfLongitude(position.longitude, natalAscLongitude),
        natalAspects: findPointToNatalAspects(position.longitude, natalPoints, orbSettings.transit, true),
      });
    }
  }
  return events;
}

function buildIngresses(
  provider: EphemerisProvider,
  samples: Map<BodyId, BodySamples>,
  startMs: number,
  endMs: number,
  natalAscLongitude: number,
): IngressEvent[] {
  const events: IngressEvent[] = [];
  for (const body of TRANSITING_BODY_IDS) {
    const bodySamples = samples.get(body);
    if (!bodySamples) continue;
    const { times, longitudes } = bodySamples;
    for (let i = 0; i < times.length - 1; i++) {
      const signA = signIndexFromLongitude(longitudes[i]);
      const signB = signIndexFromLongitude(longitudes[i + 1]);
      if (signA === signB) continue;

      let direction: 1 | -1;
      let boundary: number;
      if (signB === (signA + 1) % 12) {
        direction = 1;
        boundary = signB * 30;
      } else if (signA === (signB + 1) % 12) {
        direction = -1;
        boundary = signA * 30;
      } else {
        continue;
      }

      const fn = (t: number) => normalize180(provider.bodyLongitude(body, t) - boundary);
      const fa = fn(times[i]);
      const fb = fn(times[i + 1]);
      let root: number;
      if (fa === 0) root = times[i];
      else if (fb === 0) root = times[i + 1];
      else if (fa * fb < 0) root = bisectRoot(fn, times[i], times[i + 1], fa, fb, 100);
      else continue;
      if (Math.abs(fn(root)) > 1e-4) continue;

      const instantMs = roundToSecond(root);
      if (instantMs < startMs || instantMs >= endMs) continue;

      // Um segundo após a fronteira já estamos no novo signo, nos dois sentidos.
      const position = makePosition(provider.bodyLongitude(body, instantMs + 1000));
      events.push({
        kind: 'ingress',
        instantMs,
        body,
        fromSign: signIdFromIndex(signA),
        toSign: signIdFromIndex(signB),
        position,
        natalHouse: houseOfLongitude(position.longitude, natalAscLongitude),
        retrograde: direction < 0,
      });
    }
  }
  return events;
}

function buildStations(
  provider: EphemerisProvider,
  startMs: number,
  endMs: number,
  natalAscLongitude: number,
): StationEvent[] {
  const events: StationEvent[] = [];
  for (const body of TRANSITING_BODY_IDS) {
    if (body === 'sun') continue;
    const speedFn = (t: number) => provider.bodySpeed(body, t);
    const roots = findRoots(speedFn, startMs - DAY_MS, endMs + DAY_MS, 0.5 * DAY_MS, {
      maxResidual: 0.01,
      tolMs: 100,
    });
    for (const root of roots) {
      const instantMs = roundToSecond(root);
      if (instantMs < startMs || instantMs >= endMs) continue;
      const before = speedFn(instantMs - DAY_MS);
      const after = speedFn(instantMs + DAY_MS);
      let stationType: 'retrograde' | 'direct';
      if (before > 0 && after < 0) stationType = 'retrograde';
      else if (before < 0 && after > 0) stationType = 'direct';
      else continue;
      const position = makePosition(provider.bodyLongitude(body, instantMs));
      events.push({
        kind: 'station',
        instantMs,
        body,
        stationType,
        position,
        natalHouse: houseOfLongitude(position.longitude, natalAscLongitude),
      });
    }
  }
  return events;
}

function buildExactTransits(
  provider: EphemerisProvider,
  samples: Map<BodyId, BodySamples>,
  natalPoints: NatalPoint[],
  startMs: number,
  endMs: number,
  natalAscLongitude: number,
): ExactTransitEvent[] {
  const raw: Array<Omit<ExactTransitEvent, 'hitNumber' | 'hitCount'> & { groupKey: string }> = [];

  for (const body of TRANSITING_BODY_IDS) {
    const bodySamples = samples.get(body);
    if (!bodySamples) continue;
    const { times, longitudes } = bodySamples;

    for (const target of natalPoints) {
      for (const aspect of ASPECT_IDS) {
        for (const offset of aspectTargetOffsets(aspect)) {
          const sampled: SampledFunction[] = times.map((t, i) => ({
            t,
            value: normalize180(longitudes[i] - target.longitude - offset),
          }));
          const fn = (t: number) =>
            normalize180(provider.bodyLongitude(body, t) - target.longitude - offset);
          const roots = findRootsFromSamples(sampled, fn, { maxResidual: 1e-4, tolMs: 100 });

          for (const root of roots) {
            const instantMs = roundToSecond(root);
            if (instantMs < startMs || instantMs >= endMs) continue;
            const position = makePosition(provider.bodyLongitude(body, instantMs));
            const groupKey = `${body}|${target.id}|${aspect}|${offset}`;
            raw.push({
              kind: 'exactTransit',
              instantMs,
              transitingBody: body,
              targetId: target.id,
              targetName: target.name,
              targetKind: target.kind,
              aspect,
              targetOffset: offset,
              transitingPosition: position,
              natalHouse: houseOfLongitude(position.longitude, natalAscLongitude),
              retrograde: provider.bodySpeed(body, instantMs) < 0,
              windowKey: `${body}|${target.id}|${aspect}`,
              groupKey,
            });
          }
        }
      }
    }
  }

  // Deduplica por grupo + instante (proteção contra raízes repetidas em amostras exatas).
  raw.sort((a, b) => a.instantMs - b.instantMs);
  const unique: typeof raw = [];
  for (const item of raw) {
    const previous = unique[unique.length - 1];
    if (previous && previous.groupKey === item.groupKey && previous.instantMs === item.instantMs) continue;
    unique.push(item);
  }

  const groups = new Map<string, typeof unique>();
  for (const item of unique) {
    const list = groups.get(item.groupKey) ?? [];
    list.push(item);
    groups.set(item.groupKey, list);
  }
  const events: ExactTransitEvent[] = [];
  for (const list of groups.values()) {
    list.sort((a, b) => a.instantMs - b.instantMs);
    list.forEach((item, index) => {
      const { groupKey: _groupKey, ...rest } = item;
      events.push({ ...rest, hitNumber: index + 1, hitCount: list.length });
    });
  }
  return events;
}

function findOrbBoundary(
  tInside: number,
  direction: 1 | -1,
  g: (t: number) => number,
  maxDays = 8000,
): number {
  let lastInside = tInside;
  let elapsedDays = 0;
  let stepDays = 0.5;
  while (elapsedDays < maxDays) {
    const advance = Math.min(stepDays, maxDays - elapsedDays);
    const probe = tInside + direction * (elapsedDays + advance) * DAY_MS;
    if (g(probe) > 0) {
      const gIn = g(lastInside);
      const gOut = g(probe);
      if (gIn > 0) return lastInside;
      return bisectRoot(g, lastInside, probe, gIn, gOut, 1000);
    }
    lastInside = probe;
    elapsedDays += advance;
    // Passo limitado a 4 dias para não saltar saídas breves do orbe perto de estações.
    stepDays = Math.min(stepDays * 2, 4);
  }
  return tInside + direction * maxDays * DAY_MS;
}

/**
 * Acertos exatos de um corpo a um ponto natal dentro de uma janela arbitrária
 * (usada para completar acertos de janelas ativas que extrapolam o ano solar).
 * Amostragem de 2 dias é segura para Mercúrio a Plutão (sem a Lua).
 */
function findExactHitsInRange(
  provider: EphemerisProvider,
  body: BodyId,
  targetLongitude: number,
  aspect: AspectId,
  fromMs: number,
  toMs: number,
): number[] {
  if (toMs <= fromMs) return [];
  const stepMs = 2 * DAY_MS;
  const times: number[] = [];
  for (let t = fromMs; t < toMs; t += stepMs) times.push(t);
  times.push(toMs);
  const longitudes = times.map((t) => provider.bodyLongitude(body, t));
  const hits: number[] = [];
  for (const offset of aspectTargetOffsets(aspect)) {
    const sampled: SampledFunction[] = times.map((t, i) => ({
      t,
      value: normalize180(longitudes[i] - targetLongitude - offset),
    }));
    const fn = (t: number) =>
      normalize180(provider.bodyLongitude(body, t) - targetLongitude - offset);
    for (const root of findRootsFromSamples(sampled, fn, { maxResidual: 1e-4, tolMs: 1000 })) {
      const rounded = roundToSecond(root);
      if (rounded >= fromMs && rounded <= toMs) hits.push(rounded);
    }
  }
  hits.sort((a, b) => a - b);
  const deduped: number[] = [];
  for (const hit of hits) {
    if (deduped.length === 0 || hit - deduped[deduped.length - 1] > 2000) deduped.push(hit);
  }
  return deduped;
}

function buildActiveTransits(
  provider: EphemerisProvider,
  samples: Map<BodyId, BodySamples>,
  natalPoints: NatalPoint[],
  orbSettings: OrbSettings,
  startMs: number,
  endMs: number,
  exactTransits: ExactTransitEvent[],
): ActiveTransit[] {
  const windows: ActiveTransit[] = [];

  for (const body of TRANSITING_BODY_IDS) {
    const bodySamples = samples.get(body);
    if (!bodySamples) continue;
    const { times, longitudes } = bodySamples;

    for (const target of natalPoints) {
      for (const aspect of ASPECT_IDS) {
        const angle = ASPECT_DEFS[aspect].angle;
        const orb = orbForAspect(
          orbSettings.transit,
          aspect,
          isLuminaryBody(body) || target.isLuminary,
        );
        const key = `${body}|${target.id}|${aspect}`;
        const g = (t: number) => {
          const sep = Math.abs(normalize180(provider.bodyLongitude(body, t) - target.longitude));
          return Math.abs(sep - angle) - orb;
        };
        const inside: boolean[] = longitudes.map((lon) => {
          const sep = Math.abs(normalize180(lon - target.longitude));
          return Math.abs(sep - angle) - orb <= 0;
        });

        let i = 0;
        while (i < inside.length) {
          if (!inside[i]) {
            i++;
            continue;
          }
          let j = i;
          while (j + 1 < inside.length && inside[j + 1]) j++;

          let left: number;
          if (i === 0) {
            left = findOrbBoundary(times[i], -1, g);
          } else {
            const tOut = times[i - 1];
            const tIn = times[i];
            const gOut = g(tOut);
            const gIn = g(tIn);
            if (gOut > 0 && gIn <= 0) left = bisectRoot(g, tOut, tIn, gOut, gIn, 1000);
            else if (gIn > 0) left = findOrbBoundary(tIn, -1, g);
            else left = findOrbBoundary(tIn, -1, g);
          }

          let right: number;
          if (j === inside.length - 1) {
            right = findOrbBoundary(times[j], 1, g);
          } else {
            const tIn = times[j];
            const tOut = times[j + 1];
            const gIn = g(tIn);
            const gOut = g(tOut);
            if (gIn <= 0 && gOut > 0) right = bisectRoot(g, tIn, tOut, gIn, gOut, 1000);
            else if (gOut <= 0) right = findOrbBoundary(tIn, 1, g);
            else right = findOrbBoundary(tIn, 1, g);
          }

          const windowStart = roundToSecond(left);
          const windowEnd = roundToSecond(right);
          if (windowEnd > startMs && windowStart < endMs && windowEnd > windowStart) {
            windows.push({
              key,
              transitingBody: body,
              targetId: target.id,
              targetName: target.name,
              targetKind: target.kind,
              aspect,
              orb,
              startMs: windowStart,
              endMs: windowEnd,
              exactHitMs: [],
            });
          }
          i = j + 1;
        }
      }
    }
  }

  // Associa acertos exatos às janelas ativas correspondentes.
  // Janelas que extrapolam o ano solar têm os acertos completados por varredura própria.
  const targetById = new Map(natalPoints.map((p) => [p.id, p]));
  const fullWindowCache = new Map<string, number[]>();
  for (const window of windows) {
    const hits = exactTransits
      .filter(
        (event) =>
          event.windowKey === window.key &&
          event.instantMs >= window.startMs - 1500 &&
          event.instantMs <= window.endMs + 1500,
      )
      .map((event) => event.instantMs);
    if (window.startMs < startMs - 1500 || window.endMs > endMs + 1500) {
      const target = targetById.get(window.targetId);
      if (target) {
        const cacheKey = `${window.key}|${window.startMs}|${window.endMs}`;
        let fullHits = fullWindowCache.get(cacheKey);
        if (!fullHits) {
          fullHits = findExactHitsInRange(
            provider,
            window.transitingBody,
            target.longitude,
            window.aspect,
            window.startMs,
            window.endMs,
          );
          fullWindowCache.set(cacheKey, fullHits);
        }
        // Acertos dentro do ano já vêm dos eventos exatos da linha do tempo
        // (amostragem de 6 h); a varredura só acrescenta os que caem fora do ano.
        hits.push(...fullHits.filter((ms) => ms < startMs || ms >= endMs));
      }
    }
    hits.sort((a, b) => a - b);
    const dedupedHits: number[] = [];
    for (const hit of hits) {
      if (dedupedHits.length === 0 || hit - dedupedHits[dedupedHits.length - 1] > 2000) {
        dedupedHits.push(hit);
      }
    }
    window.exactHitMs = dedupedHits;
  }

  const targetOrder = new Map(natalPoints.map((p, index) => [p.id, index]));
  windows.sort((a, b) => {
    if (a.startMs !== b.startMs) return a.startMs - b.startMs;
    if (a.transitingBody !== b.transitingBody) return bodyOrder(a.transitingBody) - bodyOrder(b.transitingBody);
    const ta = targetOrder.get(a.targetId) ?? 99;
    const tb = targetOrder.get(b.targetId) ?? 99;
    if (ta !== tb) return ta - tb;
    return ASPECT_IDS.indexOf(a.aspect) - ASPECT_IDS.indexOf(b.aspect);
  });
  return windows;
}

export function buildSolarYearTimeline(params: BuildTimelineParams): SolarYearTimeline {
  const { natal, natalAscLongitude, natalPoints, natalSunLongitude, solarYear, provider, orbSettings, returnLocation } =
    params;
  const { startMs, endMs, anniversaryYear, age, annualProfection, monthlyProfections } = solarYear;

  const solarReturnChart = buildChart(startMs, returnLocation, provider, orbSettings);

  const sunAtReturn = provider.bodyPosition('sun', startMs);
  const solarReturnPosition = makePosition(sunAtReturn.longitude);
  const events: AstroEvent[] = [
    {
      kind: 'solarReturn',
      instantMs: startMs,
      position: solarReturnPosition,
      natalHouse: houseOfLongitude(solarReturnPosition.longitude, natalAscLongitude),
      age,
    },
  ];

  const samples = new Map<BodyId, BodySamples>();
  for (const body of TRANSITING_BODY_IDS) {
    samples.set(body, buildBodySamples(provider, body, startMs, endMs));
  }

  events.push(...buildLunations(provider, natalPoints, orbSettings, startMs, endMs, natalAscLongitude));
  events.push(...buildIngresses(provider, samples, startMs, endMs, natalAscLongitude));
  events.push(...buildStations(provider, startMs, endMs, natalAscLongitude));
  const exactTransits = buildExactTransits(
    provider,
    samples,
    natalPoints,
    startMs,
    endMs,
    natalAscLongitude,
  );
  events.push(...exactTransits);

  events.sort((a, b) => {
    if (a.instantMs !== b.instantMs) return a.instantMs - b.instantMs;
    const typeDiff = eventTypeOrder(a) - eventTypeOrder(b);
    if (typeDiff !== 0) return typeDiff;
    return 0;
  });

  const activeTransits = buildActiveTransits(
    provider,
    samples,
    natalPoints,
    orbSettings,
    startMs,
    endMs,
    exactTransits,
  );

  return {
    anniversaryYear,
    startMs,
    endMs,
    natalSunLongitude,
    annualProfection,
    monthlyProfections,
    solarReturnChart,
    events,
    activeTransits,
  };
}

/** Constrói a linha do tempo a partir do gráfico natal já calculado. */
export function buildTimelineForNatalChart(params: {
  natal: NormalizedBirth;
  natalChart: ReturnType<typeof buildChart>;
  natalSunLongitude: number;
  solarYear: SolarYearInfo;
  provider: EphemerisProvider;
  orbSettings: OrbSettings;
  returnLocation: GeoLocation;
}): SolarYearTimeline {
  const natalPoints = natalPointsFromChart(params.natalChart);
  return buildSolarYearTimeline({
    natal: params.natal,
    natalAscLongitude: params.natalChart.angles.asc.longitude,
    natalPoints,
    natalSunLongitude: params.natalSunLongitude,
    solarYear: params.solarYear,
    provider: params.provider,
    orbSettings: params.orbSettings,
    returnLocation: params.returnLocation,
  });
}

export { normalize360 };
