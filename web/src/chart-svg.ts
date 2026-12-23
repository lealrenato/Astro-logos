import type { BodyDto, ChartDto } from './types';

export const CHART_SVG_WIDTH = 1000;
export const CHART_SVG_HEIGHT = 1160;

export interface ChartSvgOptions {
  title: string;
  subtitle?: string;
  summary?: string;
  /** Segundo céu (do período), desenhado por fora do mapa principal (natal). */
  outer?: ChartDto;
}

const CX = 500;
const CY = 624;
const R_OUTER = 394;
const R_DECOR = 400;
const R_SIGN_INNER = 336;
const R_HOUSE_NUMBER = 317.5;
const R_HOUSE_BADGE = 10.5;
const R_PLANET_DOT = 298.5;
const R_PLANET_LEADER_END = 289;
const R_PLANET_GLYPH = 283;
const R_PLANET_LABEL = 241;
const R_ASPECT = 210;
const R_ASPECT_LINE = 200;
const R_ANGLE_LABEL = 414;
const R_ANGLE_LINE_END = 331;
const R_ANGLE_MARKER_TIP = 335;
const R_ANGLE_MARKER_BASE = 326;
const MIN_PLANET_SEPARATION = 15;

const SIGN_GLYPHS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const SIGN_NAMES = [
  'Áries',
  'Touro',
  'Gêmeos',
  'Câncer',
  'Leão',
  'Virgem',
  'Libra',
  'Escorpião',
  'Sagitário',
  'Capricórnio',
  'Aquário',
  'Peixes',
];
// fogo, terra, ar, água — repetidos a cada quatro signos
const ELEMENT_FILLS = ['#fbf2e3', '#f0f4ea', '#eef2f8', '#e9f2f5'];

const BODY_GLYPHS: Record<string, string> = {
  sol: '☉',
  sun: '☉',
  lua: '☽',
  moon: '☽',
  mercúrio: '☿',
  mercury: '☿',
  vênus: '♀',
  venus: '♀',
  marte: '♂',
  mars: '♂',
  júpiter: '♃',
  jupiter: '♃',
  saturno: '♄',
  saturn: '♄',
  urano: '♅',
  uranus: '♅',
  netuno: '♆',
  neptune: '♆',
  plutão: '♇',
  pluto: '♇',
};

const GLYPH_FONT = "'Apple Symbols', 'Segoe UI Symbol', 'Noto Sans Symbols 2', 'DejaVu Sans', sans-serif";

interface AspectStyle {
  label: string;
  color: string;
  dash?: string;
}

const ASPECT_STYLES: Record<string, AspectStyle> = {
  conjuncao: { label: 'conjunção', color: '#b8862f', dash: '3 3' },
  sextil: { label: 'sextil', color: '#2f6f9e' },
  quadratura: { label: 'quadratura', color: '#b5432f' },
  trigono: { label: 'trígono', color: '#2f7d5b' },
  oposicao: { label: 'oposição', color: '#9b2f4a' },
};
const ASPECT_LEGEND_ORDER = ['conjuncao', 'sextil', 'quadratura', 'trigono', 'oposicao'];
const FALLBACK_ASPECT_STYLE: AspectStyle = { label: 'aspecto', color: '#7a8294' };

export function formatDegreeMinutes(degrees: number): string {
  const total = Math.round(degrees * 60);
  return `${Math.floor(total / 60)}°${String(total % 60).padStart(2, '0')}′`;
}

