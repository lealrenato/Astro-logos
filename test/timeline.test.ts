import { beforeAll, describe, expect, it } from 'vitest';
import { houseOfLongitude } from '../src/houses.js';
import { solarYearInfoForAnniversaryYear } from '../src/profections.js';
import { DAY_MS } from '../src/time.js';
import { TimelineStore, type AstroContext } from '../src/views.js';
import {
  angularSeparation,
  aspectTargetOffsets,
  normalize180,
  orbForAspect,
} from '../src/zodiac.js';
import {
  ASPECT_DEFS,
  type ExactTransitEvent,
  type IngressEvent,
  type LunationEvent,
  type SolarYearInfo,
  type SolarYearTimeline,
  type StationEvent,
} from '../src/types.js';
import { exampleContext } from './helpers.js';

let ctx: AstroContext;
let info: SolarYearInfo;
let timeline: SolarYearTimeline;
let eventsByKind: {
  solarReturn: SolarYearTimeline['events'][number][];
  lunations: LunationEvent[];
  ingresses: IngressEvent[];
  stations: StationEvent[];
  exactTransits: ExactTransitEvent[];
};

beforeAll(() => {
  ctx = exampleContext();
  info = solarYearInfoForAnniversaryYear(
    ctx.natal,
    ctx.natalAscSignIndex,
    ctx.natalSunLongitude,
    2026,
    ctx.provider,
  );
  timeline = new TimelineStore(ctx).get(info);
  eventsByKind = {
    solarReturn: timeline.events.filter((e) => e.kind === 'solarReturn'),
    lunations: timeline.events.filter((e): e is LunationEvent => e.kind === 'lunation'),
    ingresses: timeline.events.filter((e): e is IngressEvent => e.kind === 'ingress'),
    stations: timeline.events.filter((e): e is StationEvent => e.kind === 'station'),
    exactTransits: timeline.events.filter((e): e is ExactTransitEvent => e.kind === 'exactTransit'),
  };
});

describe('linha do tempo do ano solar de 2026', () => {
  it('cobre exatamente o ano solar e inclui um único retorno solar no início', () => {
    expect(timeline.startMs).toBe(info.startMs);
    expect(timeline.endMs).toBe(info.endMs);
    expect(eventsByKind.solarReturn).toHaveLength(1);
    expect(eventsByKind.solarReturn[0].instantMs).toBe(info.startMs);
    expect(timeline.events[0].kind).toBe('solarReturn');
    for (const event of timeline.events) {
      expect(event.instantMs).toBeGreaterThanOrEqual(info.startMs);
      expect(event.instantMs).toBeLessThan(info.endMs);
      expect(Number.isInteger(event.instantMs)).toBe(true);
    }
  });

  it('os eventos estão ordenados cronologicamente', () => {
    for (let i = 1; i < timeline.events.length; i++) {
      expect(timeline.events[i].instantMs).toBeGreaterThanOrEqual(timeline.events[i - 1].instantMs);
    }
  });

  it('monta o mapa do retorno solar no local de retorno com o Sol na longitude natal', () => {
    const chart = timeline.solarReturnChart;
    expect(chart.bodies).toHaveLength(10);
    expect(chart.houses).toHaveLength(12);
    const sun = chart.bodies.find((b) => b.body === 'sun')!;
    expect(Math.abs(normalize180(sun.longitude - ctx.natalSunLongitude))).toBeLessThan(2e-4);
    const expectedAngles = ctx.provider.angles(
      info.startMs,
      ctx.natal.latitude,
      ctx.natal.longitude,
    );
    expect(chart.angles.asc.longitude).toBeCloseTo(expectedAngles.asc, 8);
    expect(chart.angles.mc.longitude).toBeCloseTo(expectedAngles.mc, 8);
    expect(chart.houses[0].sign).toBe(chart.angles.asc.sign);
    expect(chart.aspects.length).toBeGreaterThan(0);
  });

  it('calcula o mapa do retorno em local sobrescrito', () => {
    const rio = { latitude: -22.9068, longitude: -43.1729, place: 'Rio de Janeiro' };
    const rioCtx = exampleContext({ returnLocation: rio });
    const rioInfo = solarYearInfoForAnniversaryYear(
      rioCtx.natal,
      rioCtx.natalAscSignIndex,
      rioCtx.natalSunLongitude,
      2026,
      rioCtx.provider,
    );
    const rioTimeline = new TimelineStore(rioCtx).get(rioInfo);
    const expected = rioCtx.provider.angles(rioInfo.startMs, rio.latitude, rio.longitude);
    expect(rioTimeline.solarReturnChart.angles.asc.longitude).toBeCloseTo(expected.asc, 8);
    expect(rioTimeline.solarReturnChart.angles.mc.longitude).toBeCloseTo(expected.mc, 8);
    // O mapa natal permanece no local de nascimento.
    expect(rioCtx.natalChart.angles.asc.longitude).toBeCloseTo(
      ctx.natalChart.angles.asc.longitude,
      8,
    );
  });
});

