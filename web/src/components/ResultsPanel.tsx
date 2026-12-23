import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { interpretar } from '../../../src/interpretation.js';
import { downloadReadingPdf } from '../reading-export';
import { downloadText } from '../browser';
import type { GenerateResponse } from '../types';
import { CopyButton } from './CopyButton';
import { JsonViewer } from './JsonViewer';
import { LeituraView } from './LeituraView';
import { MapaView, monthlyWheels } from './MapaView';
import { PromptViewer } from './PromptViewer';
import { SummaryView } from './SummaryView';

export interface ResultsPanelProps {
  result: GenerateResponse;
}

type ResultTab = 'leitura' | 'mapa' | 'resumo' | 'json' | 'prompt';

function resultHeading(result: GenerateResponse): { title: string; subtitle: string } {
  const doc = result.documento;
  if (doc.tipo === 'natal') {
    const name = doc.nascimento.nome;
    return {
      title: name ? `Mapa natal — ${name}` : 'Mapa natal',
      subtitle: 'Dados de nascimento, posições, casas e aspectos do mapa natal.',
    };
  }
  const name = doc.nascimento.nome;
  return {
    title: doc.periodo.rotulo,
    subtitle: name ? `Mapa de ${name} — fuso de leitura ${doc.fusoLeitura}` : `Fuso de leitura ${doc.fusoLeitura}`,
  };
}

/** Ex.: "mapa astrologos Renato mensal". */
function reportName(result: GenerateResponse): string {
  const doc = result.documento;
  const firstName = doc.nascimento.nome?.trim().split(/\s+/)[0]?.replace(/[\\/:*?"<>|]/g, '');
  const weekly =
    doc.tipo === 'semana' ||
    (doc.tipo !== 'natal' && (doc.detalhes.mapasDoRecorte ?? []).some((m) => m.id.startsWith('sem-')));
  const kind = weekly
    ? 'semanal'
    : { natal: 'natal', ano: 'anual', civil: 'mensal', mes: 'mensal', semana: 'semanal', dia: 'diario' }[doc.tipo];
  return ['mapa astrologos', firstName, kind].filter(Boolean).join(' ');
}

export function ResultsPanel({ result }: ResultsPanelProps) {
  const [tab, setTab] = useState<ResultTab>('leitura');

  const [pdfState, setPdfState] = useState<'idle' | 'loading' | 'error'>('idle');

  useEffect(() => {
    setTab('leitura');
    setPdfState('idle');
  }, [result]);

  const { title, subtitle } = resultHeading(result);
  const json = JSON.stringify(result.documento, null, 2);
  const fileBase = result.arquivos.json.replace(/\.json$/i, '') || result.tipo;
  const tabs: Array<{ id: ResultTab; label: string }> = [
    { id: 'leitura', label: 'Leitura' },
    { id: 'mapa', label: 'Mapa astral' },
    { id: 'resumo', label: 'Resumo' },
    { id: 'json', label: 'JSON' },
    { id: 'prompt', label: result.prompts.meses?.length ? 'Prompts' : 'Prompt' },
  ];

  const handlePdf = async (): Promise<void> => {
    setPdfState('loading');
    try {
      await downloadReadingPdf({
        filename: `${reportName(result)}.pdf`,
        title: result.documento.nascimento.nome ? `${title} - ${result.documento.nascimento.nome}` : title,
        reading: interpretar(result.documento),
        wheels: monthlyWheels(result.documento),
      });
      setPdfState('idle');
    } catch {
      setPdfState('error');
    }
  };

  const handlePrint = (): void => {
    // Imprime sempre a leitura, mesmo que outra aba esteja aberta.
    flushSync(() => setTab('leitura'));
    // O navegador usa o título da página como nome ao salvar a impressão em PDF.
    const previousTitle = document.title;
    document.title = reportName(result);
    window.print();
    document.title = previousTitle;
  };

  return (
    <div className="results-card" aria-live="polite">
      <div className="results-head">
        <div>
          <p className="eyebrow">Resultado gerado</p>
          <h2>{title}</h2>
          <p className="muted">{subtitle}</p>
        </div>
        <div className="results-actions">
          <button
            type="button"
            className="button button--primary button--small"
            onClick={handlePdf}
            disabled={pdfState === 'loading'}
            aria-busy={pdfState === 'loading'}
          >
            {pdfState === 'loading' ? 'Criando o PDF…' : 'Gerar PDF'}
          </button>
          <button type="button" className="button button--ghost button--small" onClick={handlePrint}>
            Imprimir
          </button>
          <CopyButton
            text={result.prompts.principal}
            label="Copiar prompt"
            copiedLabel="Prompt copiado!"
            className="button button--primary button--small"
          />
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => downloadText(result.arquivos.json, json, 'application/json')}
          >
            Baixar JSON
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() =>
              downloadText(result.arquivos.prompt, result.prompts.principal, 'text/markdown')
            }
          >
            Baixar prompt
          </button>
        </div>
      </div>

      {pdfState === 'error' ? (
        <p className="field-error" role="alert">
          Não foi possível criar o PDF. Use Imprimir e escolha “Salvar como PDF”.
        </p>
      ) : null}

      <div className="tabs" role="tablist" aria-label="Visualizações do resultado">
        {tabs.map((item) => (
          <button
            key={item.id}
            id={`tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            className={`tab${tab === item.id ? ' tab--active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        id={`panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="tab-panel"
      >
        {tab === 'leitura' ? <LeituraView documento={result.documento} /> : null}
        {tab === 'mapa' ? (
          <MapaView key={result.arquivos.json} documento={result.documento} fileBase={fileBase} />
        ) : null}
        {tab === 'resumo' ? <SummaryView documento={result.documento} /> : null}
        {tab === 'json' ? <JsonViewer documento={result.documento} filename={result.arquivos.json} /> : null}
        {tab === 'prompt' ? <PromptViewer prompts={result.prompts} /> : null}
      </div>
    </div>
  );
}
