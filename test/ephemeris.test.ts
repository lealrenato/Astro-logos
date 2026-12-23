import { describe, expect, it } from 'vitest';
import {
  HorizonFromVector,
  MakeTime,
  Observer,
  RotateVector,
  Rotation_ECT_EQD,
  Rotation_EQD_HOR,
  Spherical,
  VectorFromSphere,
} from 'astronomy-engine';
import { AstronomyEngineProvider } from '../src/ephemeris.js';
import { angularSeparation, normalize180 } from '../src/zodiac.js';

const provider = new AstronomyEngineProvider();

/** Altitude e azimute geocêntricos (sem refração) de um ponto da eclíptica. */
function horizontalOfEclipticPoint(
  instantMs: number,
  eclipticLongitude: number,
  latitude: number,
  longitude: number,
): { altitude: number; azimuth: number } {
  const time = MakeTime(new Date(instantMs));
  const observer = new Observer(latitude, longitude, 0);
  const vector = VectorFromSphere(new Spherical(0, eclipticLongitude, 1), time);
  const eqd = RotateVector(Rotation_ECT_EQD(time), vector);
  const hor = RotateVector(Rotation_EQD_HOR(time, observer), eqd);
  const spherical = HorizonFromVector(hor, '');
  return { altitude: spherical.lat, azimuth: spherical.lon };
}

describe('AstronomyEngineProvider', () => {
  it('expõe nome e versão da efeméride', () => {
    expect(provider.name).toBe('astronomy-engine');
    expect(provider.version).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('calcula longitudes tropicais geocêntricas conhecidas', () => {
    const t = Date.parse('2026-12-22T12:00:00Z');
    // Solstício de dezembro: Sol entra em Capricórnio a 270°.
    expect(angularSeparation(provider.bodyLongitude('sun', t), 270.64)).toBeLessThan(0.05);
    expect(angularSeparation(provider.bodyLongitude('moon', t), 68.45)).toBeLessThan(0.05);
    // Lua e Sol em Capricórnio/Touro? Apenas consistência de faixa.
    for (const body of ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'] as const) {
      const lon = provider.bodyLongitude(body, t);
      expect(lon).toBeGreaterThanOrEqual(0);
      expect(lon).toBeLessThan(360);
    }
  });

  it('calcula velocidades coerentes com a variação de longitude', () => {
    const t = Date.parse('2026-12-22T12:00:00Z');
    const sunSpeed = provider.bodySpeed('sun', t);
    expect(sunSpeed).toBeGreaterThan(0.95);
    expect(sunSpeed).toBeLessThan(1.05);
    const moonSpeed = provider.bodySpeed('moon', t);
    expect(moonSpeed).toBeGreaterThan(11);
    expect(moonSpeed).toBeLessThan(15.5);

    const dt = 3_600_000;
    for (const body of ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'] as const) {
      const speed = provider.bodySpeed(body, t);
      const numeric = normalize180(provider.bodyLongitude(body, t + dt) - provider.bodyLongitude(body, t - dt)) / (2 / 24);
      expect(Math.abs(speed - numeric)).toBeLessThan(1e-3);
    }
  });

  it('marca retrogradação a partir da velocidade negativa', () => {
    const t = Date.parse('1990-05-15T17:30:00Z');
    const mercury = provider.bodyPosition('mercury', t);
    expect(mercury.speed).toBeLessThan(0);
    expect(mercury.retrograde).toBe(true);
    const sun = provider.bodyPosition('sun', t);
    expect(sun.retrograde).toBe(false);
  });
});

describe('Ascendente e Meio do Céu', () => {
  const cases: Array<[string, number, number]> = [
    ['1990-05-15T17:30:00Z', -23.5505, -46.6333],
    ['2026-05-15T10:34:03Z', -23.5505, -46.6333],
    ['2026-12-22T12:00:00Z', 51.5, -0.12],
    ['2026-12-22T12:00:00Z', 64.1, -21.9],
    ['2026-06-21T06:00:00Z', 10, 100],
    ['2026-01-01T00:00:00Z', -60, -60],
    ['2026-03-20T03:00:00Z', 0, 0],
  ];

  for (const [iso, lat, lon] of cases) {
    it(`Ascendente está no horizonte leste e MC no meridiano em ${iso} (${lat}, ${lon})`, () => {
      const instantMs = Date.parse(iso);
      const angles = provider.angles(instantMs, lat, lon);
      expect(angles.asc).toBeGreaterThanOrEqual(0);
      expect(angles.asc).toBeLessThan(360);
      expect(angles.mc).toBeGreaterThanOrEqual(0);
      expect(angles.mc).toBeLessThan(360);
      expect(angles.dsc).toBeCloseTo((angles.asc + 180) % 360, 10);
      expect(angles.ic).toBeCloseTo((angles.mc + 180) % 360, 10);

      const asc = horizontalOfEclipticPoint(instantMs, angles.asc, lat, lon);
      expect(Math.abs(asc.altitude)).toBeLessThan(1e-3);
      // O Ascendente nasce a leste: azimute entre 0° (norte) e 180° (sul).
      expect(asc.azimuth).toBeGreaterThan(0);
      expect(asc.azimuth).toBeLessThan(180);

      const dsc = horizontalOfEclipticPoint(instantMs, angles.dsc, lat, lon);
      expect(Math.abs(dsc.altitude)).toBeLessThan(1e-3);
      expect(dsc.azimuth).toBeGreaterThan(180);
      expect(dsc.azimuth).toBeLessThan(360);

      const mc = horizontalOfEclipticPoint(instantMs, angles.mc, lat, lon);
      // MC culmina no meridiano local (norte ou sul, conforme o hemisfério).
      const distanceToMeridian = Math.min(
        Math.abs(mc.azimuth),
        Math.abs(mc.azimuth - 180),
        Math.abs(mc.azimuth - 360),
      );
      expect(distanceToMeridian).toBeLessThan(0.01);
      expect(mc.altitude).toBeGreaterThan(0);
    });
  }

  it('rejeita latitudes extremas', () => {
    expect(() => provider.angles(Date.parse('2026-01-01T00:00:00Z'), 89.6, 0)).toThrow(/Latitude extrema/);
    expect(() => provider.angles(Date.parse('2026-01-01T00:00:00Z'), -90, 0)).toThrow(/Latitude extrema/);
  });
});
