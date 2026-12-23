import { useEffect, useState } from 'react';
import { downloadText } from '../browser';
import type { GenerateResponse } from '../types';
import { CopyButton } from './CopyButton';

export interface PromptViewerProps {
  prompts: GenerateResponse['prompts'];
}

export function PromptViewer({ prompts }: PromptViewerProps) {
  const months = prompts.meses ?? [];
  const [selected, setSelected] = useState<string>('principal');

  useEffect(() => {
    setSelected('principal');
  }, [prompts]);

  const selectedMonth = months.find((month) => `mes-${month.numeroMes}` === selected);
  const current = selectedMonth
    ? { content: selectedMonth.conteudo, filename: selectedMonth.arquivo, label: `Mês ${selectedMonth.numeroMes}` }
    : { content: prompts.principal, filename: prompts.arquivoPrincipal, label: months.length > 0 ? 'Prompt anual' : 'Prompt' };

  return (
    <div className="code-panel">
      <div className="code-panel__toolbar">
        {months.length > 0 ? (
          <div className="field field--inline">
            <label htmlFor="prompt-select">Prompt exibido</label>
            <select
              id="prompt-select"
              value={selected}
              onChange={(event) => setSelected(event.target.value)}
            >
              <option value="principal">Prompt anual</option>
              {months.map((month) => (
                <option key={month.numeroMes} value={`mes-${month.numeroMes}`}>
                  Mês {month.numeroMes} — {month.rotulo}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <span className="muted">{current.label}</span>
        )}
        <div className="code-panel__actions">
          <CopyButton text={current.content} label="Copiar este prompt" copiedLabel="Prompt copiado!" />
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={() => downloadText(current.filename, current.content, 'text/markdown')}
          >
            Baixar {current.filename}
          </button>
        </div>
      </div>
      <pre className="code-block code-block--prompt" tabIndex={0} aria-label={current.label}>
        {current.content}
      </pre>
    </div>
  );
}
