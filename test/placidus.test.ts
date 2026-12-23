import { describe, expect, it } from 'vitest';
import { houseFromCusps, placidusCusps } from '../src/houses.js';
import { buildNatalDocument } from '../src/views.js';
import { exampleContext } from './helpers.js';

const RAD = Math.PI / 180;
const OBLIQUIDADE = 23.44;
const norm = (graus: number) => ((graus % 360) + 360) % 360;

describe('casas Placidus', () => {
  // Ficha de exemplo (São Paulo).
  const ctx = exampleContext();
  const { angulos } = buildNatalDocument(ctx).mapaNatal;
  const latitude = -23.5505;
  const asc = angulos.ascendente.longitude;
  const mc = angulos.meioDoCeu.longitude;
  const cusps = placidusCusps(asc, mc, OBLIQUIDADE, latitude)!;

  it('divide os semiarcos em três partes, como define Placidus', () => {
    const ascensaoReta = (lon: number) =>
      Math.atan2(Math.sin(lon * RAD) * Math.cos(OBLIQUIDADE * RAD), Math.cos(lon * RAD)) / RAD;
    const semiarcoDiurno = (lon: number) => {
      const declinacao = Math.asin(Math.sin(lon * RAD) * Math.sin(OBLIQUIDADE * RAD));
      return 90 + Math.asin(Math.tan(latitude * RAD) * Math.tan(declinacao)) / RAD;
    };
    const ramc = ascensaoReta(mc);
    // [casa, ascensão reta esperada em função do semiarco diurno do próprio ponto]
    const regras: Array<[number, (sa: number) => number]> = [
      [11, (sa) => ramc + sa / 3],
      [12, (sa) => ramc + (2 * sa) / 3],
      [2, (sa) => ramc + 180 - (2 * (180 - sa)) / 3],
      [3, (sa) => ramc + 180 - (180 - sa) / 3],
    ];
    for (const [casa, esperada] of regras) {
      const lon = cusps[casa - 1];
      const erro = norm(ascensaoReta(lon) - esperada(semiarcoDiurno(lon)) + 180) - 180;
      expect(Math.abs(erro), `casa ${casa}`).toBeLessThan(0.01);
    }
    expect(norm(cusps[4] - cusps[10])).toBeCloseTo(180, 6);
    expect(norm(cusps[5] - cusps[11])).toBeCloseTo(180, 6);
  });

  it('conta na casa seguinte o planeta dentro do orbe da cúspide', () => {
    expect(houseFromCusps(norm(cusps[0] - 7), cusps)).toBe(1); // 7° antes do Ascendente
    expect(houseFromCusps(norm(cusps[5] - 4), cusps)).toBe(6); // 4° antes da casa 6
    expect(houseFromCusps(norm(cusps[6] - 20), cusps)).toBe(6); // longe da cúspide 7
  });

  it('não é calculado nos círculos polares', () => {
    expect(placidusCusps(0, 270, OBLIQUIDADE, 70)).toBeUndefined();
  });
});
