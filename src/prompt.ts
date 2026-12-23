import type {
  ActiveTransitDto,
  ChartDto,
  EventDto,
  InstantChartDto,
  MonthDetailsDto,
  NatalDocumentDto,
  ProfectionDto,
  ViewDto,
} from './dto.js';
import { targetWithPreposition } from './serialize.js';
import { formatDateBR, formatLocalShort } from './time.js';

function num(value: number, digits = 2): string {
  return value.toFixed(digits).replace('.', ',');
}

function when(iso: string): string {
  return formatLocalShort(iso);
}

function range(startIso: string, endIso: string): string {
  return `${when(startIso)} a ${when(endIso)}`;
}

function appendBlock(lines: string[], block: string[]): void {
  if (block.length === 0) return;
  if (lines.length > 0 && lines[lines.length - 1] !== '') lines.push('');
  lines.push(...block);
}

function renderChart(chart: ChartDto, title: string, level: '##' | '###' = '###'): string[] {
  const lines: string[] = [];
  lines.push(`${level} ${title}`, '');
  lines.push(
    `- Ângulos: Ascendente em ${chart.angulos.ascendente.posicaoFormatada} (casa ${chart.angulos.ascendente.casa}); Meio do Céu em ${chart.angulos.meioDoCeu.posicaoFormatada} (casa ${chart.angulos.meioDoCeu.casa}).`,
  );
  const bodies = chart.corpos
    .map(
      (b) =>
        `${b.corpo} em ${b.posicaoFormatada} (casa ${b.casa}${b.retrogrado ? ', retrógrado' : ''})`,
    )
    .join('; ');
  lines.push(`- Planetas: ${bodies}.`);
  const houses = chart.casas.map((h) => `${h.numero}ª em ${h.signo}`).join('; ');
  lines.push(`- Casas Whole Sign: ${houses}.`);
  if (chart.aspectos.length > 0) {
    lines.push('- Aspectos maiores:');
    for (const a of chart.aspectos) {
      lines.push(`  - ${a.corpoA} ${a.aspecto} ${a.corpoB} (orbe ${num(a.orbe)}°, ${a.aplicacao})`);
    }
  } else {
    lines.push('- Aspectos maiores: nenhum dentro dos orbes configurados.');
  }
  return lines;
}

function renderNatalBlock(view: ViewDto | NatalDocumentDto): string[] {
  const b = view.nascimento;
  const lines: string[] = ['## Mapa natal'];
  lines.push(
    `- Nascimento: ${formatDateBR(b.dataLocal)} ${b.horaLocal.slice(0, 5)} no fuso ${b.fuso} (${num(b.latitude, 4)}, ${num(b.longitude, 4)})${b.local ? ` — ${b.local}` : ''}${b.nome ? ` — ${b.nome}` : ''}.`,
  );
  lines.push('');
  lines.push(...renderChart(view.mapaNatal, 'Mapa natal (tropical geocêntrico, Whole Sign)'));
  return lines;
}

function renderProfection(p: ProfectionDto): string {
  const kind = p.tipo === 'anual' ? 'Anual' : `Mensal ${p.numeroMes ?? ''}`.trim();
  const age = p.idade !== undefined ? `, idade ${p.idade}` : '';
  let line = `- ${kind}: casa ${p.casa}, signo de ${p.signo}, senhor ${p.senhor}${age}. Ativo de ${range(p.inicioLocal, p.fimLocal)}.`;
  if (p.inicioLocal !== p.inicioSolarLocal || p.fimLocal !== p.fimSolarLocal) {
    line += ` Período solar completo: ${range(p.inicioSolarLocal, p.fimSolarLocal)}.`;
  }
  return line;
}

function renderProfectionBlock(view: ViewDto): string[] {
  const lines: string[] = ['## Profecções ativas'];
  if (view.profeccoes.anuais.length === 0) lines.push('- Nenhuma profecção anual ativa no período.');
  for (const p of view.profeccoes.anuais) lines.push(renderProfection(p));
  if (view.profeccoes.mensais.length === 0) {
    lines.push('- Nenhuma profecção mensal ativa no período.');
  }
  for (const p of view.profeccoes.mensais) lines.push(renderProfection(p));
  return lines;
}

function renderEvent(event: EventDto): string[] {
  const lines: string[] = [`- ${when(event.instanteLocal)} — ${event.descricao}.`];
  if (event.tipo === 'luaNova' || event.tipo === 'luaCheia') {
    if (event.aspectosAosPontosNatais.length > 0) {
      const aspects = event.aspectosAosPontosNatais
        .map((a) => `${a.aspecto} ${targetWithPreposition(a.alvo)} (orbe ${num(a.orbe)}°)`)
        .join('; ');
      lines.push(`  - Aspectos da lunação aos pontos natais: ${aspects}.`);
    }
  }
  return lines;
}

