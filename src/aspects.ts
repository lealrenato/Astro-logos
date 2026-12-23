import {
  ASPECT_DEFS,
  ASPECT_IDS,
  BODY_IDS,
  NATAL_POINT_NAMES_PT,
  type AspectId,
  type BodyId,
  type BodyPosition,
  type ChartData,
  type NatalAspect,
  type NatalPoint,
  type NatalPointId,
  type OrbProfile,
  type PointAspect,
} from './types.js';
import {
  angularSeparation,
  aspectTargetOffsets,
  bodyOrder,
  isLuminaryBody,
  normalize180,
  orbForAspect,
} from './zodiac.js';

export interface AspectPoint {
  id: string;
  longitude: number;
  speed?: number;
  isLuminary: boolean;
}

export type ApplyingState = 'applying' | 'separating' | 'exact' | 'stationary';

export function applyingStateFor(
  longitudeA: number,
  speedA: number | undefined,
  longitudeB: number,
  speedB: number | undefined,
  aspect: AspectId,
): ApplyingState | undefined {
  if (speedA === undefined || speedB === undefined) return undefined;
  const angle = ASPECT_DEFS[aspect].angle;
  const diff = normalize180(longitudeA - longitudeB);
  const targets = aspect === 'conjunction' ? [0] : aspect === 'opposition' ? [180, -180] : [angle, -angle];
  let target = targets[0];
  let best = Number.POSITIVE_INFINITY;
  for (const candidate of targets) {
    const distance = Math.abs(normalize180(diff - candidate));
    if (distance < best) {
      best = distance;
      target = candidate;
    }
  }
  const delta = normalize180(diff - target);
  const rate = speedA - speedB;
  if (Math.abs(rate) < 1e-6) return 'stationary';
  if (Math.abs(delta) < 0.01) return 'exact';
  return delta * rate < 0 ? 'applying' : 'separating';
}

export function findAspectBetween(
  a: AspectPoint,
  b: AspectPoint,
  profile: OrbProfile,
): { aspect: AspectId; angle: number; orb: number; applying: ApplyingState | undefined } | null {
  const separation = angularSeparation(a.longitude, b.longitude);
  const hasLuminary = a.isLuminary || b.isLuminary;
  for (const aspect of ASPECT_IDS) {
    const angle = ASPECT_DEFS[aspect].angle;
    const orb = Math.abs(separation - angle);
    if (orb <= orbForAspect(profile, aspect, hasLuminary)) {
      return {
        aspect,
        angle,
        orb,
        applying: applyingStateFor(a.longitude, a.speed, b.longitude, b.speed, aspect),
      };
    }
  }
  return null;
}

export function findNatalAspects(bodies: BodyPosition[], profile: OrbProfile): NatalAspect[] {
  const points: AspectPoint[] = bodies.map((b) => ({
    id: b.body,
    longitude: b.longitude,
    speed: b.speed,
    isLuminary: isLuminaryBody(b.body),
  }));
  const aspects: NatalAspect[] = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const found = findAspectBetween(points[i], points[j], profile);
      if (!found || !found.applying) continue;
      aspects.push({
        bodyA: points[i].id as BodyId,
        bodyB: points[j].id as BodyId,
        aspect: found.aspect,
        angle: found.angle,
        orb: found.orb,
        applying: found.applying,
      });
    }
  }
  aspects.sort((a, b) => {
    if (a.orb !== b.orb) return a.orb - b.orb;
    const orderA = bodyOrder(a.bodyA) * 100 + bodyOrder(a.bodyB);
    const orderB = bodyOrder(b.bodyA) * 100 + bodyOrder(b.bodyB);
    return orderA - orderB;
  });
  return aspects;
}

export function natalPointsFromChart(chart: ChartData): NatalPoint[] {
  const points: NatalPoint[] = chart.bodies.map((body) => ({
    id: body.body,
    name: NATAL_POINT_NAMES_PT[body.body],
    kind: 'planet',
    longitude: body.longitude,
    speed: body.speed,
    isLuminary: isLuminaryBody(body.body),
  }));
  points.push({
    id: 'asc',
    name: NATAL_POINT_NAMES_PT.asc,
    kind: 'angle',
    longitude: chart.angles.asc.longitude,
    isLuminary: false,
  });
  points.push({
    id: 'mc',
    name: NATAL_POINT_NAMES_PT.mc,
    kind: 'angle',
    longitude: chart.angles.mc.longitude,
    isLuminary: false,
  });
  return points;
}

export function findPointToNatalAspects(
  pointLongitude: number,
  natalPoints: NatalPoint[],
  profile: OrbProfile,
  pointIsLuminary = true,
): PointAspect[] {
  const results: Array<PointAspect & { _targetOrder: number; _aspectOrder: number }> = [];
  natalPoints.forEach((target, targetOrder) => {
    const separation = angularSeparation(pointLongitude, target.longitude);
    ASPECT_IDS.forEach((aspect, aspectOrder) => {
      const angle = ASPECT_DEFS[aspect].angle;
      const orb = Math.abs(separation - angle);
      const allowed = orbForAspect(profile, aspect, pointIsLuminary || target.isLuminary);
      if (orb <= allowed) {
        results.push({
          targetId: target.id,
          targetName: target.name,
          targetKind: target.kind,
          aspect,
          orb,
          _targetOrder: targetOrder,
          _aspectOrder: aspectOrder,
        });
      }
    });
  });
  results.sort((a, b) => {
    if (a.orb !== b.orb) return a.orb - b.orb;
    if (a._targetOrder !== b._targetOrder) return a._targetOrder - b._targetOrder;
    return a._aspectOrder - b._aspectOrder;
  });
  return results.map(({ _targetOrder, _aspectOrder, ...rest }) => rest);
}

export function natalPointName(id: NatalPointId): string {
  return NATAL_POINT_NAMES_PT[id];
}

export { aspectTargetOffsets, BODY_IDS };
