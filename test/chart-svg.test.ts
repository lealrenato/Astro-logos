import { describe, expect, it } from 'vitest';
import {
  CHART_SVG_HEIGHT,
  CHART_SVG_WIDTH,
  chartHighlights,
  layoutPlanets,
  renderChartSvg,
} from '../web/src/chart-svg';
import type { AspectDto, BodyDto, ChartDto } from '../web/src/types';
import { makeChart } from './web-fixtures';

function makeBody(base: BodyDto, corpo: string, longitude: number, patch: Partial<BodyDto> = {}): BodyDto {
  return {
    ...base,
    corpo,
    longitude,
    ...patch,
  };
}

function makeClusterChart(): ChartDto {
  const base = makeChart();
  const template = base.corpos[0];
  return {
    ...base,
    corpos: [
      makeBody(template, 'Urano', 280),
      makeBody(template, 'Netuno', 284),
      makeBody(template, 'Saturno', 290),
      makeBody(template, 'Lua', 295),
    ],
    aspectos: [],
  };
}

describe('SVG da roda zodiacal', () => {
  it('gera o mapa completo com cabeçalho, signos, casas, planetas, ângulos e aspectos', () => {
    const chart = makeChart();
    const svg = renderChartSvg(chart, {
      title: 'Mapa natal — Pessoa & <Exemplo>',
      subtitle: '15/05/1990 às 14:30 — São Paulo, SP · America/Sao_Paulo',
      summary: chartHighlights(chart),
    });

    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).toContain(`viewBox="0 0 ${CHART_SVG_WIDTH} ${CHART_SVG_HEIGHT}"`);
    expect(svg).toContain('role="img"');
    expect(svg).toContain('Mapa natal — Pessoa &amp; &lt;Exemplo&gt;');
    expect(svg).not.toContain('<Exemplo>');
    expect(svg).toContain('Sol em Touro · Lua em Sagitário · Ascendente em Virgem');

    // Signos e casas
    expect(svg).toContain('♈');
    expect(svg).toContain('♓');
    for (let house = 1; house <= 12; house++) {
      expect(svg).toContain(`data-house="${house}"`);
    }
    expect(svg).toContain('<title>Casa 1 em Virgem</title>');

    // Planetas, graus, casas e retrogradação
    expect(svg).toContain('data-body="Sol"');
    expect(svg).toContain('data-body="Mercúrio"');
    expect(svg).toContain('data-retrograde="true"');
    expect(svg).toContain('<title>Sol em 24° de Touro, casa 9, direto</title>');
    expect(svg).toContain('<title>Mercúrio em 2° de Touro, casa 9, retrógrado</title>');
    expect(svg).toContain('>R</text>');

    // Ângulos
    for (const angle of ['ASC', 'DSC', 'MC', 'FC']) {
      expect(svg).toContain(`data-angle="${angle}"`);
    }

    // Aspectos e legenda
    expect(svg).toContain('data-aspect="trígono"');
    expect(svg).toContain('stroke="#2f7d5b"');
    expect(svg).toContain('Sol em trígono Lua (orbe 1,75°)');
    expect(svg).toContain('Aspectos');
    expect(svg).toContain('Casas Whole Sign · zodíaco tropical · gerado localmente por Astrologos');
  });

  it('desenha a roda dupla com o natal por dentro e o período por fora', () => {
    const natal = makeChart();
    const svg = renderChartSvg(natal, { title: 'Roda dupla', outer: makeClusterChart() });
    expect(svg.match(/class="planet"/g)).toHaveLength(natal.corpos.length);
    expect(svg.match(/class="period-planet"/g)).toHaveLength(4);
    expect(svg).toContain('Urano do período em');
  });

  it('distribui planetas agrupados sem sobreposição e preserva a posição real', () => {
    const chart = makeClusterChart();
    const placements = layoutPlanets(chart);

    expect(placements).toHaveLength(4);
    const displayOffsets = placements.map((item) => item.displayOffset).sort((a, b) => a - b);
    for (let i = 0; i < displayOffsets.length - 1; i++) {
      expect(displayOffsets[i + 1] - displayOffsets[i]).toBeGreaterThanOrEqual(12.99);
    }
    const wrapGap = displayOffsets[0] + 360 - displayOffsets[displayOffsets.length - 1];
    expect(wrapGap).toBeGreaterThanOrEqual(12.99);

    for (const placement of placements) {
      expect(placement.trueAngle).toBeCloseTo(180 + placement.offset, 6);
      expect(placement.displayOffset).toBeCloseTo((placement.displayAngle - 180 + 360) % 360, 6);
    }

    const svg = renderChartSvg(chart, { title: 'Mapa agrupado' });
    expect(svg.match(/class="planet"/g)).toHaveLength(4);
    expect(svg.match(/data-true-longitude=/g)).toHaveLength(4);
  });

  it('desenha os cinco estilos de aspectos e tolera dados desconhecidos', () => {
    const chart = makeChart();
    const aspects: AspectDto[] = [
      { corpoA: 'Sol', corpoB: 'Lua', aspecto: 'conjunção', angulo: 0, orbe: 0.5, aplicacao: 'aplicativo' },
      { corpoA: 'Sol', corpoB: 'Mercúrio', aspecto: 'sextil', angulo: 60, orbe: 1, aplicacao: 'exato' },
      { corpoA: 'Sol', corpoB: 'Lua', aspecto: 'quadratura', angulo: 90, orbe: 2, aplicacao: 'separativo' },
      { corpoA: 'Sol', corpoB: 'Lua', aspecto: 'trígono', angulo: 120, orbe: 1.5, aplicacao: 'aplicativo' },
      { corpoA: 'Sol', corpoB: 'Lua', aspecto: 'oposição', angulo: 180, orbe: 3, aplicacao: 'separativo' },
      { corpoA: 'Sol', corpoB: 'Corpo Inexistente', aspecto: 'trígono', angulo: 120, orbe: 2, aplicacao: 'exato' },
      { corpoA: 'Sol', corpoB: 'Lua', aspecto: 'aspecto novo', angulo: 45, orbe: 2, aplicacao: 'exato' },
    ];
    const svg = renderChartSvg(
      { ...chart, aspectos: aspects },
      { title: 'Mapa com aspectos' },
    );

    for (const aspect of ['conjunção', 'sextil', 'quadratura', 'trígono', 'oposição']) {
      expect(svg).toContain(`data-aspect="${aspect}"`);
    }
    for (const color of ['#b8862f', '#2f6f9e', '#b5432f', '#2f7d5b', '#9b2f4a']) {
      expect(svg).toContain(`stroke="${color}"`);
    }
    expect(svg).not.toContain('Corpo Inexistente');
    expect(svg).toContain('data-aspect="aspecto novo"');
    expect(svg).toContain('stroke="#7a8294"');
  });

  it('funciona com roda sem corpos, aspectos ou casas e resume os destaques', () => {
    const base = makeChart();
    const empty: ChartDto = { ...base, corpos: [], aspectos: [], casas: [] };
    const svg = renderChartSvg(empty, { title: 'Mapa vazio' });
    expect(svg).toContain('Mapa vazio');
    expect(svg).not.toContain('class="planet"');
    expect(chartHighlights(empty)).toBe('Ascendente em Virgem');
    expect(chartHighlights({ ...base, corpos: [], angulos: { ...base.angulos, ascendente: undefined as never } })).toBe('');
  });
});
