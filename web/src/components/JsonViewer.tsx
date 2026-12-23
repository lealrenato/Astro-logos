import { useMemo } from 'react';
import { downloadText } from '../browser';
import { CopyButton } from './CopyButton';

export interface JsonViewerProps {
  documento: unknown;
  filename: string;
}

export function JsonViewer({ documento, filename }: JsonViewerProps) {
  const json = useMemo(() => JSON.stringify(documento, null, 2), [documento]);

  return (
    <div className="code-panel">
      <div className="code-panel__actions">
        <CopyButton text={json} label="Copiar JSON" copiedLabel="JSON copiado!" />
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => downloadText(filename, json, 'application/json')}
        >
          Baixar {filename}
        </button>
      </div>
      <pre className="code-block" tabIndex={0} aria-label="Documento JSON">
        <code>{json}</code>
      </pre>
    </div>
  );
}
