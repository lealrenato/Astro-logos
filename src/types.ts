export const BODY_IDS = [
  'sun',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
] as const;

export type BodyId = (typeof BODY_IDS)[number];

/** Planetas usados como trânsitos no MVP (a Lua entra apenas em lunulações). */
export const TRANSITING_BODY_IDS: BodyId[] = [
  'sun',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
];

export const BODY_NAMES_PT: Record<BodyId, string> = {
  sun: 'Sol',
  moon: 'Lua',
  mercury: 'Mercúrio',
  venus: 'Vênus',
  mars: 'Marte',
  jupiter: 'Júpiter',
  saturn: 'Saturno',
  uranus: 'Urano',
  neptune: 'Netuno',
  pluto: 'Plutão',
};

export const SIGN_IDS = [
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
] as const;

export type SignId = (typeof SIGN_IDS)[number];

export const SIGN_NAMES_PT: Record<SignId, string> = {
  aries: 'Áries',
  taurus: 'Touro',
  gemini: 'Gêmeos',
  cancer: 'Câncer',
  leo: 'Leão',
  virgo: 'Virgem',
  libra: 'Libra',
  scorpio: 'Escorpião',
  sagittarius: 'Sagitário',
  capricorn: 'Capricórnio',
  aquarius: 'Aquário',
  pisces: 'Peixes',
};

/** Regência tradicional, usada nas profecções. */
export const TRADITIONAL_RULERS: Record<SignId, BodyId> = {
  aries: 'mars',
  taurus: 'venus',
  gemini: 'mercury',
  cancer: 'moon',
  leo: 'sun',
  virgo: 'mercury',
  libra: 'venus',
  scorpio: 'mars',
  sagittarius: 'jupiter',
  capricorn: 'saturn',
  aquarius: 'saturn',
  pisces: 'jupiter',
};

export const ASPECT_IDS = ['conjunction', 'sextile', 'square', 'trine', 'opposition'] as const;
export type AspectId = (typeof ASPECT_IDS)[number];

export const ASPECT_DEFS: Record<AspectId, { angle: number; label: string; configKey: string }> = {
  conjunction: { angle: 0, label: 'conjunção', configKey: 'conjuncao' },
  sextile: { angle: 60, label: 'sextil', configKey: 'sextil' },
  square: { angle: 90, label: 'quadratura', configKey: 'quadratura' },
  trine: { angle: 120, label: 'trígono', configKey: 'trigono' },
  opposition: { angle: 180, label: 'oposição', configKey: 'oposicao' },
};

/** Alvos natais usados nos trânsitos. */
export type NatalPointId = BodyId | 'asc' | 'mc';

export const NATAL_POINT_NAMES_PT: Record<NatalPointId, string> = {
  ...BODY_NAMES_PT,
  asc: 'Ascendente',
  mc: 'Meio do Céu',
};

export interface OrbProfile {
  conjunction: number;
  opposition: number;
  trine: number;
  square: number;
  sextile: number;
  luminaryBonus: number;
}

export interface OrbSettings {
  natal: OrbProfile;
  transit: OrbProfile;
}

export const DEFAULT_ORB_SETTINGS: OrbSettings = {
  natal: {
    conjunction: 8,
    opposition: 8,
    trine: 7,
    square: 7,
    sextile: 5,
    luminaryBonus: 2,
  },
  transit: {
    conjunction: 6,
    opposition: 6,
    trine: 5,
    square: 5,
    sextile: 3,
    luminaryBonus: 1,
  },
};

export interface Position {
  longitude: number;
  sign: SignId;
  signIndex: number;
  degreeInSign: number;
  degreeText: string;
  positionText: string;
}

export interface BodyPosition extends Position {
  body: BodyId;
  speed: number;
  retrograde: boolean;
  eclipticLatitude: number;
}

export type AngleId = 'asc' | 'mc' | 'dsc' | 'ic';

export interface AnglePosition extends Position {
  angle: AngleId;
}

export interface House {
  number: number;
  sign: SignId;
  signIndex: number;
  cusp: number;
}

