import { useMemo } from 'react';
import { interpretar } from '../../../src/interpretation.js';
import type { NatalDocumentDto, ViewDto } from '../types';

export interface LeituraViewProps {
  documento: NatalDocumentDto | ViewDto;
}

export function LeituraView({ documento }: LeituraViewProps) {
  const leitura = useMemo(() => interpretar(documento), [documento]);

  return (
    <div className="summary">
      <p className="muted">{leitura.aviso}</p>
      {leitura.secoes.map((secao) => (
        <section key={secao.id} className="result-section" aria-labelledby={`leitura-${secao.id}`}>
          <div className="result-section__head">
            <h3 id={`leitura-${secao.id}`}>{secao.titulo}</h3>
          </div>
          {secao.introducao ? <p className="muted">{secao.introducao}</p> : null}
          <ul className="reading-list">
            {secao.itens.map((item, index) => (
              <li key={`${item.titulo}-${index}`} className="reading-item">
                <h4>{item.titulo}</h4>
                <p>{item.texto}</p>
                {item.base ? <small>{item.base}</small> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
