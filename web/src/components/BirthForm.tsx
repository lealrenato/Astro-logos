import type { BirthFormValues, LocationValue } from '../types';
import type { TimeCheckState } from '../hooks/useTimeInspection';
import { LocationPicker } from './LocationPicker';
import { TimeStatusPanel } from './TimeStatusPanel';

export interface BirthFormProps {
  values: BirthFormValues;
  onChange: (patch: Partial<BirthFormValues>) => void;
  onLocationChange: (location: LocationValue) => void;
  onTimezoneDetected: (timezone: string) => void;
  timeState: TimeCheckState;
  selectedOffset?: number;
  onSelectOffset: (offset: number | undefined) => void;
  errors: Record<string, string>;
  timezones: string[];
}

export function BirthForm({
  values,
  onChange,
  onLocationChange,
  onTimezoneDetected,
  timeState,
  selectedOffset,
  onSelectOffset,
  errors,
  timezones,
}: BirthFormProps) {
  return (
    <section className="form-section" aria-labelledby="birth-section-title">
      <div className="section-heading">
        <span className="step-badge" aria-hidden="true">
          1
        </span>
        <div>
          <h2 id="birth-section-title">Dados de nascimento</h2>
          <p className="section-subtitle">
            A hora exata é obrigatória. Busque o local pelo nome ou clique diretamente no mapa.
          </p>
        </div>
      </div>

      <div className="field">
        <label htmlFor="birth-name">Nome (opcional)</label>
        <input
          id="birth-name"
          type="text"
          autoComplete="name"
          placeholder="Como você quer identificar este mapa"
          value={values.nome}
          onChange={(event) => onChange({ nome: event.target.value })}
        />
      </div>

      <div className="field-grid field-grid--two">
        <div className="field">
          <label htmlFor="birth-date">Data de nascimento</label>
          <input
            id="birth-date"
            type="date"
            value={values.data}
            aria-invalid={Boolean(errors.data)}
            onChange={(event) => onChange({ data: event.target.value })}
          />
          {errors.data ? <p className="field-error">{errors.data}</p> : null}
        </div>
        <div className="field">
          <label htmlFor="birth-time">Hora de nascimento</label>
          <input
            id="birth-time"
            type="time"
            step={60}
            value={values.hora}
            aria-invalid={Boolean(errors.hora)}
            onChange={(event) => onChange({ hora: event.target.value })}
          />
          {errors.hora ? <p className="field-error">{errors.hora}</p> : null}
        </div>
      </div>

      <LocationPicker
        id="birth-location"
        label="Local de nascimento"
        value={{
          latitude: values.latitude,
          longitude: values.longitude,
          nome: values.local || undefined,
        }}
        onChange={onLocationChange}
        onTimezoneDetected={onTimezoneDetected}
        error={errors.local}
        helpText="Ao selecionar um resultado ou marcar no mapa, o fuso horário é preenchido automaticamente."
      />

      <div className="field">
        <label htmlFor="birth-timezone">Fuso horário (IANA)</label>
        <input
          id="birth-timezone"
          type="text"
          list="timezone-options"
          autoComplete="off"
          spellCheck={false}
          placeholder="Ex.: America/Sao_Paulo"
          value={values.fuso}
          aria-invalid={Boolean(errors.fuso)}
          onChange={(event) => onChange({ fuso: event.target.value.trim() })}
        />
        {timezones.length > 0 ? (
          <datalist id="timezone-options">
            {timezones.map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
        ) : null}
        <p className="field-help">
          Detectado pelo local; você pode ajustar manualmente se necessário.
        </p>
        {errors.fuso ? <p className="field-error">{errors.fuso}</p> : null}
      </div>

      <TimeStatusPanel
        idPrefix="birth"
        state={timeState}
        selectedOffset={selectedOffset}
        onSelectOffset={onSelectOffset}
      />

      {errors.horario ? (
        <p className="field-error" role="alert">
          {errors.horario}
        </p>
      ) : null}
    </section>
  );
}