export interface PlanetPlacement {
  body: BodyDto;
  offset: number;
  displayOffset: number;
  trueAngle: number;
  displayAngle: number;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalize360(value: number): number {
  return ((value % 360) + 360) % 360;
}

function fmt(value: number): string {
  const rounded = Number(value.toFixed(2));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

function polar(radius: number, mathAngleDeg: number): { x: number; y: number } {
  const rad = (mathAngleDeg * Math.PI) / 180;
  return { x: CX + radius * Math.cos(rad), y: CY - radius * Math.sin(rad) };
}

/**
 * Converte uma longitude eclíptica em ângulo matemático na tela.
 * O Ascendente fica à esquerda (9h) e as casas avançam no sentido anti-horário.
 */
function angleForLongitude(longitude: number, ascLongitude: number): number {
  return 180 + normalize360(longitude - ascLongitude);
}

function annularSector(startAngle: number, endAngle: number, rInner: number, rOuter: number): string {
  const outerStart = polar(rOuter, startAngle);
  const outerEnd = polar(rOuter, endAngle);
  const innerEnd = polar(rInner, endAngle);
  const innerStart = polar(rInner, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${fmt(outerStart.x)} ${fmt(outerStart.y)}`,
    `A ${fmt(rOuter)} ${fmt(rOuter)} 0 ${largeArc} 0 ${fmt(outerEnd.x)} ${fmt(outerEnd.y)}`,
    `L ${fmt(innerEnd.x)} ${fmt(innerEnd.y)}`,
    `A ${fmt(rInner)} ${fmt(rInner)} 0 ${largeArc} 1 ${fmt(innerStart.x)} ${fmt(innerStart.y)}`,
    'Z',
  ].join(' ');
}

function normalizeAspectKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function glyphForBody(name: string): string {
  return BODY_GLYPHS[name.trim().toLowerCase()] ?? name.trim().slice(0, 3).toUpperCase();
}

function fitFontSize(text: string, base: number, maxWidth: number, min: number): number {
  const estimated = text.length * base * 0.56;
  if (estimated <= maxWidth) return base;
  return Math.max(min, Math.floor((maxWidth / (text.length * 0.56)) * 10) / 10);
}

function formatOrb(orbe: number): string {
  return `${orbe.toFixed(2).replace('.', ',')}°`;
}

/**
 * Distribui os planetas ao redor da roda para evitar colisão entre rótulos,
 * preservando a ordem zodiacal. As posições reais continuam indicadas pelos
 * marcadores e linhas-guia.
 */
export function layoutPlanets(chart: ChartDto): PlanetPlacement[] {
  const asc = chart.angulos.ascendente.longitude;
  const items = chart.corpos
    .map((body) => ({ body, offset: normalize360(body.longitude - asc) }))
    .sort((a, b) => a.offset - b.offset);
  const n = items.length;
  if (n === 0) return [];

  const minSep = Math.min(MIN_PLANET_SEPARATION, 360 / n);

  // Começa a lista logo depois do maior intervalo vazio: assim nenhum
  // agrupamento fica partido entre 0° e 360°.
  let gapIndex = n - 1;
  let largestGap = items[0].offset + 360 - items[n - 1].offset;
  for (let i = 0; i < n - 1; i++) {
    const gap = items[i + 1].offset - items[i].offset;
    if (gap > largestGap) {
      largestGap = gap;
      gapIndex = i;
    }
  }

  const start = (gapIndex + 1) % n;
  const base = items[start].offset;
  const order: typeof items = [];
  const unwrapped: number[] = [];
  for (let t = 0; t < n; t++) {
    const idx = (start + t) % n;
    const item = items[idx];
    order.push(item);
    let value = item.offset;
    if (value < base) value += 360;
    unwrapped.push(value);
  }

  for (let iteration = 0; iteration < 300; iteration++) {
    let moved = false;
    for (let i = 0; i < n - 1; i++) {
      const gap = unwrapped[i + 1] - unwrapped[i];
      if (gap < minSep - 0.001) {
        const push = (minSep - gap) / 2;
        unwrapped[i] -= push;
        unwrapped[i + 1] += push;
        moved = true;
      }
    }
    if (!moved) break;
  }

  return order.map((item, index) => {
    const displayOffset = normalize360(unwrapped[index]);
    return {
      body: item.body,
      offset: item.offset,
      displayOffset,
      trueAngle: 180 + item.offset,
      displayAngle: 180 + displayOffset,
    };
  });
}

/** Orbe das linhas entre o céu do período e o mapa natal. */
const BIWHEEL_ORB = 3;
const BIWHEEL_ASPECTS: Array<[string, number]> = [
  ['conjunção', 0], ['sextil', 60], ['quadratura', 90], ['trígono', 120], ['oposição', 180],
];

export interface CrossAspect {
  periodo: BodyDto;
  natal: BodyDto;
  aspecto: string;
  orbe: number;
}

export function crossAspects(natal: ChartDto, outer: ChartDto): CrossAspect[] {
  const found: CrossAspect[] = [];
  for (const periodo of outer.corpos) {
    for (const native of natal.corpos) {
      const diff = Math.abs(normalize360(periodo.longitude - native.longitude + 180) - 180);
      for (const [aspecto, angle] of BIWHEEL_ASPECTS) {
        const orbe = Math.abs(diff - angle);
        if (orbe <= BIWHEEL_ORB) found.push({ periodo, natal: native, aspecto, orbe });
      }
    }
  }
  return found;
}

export function chartHighlights(chart: ChartDto): string {
  const sun = chart.corpos.find((body) => body.corpo === 'Sol');
  const moon = chart.corpos.find((body) => body.corpo === 'Lua');
  const asc = chart.angulos.ascendente;
  const parts: string[] = [];
  if (sun) parts.push(`Sol em ${sun.signo}`);
  if (moon) parts.push(`Lua em ${moon.signo}`);
  if (asc) parts.push(`Ascendente em ${asc.signo}`);
  return parts.join(' · ');
}

export function renderChartSvg(chart: ChartDto, options: ChartSvgOptions): string {
  const ascLongitude = chart.angulos.ascendente.longitude;
  const parts: string[] = [];
  const placidus = chart.cuspidesPlacidus;
  const houseSystem = placidus ? 'Placidus' : 'Whole Sign';

  const title = options.title;
  const subtitle = options.subtitle ?? '';
  const summary = options.summary ?? '';
  const outer = options.outer;
  // Na roda dupla os anéis internos encolhem para abrir espaço ao céu do período.
  const rAspect = outer ? 178 : R_ASPECT;
  const rAspectLine = outer ? 174 : R_ASPECT_LINE;
  const rHouseNumber = outer ? 190 : R_HOUSE_NUMBER;
  const rDot = outer ? 256 : R_PLANET_DOT;
  const rLeader = outer ? 252 : R_PLANET_LEADER_END;
  const rGlyph = outer ? 240 : R_PLANET_GLYPH;
  const rLabel = outer ? 209 : R_PLANET_LABEL;
  const description = [
    title,
    subtitle,
    summary,
    'Roda zodiacal com signos, casas, planetas, ângulos e aspectos.',
  ]
    .filter(Boolean)
    .join(' ');

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CHART_SVG_WIDTH} ${CHART_SVG_HEIGHT}" width="${CHART_SVG_WIDTH}" height="${CHART_SVG_HEIGHT}" role="img" aria-label="${escapeXml(title)}" font-family="'Avenir Next', 'Segoe UI', Helvetica, Arial, sans-serif">`,
  );
  parts.push(`<title>${escapeXml(title)}</title>`);
  parts.push(`<desc>${escapeXml(description)}</desc>`);

  // Fundo e moldura
  parts.push(`<rect x="0" y="0" width="${CHART_SVG_WIDTH}" height="${CHART_SVG_HEIGHT}" fill="#fffdf8"/>`);
  parts.push(
    `<rect x="20" y="20" width="960" height="1120" rx="28" fill="none" stroke="#e7e0d2" stroke-width="1.5"/>`,
  );

  // Cabeçalho
  parts.push(`<rect x="56" y="34" width="34" height="3" rx="1.5" fill="#c9973f"/>`);
  parts.push(
    `<text x="56" y="56" font-size="12" font-weight="700" letter-spacing="0.14em" fill="#7c5a18">ASTROLOGOS · MAPA ASTRAL</text>`,
  );
  parts.push(
    `<text x="944" y="56" text-anchor="end" font-size="11.5" font-weight="600" letter-spacing="0.08em" fill="#7c5a18">TROPICAL · ${houseSystem.toUpperCase()}</text>`,
  );
  const titleSize = fitFontSize(title, 32, 888, 18);
  parts.push(
    `<text x="56" y="98" font-size="${fmt(titleSize)}" font-weight="700" fill="#1f2533">${escapeXml(title)}</text>`,
  );
  if (subtitle) {
    const subtitleSize = fitFontSize(subtitle, 15, 888, 11);
    parts.push(
      `<text x="56" y="128" font-size="${fmt(subtitleSize)}" fill="#5f6675">${escapeXml(subtitle)}</text>`,
    );
  }
  if (summary) {
    const summarySize = fitFontSize(summary, 13.5, 888, 10.5);
    parts.push(
      `<text x="56" y="154" font-size="${fmt(summarySize)}" font-weight="600" fill="#7c5a18">${escapeXml(summary)}</text>`,
    );
  }

  // Base da roda
  parts.push(`<circle cx="${CX}" cy="${CY}" r="${R_SIGN_INNER}" fill="#fffdf8"/>`);

  // Setores dos signos
  for (let signIndex = 0; signIndex < 12; signIndex++) {
    const startAngle = angleForLongitude(signIndex * 30, ascLongitude);
    const endAngle = startAngle + 30;
    parts.push(
      `<path d="${annularSector(startAngle, endAngle, R_SIGN_INNER, R_OUTER)}" fill="${ELEMENT_FILLS[signIndex % 4]}"/>`,
    );
  }

  // Graus: ticks a cada 1°, destacando 5° e 10°
  for (let longitude = 0; longitude < 360; longitude++) {
    const angle = angleForLongitude(longitude, ascLongitude);
    const isTen = longitude % 10 === 0;
    const isFive = longitude % 5 === 0;
    const length = isTen ? 10 : isFive ? 7 : 4;
    const p1 = polar(R_SIGN_INNER, angle);
    const p2 = polar(R_SIGN_INNER - length, angle);
    const width = isTen ? 1.1 : isFive ? 0.85 : 0.55;
    parts.push(
      `<line x1="${fmt(p1.x)}" y1="${fmt(p1.y)}" x2="${fmt(p2.x)}" y2="${fmt(p2.y)}" stroke="#b7ae9c" stroke-width="${width}" opacity="0.78"/>`,
    );
  }

  // Limites dos signos
  for (let signIndex = 0; signIndex < 12; signIndex++) {
    const angle = angleForLongitude(signIndex * 30, ascLongitude);
    const p1 = polar(R_SIGN_INNER, angle);
    const p2 = polar(R_OUTER, angle);
    parts.push(
      `<line x1="${fmt(p1.x)}" y1="${fmt(p1.y)}" x2="${fmt(p2.x)}" y2="${fmt(p2.y)}" stroke="#d3ccbd" stroke-width="1.1"/>`,
    );
  }

  // Glifos e nomes dos signos
  for (let signIndex = 0; signIndex < 12; signIndex++) {
    const midAngle = angleForLongitude(signIndex * 30 + 15, ascLongitude);
    const glyphPos = polar(371, midAngle);
    const namePos = polar(346.5, midAngle);
    parts.push(
      `<g class="sign" data-sign="${signIndex}">` +
        `<text x="${fmt(glyphPos.x)}" y="${fmt(glyphPos.y)}" dy="0.35em" text-anchor="middle" font-size="31" fill="#2f3a56" font-family="${GLYPH_FONT}">${SIGN_GLYPHS[signIndex]}</text>` +
        `<text x="${fmt(namePos.x)}" y="${fmt(namePos.y)}" dy="0.35em" text-anchor="middle" font-size="10" letter-spacing="0.03em" fill="#5f6675">${escapeXml(SIGN_NAMES[signIndex])}</text>` +
        `</g>`,
    );
  }

  // Anéis principais
  parts.push(
    `<circle cx="${CX}" cy="${CY}" r="${R_OUTER}" fill="none" stroke="#2f3a56" stroke-width="1.6"/>`,
  );
  parts.push(
    `<circle cx="${CX}" cy="${CY}" r="${R_SIGN_INNER}" fill="none" stroke="#cfc7b8" stroke-width="1"/>`,
  );
  parts.push(
    `<circle cx="${CX}" cy="${CY}" r="${R_DECOR}" fill="none" stroke="#c9973f" stroke-width="1" opacity="0.6"/>`,
  );

  // Círculo dos aspectos
  parts.push(
    `<circle cx="${CX}" cy="${CY}" r="${rAspect}" fill="#f9f6ef" stroke="#d5cebf" stroke-width="1.2"/>`,
  );

  // Cúspides das casas
  for (const cusp of placidus ?? chart.casas.map((house) => house.cuspide)) {
    const angle = angleForLongitude(cusp, ascLongitude);
    const p1 = polar(rAspect, angle);
    const p2 = polar(R_SIGN_INNER, angle);
    parts.push(
      `<line x1="${fmt(p1.x)}" y1="${fmt(p1.y)}" x2="${fmt(p2.x)}" y2="${fmt(p2.y)}" stroke="#ddd6c8" stroke-width="0.9"/>`,
    );
  }

  // Números das casas
  for (const house of chart.casas) {
    const start = placidus ? placidus[house.numero - 1] : house.cuspide;
    const size = placidus ? normalize360(placidus[house.numero % 12] - start) : 30;
    const angle = angleForLongitude(start + size / 2, ascLongitude);
    const center = polar(rHouseNumber, angle);
    parts.push(
      `<g class="house" data-house="${house.numero}">` +
        `<title>Casa ${house.numero} em ${escapeXml(placidus ? SIGN_NAMES[Math.floor(start / 30)] : house.signo)}</title>` +
        `<circle cx="${fmt(center.x)}" cy="${fmt(center.y)}" r="${R_HOUSE_BADGE}" fill="#fffdf8" stroke="#d5cebf" stroke-width="1"/>` +
        `<text x="${fmt(center.x)}" y="${fmt(center.y)}" dy="0.35em" text-anchor="middle" font-size="12.5" font-weight="700" fill="#2f3a56">${house.numero}</text>` +
        `</g>`,
    );
  }

  // Eixos dos ângulos (linhas e marcadores)
  const angleSpecs = [
    { key: 'ASC', tone: 'major', angle: chart.angulos.ascendente },
    { key: 'DSC', tone: 'major', angle: chart.angulos.descendente },
    { key: 'MC', tone: 'minor', angle: chart.angulos.meioDoCeu },
    { key: 'FC', tone: 'minor', angle: chart.angulos.fundoDoCeu },
  ] as const;

  for (const spec of angleSpecs) {
    const mathAngle = angleForLongitude(spec.angle.longitude, ascLongitude);
    const color = spec.tone === 'major' ? '#2f3a56' : '#8a6a2f';
    const p1 = polar(rAspect, mathAngle);
    const p2 = polar(R_ANGLE_LINE_END, mathAngle);
    parts.push(
      `<line x1="${fmt(p1.x)}" y1="${fmt(p1.y)}" x2="${fmt(p2.x)}" y2="${fmt(p2.y)}" stroke="${color}" stroke-width="${spec.tone === 'major' ? 1.8 : 1.5}" opacity="0.92"/>`,
    );

    const tip = polar(R_ANGLE_MARKER_TIP, mathAngle);
    const baseCenter = polar(R_ANGLE_MARKER_BASE, mathAngle);
    const rad = (mathAngle * Math.PI) / 180;
    const perpX = Math.sin(rad) * 4.6;
    const perpY = Math.cos(rad) * 4.6;
    parts.push(
      `<polygon points="${fmt(tip.x)},${fmt(tip.y)} ${fmt(baseCenter.x + perpX)},${fmt(baseCenter.y + perpY)} ${fmt(baseCenter.x - perpX)},${fmt(baseCenter.y - perpY)}" fill="${color}"/>`,
    );
  }

  // Linhas dos aspectos
  const bodyByName = new Map(chart.corpos.map((body) => [body.corpo, body]));
  for (const aspect of outer ? [] : chart.aspectos) {
    const bodyA = bodyByName.get(aspect.corpoA);
    const bodyB = bodyByName.get(aspect.corpoB);
    if (!bodyA || !bodyB) continue;
    const style = ASPECT_STYLES[normalizeAspectKey(aspect.aspecto)] ?? FALLBACK_ASPECT_STYLE;
    const start = polar(R_ASPECT_LINE, angleForLongitude(bodyA.longitude, ascLongitude));
    const end = polar(R_ASPECT_LINE, angleForLongitude(bodyB.longitude, ascLongitude));
    const dash = style.dash ? ` stroke-dasharray="${style.dash}"` : '';
    parts.push(
      `<line x1="${fmt(start.x)}" y1="${fmt(start.y)}" x2="${fmt(end.x)}" y2="${fmt(end.y)}" stroke="${style.color}" stroke-width="1.3" stroke-opacity="0.74" stroke-linecap="round"${dash} data-aspect="${escapeXml(aspect.aspecto)}">` +
        `<title>${escapeXml(`${aspect.corpoA} em ${aspect.aspecto} ${aspect.corpoB} (orbe ${formatOrb(aspect.orbe)})`)}</title>` +
        `</line>`,
    );
  }

  for (const cross of outer ? crossAspects(chart, outer) : []) {
    const style = ASPECT_STYLES[normalizeAspectKey(cross.aspecto)] ?? FALLBACK_ASPECT_STYLE;
    const start = polar(R_ASPECT_LINE - 26, angleForLongitude(cross.periodo.longitude, ascLongitude));
    const end = polar(R_ASPECT_LINE - 26, angleForLongitude(cross.natal.longitude, ascLongitude));
    const dash = style.dash ? ` stroke-dasharray="${style.dash}"` : '';
    parts.push(
      `<line x1="${fmt(start.x)}" y1="${fmt(start.y)}" x2="${fmt(end.x)}" y2="${fmt(end.y)}" stroke="${style.color}" stroke-width="1.3" stroke-opacity="0.74" stroke-linecap="round"${dash} data-aspect="${cross.aspecto}">` +
        `<title>${escapeXml(`${cross.periodo.corpo} do período em ${cross.aspecto} com ${cross.natal.corpo} natal (orbe ${formatOrb(cross.orbe)})`)}</title>` +
        `</line>`,
    );
  }

  // Céu do período, no anel externo
  if (outer) {
    parts.push(
      `<circle cx="${CX}" cy="${CY}" r="261" fill="none" stroke="#c9973f" stroke-width="1.2"/>`,
    );
    for (const { body, trueAngle, displayAngle } of layoutPlanets({ ...outer, angulos: chart.angulos })) {
      const dot = polar(R_SIGN_INNER - 12, trueAngle);
      const lead = polar(319, displayAngle);
      const glyphPos = polar(309, displayAngle);
      const labelPos = polar(278, displayAngle);
      parts.push(
        `<g class="period-planet" data-body="${escapeXml(body.corpo)}">` +
          `<title>${escapeXml(`${body.corpo} do período em ${body.posicaoFormatada}`)}</title>` +
          `<line x1="${fmt(dot.x)}" y1="${fmt(dot.y)}" x2="${fmt(lead.x)}" y2="${fmt(lead.y)}" stroke="#c9973f" stroke-width="0.85"/>` +
          `<circle cx="${fmt(dot.x)}" cy="${fmt(dot.y)}" r="2.3" fill="#a15c1f"/>` +
          `<text x="${fmt(glyphPos.x)}" y="${fmt(glyphPos.y)}" dy="0.35em" text-anchor="middle" font-size="23" fill="#a15c1f" font-family="${GLYPH_FONT}">${glyphForBody(body.corpo)}</text>` +
          `<text x="${fmt(labelPos.x)}" y="${fmt(labelPos.y)}" dy="0.35em" text-anchor="middle" font-size="11" font-weight="600" fill="#a15c1f">${formatDegreeMinutes(body.grauNoSigno)}${body.retrogrado ? ' R' : ''}</text>` +
          `</g>`,
      );
    }
  }

  // Ponto central discreto
  parts.push(`<circle cx="${CX}" cy="${CY}" r="2" fill="#c9973f" opacity="0.55"/>`);

  // Planetas: posição real, linha-guia, glifo e rótulos
  const placements = layoutPlanets(chart);
  for (const placement of placements) {
    const { body, trueAngle, displayAngle } = placement;
    const truePoint = polar(rDot, trueAngle);
    const leaderEnd = polar(rLeader, displayAngle);
    parts.push(
      `<line x1="${fmt(truePoint.x)}" y1="${fmt(truePoint.y)}" x2="${fmt(leaderEnd.x)}" y2="${fmt(leaderEnd.y)}" stroke="#8d94a5" stroke-width="0.85" opacity="0.8"/>`,
    );
    parts.push(
      `<circle cx="${fmt(truePoint.x)}" cy="${fmt(truePoint.y)}" r="2.3" fill="#2f3a56"/>`,
    );
  }

  for (const placement of placements) {
    const { body, displayAngle } = placement;
    const glyphPos = polar(rGlyph, displayAngle);
    const labelPos = polar(rLabel, displayAngle);
    const degree = body.grauFormatado || `${Math.floor(body.grauNoSigno)}°`;
    const motion = body.retrogrado ? 'retrógrado' : 'direto';
    const titleText = `${body.corpo} em ${body.posicaoFormatada}, casa ${body.casaPlacidus ?? body.casa}, ${motion}`;
    const glyph = glyphForBody(body.corpo);
    const labelWidth = Math.max(degree.length * 6.4, body.signo.length * 5.2) + 4;
    const labelHeight = 25;

    const halo = `paint-order="stroke" stroke="#fffdf8" stroke-width="2.5" stroke-linejoin="round"`;
    parts.push(
      `<g class="planet" data-body="${escapeXml(body.corpo)}" data-house="${body.casaPlacidus ?? body.casa}" data-retrograde="${body.retrogrado}" data-true-longitude="${fmt(body.longitude)}">` +
        `<title>${escapeXml(titleText)}</title>` +
        `<rect x="${fmt(labelPos.x - labelWidth / 2)}" y="${fmt(labelPos.y - labelHeight / 2)}" width="${fmt(labelWidth)}" height="${labelHeight}" rx="6" fill="#fffdf8" fill-opacity="0.86"/>` +
        `<circle cx="${fmt(glyphPos.x)}" cy="${fmt(glyphPos.y)}" r="14" fill="#fffdf8" fill-opacity="0.84"/>` +
        `<text x="${fmt(glyphPos.x)}" y="${fmt(glyphPos.y)}" dy="0.35em" text-anchor="middle" font-size="26" fill="#2f3a56" font-family="${GLYPH_FONT}">${glyph}</text>` +
        (body.retrogrado
          ? `<text x="${fmt(glyphPos.x + 12)}" y="${fmt(glyphPos.y - 9)}" dy="0.35em" text-anchor="middle" font-size="10" font-weight="700" fill="#a15c1f" ${halo}>R</text>`
          : '') +
        `<text x="${fmt(labelPos.x)}" y="${fmt(labelPos.y - 2)}" text-anchor="middle" font-size="12" font-weight="600" fill="#1f2533" ${halo}>${escapeXml(degree)}</text>` +
        (outer ? '' : `<text x="${fmt(labelPos.x)}" y="${fmt(labelPos.y + 10)}" text-anchor="middle" font-size="9.5" fill="#5f6675" ${halo}>${escapeXml(body.signo)}</text>`) +
        `</g>`,
    );
  }

  // Graus das cúspides Placidus (os ângulos têm rótulo próprio)
  (placidus ?? []).forEach((cusp, index) => {
    if (index % 3 === 0) return;
    const position = polar(R_ANGLE_LABEL, angleForLongitude(cusp, ascLongitude));
    parts.push(
      `<text class="cusp" x="${fmt(position.x)}" y="${fmt(position.y)}" dy="0.35em" text-anchor="middle" font-size="10.5" fill="#5f6675">${formatDegreeMinutes(cusp % 30)}</text>`,
    );
  });

  // Rótulos externos dos ângulos
  for (const spec of angleSpecs) {
    const mathAngle = angleForLongitude(spec.angle.longitude, ascLongitude);
    const labelPos = polar(R_ANGLE_LABEL, mathAngle);
    const width = spec.key.length >= 3 ? 46 : 38;
    const major = spec.tone === 'major';
    const fill = major ? '#2f3a56' : '#f5e7c9';
    const textFill = major ? '#fffdf8' : '#7c5a18';
    const stroke = major ? 'none' : '#c9973f';
    parts.push(
      `<g class="angle" data-angle="${spec.key}">` +
        `<title>${escapeXml(`${spec.angle.angulo} em ${spec.angle.posicaoFormatada}`)}</title>` +
        `<rect x="${fmt(labelPos.x - width / 2)}" y="${fmt(labelPos.y - 11)}" width="${width}" height="22" rx="11" fill="${fill}" stroke="${stroke}" stroke-width="1"/>` +
        `<text x="${fmt(labelPos.x)}" y="${fmt(labelPos.y)}" dy="0.35em" text-anchor="middle" font-size="12" font-weight="700" letter-spacing="0.03em" fill="${textFill}">${spec.key}</text>` +
        `</g>`,
    );
  }

  // Legenda dos aspectos
  const legendY = 1078;
  const labelWidth = (label: string): number => label.length * 5.9;
  const items = ASPECT_LEGEND_ORDER.map((key) => {
    const style = ASPECT_STYLES[key];
    return { key, style, label: style.label };
  });
  const legendWidth =
    60 +
    items.reduce((total, item) => total + 24 + 6 + labelWidth(item.label) + 18, 0) -
    18;
  let legendX = CX - legendWidth / 2;
  parts.push(
    `<text x="${fmt(legendX)}" y="${legendY}" font-size="11.5" font-weight="700" letter-spacing="0.04em" fill="#5f6675">Aspectos</text>`,
  );
  legendX += 60;
  for (const item of items) {
    const dash = item.style.dash ? ` stroke-dasharray="${item.style.dash}"` : '';
    parts.push(
      `<line x1="${fmt(legendX)}" y1="${legendY - 4}" x2="${fmt(legendX + 24)}" y2="${legendY - 4}" stroke="${item.style.color}" stroke-width="2" stroke-linecap="round"${dash}/>`,
    );
    parts.push(
      `<text x="${fmt(legendX + 30)}" y="${legendY}" font-size="11.5" fill="#4a4f5c">${escapeXml(item.label)}</text>`,
    );
    legendX += 30 + labelWidth(item.label) + 18;
  }

  parts.push(
    `<text x="${CX}" y="1116" text-anchor="middle" font-size="11" fill="#8a8f9c">Casas ${houseSystem} · zodíaco tropical · gerado localmente por Astrologos</text>`,
  );

  parts.push('</svg>');
  return parts.join('\n');
}
