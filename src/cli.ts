#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Command } from 'commander';
import {
  buildCivilYearView,
  buildDayView,
  buildMonthView,
  buildNatalDocument,
  buildWeekView,
  buildYearView,
  createAstroContext,
  TimelineStore,
  type AstroContext,
} from './views.js';
import { DEFAULT_ORB_SETTINGS } from './types.js';
import {
  loadBirthFile,
  loadOrbConfigFile,
} from './config.js';
import { createProvider } from './ephemeris.js';
import {
  renderAnnualPrompt,
  renderNatalPrompt,
  renderPeriodPrompt,
  renderYearPrompts,
} from './prompt.js';
import {
  assertDateString,
  assertTimezone,
  currentYearInZone,
  todayInZone,
} from './time.js';

interface CommonInputOptions {
  nascimento: string;
  fuso?: string;
  config?: string;
  out?: string;
  stdout?: boolean;
  prompt?: boolean;
  localLat?: number;
  localLon?: number;
  localNome?: string;
}

interface OutputOptions {
  out?: string;
  stdout?: boolean;
  prompt?: boolean;
}

function parseFiniteNumber(value: string, optionName: string): number {
  const parsed = Number(value.replace(',', '.'));
  if (!Number.isFinite(parsed)) {
    throw new Error(`Valor inválido para ${optionName}: "${value}".`);
  }
  return parsed;
}

function addInputOptions(command: Command): Command {
  return command
    .requiredOption('--nascimento <arquivo>', 'arquivo JSON com a ficha de nascimento')
    .option('--fuso <iana>', 'fuso IANA de leitura (padrão: o do nascimento)')
    .option('--config <arquivo>', 'arquivo JSON com orbes personalizados');
}

function addOutputOptions(command: Command): Command {
  return command
    .option('--out <diretorio>', 'diretório de saída (padrão: ./saida/<recorte>)')
    .option('--stdout', 'imprime o JSON na saída padrão em vez de gravar os arquivos padrão')
    .option('--prompt', 'imprime o prompt na saída padrão em vez de gravar os arquivos padrão');
}

function addLocationOptions(command: Command): Command {
  return command
    .option('--local-lat <graus>', 'latitude do local do retorno solar / mapa do instante', (v) =>
      parseFiniteNumber(v, '--local-lat'),
    )
    .option('--local-lon <graus>', 'longitude do local do retorno solar / mapa do instante', (v) =>
      parseFiniteNumber(v, '--local-lon'),
    )
    .option('--local-nome <nome>', 'nome do local do retorno solar / mapa do instante');
}

function validateOutputOptions(options: OutputOptions): void {
  if (options.stdout && options.prompt) {
    throw new Error('Use --stdout ou --prompt, não os dois juntos.');
  }
}

