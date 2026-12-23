import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const projectRoot = resolve('.');
const birthFile = resolve('examples/ficha-exemplo.json');
const tempDirs: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'astrologos-cli-'));
  tempDirs.push(dir);
  return dir;
}

function runCli(args: string[]): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/cli.ts', ...args], {
    cwd: projectRoot,
    encoding: 'utf8',
    timeout: 60_000,
    env: { ...process.env, NO_COLOR: '1' },
  });
  return { status: result.status ?? -1, stdout: result.stdout, stderr: result.stderr };
}

function runCliOk(args: string[]): string {
  const result = runCli(args);
  if (result.status !== 0) {
    throw new Error(`CLI falhou (${result.status}): ${args.join(' ')}\n${result.stderr}`);
  }
  return result.stdout;
}

afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

describe('CLI astrologos', () => {
  it('natal --stdout imprime o documento JSON', () => {
    const stdout = runCliOk(['natal', '--nascimento', birthFile, '--stdout']);
    const doc = JSON.parse(stdout);
    expect(doc.tipo).toBe('natal');
    expect(doc.versaoSchema).toBe('1.0');
    expect(doc.mapaNatal.corpos).toHaveLength(10);
  });

  it.each(['--local-lat', '--local-lon'])('recusa %s sem a outra coordenada', (opcao) => {
    const result = runCli(['dia', '--nascimento', birthFile, opcao, '10', '--stdout']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Informe --local-lat e --local-lon juntos.');
  });

  it('natal --prompt imprime apenas o prompt', () => {
    const stdout = runCliOk(['natal', '--nascimento', birthFile, '--prompt']);
    expect(stdout.startsWith('# Leitura astrológica — Mapa natal')).toBe(true);
    expect(stdout).toContain('## Instruções para a leitura');
  });

  it('ano grava JSON, prompt anual e 12 prompts mensais no diretório indicado', () => {
    const out = tempDir();
    const stdout = runCliOk([
      'ano',
      '--nascimento',
      birthFile,
      '--ano',
      '2026',
      '--out',
      out,
    ]);
    expect(stdout).toContain('ano.json');
    const expected = [
      'ano.json',
      'prompt-ano.md',
      ...Array.from({ length: 12 }, (_, i) => `prompt-mes-${String(i + 1).padStart(2, '0')}.md`),
    ];
    for (const name of expected) {
      expect(existsSync(join(out, name))).toBe(true);
    }
    const year = JSON.parse(readFileSync(join(out, 'ano.json'), 'utf8'));
    expect(year.tipo).toBe('ano');
    expect(year.periodo.anoAniversario).toBe(2026);
    expect(year.detalhes.meses).toHaveLength(12);
    const promptAnual = readFileSync(join(out, 'prompt-ano.md'), 'utf8');
    expect(promptAnual).toContain('Ano solar 2026');
  });

  it('mes, semana e dia gravam arquivos em --out', () => {
    for (const [command, files, extra] of [
      ['mes', ['mes.json', 'prompt-mes.md'], ['--data', '2026-06-15']],
      ['semana', ['semana.json', 'prompt-semana.md'], ['--data', '2026-06-14']],
      ['dia', ['dia.json', 'prompt-dia.md'], ['--data', '2026-05-15', '--hora', '08:00']],
    ] as const) {
      const out = tempDir();
      runCliOk([command, '--nascimento', birthFile, ...extra, '--out', out]);
      for (const file of files) {
        expect(existsSync(join(out, file))).toBe(true);
      }
    }
  });

  it('dia --hora --stdout inclui o mapa do instante', () => {
    const stdout = runCliOk([
      'dia',
      '--nascimento',
      birthFile,
      '--data',
      '2026-05-15',
      '--hora',
      '08:00',
      '--stdout',
    ]);
    const day = JSON.parse(stdout);
    expect(day.tipo).toBe('dia');
    expect(day.detalhes.horaInformada).toBe(true);
    expect(day.detalhes.mapaDoInstante.instanteLocal).toBe('2026-05-15T08:00:00.000-03:00');
    expect(day.detalhes.mapaDoInstante.mapa.corpos).toHaveLength(10);
  });

  it('rejeita horário inexistente no início do horário de verão com código 1', () => {
    const result = runCli([
      'dia',
      '--nascimento',
      birthFile,
      '--fuso',
      'America/New_York',
      '--data',
      '2026-03-08',
      '--hora',
      '02:30',
      '--stdout',
    ]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/inexistente/);
    expect(result.stdout).toBe('');
  });

  it('desambigua horário repetido no fim do horário de verão com --utc-offset', () => {
    const common = [
      'dia',
      '--nascimento',
      birthFile,
      '--fuso',
      'America/New_York',
      '--data',
      '2026-11-01',
      '--hora',
      '01:30',
      '--stdout',
    ];
    const ambiguous = runCli(common);
    expect(ambiguous.status).toBe(1);
    expect(ambiguous.stderr).toMatch(/ambíguo/);

    const first = JSON.parse(runCliOk([...common, '--utc-offset', '-240']));
    const second = JSON.parse(runCliOk([...common, '--utc-offset', '-300']));
    expect(first.detalhes.mapaDoInstante.instanteLocal).toBe('2026-11-01T01:30:00.000-04:00');
    expect(second.detalhes.mapaDoInstante.instanteLocal).toBe('2026-11-01T01:30:00.000-05:00');
  });

  it('rejeita --stdout e --prompt juntos e opções inválidas', () => {
    const both = runCli(['natal', '--nascimento', birthFile, '--stdout', '--prompt']);
    expect(both.status).toBe(1);
    expect(both.stderr).toMatch(/não os dois juntos/);

    const badYear = runCli(['ano', '--nascimento', birthFile, '--ano', '26', '--stdout']);
    expect(badYear.status).toBe(1);
    expect(badYear.stderr).toMatch(/Ano inválido/);

    const missing = runCli(['natal', '--nascimento', resolve('nao-existe.json'), '--stdout']);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toMatch(/Não foi possível ler a ficha de nascimento/);
  });

  it('usa --config e --local-* na geração', () => {
    const out = tempDir();
    runCliOk([
      'dia',
      '--nascimento',
      birthFile,
      '--config',
      resolve('examples/orbes-exemplo.json'),
      '--local-lat',
      '-22.9068',
      '--local-lon',
      '-43.1729',
      '--local-nome',
      'Rio de Janeiro',
      '--data',
      '2026-05-15',
      '--hora',
      '08:00',
      '--out',
      out,
    ]);
    const day = JSON.parse(readFileSync(join(out, 'dia.json'), 'utf8'));
    expect(day.detalhes.mapaDoInstante.local).toEqual({
      latitude: -22.9068,
      longitude: -43.1729,
      nome: 'Rio de Janeiro',
    });
  });
});