function renderEventsBlock(events: EventDto[]): string[] {
  const lines: string[] = ['## Eventos exatos do período'];
  if (events.length === 0) {
    lines.push('- Nenhum evento exato no período.');
    return lines;
  }
  for (const event of events) lines.push(...renderEvent(event));
  return lines;
}

function renderActiveTransit(t: ActiveTransitDto): string {
  const flags: string[] = [];
  if (t.ativoAntesDoPeriodo) flags.push('já ativo antes do período');
  if (t.ativoDepoisDoPeriodo) flags.push('continua após o período');
  const flagText = flags.length > 0 ? ` (${flags.join('; ')})` : '';
  const hits =
    t.acertosNoPeriodo.length > 0
      ? `Acertos exatos no período: ${t.acertosNoPeriodo.map(when).join('; ')}.`
      : 'Sem acerto exato no período.';
  const full =
    t.inicioLocal !== t.janelaCompletaInicioLocal || t.fimLocal !== t.janelaCompletaFimLocal
      ? ` Janela completa: ${range(t.janelaCompletaInicioLocal, t.janelaCompletaFimLocal)}.`
      : '';
  return `- ${t.transitante} em ${t.aspecto} ${targetWithPreposition(t.alvo)} natal (ângulo ${t.anguloAspecto}°, orbe ${num(t.orbe)}°) — ativo de ${range(t.inicioLocal, t.fimLocal)}${flagText}. ${hits}${full}`;
}

function renderActiveTransitsBlock(transits: ActiveTransitDto[]): string[] {
  const lines: string[] = ['## Trânsitos ativos no período'];
  if (transits.length === 0) {
    lines.push('- Nenhum trânsito ativo dentro dos orbes configurados.');
    return lines;
  }
  for (const t of transits) lines.push(renderActiveTransit(t));
  return lines;
}

function renderInstructions(focus: string): string[] {
  const lines: string[] = ['## Instruções para a leitura'];
  lines.push(`- Leia em português do Brasil e produza uma interpretação ${focus}.`);
  lines.push('- Use exclusivamente os fatos calculados acima; não recalcule posições, datas, orbes nem profecções.');
  lines.push('- Diferencie trânsitos exatos (instantes pontuais) de trânsitos ativos (janelas) e de estações retrógradas.');
  lines.push('- Relacione os eventos ao mapa natal e às profecções ativas, contextualizando o que é estrutural e o que é passageiro.');
  lines.push('- Quando houver mais de um acerto do mesmo trânsito no ano, explique o ciclo sem tratar cada acerto como um fato isolado.');
  lines.push('- Não faça afirmações médicas, financeiras ou jurídicas deterministas; apresente tendências e possibilidades.');
  return lines;
}

function renderInstantChart(instant: InstantChartDto): string[] {
  const lines: string[] = ['## Mapa do instante'];
  lines.push(
    `- Instante: ${when(instant.instanteLocal)}; local: ${num(instant.local.latitude, 4)}, ${num(instant.local.longitude, 4)}${instant.local.nome ? ` — ${instant.local.nome}` : ''}.`,
  );
  if (instant.profeccaoAnual) lines.push(renderProfection(instant.profeccaoAnual));
  if (instant.profeccaoMensal) lines.push(renderProfection(instant.profeccaoMensal));
  lines.push('');
  lines.push(...renderChart(instant.mapa, 'Céu do instante (Whole Sign no local informado)'));
  return lines;
}

function renderPeriodHeader(view: ViewDto): string[] {
  return [
    `# Leitura astrológica — ${view.periodo.rotulo}`,
    `- Período: ${range(view.periodo.inicioLocal, view.periodo.fimLocal)} (${num(view.periodo.duracaoDias, 4)} dias), fuso de leitura ${view.fusoLeitura}.`,
    `- Fatos calculados com ${view.proveniencia.efemeride} ${view.proveniencia.versaoEfemeride}; regras: ${view.proveniencia.regras}.`,
  ];
}

export function renderNatalPrompt(doc: NatalDocumentDto): string {
  const lines: string[] = ['# Leitura astrológica — Mapa natal'];
  appendBlock(lines, renderNatalBlock(doc));
  appendBlock(lines, renderInstructions('do mapa natal'));
  return `${lines.join('\n')}\n`;
}

