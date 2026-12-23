import { resolve } from 'node:path';
import { loadBirthFile, loadOrbConfigFile } from '../src/config.js';
import { createProvider, type EphemerisProvider } from '../src/ephemeris.js';
import { DEFAULT_ORB_SETTINGS, type GeoLocation, type NormalizedBirth, type OrbSettings } from '../src/types.js';
import { createAstroContext, type AstroContext } from '../src/views.js';

export function exampleBirth(): NormalizedBirth {
  return loadBirthFile(resolve('examples/ficha-exemplo.json'));
}

export function exampleOrbs(): OrbSettings {
  return loadOrbConfigFile(resolve('examples/orbes-exemplo.json'));
}

export interface ExampleContextOptions {
  provider?: EphemerisProvider;
  readingTimezone?: string;
  returnLocation?: GeoLocation;
  generatedAt?: string;
  orbs?: OrbSettings;
}

export function exampleContext(options: ExampleContextOptions = {}): AstroContext {
  return createAstroContext({
    natal: exampleBirth(),
    provider: options.provider ?? createProvider(),
    orbSettings: options.orbs ?? exampleOrbs(),
    readingTimezone: options.readingTimezone,
    returnLocation: options.returnLocation,
    generatedAt: options.generatedAt ?? '2026-12-22T00:00:00.000Z',
  });
}

export const DEFAULT_ORBS = DEFAULT_ORB_SETTINGS;
