import { formatOffset, offsetOptionLabel } from '../format';
import type { TimeCheckState } from '../hooks/useTimeInspection';

export interface TimeStatusPanelProps {
  idPrefix: string;
  state: TimeCheckState;
  selectedOffset?: number;
  onSelectOffset: (offset: number | undefined) => void;
}

export function TimeStatusPanel({
  idPrefix,
  state,
  selectedOffset,
  onSelectOffset,
}: TimeStatusPanelProps) {
  if (state.status === 'idle') return null;

  if (state.status === 'loading') {
    return (
      <p className="time-status time-status--loading" aria-live="polite">
        Verificando horário…
      </p>
    );
  }

  if (state.status === 'ok') {
    const offset = state.inspection?.opcao?.offsetMinutes;
    return (
      <p className="time-status time-status--ok" aria-live="polite">
        Horário válido{offset !== undefined ? ` (${formatOffset(offset)})` : ''}.
        {selectedOffset !== undefined ? (
          <>
            {' '}Ocorrência selecionada confirmada.{' '}
            <button
              type="button"
              className="button button--link button--small"
              onClick={() => onSelectOffset(undefined)}
            >
              Trocar ocorrência
            </button>
          </>
        ) : null}
      </p>
    );
  }

  if (state.status === 'ambiguous') {
    const options = state.inspection?.opcoes ?? [];
    return (
      <div className="alert alert--warning" role="alert">
        <p className="alert__title">Horário ambíguo no fim do horário de verão</p>
        <p>
          Esse horário ocorre duas vezes nesse dia. Escolha qual ocorrência corresponde ao momento real:
        </p>
        <div className="offset-options">
          {options.map((option, index) => (
            <label key={`${option.offsetMinutes}-${option.utcIso}`} className="offset-option">
              <input
                type="radio"
                name={`${idPrefix}-offset`}
                value={option.offsetMinutes}
                checked={selectedOffset === option.offsetMinutes}
                onChange={() => onSelectOffset(option.offsetMinutes)}
              />
              <span>{offsetOptionLabel(option, index)}</span>
            </label>
          ))}
        </div>
      </div>
    );
  }

  if (state.status === 'nonexistent') {
    return (
      <div className="alert alert--error" role="alert">
        <p className="alert__title">Horário inexistente</p>
        <p>
          {state.message ??
            'Esse horário não existiu nesse fuso por causa de uma mudança de horário de verão. Revise a hora informada.'}
        </p>
      </div>
    );
  }

  return (
    <div className="alert alert--error" role="alert">
      <p className="alert__title">Não foi possível validar o horário</p>
      <p>{state.message ?? 'Verifique a data, a hora e o fuso horário.'}</p>
    </div>
  );
}
