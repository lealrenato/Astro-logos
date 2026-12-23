// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../web/src/App';
import { generateMap, validateTime } from '../web/src/api';
import { STORAGE_KEY } from '../web/src/storage';
import { makeNatalResponse, makeYearResponse } from './web-fixtures';

const mocks = vi.hoisted(() => ({
  generateMap: vi.fn(),
  validateTime: vi.fn(),
  downloadChartSvg: vi.fn(),
  downloadChartPdf: vi.fn(),
}));

vi.mock('../web/src/chart-export', () => ({
  downloadChartSvg: mocks.downloadChartSvg,
  downloadChartPdf: mocks.downloadChartPdf,
}));

vi.mock('../web/src/api', () => {
  class ApiClientError extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly codigo: string,
    ) {
      super(message);
      this.name = 'ApiClientError';
    }
  }
  return {
    ApiClientError,
    generateMap: mocks.generateMap,
    validateTime: mocks.validateTime,
  };
});

vi.mock('../web/src/components/LocationPicker', () => ({
  LocationPicker: (props: any) => {
    const isReturn = props.id === 'recorte-location';
    const picked = isReturn
      ? { latitude: -22.9068, longitude: -43.1729, nome: 'Rio de Janeiro, RJ' }
      : { latitude: -23.5505, longitude: -46.6333, nome: 'São Paulo, SP' };
    return (
      <div data-testid={`picker-${props.id}`}>
        <span>{props.label}</span>
        <span data-testid={`picker-value-${props.id}`}>{props.value?.nome ?? 'vazio'}</span>
        <button
          type="button"
          onClick={() => {
            props.onChange(picked);
            props.onTimezoneDetected?.('America/Sao_Paulo');
          }}
        >
          Selecionar {props.label}
        </button>
        {props.error ? <p role="alert">{props.error}</p> : null}
      </div>
    );
  },
}));

const mockedGenerate = vi.mocked(generateMap);
const mockedValidate = vi.mocked(validateTime);

const NY_OPTIONS = [
  {
    offsetMinutes: -240,
    localIso: '2026-11-01T01:30:00.000-04:00',
    utcIso: '2026-11-01T05:30:00.000Z',
  },
  {
    offsetMinutes: -300,
    localIso: '2026-11-01T01:30:00.000-05:00',
    utcIso: '2026-11-01T06:30:00.000Z',
  },
];

function mockValidation(): void {
  mockedValidate.mockImplementation(async (payload) => {
    const { data, hora, fuso, utcOffsetMinutes } = payload;
    const base = { data, hora, fuso };
    if (data === '2018-11-04' && hora.startsWith('00:30') && fuso === 'America/Sao_Paulo') {
      return {
        status: 'nonexistent',
        mensagem: 'Horário inexistente em America/Sao_Paulo: 2018-11-04 00:30:00 (provavelmente início de horário de verão).',
        ...base,
      };
    }
    if (data === '2026-11-01' && hora.startsWith('01:30') && fuso === 'America/New_York') {
      if (utcOffsetMinutes === undefined) {
        return { status: 'ambiguous', mensagem: 'Horário ambíguo em America/New_York.', ...base, opcoes: NY_OPTIONS };
      }
      const chosen = NY_OPTIONS.find((option) => option.offsetMinutes === utcOffsetMinutes);
      if (!chosen) throw new Error('offset inválido');
      return { status: 'ok', ...base, opcao: chosen };
    }
    return {
      status: 'ok',
      ...base,
      opcao: {
        offsetMinutes: -180,
        localIso: `${data}T${hora}:00.000-03:00`,
        utcIso: `${data}T${hora}:00.000Z`,
      },
    };
  });
}

function setupUser() {
  const user = userEvent.setup();
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
  return { user, writeText };
}