describe('lunulações', () => {
  it('registra luas novas e cheias com elongação exata', () => {
    expect(eventsByKind.lunations.length).toBeGreaterThanOrEqual(24);
    expect(eventsByKind.lunations.length).toBeLessThanOrEqual(26);
    const newMoons = eventsByKind.lunations.filter((e) => e.phase === 'new');
    const fullMoons = eventsByKind.lunations.filter((e) => e.phase === 'full');
    expect(newMoons.length).toBeGreaterThanOrEqual(12);
    expect(fullMoons.length).toBeGreaterThanOrEqual(12);
    for (const event of eventsByKind.lunations) {
      const moonLon = ctx.provider.bodyLongitude('moon', event.instantMs);
      const sunLon = ctx.provider.bodyLongitude('sun', event.instantMs);
      const target = event.phase === 'new' ? 0 : 180;
      expect(Math.abs(normalize180(moonLon - sunLon - target))).toBeLessThan(2e-4);
      expect(event.position.longitude).toBeCloseTo(moonLon, 8);
      expect(event.natalHouse).toBe(
        houseOfLongitude(event.position.longitude, ctx.natalChart.angles.asc.longitude),
      );
      expect(event.moon.body).toBe('moon');
      expect(event.sun.body).toBe('sun');
      for (const aspect of event.natalAspects) {
        expect(aspect.orb).toBeLessThanOrEqual(
          orbForAspect(ctx.orbSettings.transit, aspect.aspect, true),
        );
      }
    }
  });

  it('não inclui a Lua como corpo transitante nos trânsitos', () => {
    for (const event of eventsByKind.exactTransits) {
      expect(event.transitingBody).not.toBe('moon');
    }
  });
});

describe('ingressos de signo', () => {
  it('cada ingresso está na fronteira do novo signo e coerente com a direção', () => {
    const signIds = [
      'aries',
      'taurus',
      'gemini',
      'cancer',
      'leo',
      'virgo',
      'libra',
      'scorpio',
      'sagittarius',
      'capricorn',
      'aquarius',
      'pisces',
    ];
    expect(eventsByKind.ingresses.length).toBeGreaterThan(30);
    for (const event of eventsByKind.ingresses) {
      const lon = ctx.provider.bodyLongitude(event.body, event.instantMs);
      expect(event.position.sign).toBe(event.toSign);
      const speed = ctx.provider.bodySpeed(event.body, event.instantMs);
      expect(event.retrograde).toBe(speed < 0);
      const toSignIndex = signIds.indexOf(event.toSign);
      const fromSignIndex = signIds.indexOf(event.fromSign);
      if (event.retrograde) {
        expect(toSignIndex).toBe((fromSignIndex + 11) % 12);
      } else {
        expect(toSignIndex).toBe((fromSignIndex + 1) % 12);
      }
      const boundary = event.retrograde ? fromSignIndex * 30 : toSignIndex * 30;
      expect(angularSeparation(lon, boundary % 360)).toBeLessThan(0.01);
      expect(event.natalHouse).toBe(
        houseOfLongitude(event.position.longitude, ctx.natalChart.angles.asc.longitude),
      );
    }
  });

  it('detecta ingressos retrógrados (planetas que retornam ao signo anterior)', () => {
    expect(eventsByKind.ingresses.some((e) => e.retrograde)).toBe(true);
  });
});

describe('estações', () => {
  it('cada estação tem velocidade praticamente nula e inverte de sinal', () => {
    expect(eventsByKind.stations.length).toBeGreaterThanOrEqual(12);
    for (const event of eventsByKind.stations) {
      expect(event.body).not.toBe('sun');
      expect(event.body).not.toBe('moon');
      const speedAt = ctx.provider.bodySpeed(event.body, event.instantMs);
      expect(Math.abs(speedAt)).toBeLessThan(0.02);
      const before = ctx.provider.bodySpeed(event.body, event.instantMs - DAY_MS);
      const after = ctx.provider.bodySpeed(event.body, event.instantMs + DAY_MS);
      if (event.stationType === 'retrograde') {
        expect(before).toBeGreaterThan(0);
        expect(after).toBeLessThan(0);
      } else {
        expect(before).toBeLessThan(0);
        expect(after).toBeGreaterThan(0);
      }
      expect(event.natalHouse).toBe(
        houseOfLongitude(event.position.longitude, ctx.natalChart.angles.asc.longitude),
      );
    }
  });
});