function buildContext(options: CommonInputOptions): AstroContext {
  const birth = loadBirthFile(options.nascimento);
  const orbSettings = options.config ? loadOrbConfigFile(options.config) : DEFAULT_ORB_SETTINGS;
  const readingTimezone = options.fuso ?? birth.timezone;
  assertTimezone(readingTimezone);
  const provider = createProvider();

  const hasLocationOverride = options.localLat !== undefined || options.localLon !== undefined;
  if ((options.localLat === undefined) !== (options.localLon === undefined)) {
    throw new Error('Informe --local-lat e --local-lon juntos.');
  }
  const returnLocation = {
    latitude: options.localLat ?? birth.latitude,
    longitude: options.localLon ?? birth.longitude,
    ...(options.localNome
      ? { place: options.localNome }
      : !hasLocationOverride && birth.place
        ? { place: birth.place }
        : {}),
  };

  return createAstroContext({
    natal: birth,
    provider,
    orbSettings,
    readingTimezone,
    returnLocation,
  });
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

interface Artifact {
  name: string;
  content: string;
}

function writeArtifacts(
  options: OutputOptions,
  defaultDir: string,
  artifacts: Artifact[],
  printJson: unknown,
  printPromptText: string,
): void {
  validateOutputOptions(options);
  const shouldWrite = Boolean(options.out) || (!options.stdout && !options.prompt);
  if (shouldWrite) {
    const dir = resolve(options.out ?? defaultDir);
    mkdirSync(dir, { recursive: true });
    for (const artifact of artifacts) {
      writeFileSync(resolve(dir, artifact.name), artifact.content, 'utf8');
    }
    console.log(`Arquivos gerados em ${dir}:`);
    for (const artifact of artifacts) console.log(`- ${artifact.name}`);
  }
  if (options.stdout) {
    console.log(JSON.stringify(printJson, null, 2));
  }
  if (options.prompt) {
    process.stdout.write(printPromptText);
  }
}

async function runSafely(action: () => void | Promise<void>): Promise<void> {
  try {
    await action();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Erro: ${message}`);
    process.exitCode = 1;
  }
}

function validateYearString(value: string): number {
  if (!/^\d{4}$/.test(value)) {
    throw new Error(`Ano inválido: "${value}". Use quatro dígitos, por exemplo 2027.`);
  }
  return Number(value);
}

const program = new Command();
program
  .name('astrologos')
  .description('Gerador de leitura astrológica anual, mês a mês, semana a semana ou por data específica.')
  .version('1.0.0');

addInputOptions(addOutputOptions(program.command('natal').description('gera o mapa natal em JSON e um prompt de leitura')))
  .action((options: CommonInputOptions) =>
    runSafely(() => {
      const ctx = buildContext(options);
      const doc = buildNatalDocument(ctx);
      const prompt = renderNatalPrompt(doc);
      writeArtifacts(
        options,
        'saida/natal',
        [
          { name: 'natal.json', content: `${JSON.stringify(doc, null, 2)}\n` },
          { name: 'prompt-natal.md', content: prompt },
        ],
        doc,
        prompt,
      );
    }),
  );

addLocationOptions(
  addOutputOptions(
    addInputOptions(
      program
        .command('ano')
        .description('gera o ano solar (retorno solar a retorno solar) com 12 meses solares')
        .option('--ano <aaaa>', 'ano de aniversário do início do ano solar (padrão: ano atual)'),
    ),
  ),
).action((options: CommonInputOptions & { ano?: string }) =>
  runSafely(() => {
    const ctx = buildContext(options);
    const year = options.ano ? validateYearString(options.ano) : currentYearInZone(ctx.readingTimezone);
    const store = new TimelineStore(ctx);
    const view = buildYearView(ctx, year, store);
    const prompts = renderYearPrompts(view);
    const artifacts: Artifact[] = [
      { name: 'ano.json', content: `${JSON.stringify(view, null, 2)}\n` },
      { name: 'prompt-ano.md', content: prompts.anual },
      ...prompts.meses.map((content, index) => ({
        name: `prompt-mes-${pad2(index + 1)}.md`,
        content,
      })),
    ];
    writeArtifacts(options, `saida/ano-${year}`, artifacts, view, prompts.anual);
  }),
);

addOutputOptions(
  addInputOptions(
    program
      .command('ano-civil')
      .description('gera um ano do calendário (janeiro a dezembro) e seu prompt')
      .option('--ano <aaaa>', 'ano do calendário (padrão: ano atual)')
      .option('--semanas', 'divide semana a semana em vez de mês a mês'),
  ),
).action((options: CommonInputOptions & { ano?: string; semanas?: boolean }) =>
  runSafely(() => {
    const ctx = buildContext(options);
    const year = options.ano ? validateYearString(options.ano) : currentYearInZone(ctx.readingTimezone);
    const view = buildCivilYearView(ctx, year, new TimelineStore(ctx), options.semanas ? 'semanas' : 'meses');
    const prompt = renderPeriodPrompt(view);
    writeArtifacts(
      options,
      `saida/ano-civil-${year}`,
      [
        { name: 'ano-civil.json', content: `${JSON.stringify(view, null, 2)}\n` },
        { name: 'prompt-ano-civil.md', content: prompt },
      ],
      view,
      prompt,
    );
  }),
);

addOutputOptions(
  addInputOptions(
    program
      .command('mes')
      .description('gera um mês solar (1/12 do ano solar) e seu prompt')
      .option('--data <aaaa-mm-dd>', 'data de referência (padrão: hoje no fuso de leitura)'),
  ),
).action((options: CommonInputOptions & { data?: string }) =>
  runSafely(() => {
    const ctx = buildContext(options);
    const date = options.data ?? todayInZone(ctx.readingTimezone);
    assertDateString(date);
    const store = new TimelineStore(ctx);
    const view = buildMonthView(ctx, date, store);
    const prompt = renderPeriodPrompt(view);
    const defaultDir = `saida/mes-solar-${view.periodo.anoAniversario}-${pad2(view.periodo.numeroMes ?? 1)}`;
    writeArtifacts(
      options,
      defaultDir,
      [
        { name: 'mes.json', content: `${JSON.stringify(view, null, 2)}\n` },
        { name: 'prompt-mes.md', content: prompt },
      ],
      view,
      prompt,
    );
  }),
);

addOutputOptions(
  addInputOptions(
    program
      .command('semana')
      .description('gera uma semana de calendário (segunda a domingo) e seu prompt')
      .option('--data <aaaa-mm-dd>', 'data de referência (padrão: hoje no fuso de leitura)'),
  ),
).action((options: CommonInputOptions & { data?: string }) =>
  runSafely(() => {
    const ctx = buildContext(options);
    const date = options.data ?? todayInZone(ctx.readingTimezone);
    assertDateString(date);
    const store = new TimelineStore(ctx);
    const view = buildWeekView(ctx, date, store);
    const prompt = renderPeriodPrompt(view);
    writeArtifacts(
      options,
      `saida/semana-${view.periodo.dataLocal ?? date}`,
      [
        { name: 'semana.json', content: `${JSON.stringify(view, null, 2)}\n` },
        { name: 'prompt-semana.md', content: prompt },
      ],
      view,
      prompt,
    );
  }),
);

addLocationOptions(
  addOutputOptions(
    addInputOptions(
      program
        .command('dia')
        .description('gera um dia inteiro e, com --hora, também o mapa do instante exato')
        .option('--data <aaaa-mm-dd>', 'data de referência (padrão: hoje no fuso de leitura)')
        .option('--hora <hh:mm[:ss]>', 'hora local opcional para gerar o mapa do instante')
        .option('--utc-offset <minutos>', 'desambiguação de horário repetido em DST', (v) => {
          const parsed = Number(v);
          if (!Number.isInteger(parsed)) throw new Error(`Valor inválido para --utc-offset: "${v}".`);
          return parsed;
        }),
    ),
  ),
).action((options: CommonInputOptions & { data?: string; hora?: string; utcOffset?: number }) =>
  runSafely(() => {
    const ctx = buildContext(options);
    const date = options.data ?? todayInZone(ctx.readingTimezone);
    assertDateString(date);
    const store = new TimelineStore(ctx);
    const view = buildDayView(ctx, date, store, {
      hour: options.hora,
      utcOffsetMinutes: options.utcOffset,
    });
    const prompt = renderPeriodPrompt(view);
    writeArtifacts(
      options,
      `saida/dia-${date}`,
      [
        { name: 'dia.json', content: `${JSON.stringify(view, null, 2)}\n` },
        { name: 'prompt-dia.md', content: prompt },
      ],
      view,
      prompt,
    );
  }),
);

await program.parseAsync(process.argv);
