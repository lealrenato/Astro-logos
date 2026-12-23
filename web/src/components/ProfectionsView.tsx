import { formatLocalShort } from '../format';
import type { ProfectionDto } from '../types';

export interface ProfectionsViewProps {
  profeccoes: {
    anuais: ProfectionDto[];
    mensais: ProfectionDto[];
  };
  compact?: boolean;
}

function ProfectionCard({ profection }: { profection: ProfectionDto }) {
  const isAnnual = profection.tipo === 'anual';
  const title = isAnnual
    ? 'Profecção anual'
    : `Profecção mensal${profection.numeroMes ? ` ${profection.numeroMes}` : ''}`;
  return (
    <article className="profection-card">
      <span className="profection-card__kind">{title}</span>
      <p className="profection-card__main">
        Casa {profection.casa} em {profection.signo}
      </p>
      <p className="profection-card__meta">Senhor: {profection.senhor}</p>
      <p className="profection-card__meta">
        {formatLocalShort(profection.inicioLocal)} a {formatLocalShort(profection.fimLocal)}
      </p>
    </article>
  );
}

export function ProfectionsView({ profeccoes, compact = false }: ProfectionsViewProps) {
  const { anuais, mensais } = profeccoes;
  if (anuais.length === 0 && mensais.length === 0) {
    return <p className="muted">Nenhuma profecção ativa neste período.</p>;
  }

  return (
    <div className={`profections${compact ? ' profections--compact' : ''}`}>
      {anuais.length > 0 ? (
        <div className="profections-group">
          {anuais.map((item, index) => (
            <ProfectionCard key={`anual-${item.inicioUtc}-${index}`} profection={item} />
          ))}
        </div>
      ) : null}
      {mensais.length > 0 ? (
        <div className="profections-group profections-group--monthly">
          {mensais.map((item, index) => (
            <ProfectionCard key={`mensal-${item.inicioUtc}-${item.numeroMes ?? index}`} profection={item} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