describe('trânsitos exatos', () => {
  it('cada acerto exato corresponde ao aspecto dentro de tolerância', () => {
    expect(eventsByKind.exactTransits.length).toBeGreaterThan(100);
    const natalLongitudes = new Map<string, number>(
      ctx.natalChart.bodies.map((b) => [b.body, b.longitude]),
    );
    natalLongitudes.set('asc', ctx.natalChart.angles.asc.longitude);
    natalLongitudes.set('mc', ctx.natalChart.angles.mc.longitude);

    for (const event of eventsByKind.exactTransits) {
      const targetLon = natalLongitudes.get(event.targetId);
      expect(targetLon).toBeDefined();
      const transitingLon = ctx.provider.bodyLongitude(event.transitingBody, event.instantMs);
      const expectedOffset = aspectTargetOffsets(event.aspect).find((offset) =>
        Math.abs(normalize180(transitingLon - targetLon! - offset)) < 2e-3,
      );
      expect(expectedOffset).toBe(event.targetOffset);
      expect(
        angularSeparation(event.transitingPosition.longitude, transitingLon),
      ).toBeLessThan(2e-3);
      expect(event.natalHouse).toBe(
        houseOfLongitude(event.transitingPosition.longitude, ctx.natalChart.angles.asc.longitude),
      );
      expect(event.retrograde).toBe(ctx.provider.bodySpeed(event.transitingBody, event.instantMs) < 0);
      expect(event.hitNumber).toBeGreaterThanOrEqual(1);
      expect(event.hitNumber).toBeLessThanOrEqual(event.hitCount);
      expect(event.windowKey).toBe(`${event.transitingBody}|${event.targetId}|${event.aspect}`);
      expect(ASPECT_DEFS[event.aspect].angle).toBeGreaterThanOrEqual(0);
    }
  });

  it('inclui alvos Ascendente e Meio do Céu', () => {
    const targets = new Set(eventsByKind.exactTransits.map((e) => e.targetId));
    expect(targets.has('asc')).toBe(true);
    expect(targets.has('mc')).toBe(true);
    expect(targets.has('sun')).toBe(true);
  });

  it('numera os acertos de cada grupo de forma sequencial e estável', () => {
    const groups = new Map<string, ExactTransitEvent[]>();
    for (const event of eventsByKind.exactTransits) {
      const key = `${event.transitingBody}|${event.targetId}|${event.aspect}|${event.targetOffset}`;
      const list = groups.get(key) ?? [];
      list.push(event);
      groups.set(key, list);
    }
    let hasMultiple = false;
    for (const list of groups.values()) {
      list.sort((a, b) => a.instantMs - b.instantMs);
      list.forEach((event, index) => {
        expect(event.hitNumber).toBe(index + 1);
        expect(event.hitCount).toBe(list.length);
      });
      if (list.length > 1) {
        hasMultiple = true;
        // Acertos múltiplos do mesmo grupo nunca são simultâneos.
        for (let i = 1; i < list.length; i++) {
          expect(list[i].instantMs - list[i - 1].instantMs).toBeGreaterThan(DAY_MS);
        }
      }
    }
    expect(hasMultiple).toBe(true);
  });

  it('não há acertos exatos duplicados', () => {
    const keys = eventsByKind.exactTransits.map(
      (e) => `${e.transitingBody}|${e.targetId}|${e.aspect}|${e.targetOffset}|${e.instantMs}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('o Sol encontra o Sol natal no retorno solar', () => {
    const sunSun = eventsByKind.exactTransits.find(
      (e) =>
        e.transitingBody === 'sun' &&
        e.targetId === 'sun' &&
        e.aspect === 'conjunction' &&
        e.instantMs === info.startMs,
    );
    expect(sunSun).toBeDefined();
  });
});

describe('trânsitos ativos (janelas de orbe)', () => {
  it('todas as janelas intersectam o ano e têm início anterior ao fim', () => {
    expect(timeline.activeTransits.length).toBeGreaterThan(100);
    for (const window of timeline.activeTransits) {
      expect(window.endMs).toBeGreaterThan(window.startMs);
      expect(window.startMs).toBeLessThan(timeline.endMs);
      expect(window.endMs).toBeGreaterThan(timeline.startMs);
      expect(window.startMs % 1000).toBe(0);
      expect(window.endMs % 1000).toBe(0);
      expect(window.key).toBe(`${window.transitingBody}|${window.targetId}|${window.aspect}`);
    }
  });

  it('as fronteiras e o interior são coerentes com o orbe configurado', () => {
    const targetLon = new Map<string, { longitude: number; isLuminary: boolean }>();
    for (const body of ctx.natalChart.bodies) {
      targetLon.set(body.body, {
        longitude: body.longitude,
        isLuminary: body.body === 'sun' || body.body === 'moon',
      });
    }
    targetLon.set('asc', { longitude: ctx.natalChart.angles.asc.longitude, isLuminary: false });
    targetLon.set('mc', { longitude: ctx.natalChart.angles.mc.longitude, isLuminary: false });

    for (const window of timeline.activeTransits) {
      const target = targetLon.get(window.targetId)!;
      const angle = ASPECT_DEFS[window.aspect].angle;
      const expectedOrb = orbForAspect(
        ctx.orbSettings.transit,
        window.aspect,
        window.transitingBody === 'sun' || target.isLuminary,
      );
      expect(window.orb).toBe(expectedOrb);
      const g = (t: number) => {
        const lon = ctx.provider.bodyLongitude(window.transitingBody, t);
        const sep = Math.abs(normalize180(lon - target.longitude));
        return Math.abs(sep - angle) - expectedOrb;
      };
      const mid = (window.startMs + window.endMs) / 2;
      expect(g(mid)).toBeLessThanOrEqual(1e-9);
      // Fora da janela (1 dia antes/depois) o aspecto já saiu do orbe,
      // exceto se a fronteira tiver atingido o limite de varredura.
      if (window.startMs > info.startMs - 7990 * DAY_MS) {
        expect(g(window.startMs - DAY_MS)).toBeGreaterThan(0);
      }
      if (window.endMs < info.endMs + 7990 * DAY_MS) {
        expect(g(window.endMs + DAY_MS)).toBeGreaterThan(0);
      }
      for (const hit of window.exactHitMs) {
        expect(hit).toBeGreaterThanOrEqual(window.startMs - 1500);
        expect(hit).toBeLessThanOrEqual(window.endMs + 1500);
        const lon = ctx.provider.bodyLongitude(window.transitingBody, hit);
        const sep = angularSeparation(lon, target.longitude);
        expect(Math.abs(sep - angle)).toBeLessThan(2e-3);
      }
    }
  });

  it('todo acerto exato do ano está associado à janela ativa correspondente', () => {
    for (const event of eventsByKind.exactTransits) {
      const matching = timeline.activeTransits.filter(
        (w) =>
          w.key === event.windowKey &&
          event.instantMs >= w.startMs - 1500 &&
          event.instantMs <= w.endMs + 1500,
      );
      expect(matching.length).toBeGreaterThanOrEqual(1);
      expect(matching.some((w) => w.exactHitMs.includes(event.instantMs))).toBe(true);
    }
  });

  it('acertos na janela incluem acertos fora do ano quando a janela extrapola o período', () => {
    const extended = timeline.activeTransits.filter(
      (w) => w.startMs < info.startMs - 1500 || w.endMs > info.endMs + 1500,
    );
    expect(extended.length).toBeGreaterThan(0);
    const hitsOutsideYear = extended.flatMap((w) =>
      w.exactHitMs.filter((ms) => ms < info.startMs || ms >= info.endMs),
    );
    expect(hitsOutsideYear.length).toBeGreaterThan(0);
    for (const ms of hitsOutsideYear) {
      expect(Number.isInteger(ms)).toBe(true);
    }
  });

  it('acertos de planetas lentos fora do ano são realmente exatos', () => {
    const targetLon = new Map<string, number>(
      ctx.natalChart.bodies.map((b) => [b.body, b.longitude]),
    );
    targetLon.set('asc', ctx.natalChart.angles.asc.longitude);
    targetLon.set('mc', ctx.natalChart.angles.mc.longitude);
    let checked = 0;
    for (const window of timeline.activeTransits) {
      for (const hit of window.exactHitMs) {
        if (hit >= info.startMs && hit < info.endMs) continue;
        const lon = ctx.provider.bodyLongitude(window.transitingBody, hit);
        const sep = angularSeparation(lon, targetLon.get(window.targetId)!);
        expect(Math.abs(sep - ASPECT_DEFS[window.aspect].angle)).toBeLessThan(2e-3);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