export interface NatalAspect {
  bodyA: BodyId;
  bodyB: BodyId;
  aspect: AspectId;
  angle: number;
  orb: number;
  applying: 'applying' | 'separating' | 'exact' | 'stationary';
}

export interface ChartData {
  bodies: BodyPosition[];
  angles: Record<AngleId, AnglePosition>;
  houses: House[];
  /** Cúspides Placidus (casas 1 a 12); ausente em latitudes polares. */
  placidus?: number[];
  aspects: NatalAspect[];
}

export interface GeoLocation {
  latitude: number;
  longitude: number;
  place?: string;
}

export interface BirthInput {
  name?: string;
  date: string;
  time: string;
  timezone: string;
  latitude: number;
  longitude: number;
  place?: string;
  utcOffsetMinutes?: number;
}

export interface NormalizedBirth extends GeoLocation {
  name?: string;
  instantMs: number;
  date: string;
  time: string;
  timezone: string;
  utcOffsetMinutes: number;
  localIso: string;
  utcIso: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export interface NatalPoint {
  id: NatalPointId;
  name: string;
  kind: 'planet' | 'angle';
  longitude: number;
  speed?: number;
  isLuminary: boolean;
}

export interface PointAspect {
  targetId: NatalPointId;
  targetName: string;
  targetKind: 'planet' | 'angle';
  aspect: AspectId;
  orb: number;
}

export interface AnnualProfection {
  age: number;
  house: number;
  sign: SignId;
  signIndex: number;
  lord: BodyId;
  lordName: string;
  startMs: number;
  endMs: number;
}

export interface MonthlyProfection {
  index: number; // 0..11
  number: number; // 1..12
  house: number;
  sign: SignId;
  signIndex: number;
  lord: BodyId;
  lordName: string;
  startMs: number;
  endMs: number;
}

export interface SolarYearInfo {
  anniversaryYear: number;
  startMs: number;
  endMs: number;
  age: number;
  annualProfection: AnnualProfection;
  monthlyProfections: MonthlyProfection[];
}

export interface SolarReturnEvent {
  kind: 'solarReturn';
  instantMs: number;
  position: Position;
  natalHouse: number;
  age: number;
}

export interface LunationEvent {
  kind: 'lunation';
  instantMs: number;
  phase: 'new' | 'full';
  position: Position;
  moon: BodyPosition;
  sun: BodyPosition;
  natalHouse: number;
  natalAspects: PointAspect[];
}

export interface IngressEvent {
  kind: 'ingress';
  instantMs: number;
  body: BodyId;
  fromSign: SignId;
  toSign: SignId;
  position: Position;
  natalHouse: number;
  retrograde: boolean;
}

export interface StationEvent {
  kind: 'station';
  instantMs: number;
  body: BodyId;
  stationType: 'retrograde' | 'direct';
  position: Position;
  natalHouse: number;
}

export interface ExactTransitEvent {
  kind: 'exactTransit';
  instantMs: number;
  transitingBody: BodyId;
  targetId: NatalPointId;
  targetName: string;
  targetKind: 'planet' | 'angle';
  aspect: AspectId;
  targetOffset: number;
  transitingPosition: Position;
  natalHouse: number;
  retrograde: boolean;
  hitNumber: number;
  hitCount: number;
  windowKey: string;
}

export type AstroEvent =
  | SolarReturnEvent
  | LunationEvent
  | IngressEvent
  | StationEvent
  | ExactTransitEvent;

export interface ActiveTransit {
  key: string;
  transitingBody: BodyId;
  targetId: NatalPointId;
  targetName: string;
  targetKind: 'planet' | 'angle';
  aspect: AspectId;
  orb: number;
  startMs: number;
  endMs: number;
  exactHitMs: number[];
}

export interface SolarYearTimeline {
  anniversaryYear: number;
  startMs: number;
  endMs: number;
  natalSunLongitude: number;
  annualProfection: AnnualProfection;
  monthlyProfections: MonthlyProfection[];
  solarReturnChart: ChartData;
  events: AstroEvent[];
  activeTransits: ActiveTransit[];
}
