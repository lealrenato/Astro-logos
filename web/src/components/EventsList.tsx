import { eventKindLabel, formatLocalShort, formatNumber } from '../format';
import type { EventDto } from '../types';

export interface EventsListProps {
  eventos: EventDto[];
  emptyMessage?: string;
  compact?: boolean;
}

function EventDetails({ event }: { event: EventDto }) {
  if (event.tipo === 'luaNova' || event.tipo === 'luaCheia') {
    return (
      <>
        <p className="event-meta">
          {event.posicao.posicaoFormatada} • Casa natal {event.casaNatal}
        </p>
        {event.aspectosAosPontosNatais.length > 0 ? (
          <ul className="chip-list" aria-label="Aspectos aos pontos natais">
            {event.aspectosAosPontosNatais.map((aspect, index) => (
              <li key={`${aspect.alvo}-${aspect.aspecto}-${index}`} className="chip">
                {aspect.aspecto} {aspect.alvo} ({formatNumber(aspect.orbe, 2)}°)
              </li>
            ))}
          </ul>
        ) : null}
      </>
    );
  }

  if (event.tipo === 'ingresso') {
    return (
      <p className="event-meta">
        {event.posicao.posicaoFormatada} • Casa natal {event.casaNatal}
        {event.retrogrado ? ' • Retrógrado' : ''}
      </p>
    );
  }

  if (event.tipo === 'estacao') {
    return (
      <p className="event-meta">
        {event.posicao.posicaoFormatada} • Casa natal {event.casaNatal}
      </p>
    );
  }

  if (event.tipo === 'transitoExato') {
    return (
      <p className="event-meta">
        {event.transitante} {event.aspecto} {event.alvo} • {event.posicaoTransitante.posicaoFormatada} • Casa
        natal {event.casaNatal} • Acerto {event.acertoNoAno} de {event.totalAcertosNoAno} no ano
        {event.retrogrado ? ' • Retrógrado' : ''}
      </p>
    );
  }

  if (event.tipo === 'retornoSolar') {
    return (
      <p className="event-meta">
        {event.posicao.posicaoFormatada} • Casa natal {event.casaNatal} • {event.idade} anos
      </p>
    );
  }

  return null;
}

export function EventsList({ eventos, emptyMessage = 'Nenhum evento exato neste período.', compact = false }: EventsListProps) {
  if (eventos.length === 0) {
    return <p className="muted">{emptyMessage}</p>;
  }

  return (
    <ol className={`events-list${compact ? ' events-list--compact' : ''}`}>
      {eventos.map((event) => (
        <li key={event.id} className="event-item">
          <div className="event-item__head">
            <span className="badge badge--event">{eventKindLabel(event.tipo)}</span>
            <time dateTime={event.instanteUtc}>{formatLocalShort(event.instanteLocal)}</time>
          </div>
          <p className="event-item__desc">{event.descricao}</p>
          <EventDetails event={event} />
        </li>
      ))}
    </ol>
  );
}
