import { useMemo } from 'react';
import { interpretar } from '../../../src/interpretation.js';
import type { NatalDocumentDto, ViewDto } from '../types';
import { monthlyWheels } from './MapaView';

export interface LeituraViewProps {
  documento: NatalDocumentDto | ViewDto;
}

export function LeituraView({ documento }: LeituraViewProps) {
  const leitura = useMemo(() => interpretar(documento), [documento]);
  const rodas = useMemo(() => monthlyWheels(documento), [documento]);

  return (
    <div className="summary">
      <p className="muted">{leitura.aviso}</p>
      <nav aria-label="Temas da leitura">
        <ul className="reading-index">
          {leitura.secoes.map((secao) => (
            <li key={secao.id}>
              <a href={`#leitura-${secao.id}`}>{secao.titulo}</a>
            </li>
          ))}
        </ul>
      </nav>
      {leitura.secoes.map((secao) => (
        <section key={secao.id} className="result-section" aria-labelledby={`leitura-${secao.id}`}>
          <div className="result-section__head">
            <h3 id={`leitura-${secao.id}`}>{secao.titulo}</h3>
          </div>
          {secao.introducao ? <p className="muted">{secao.introducao}</p> : null}
          {rodas.has(secao.id) ? (
            <div className="chart-wheel__canvas" dangerouslySetInnerHTML={{ __html: rodas.get(secao.id)! }} />
          ) : null}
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
