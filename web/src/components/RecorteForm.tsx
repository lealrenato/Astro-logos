import type { TimeCheckState } from '../hooks/useTimeInspection';
import type { LocationValue, RecorteFormValues, TipoRecorte } from '../types';
import { LocationPicker } from './LocationPicker';
import { TimeStatusPanel } from './TimeStatusPanel';

export interface RecorteFormProps {
  values: RecorteFormValues;
  onChange: (patch: Partial<RecorteFormValues>) => void;
  dayTimeState: TimeCheckState;
  selectedDayOffset?: number;
  onSelectDayOffset: (offset: number | undefined) => void;
  sameLocation: boolean;
  onSameLocationChange: (same: boolean) => void;
  localRetorno: LocationValue;
  onLocalRetornoChange: (location: LocationValue) => void;
  fusoLeitura: string;
  onFusoLeituraChange: (value: string) => void;
  timezones: string[];
  errors: Record<string, string>;
}

const RECORTE_OPTIONS: Array<{ tipo: TipoRecorte; label: string; description: string }> = [
  { tipo: 'ano', label: 'Ano solar', description: 'Do retorno solar ao próximo, com os 12 meses.' },
  { tipo: 'civil', label: 'Ano civil', description: 'O ano escolhido, mês a mês ou semana a semana.' },
  { tipo: 'mes', label: 'Mês solar', description: 'O mês solar que contém a data escolhida.' },
  { tipo: 'semana', label: 'Semana', description: 'Semana de segunda a domingo, recortada ao ano solar.' },
  { tipo: 'dia', label: 'Dia', description: 'Eventos e trânsitos do dia; hora opcional para o mapa do instante.' },
  { tipo: 'natal', label: 'Mapa natal', description: 'Somente o mapa natal: planetas, casas e aspectos.' },
];

