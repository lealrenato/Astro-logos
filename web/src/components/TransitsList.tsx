import { formatLocalShort, formatNumber } from '../format';
import type { ActiveTransitDto } from '../types';

export interface TransitsListProps {
  transitos: ActiveTransitDto[];
  emptyMessage?: string;
  compact?: boolean;
}

export function TransitsList({
  transitos,
  emptyMessage = 'Nenhum trânsito ativo neste período.',
  compact = false,
}: TransitsListProps) {
  if (transitos.length === 0) {
    return <p className="muted">{emptyMessage}</p>;
  }

  return (
    <ul className={`transits-list${compact ? ' transits-list--compact' : ''}`}>
      {transitos.map((transit, index) => (
        <li
          key={`${transit.transitante}-${transit.aspecto}-${transit.alvo}-${index}`}
          className="transit-item"
        >
          <div className="transit-item__head">
            <span className="transit-item__pair">
              <strong>{transit.transitante}</strong> {transit.aspecto} <strong>{transit.alvo}</strong>
            </span>
            <span className="badge badge--soft">Orbe {formatNumber(transit.orbe, 2)}°</span>
          </div>
          <p className="transit-item__meta">
            {formatLocalShort(transit.inicioLocal)} a {formatLocalShort(transit.fimLocal)}
          </p>
          <div className="chip-list">
            {transit.ativoAntesDoPeriodo ? <span className="chip">Ativo antes do período</span> : null}
            {transit.ativoDepoisDoPeriodo ? <span className="chip">Continua depois do período</span> : null}
            {transit.acertosNoPeriodo.length > 0 ? (
              <span className="chip">{transit.acertosNoPeriodo.length} acerto(s) no período</span>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
