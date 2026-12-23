import { readFileSync } from 'node:fs';
import { z } from 'zod';
import {
  DEFAULT_ORB_SETTINGS,
  type BirthInput,
  type NormalizedBirth,
  type OrbProfile,
  type OrbSettings,
} from './types.js';
import { parseLocalDateTime } from './time.js';

const birthSchema = z.object({
  nome: z.string().min(1).optional(),
  data: z.string(),
  hora: z.string(),
  fuso: z.string().min(1),
  latitude: z.number().finite(),
  longitude: z.number().finite(),
  local: z.string().min(1).optional(),
  utcOffsetMinutes: z.number().int().min(-14 * 60).max(14 * 60).optional(),
});

const orbProfileSchema = z
  .object({
    conjuncao: z.number().finite().min(0).max(30).optional(),
    oposicao: z.number().finite().min(0).max(30).optional(),
    trigono: z.number().finite().min(0).max(30).optional(),
    quadratura: z.number().finite().min(0).max(30).optional(),
    sextil: z.number().finite().min(0).max(30).optional(),
    bonusLuminar: z.number().finite().min(0).max(20).optional(),
  })
  .partial();

const orbConfigSchema = z
  .object({
    natal: orbProfileSchema.optional(),
    transito: orbProfileSchema.optional(),
  })
  .partial();

export function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join('.') || '(raiz)'}: ${issue.message}`)
    .join('; ');
}

export function parseBirthInput(data: unknown): BirthInput {
  const parsed = birthSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`Ficha de nascimento inválida: ${formatZodError(parsed.error)}`);
  }
  const value = parsed.data;
  if (value.latitude < -89.5 || value.latitude > 89.5) {
    throw new Error('Latitude fora do limite suportado para casas e ângulos (±89,5°).');
  }
  if (value.longitude < -180 || value.longitude > 180) {
    throw new Error('Longitude deve estar entre -180 e 180.');
  }
  return {
    name: value.nome,
    date: value.data,
    time: value.hora,
    timezone: value.fuso,
    latitude: value.latitude,
    longitude: value.longitude,
    place: value.local,
    utcOffsetMinutes: value.utcOffsetMinutes,
  };
}

export function normalizeBirth(input: BirthInput): NormalizedBirth {
  const parsed = parseLocalDateTime(input.date, input.time, input.timezone, input.utcOffsetMinutes);
  if (parsed.ms > Date.now()) {
    throw new Error('A data de nascimento não pode estar no futuro.');
  }
  return {
    name: input.name,
    instantMs: parsed.ms,
    date: parsed.date,
    time: parsed.time,
    timezone: input.timezone,
    utcOffsetMinutes: parsed.offsetMinutes,
    localIso: parsed.localIso,
    utcIso: parsed.utcIso,
    year: parsed.year,
    month: parsed.month,
    day: parsed.day,
    hour: parsed.hour,
    minute: parsed.minute,
    second: parsed.second,
    latitude: input.latitude,
    longitude: input.longitude,
    place: input.place,
  };
}

export function loadBirthFile(path: string): NormalizedBirth {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Não foi possível ler a ficha de nascimento "${path}": ${message}`);
  }
  return normalizeBirth(parseBirthInput(raw));
}

function mergeProfile(base: OrbProfile, override: z.infer<typeof orbProfileSchema> | undefined): OrbProfile {
  if (!override) return { ...base };
  return {
    conjunction: override.conjuncao ?? base.conjunction,
    opposition: override.oposicao ?? base.opposition,
    trine: override.trigono ?? base.trine,
    square: override.quadratura ?? base.square,
    sextile: override.sextil ?? base.sextile,
    luminaryBonus: override.bonusLuminar ?? base.luminaryBonus,
  };
}

export function applyOrbConfig(data: unknown): OrbSettings {
  const parsed = orbConfigSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error(`Configuração de orbes inválida: ${formatZodError(parsed.error)}`);
  }
  return {
    natal: mergeProfile(DEFAULT_ORB_SETTINGS.natal, parsed.data.natal),
    transit: mergeProfile(DEFAULT_ORB_SETTINGS.transit, parsed.data.transito),
  };
}

export function loadOrbConfigFile(path: string): OrbSettings {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Não foi possível ler a configuração de orbes "${path}": ${message}`);
  }
  return applyOrbConfig(raw);
}

export function orbProfileToDto(profile: OrbProfile): Record<string, number> {
  return {
    conjuncao: profile.conjunction,
    oposicao: profile.opposition,
    trigono: profile.trine,
    quadratura: profile.square,
    sextil: profile.sextile,
    bonusLuminar: profile.luminaryBonus,
  };
}

export function orbSettingsToDto(settings: OrbSettings): { natal: Record<string, number>; transito: Record<string, number> } {
  return {
    natal: orbProfileToDto(settings.natal),
    transito: orbProfileToDto(settings.transit),
  };
}