export function RecorteForm({
  values,
  onChange,
  dayTimeState,
  selectedDayOffset,
  onSelectDayOffset,
  sameLocation,
  onSameLocationChange,
  localRetorno,
  onLocalRetornoChange,
  fusoLeitura,
  onFusoLeituraChange,
  timezones,
  errors,
}: RecorteFormProps) {
  const needsDate = values.tipo === 'mes' || values.tipo === 'semana' || values.tipo === 'dia';
  const usesReturnLocation = values.tipo === 'ano' || (values.tipo === 'dia' && values.hora.trim().length > 0);
  const locationLabel =
    values.tipo === 'ano' ? 'Local do retorno solar' : 'Local do mapa do instante';
  const returnLocationHint =
    values.tipo === 'ano'
      ? 'Usado para calcular o ascendente e as casas do retorno solar.'
      : 'Usado para calcular o ascendente e as casas do mapa do instante.';

  return (
    <section className="form-section" aria-labelledby="recorte-section-title">
      <div className="section-heading">
        <span className="step-badge" aria-hidden="true">
          2
        </span>
        <div>
          <h2 id="recorte-section-title">O que gerar</h2>
          <p className="section-subtitle">Escolha o recorte e, se precisar, ajuste a data de referência.</p>
        </div>
      </div>

      <fieldset className="recorte-fieldset">
        <legend className="sr-only">Tipo de mapa</legend>
        <div className="recorte-options">
          {RECORTE_OPTIONS.map((option) => (
            <label
              key={option.tipo}
              className={`recorte-option${values.tipo === option.tipo ? ' recorte-option--active' : ''}`}
            >
              <input
                type="radio"
                name="recorte-tipo"
                value={option.tipo}
                checked={values.tipo === option.tipo}
                onChange={() => onChange({ tipo: option.tipo })}
              />
              <span className="recorte-option__body">
                <span className="recorte-option__label">{option.label}</span>
                <span className="recorte-option__desc">{option.description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {values.tipo === 'ano' ? (
        <div className="field">
          <label htmlFor="recorte-ano">Ano de aniversário</label>
          <input
            id="recorte-ano"
            type="number"
            inputMode="numeric"
            min={1900}
            max={2200}
            step={1}
            value={values.ano}
            aria-invalid={Boolean(errors.ano)}
            onChange={(event) => onChange({ ano: event.target.value })}
          />
          <p className="field-help">
            O ano solar começa no retorno solar do ano escolhido. Se o retorno ainda não ocorreu neste ano, o
            recorte começa no retorno do ano anterior.
          </p>
          {errors.ano ? <p className="field-error">{errors.ano}</p> : null}
        </div>
      ) : null}

      {values.tipo === 'civil' ? (
        <div className="field">
          <label htmlFor="recorte-divisao">Ver o ano</label>
          <select
            id="recorte-divisao"
            value={values.divisao ?? 'meses'}
            onChange={(event) => onChange({ ...values, divisao: event.target.value as 'meses' | 'semanas' })}
          >
            <option value="meses">Mês a mês</option>
            <option value="semanas">Semana a semana</option>
          </select>
        </div>
      ) : null}

      {values.tipo === 'civil' ? (
        <div className="field">
          <label htmlFor="recorte-ano">Ano do calendário</label>
          <input
            id="recorte-ano"
            type="number"
            inputMode="numeric"
            min={1900}
            max={2200}
            step={1}
            value={values.ano}
            aria-invalid={Boolean(errors.ano)}
            onChange={(event) => onChange({ ano: event.target.value })}
          />
          {errors.ano ? <p className="field-error">{errors.ano}</p> : null}
        </div>
      ) : null}

      {needsDate ? (
        <div className={`field-grid${values.tipo === 'dia' ? ' field-grid--two' : ''}`}>
          <div className="field">
            <label htmlFor="recorte-data">Data de referência</label>
            <input
              id="recorte-data"
              type="date"
              value={values.data}
              aria-invalid={Boolean(errors.recorteData)}
              onChange={(event) => onChange({ data: event.target.value })}
            />
            {errors.recorteData ? <p className="field-error">{errors.recorteData}</p> : null}
          </div>
          {values.tipo === 'dia' ? (
            <div className="field">
              <label htmlFor="recorte-hora">Hora do mapa (opcional)</label>
              <input
                id="recorte-hora"
                type="time"
                step={60}
                value={values.hora}
                aria-invalid={Boolean(errors.recorteHora)}
                onChange={(event) => onChange({ hora: event.target.value })}
              />
              {errors.recorteHora ? <p className="field-error">{errors.recorteHora}</p> : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {values.tipo === 'mes' ? (
        <p className="field-help">O mês solar que contém a data de referência é usado no resultado.</p>
      ) : null}
      {values.tipo === 'semana' ? (
        <p className="field-help">A semana vai de segunda a domingo e é recortada ao ano solar correspondente.</p>
      ) : null}
      {values.tipo === 'dia' ? (
        <p className="field-help">
          Sem hora, o resultado traz os eventos e trânsitos do dia. Com hora, inclui também o mapa do instante.
        </p>
      ) : null}

      {values.tipo === 'dia' && values.hora.trim().length > 0 ? (
        <TimeStatusPanel
          idPrefix="recorte"
          state={dayTimeState}
          selectedOffset={selectedDayOffset}
          onSelectOffset={onSelectDayOffset}
        />
      ) : null}

      {usesReturnLocation ? (
        <div className="return-location">
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={sameLocation}
              onChange={(event) => onSameLocationChange(event.target.checked)}
            />
            <span>Usar o mesmo local do nascimento</span>
          </label>
          {!sameLocation ? (
            <LocationPicker
              id="recorte-location"
              label={locationLabel}
              value={localRetorno}
              onChange={onLocalRetornoChange}
              error={errors.localRetorno}
              helpText={returnLocationHint}
              compact
            />
          ) : (
            <p className="field-help">{returnLocationHint}</p>
          )}
        </div>
      ) : null}

      <details className="advanced-options">
        <summary>Opções avançadas</summary>
        <div className="field">
          <label htmlFor="recorte-fuso-leitura">Fuso de leitura (opcional)</label>
          <input
            id="recorte-fuso-leitura"
            type="text"
            list="reading-timezone-options"
            autoComplete="off"
            spellCheck={false}
            placeholder="Padrão: fuso do nascimento"
            value={fusoLeitura}
            aria-invalid={Boolean(errors.fusoLeitura)}
            onChange={(event) => onFusoLeituraChange(event.target.value)}
          />
          <p className="field-help">
            Fuso usado para exibir datas e horas do período. Deixe em branco para usar o fuso do nascimento.
          </p>
          {errors.fusoLeitura ? <p className="field-error">{errors.fusoLeitura}</p> : null}
        </div>
        {timezones.length > 0 ? (
          <datalist id="reading-timezone-options">
            {timezones.map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
        ) : null}
      </details>
    </section>
  );
}