export function renderPeriodPrompt(view: ViewDto): string {
  const lines: string[] = [];
  lines.push(...renderPeriodHeader(view));

  if (view.tipo === 'semana' && view.detalhes.semanaCalendario) {
    const full = view.detalhes.semanaCalendario;
    if (full.inicioUtc !== view.periodo.inicioUtc || full.fimUtc !== view.periodo.fimUtc) {
      lines.push(
        `- Observação: a semana de calendário completa seria ${range(full.inicioLocal, full.fimLocal)}; este recorte foi limitado ao ano solar que contém a data de referência.`,
      );
    }
  }
  if (view.tipo === 'dia' && view.detalhes.horaInformada === false) {
    lines.push(
      '- Observação: o dia é tratado como janela de 00:00 a 24:00 no fuso de leitura; nenhum mapa de instante foi calculado porque a hora não foi informada.',
    );
  }

  appendBlock(lines, renderNatalBlock(view));
  appendBlock(lines, renderProfectionBlock(view));
  appendBlock(lines, renderEventsBlock(view.eventos));
  appendBlock(lines, renderActiveTransitsBlock(view.transitosAtivos));
  if (view.detalhes.mapaDoInstante) {
    appendBlock(lines, renderInstantChart(view.detalhes.mapaDoInstante));
  }
  appendBlock(lines, renderInstructions(view.tipo === 'civil' ? 'do ano de janeiro a dezembro, com panorama e orientação mês a mês' : `deste período (${view.tipo})`));
  return `${lines.join('\n')}\n`;
}

function monthViewFromYear(yearView: ViewDto, month: MonthDetailsDto): ViewDto {
  return {
    ...yearView,
    tipo: 'mes',
    periodo: month.periodo,
    profeccoes: {
      anuais: [month.profeccaoAnual],
      mensais: [month.profeccaoMensal],
    },
    eventos: month.eventos,
    transitosAtivos: month.transitosAtivos,
    detalhes: { numeroMes: month.numeroMes, totalMeses: month.totalMeses },
  };
}

export function renderAnnualPrompt(view: ViewDto): string {
  if (view.tipo !== 'ano' || !view.detalhes.meses || !view.detalhes.retornoSolar) {
    throw new Error('renderAnnualPrompt exige uma visão anual completa.');
  }
  const lines: string[] = [];
  lines.push(...renderPeriodHeader(view));
  appendBlock(lines, renderNatalBlock(view));

  const sr = view.detalhes.retornoSolar;
  appendBlock(lines, [
    '## Retorno solar e profecção anual',
    '',
    `- Retorno solar: ${when(sr.instanteLocal)} em ${num(sr.local.latitude, 4)}, ${num(sr.local.longitude, 4)}${sr.local.nome ? ` — ${sr.local.nome}` : ''}.`,
    '',
    ...renderProfectionBlock(view),
    '',
    ...renderChart(sr.mapa, 'Mapa do retorno solar'),
  ]);

  const monthBlocks: string[] = ['## Eventos mês a mês'];
  for (const month of view.detalhes.meses) {
    monthBlocks.push('');
    monthBlocks.push(`### ${month.periodo.rotulo}`);
    monthBlocks.push(
      `- Período: ${range(month.periodo.inicioLocal, month.periodo.fimLocal)}. Profecção mensal: casa ${month.profeccaoMensal.casa}, signo de ${month.profeccaoMensal.signo}, senhor ${month.profeccaoMensal.senhor}.`,
    );
    if (month.eventos.length === 0) {
      monthBlocks.push('- Nenhum evento exato neste mês solar.');
    } else {
      for (const event of month.eventos) monthBlocks.push(...renderEvent(event));
    }
  }
  appendBlock(lines, monthBlocks);

  appendBlock(lines, renderActiveTransitsBlock(view.transitosAtivos));
  appendBlock(lines, renderInstructions('anual, com panorama do ano solar e orientação mês a mês'));
  return `${lines.join('\n')}\n`;
}

export function renderYearPrompts(view: ViewDto): { anual: string; meses: string[] } {
  if (view.tipo !== 'ano' || !view.detalhes.meses) {
    throw new Error('renderYearPrompts exige uma visão anual completa.');
  }
  return {
    anual: renderAnnualPrompt(view),
    meses: view.detalhes.meses.map((month) => renderPeriodPrompt(monthViewFromYear(view, month))),
  };
}

export function renderPromptForView(view: ViewDto): string {
  return view.tipo === 'ano' ? renderAnnualPrompt(view) : renderPeriodPrompt(view);
}