async function fillBirth(user: ReturnType<typeof userEvent.setup>, withName = true): Promise<void> {
  await user.click(screen.getByRole('button', { name: 'Selecionar Local de nascimento' }));
  if (withName) {
    await user.type(screen.getByLabelText('Nome (opcional)'), 'Pessoa de Exemplo');
  }
  fireEvent.change(screen.getByLabelText('Data de nascimento'), { target: { value: '1990-05-15' } });
  fireEvent.change(screen.getByLabelText('Hora de nascimento'), { target: { value: '14:30' } });
  await screen.findByText(/Horário válido \(UTC-03:00\)/, {}, { timeout: 3000 });
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mockValidation();
  mockedGenerate.mockResolvedValue(makeYearResponse());
  mocks.downloadChartPdf.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
    configurable: true,
  });
  Object.defineProperty(URL, 'createObjectURL', {
    value: vi.fn(() => 'blob:mock'),
    configurable: true,
    writable: true,
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    value: vi.fn(),
    configurable: true,
    writable: true,
  });
});

describe('App — formulário e geração', () => {
  it('mostra o estado inicial e preenche o fuso ao escolher o local', async () => {
    const { user } = setupUser();
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Seu resultado aparece aqui' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dados de nascimento' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'O que gerar' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Selecionar Local de nascimento' }));
    expect(screen.getByLabelText('Fuso horário (IANA)')).toHaveValue('America/Sao_Paulo');
    expect(screen.getByTestId('picker-value-birth-location')).toHaveTextContent('São Paulo, SP');
  });

  it('valida campos obrigatórios antes de chamar a API', async () => {
    const { user } = setupUser();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Gerar mapa' }));
    expect(mockedGenerate).not.toHaveBeenCalled();
    expect(screen.getByText('Informe a data de nascimento.')).toBeInTheDocument();
    expect(screen.getByText('Informe a hora de nascimento.')).toBeInTheDocument();
    expect(screen.getByText('Selecione o local de nascimento pela busca ou clicando no mapa.')).toBeInTheDocument();
    expect(screen.getByText('Revise os campos destacados antes de gerar.')).toBeInTheDocument();
  });

  it('gera o ano solar, exibe resumo com 12 meses e permite navegar entre JSON e prompts', async () => {
    const { user, writeText } = setupUser();
    render(<App />);
    await fillBirth(user);

    fireEvent.change(screen.getByLabelText('Ano de aniversário'), { target: { value: '2026' } });
    await user.click(screen.getByRole('button', { name: 'Gerar mapa' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Ano solar 2026 — 36 anos' }),
    ).toBeInTheDocument();

    expect(mockedGenerate).toHaveBeenCalledTimes(1);
    expect(mockedGenerate).toHaveBeenCalledWith({
      nascimento: {
        nome: 'Pessoa de Exemplo',
        data: '1990-05-15',
        hora: '14:30',
        fuso: 'America/Sao_Paulo',
        latitude: -23.5505,
        longitude: -46.6333,
        local: 'São Paulo, SP',
        utcOffsetMinutes: -180,
      },
      recorte: { tipo: 'ano', ano: 2026 },
    });

    // Aba Leitura é o padrão; Mapa astral: roda zodiacal natal + retorno solar
    expect(screen.getByRole('tab', { name: 'Leitura' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Identidade' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Mapa astral' }));
    // Abre no mapa do recorte (retorno solar); o natal é escolhido no seletor.
    expect(screen.getByRole('img', { name: 'Retorno solar 2026 — Pessoa de Exemplo' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mapa natal' }));
    const natalWheel = screen.getByRole('img', { name: 'Mapa natal — Pessoa de Exemplo' });
    expect(natalWheel).toBeInTheDocument();
    expect(natalWheel).toHaveTextContent('Sol em Touro · Lua em Sagitário · Ascendente em Virgem');
    expect(natalWheel).toHaveTextContent('Casa 1 em Virgem');

    const picker = screen.getByRole('group', { name: 'Mapa exibido' });
    expect(within(picker).getByRole('button', { name: 'Mapa natal' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(picker).getByRole('button', { name: 'Retorno solar' })).toBeInTheDocument();
    expect(within(picker).queryByRole('button', { name: 'Mapa do instante' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Baixar SVG' }));
    expect(mocks.downloadChartSvg).toHaveBeenCalledWith(
      'ano-mapa-natal.svg',
      expect.stringContaining('data-angle="ASC"'),
    );

    await user.click(within(picker).getByRole('button', { name: 'Retorno solar' }));
    expect(
      await screen.findByRole('img', { name: 'Retorno solar 2026 — Pessoa de Exemplo' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Baixar PDF' }));
    await waitFor(() =>
      expect(mocks.downloadChartPdf).toHaveBeenCalledWith(
        'ano-retorno-solar.pdf',
        expect.stringContaining('Retorno solar 2026 — Pessoa de Exemplo'),
      ),
    );

    // Aba Resumo
    await user.click(screen.getByRole('tab', { name: 'Resumo' }));
    expect(screen.getByRole('tab', { name: 'Resumo' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Período' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Retorno solar' })).toBeInTheDocument();
    expect(screen.getAllByText('Casa 1 em Virgem').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Júpiter em trígono ao Sol natal').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/^Mês solar \d+ de 12 — ano solar 2026$/)).toHaveLength(12);
    expect(screen.getAllByText('Mercúrio').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Retrógrado').length).toBeGreaterThan(0);

    // Prompt anual, prompt mensal e cópia
    await user.click(screen.getByRole('tab', { name: 'Prompts' }));
    const promptPre = screen.getByLabelText('Prompt anual');
    expect(promptPre).toHaveTextContent('Prompt anual de teste.');
    await user.selectOptions(screen.getByLabelText('Prompt exibido'), 'mes-3');
    expect(screen.getByLabelText('Mês 3')).toHaveTextContent('Prompt mensal de teste 3.');
    expect(screen.getByRole('button', { name: 'Baixar prompt-mes-03.md' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Copiar este prompt' }));
    expect(writeText).toHaveBeenCalledWith(
      '# Leitura astrológica — Mês solar 3\n\nPrompt mensal de teste 3.',
    );
    expect(await screen.findByRole('button', { name: 'Prompt copiado!' })).toBeInTheDocument();

    // Aba JSON
    await user.click(screen.getByRole('tab', { name: 'JSON' }));
    const jsonPre = screen.getByLabelText('Documento JSON');
    expect(jsonPre).toHaveTextContent('"versaoSchema": "1.0"');
    expect(jsonPre).toHaveTextContent('Ano solar 2026 — 36 anos');

    // Copiar e baixar
    await user.click(screen.getByRole('button', { name: 'Copiar JSON' }));
    expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining('"tipo": "ano"'));

    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: 'Baixar JSON' }));
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(anchorClick).toHaveBeenCalledTimes(1);
    anchorClick.mockRestore();

    // Cabeçalho copia o prompt principal
    await user.click(screen.getByRole('button', { name: 'Copiar prompt' }));
    expect(writeText).toHaveBeenLastCalledWith(
      '# Leitura astrológica — Ano solar 2026 — 36 anos\n\nPrompt anual de teste.',
    );
  });

  it('trata horário ambíguo de DST com escolha da ocorrência e envia utcOffsetMinutes', async () => {
    mockedGenerate.mockResolvedValue(makeNatalResponse());
    const { user } = setupUser();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Selecionar Local de nascimento' }));
    fireEvent.change(screen.getByLabelText('Data de nascimento'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('Hora de nascimento'), { target: { value: '01:30' } });
    fireEvent.change(screen.getByLabelText('Fuso horário (IANA)'), {
      target: { value: 'America/New_York' },
    });

    expect(
      await screen.findByText('Horário ambíguo no fim do horário de verão', {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    // Sem escolher, a geração é bloqueada.
    await user.click(screen.getByRole('button', { name: 'Gerar mapa' }));
    expect(mockedGenerate).not.toHaveBeenCalled();
    expect(
      screen.getByText('Esse horário ocorre duas vezes nesse dia. Escolha qual ocorrência corresponde ao nascimento.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /segunda ocorrência/ }));
    expect(await screen.findByText(/Horário válido \(UTC-05:00\)/, {}, { timeout: 3000 })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /^Mapa natal/ }));
    await user.click(screen.getByRole('button', { name: 'Gerar mapa' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Mapa natal — Pessoa de Exemplo' }),
    ).toBeInTheDocument();
    expect(mockedGenerate).toHaveBeenCalledWith({
      nascimento: {
        data: '2026-11-01',
        hora: '01:30',
        fuso: 'America/New_York',
        latitude: -23.5505,
        longitude: -46.6333,
        local: 'São Paulo, SP',
        utcOffsetMinutes: -300,
      },
      recorte: { tipo: 'natal' },
    });
  });

  it('bloqueia horário inexistente no início do horário de verão', async () => {
    const { user } = setupUser();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Selecionar Local de nascimento' }));
    fireEvent.change(screen.getByLabelText('Data de nascimento'), { target: { value: '2018-11-04' } });
    fireEvent.change(screen.getByLabelText('Hora de nascimento'), { target: { value: '00:30' } });

    expect(await screen.findByText('Horário inexistente', {}, { timeout: 3000 })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gerar mapa' }));
    expect(mockedGenerate).not.toHaveBeenCalled();
    expect(screen.getByText('Revise os campos destacados antes de gerar.')).toBeInTheDocument();
  });

  it('gera dia com hora e local do instante diferente do nascimento', async () => {
    const { user } = setupUser();
    render(<App />);
    await fillBirth(user);

    await user.click(screen.getByRole('radio', { name: /^Dia/ }));
    fireEvent.change(screen.getByLabelText('Data de referência'), { target: { value: '2026-05-15' } });
    fireEvent.change(screen.getByLabelText('Hora do mapa (opcional)'), { target: { value: '10:00' } });

    await waitFor(
      () => {
        expect(screen.getAllByText(/Horário válido \(UTC-03:00\)/)).toHaveLength(2);
      },
      { timeout: 3000 },
    );

    const sameLocation = screen.getByRole('checkbox', { name: 'Usar o mesmo local do nascimento' });
    expect(sameLocation).toBeChecked();
    await user.click(sameLocation);

    // Sem escolher o local do instante, a geração é bloqueada.
    await user.click(screen.getByRole('button', { name: 'Gerar mapa' }));
    expect(mockedGenerate).not.toHaveBeenCalled();
    expect(
      screen.getByText('Selecione o local do mapa do instante pela busca ou clicando no mapa.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Selecionar Local do mapa do instante' }));
    expect(screen.getByTestId('picker-value-recorte-location')).toHaveTextContent('Rio de Janeiro, RJ');

    await user.click(screen.getByRole('button', { name: 'Gerar mapa' }));
    await waitFor(() => expect(mockedGenerate).toHaveBeenCalledTimes(1));
    expect(mockedGenerate).toHaveBeenCalledWith({
      nascimento: {
        nome: 'Pessoa de Exemplo',
        data: '1990-05-15',
        hora: '14:30',
        fuso: 'America/Sao_Paulo',
        latitude: -23.5505,
        longitude: -46.6333,
        local: 'São Paulo, SP',
        utcOffsetMinutes: -180,
      },
      recorte: { tipo: 'dia', data: '2026-05-15', hora: '10:00', utcOffsetMinutes: -180 },
      opcoes: {
        localRetorno: { latitude: -22.9068, longitude: -43.1729, nome: 'Rio de Janeiro, RJ' },
      },
    });
  });

  it('restaura a última ficha do localStorage e limpa os dados salvos', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        birth: {
          nome: 'Ficha Salva',
          data: '1985-03-10',
          hora: '08:15',
          fuso: 'America/Sao_Paulo',
          latitude: -23.5505,
          longitude: -46.6333,
          local: 'São Paulo, SP',
        },
        recorte: { tipo: 'semana', ano: '2026', data: '2026-06-14', hora: '' },
        sameLocation: true,
        localRetorno: { latitude: null, longitude: null },
        fusoLeitura: '',
      }),
    );

    const { user } = setupUser();
    render(<App />);

    expect(screen.getByLabelText('Nome (opcional)')).toHaveValue('Ficha Salva');
    expect(screen.getByLabelText('Data de nascimento')).toHaveValue('1985-03-10');
    expect(screen.getByLabelText('Hora de nascimento')).toHaveValue('08:15');
    expect(screen.getByLabelText('Fuso horário (IANA)')).toHaveValue('America/Sao_Paulo');
    expect(screen.getByTestId('picker-value-birth-location')).toHaveTextContent('São Paulo, SP');
    expect(screen.getByRole('radio', { name: /^Semana/ })).toBeChecked();
    expect(screen.getByLabelText('Data de referência')).toHaveValue('2026-06-14');

    await user.click(screen.getByRole('button', { name: 'Limpar dados salvos' }));

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByLabelText('Nome (opcional)')).toHaveValue('');
    expect(screen.getByLabelText('Data de nascimento')).toHaveValue('');
    expect(screen.getByLabelText('Hora de nascimento')).toHaveValue('');
    expect(screen.getByLabelText('Fuso horário (IANA)')).toHaveValue('');
    expect(screen.getByRole('radio', { name: /^Ano solar/ })).toBeChecked();
    expect(screen.getByRole('heading', { name: 'Seu resultado aparece aqui' })).toBeInTheDocument();
  });

  it('exibe o mapa natal em SVG, baixa o arquivo e mostra erro amigável quando o PDF falha', async () => {
    mockedGenerate.mockResolvedValue(makeNatalResponse());
    mocks.downloadChartPdf.mockRejectedValueOnce(new Error('falha ao gerar PDF'));
    const { user } = setupUser();
    render(<App />);
    await fillBirth(user);

    await user.click(screen.getByRole('radio', { name: /^Mapa natal/ }));
    await user.click(screen.getByRole('button', { name: 'Gerar mapa' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Mapa natal — Pessoa de Exemplo' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Leitura' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { name: 'Identidade' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Mapa astral' }));
    expect(screen.getByRole('img', { name: 'Mapa natal — Pessoa de Exemplo' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Mapa exibido' })).not.toBeInTheDocument();

    let printedAs = '';
    const print = vi.spyOn(window, 'print').mockImplementation(() => {
      printedAs = document.title;
    });
    await user.click(screen.getByRole('button', { name: 'Imprimir' }));
    expect(print).toHaveBeenCalled();
    expect(printedAs).toBe('mapa astrologos Pessoa natal');
    expect(screen.getByRole('tab', { name: 'Leitura' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: 'Gerar PDF' })).toBeEnabled();
    await user.click(screen.getByRole('tab', { name: 'Mapa astral' }));

    await user.click(screen.getByRole('button', { name: 'Baixar SVG' }));
    expect(mocks.downloadChartSvg).toHaveBeenCalledWith('mapa-natal.svg', expect.stringContaining('Casa 1'));

    await user.click(screen.getByRole('button', { name: 'Baixar PDF' }));
    expect(
      await screen.findByText('Não foi possível gerar o PDF. Tente baixar o SVG.'),
    ).toBeInTheDocument();
    expect(mocks.downloadChartPdf).toHaveBeenCalledWith('mapa-natal.pdf', expect.stringContaining('<svg'));
  });

  it('mostra erro amigável quando o servidor local falha na geração', async () => {
    mockedGenerate.mockRejectedValue(new Error('Ocorreu um erro interno ao processar a solicitação.'));
    const { user } = setupUser();
    render(<App />);
    await fillBirth(user);

    fireEvent.change(screen.getByLabelText('Ano de aniversário'), { target: { value: '2026' } });
    await user.click(screen.getByRole('button', { name: 'Gerar mapa' }));

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Não foi possível gerar')).toBeInTheDocument();
    expect(within(alert).getByText('Ocorreu um erro interno ao processar a solicitação.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gerar mapa' })).toBeEnabled();
  });
});
