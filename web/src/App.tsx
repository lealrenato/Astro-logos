import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ApiClientError, generateMap } from './api';
import { BirthForm } from './components/BirthForm';
import { RecorteForm } from './components/RecorteForm';
import { ResultsPanel } from './components/ResultsPanel';
import { browserTimezone, isValidTimezone, listTimezones } from './format';
import { useTimeInspection } from './hooks/useTimeInspection';
import {
  clearStoredState,
  createDefaultRecorte,
  emptyBirth,
  emptyLocation,
  loadStoredState,
  saveStoredState,
} from './storage';
import type {
  BirthFormValues,
  GenerateRequest,
  GenerateResponse,
  LocationValue,
  RecorteFormValues,
  RecorteRequest,
} from './types';

function needsReferenceDate(tipo: RecorteFormValues['tipo']): boolean {
  return tipo === 'mes' || tipo === 'semana' || tipo === 'dia';
}

function usesCustomReturnLocation(recorte: RecorteFormValues): boolean {
  return recorte.tipo === 'ano' || (recorte.tipo === 'dia' && recorte.hora.trim().length > 0);
}

export default function App() {
  const [initial] = useState(loadStoredState);
  const [birth, setBirth] = useState<BirthFormValues>(initial.birth);
  const [recorte, setRecorte] = useState<RecorteFormValues>(initial.recorte);
  const [sameLocation, setSameLocation] = useState(initial.sameLocation);
  const [localRetorno, setLocalRetorno] = useState<LocationValue>(initial.localRetorno);
  const [fusoLeitura, setFusoLeitura] = useState(initial.fusoLeitura);

  const [selectedBirthOffset, setSelectedBirthOffset] = useState<number | undefined>(undefined);
  const [selectedDayOffset, setSelectedDayOffset] = useState<number | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<GenerateResponse | null>(null);
  const [resultKey, setResultKey] = useState(0);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const skipNextSaveRef = useRef(false);
  const timezones = useMemo(listTimezones, []);

  const birthTimezone = birth.fuso.trim();
  const dayTimezone = fusoLeitura.trim() || birthTimezone;

  const birthTimeState = useTimeInspection({
    enabled: Boolean(birth.data && birth.hora && birthTimezone),
    data: birth.data,
    hora: birth.hora,
    fuso: birthTimezone,
    utcOffsetMinutes: selectedBirthOffset,
  });

  const dayTimeState = useTimeInspection({
    enabled: recorte.tipo === 'dia' && Boolean(recorte.data && recorte.hora.trim() && dayTimezone),
    data: recorte.data,
    hora: recorte.hora.trim(),
    fuso: dayTimezone,
    utcOffsetMinutes: selectedDayOffset,
  });

  useEffect(() => {
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    saveStoredState({ birth, recorte, sameLocation, localRetorno, fusoLeitura });
  }, [birth, recorte, sameLocation, localRetorno, fusoLeitura]);

  useEffect(() => {
    setSelectedBirthOffset(undefined);
  }, [birth.data, birth.hora, birth.fuso]);

  useEffect(() => {
    setSelectedDayOffset(undefined);
  }, [recorte.data, recorte.hora, birth.fuso, fusoLeitura]);

  const clearErrors = (keys: string[]): void => {
    setErrors((prev) => {
      const existing = keys.filter((key) => key in prev);
      if (existing.length === 0) return prev;
      const next = { ...prev };
      for (const key of existing) delete next[key];
      return next;
    });
  };

  const updateBirth = (patch: Partial<BirthFormValues>): void => {
    setBirth((prev) => ({ ...prev, ...patch }));
    const keys = Object.keys(patch);
    if (keys.some((key) => key === 'data' || key === 'hora' || key === 'fuso')) {
      clearErrors([...keys, 'horario']);
    } else {
      clearErrors(keys);
    }
    setApiError(null);
  };

  const updateRecorte = (patch: Partial<RecorteFormValues>): void => {
    setRecorte((prev) => ({ ...prev, ...patch }));
    if ('tipo' in patch) {
      clearErrors(['ano', 'recorteData', 'recorteHora', 'localRetorno', 'fusoLeitura']);
    } else {
      const keys = Object.keys(patch).map((key) => (key === 'data' ? 'recorteData' : key === 'hora' ? 'recorteHora' : key));
      if ('data' in patch || 'hora' in patch) keys.push('recorteHora');
      clearErrors(keys);
    }
    setApiError(null);
  };

  const handleBirthLocationChange = (location: LocationValue): void => {
    updateBirth({
      latitude: location.latitude,
      longitude: location.longitude,
      local: location.nome ?? '',
    });
  };

  const handleBirthTimezoneDetected = (timezone: string): void => {
    updateBirth({ fuso: timezone });
  };

  const handleReturnLocationChange = (location: LocationValue): void => {
    setLocalRetorno(location);
    clearErrors(['localRetorno']);
    setApiError(null);
  };

  const handleFusoLeituraChange = (value: string): void => {
    setFusoLeitura(value);
    clearErrors(['fusoLeitura', 'recorteHora']);
    setApiError(null);
  };

  const validate = (): { payload?: GenerateRequest } => {
    const next: Record<string, string> = {};
    const birthTimezoneValue = birth.fuso.trim();
    const readingTimezoneValue = fusoLeitura.trim();

    if (!birth.data) next.data = 'Informe a data de nascimento.';
    if (!birth.hora) next.hora = 'Informe a hora de nascimento.';
    if (!birthTimezoneValue) {
      next.fuso = 'Informe o fuso horário.';
    } else if (!isValidTimezone(birthTimezoneValue)) {
      next.fuso = 'Fuso horário inválido. Use um nome IANA, como America/Sao_Paulo.';
    }
    if (birth.latitude === null || birth.longitude === null) {
      next.local = 'Selecione o local de nascimento pela busca ou clicando no mapa.';
    }

    if (birth.data && birth.hora && birthTimezoneValue && isValidTimezone(birthTimezoneValue)) {
      if (birthTimeState.status === 'nonexistent') {
        next.horario =
          birthTimeState.message ??
          'Esse horário não existiu nesse fuso por causa de uma mudança de horário de verão. Revise a hora informada.';
      } else if (birthTimeState.status === 'ambiguous') {
        next.horario = 'Esse horário ocorre duas vezes nesse dia. Escolha qual ocorrência corresponde ao nascimento.';
      } else if (birthTimeState.status === 'error') {
        next.horario = birthTimeState.message ?? 'Não foi possível validar o horário de nascimento.';
      } else if (birthTimeState.status === 'loading' || birthTimeState.status === 'idle') {
        next.horario = 'Aguarde a validação do horário de nascimento.';
      }
    }

    if (readingTimezoneValue && !isValidTimezone(readingTimezoneValue)) {
      next.fusoLeitura = 'Fuso de leitura inválido. Use um nome IANA, como America/Sao_Paulo.';
    }

    if (recorte.tipo === 'ano' || recorte.tipo === 'civil') {
      const year = Number(recorte.ano);
      if (!recorte.ano.trim() || !Number.isInteger(year) || year < 1900 || year > 2200) {
        next.ano = 'Informe um ano entre 1900 e 2200.';
      }
    }

    if (needsReferenceDate(recorte.tipo)) {
      if (!recorte.data) {
        next.recorteData = 'Informe a data de referência.';
      } else if (!/^\d{4}-\d{2}-\d{2}$/.test(recorte.data)) {
        next.recorteData = 'Data de referência inválida. Use o formato aaaa-mm-dd.';
      }
    }

    if (recorte.tipo === 'dia' && recorte.hora.trim() && dayTimezone && isValidTimezone(dayTimezone)) {
      if (dayTimeState.status === 'nonexistent') {
        next.recorteHora =
          dayTimeState.message ??
          'Esse horário não existiu nesse fuso por causa de uma mudança de horário de verão. Revise a hora informada.';
      } else if (dayTimeState.status === 'ambiguous') {
        next.recorteHora = 'Esse horário ocorre duas vezes nesse dia. Escolha qual ocorrência corresponde ao momento real.';
      } else if (dayTimeState.status === 'error') {
        next.recorteHora = dayTimeState.message ?? 'Não foi possível validar a hora do mapa.';
      } else if (dayTimeState.status === 'loading' || dayTimeState.status === 'idle') {
        next.recorteHora = 'Aguarde a validação da hora do mapa.';
      }
    }

    if (usesCustomReturnLocation(recorte) && !sameLocation) {
      if (localRetorno.latitude === null || localRetorno.longitude === null) {
        const label = recorte.tipo === 'ano' ? 'local do retorno solar' : 'local do mapa do instante';
        next.localRetorno = `Selecione o ${label} pela busca ou clicando no mapa.`;
      }
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return {};

    const birthUtcOffset = birthTimeState.inspection?.opcao?.offsetMinutes;
    const payload: GenerateRequest = {
      nascimento: {
        ...(birth.nome.trim() ? { nome: birth.nome.trim() } : {}),
        data: birth.data,
        hora: birth.hora,
        fuso: birthTimezoneValue,
        latitude: birth.latitude as number,
        longitude: birth.longitude as number,
        ...(birth.local.trim() ? { local: birth.local.trim() } : {}),
        ...(birthUtcOffset !== undefined ? { utcOffsetMinutes: birthUtcOffset } : {}),
      },
      recorte: buildRecorteRequest(),
    };

    const opcoes: NonNullable<GenerateRequest['opcoes']> = {};
    if (readingTimezoneValue) opcoes.fusoLeitura = readingTimezoneValue;
    if (usesCustomReturnLocation(recorte) && !sameLocation && localRetorno.latitude !== null && localRetorno.longitude !== null) {
      opcoes.localRetorno = {
        latitude: localRetorno.latitude,
        longitude: localRetorno.longitude,
        ...(localRetorno.nome?.trim() ? { nome: localRetorno.nome.trim() } : {}),
      };
    }
    if (Object.keys(opcoes).length > 0) payload.opcoes = opcoes;

    return { payload };
  };

  const buildRecorteRequest = (): RecorteRequest => {
    if (recorte.tipo === 'natal') return { tipo: 'natal' };
    if (recorte.tipo === 'ano') return { tipo: 'ano', ano: Number(recorte.ano) };
    if (recorte.tipo === 'civil') return { tipo: 'civil', ano: Number(recorte.ano), ...(recorte.divisao === 'semanas' ? { divisao: recorte.divisao } : {}) };
    if (recorte.tipo === 'mes') return { tipo: 'mes', data: recorte.data };
    if (recorte.tipo === 'semana') return { tipo: 'semana', data: recorte.data };
    const hour = recorte.hora.trim();
    const offset = dayTimeState.inspection?.opcao?.offsetMinutes;
    return {
      tipo: 'dia',
      data: recorte.data,
      ...(hour ? { hora: hour } : {}),
      ...(hour && offset !== undefined ? { utcOffsetMinutes: offset } : {}),
    };
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setApiError(null);
    const { payload } = validate();
    if (!payload) return;

    setGenerating(true);
    try {
      const response = await generateMap(payload);
      setResult(response);
      setResultKey((key) => key + 1);
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setApiError(error.message);
      } else {
        setApiError(error instanceof Error ? error.message : 'Não foi possível gerar o mapa.');
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleClear = (): void => {
    clearStoredState();
    skipNextSaveRef.current = true;
    const timezone = browserTimezone();
    setBirth(emptyBirth());
    setRecorte(createDefaultRecorte(timezone));
    setSameLocation(true);
    setLocalRetorno(emptyLocation());
    setFusoLeitura('');
    setSelectedBirthOffset(undefined);
    setSelectedDayOffset(undefined);
    setErrors({});
    setApiError(null);
    setResult(null);
    setResultKey((key) => key + 1);
  };

  return (
    <div className="app-shell">
      <header className="hero">
        <div className="hero__inner">
          <div className="brand">
            <img src="/favicon.svg" alt="" width={44} height={44} />
            <div>
              <p className="brand__name">Astrologos</p>
              <p className="brand__tag">Mapa astrológico anual em português do Brasil</p>
            </div>
          </div>
          <h1>Seu mapa anual, com os fatos em ordem e um prompt pronto para ler.</h1>
          <p className="hero__lead">
            Informe seus dados de nascimento, escolha o período e receba um resumo legível, o JSON completo e prompts
            em Markdown. Os cálculos rodam localmente, sem chamadas a serviços de IA.
          </p>
          <ul className="hero__badges" aria-label="Características">
            <li>100% local</li>
            <li>Sem chave de API</li>
            <li>Fatos + prompt</li>
          </ul>
        </div>
      </header>

      <main className="workspace">
        <div className="form-column">
          <form className="form-card" onSubmit={handleSubmit} noValidate>
            <BirthForm
              values={birth}
              onChange={updateBirth}
              onLocationChange={handleBirthLocationChange}
              onTimezoneDetected={handleBirthTimezoneDetected}
              timeState={birthTimeState}
              selectedOffset={selectedBirthOffset}
              onSelectOffset={setSelectedBirthOffset}
              errors={errors}
              timezones={timezones}
            />

            <RecorteForm
              values={recorte}
              onChange={updateRecorte}
              dayTimeState={dayTimeState}
              selectedDayOffset={selectedDayOffset}
              onSelectDayOffset={setSelectedDayOffset}
              sameLocation={sameLocation}
              onSameLocationChange={(same) => {
                setSameLocation(same);
                clearErrors(['localRetorno']);
              }}
              localRetorno={localRetorno}
              onLocalRetornoChange={handleReturnLocationChange}
              fusoLeitura={fusoLeitura}
              onFusoLeituraChange={handleFusoLeituraChange}
              timezones={timezones}
              errors={errors}
            />

            <div className="generate-area">
              {apiError ? (
                <div className="alert alert--error" role="alert">
                  <p className="alert__title">Não foi possível gerar</p>
                  <p>{apiError}</p>
                </div>
              ) : null}
              {Object.keys(errors).length > 0 ? (
                <p className="form-error-summary" role="alert">
                  Revise os campos destacados antes de gerar.
                </p>
              ) : null}
              <button type="submit" className="button button--primary button--large" disabled={generating} aria-busy={generating}>
                {generating ? 'Gerando mapa…' : 'Gerar mapa'}
              </button>
              <p className="privacy-note">
                Nada é enviado para serviços de IA. Apenas a busca de endereços consulta o OpenStreetMap Nominatim.
              </p>
            </div>
          </form>

          <div className="saved-note">
            <p>Seus dados ficam salvos apenas neste navegador.</p>
            <button type="button" className="button button--link button--small" onClick={handleClear}>
              Limpar dados salvos
            </button>
          </div>
        </div>

        <div className="results-column" ref={resultsRef}>
          {result ? (
            <ResultsPanel key={resultKey} result={result} />
          ) : (
            <div className="empty-state">
              <div className="empty-state__orb" aria-hidden="true">
                <span />
              </div>
              <h2>Seu resultado aparece aqui</h2>
              <p>
                Preencha os dados de nascimento, escolha o recorte e clique em <strong>Gerar mapa</strong>. Você verá o
                mapa astral em SVG/PDF, um resumo com período, profecções, planetas, eventos e trânsitos, além do JSON
                e dos prompts em Markdown.
              </p>
              <ul className="empty-state__list">
                <li>Busque o local pelo nome ou clique no mapa</li>
                <li>O fuso é detectado pelas coordenadas e pode ser ajustado</li>
                <li>Horários de verão ambíguos ou inexistentes são avisados</li>
              </ul>
            </div>
          )}
        </div>
      </main>

      <footer className="site-footer">
        <p>
          Mapas e tiles do <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>.
          Busca de endereços pelo Nominatim, com limite de uso. Cálculos astrológicos executados localmente.
        </p>
      </footer>
    </div>
  );
}
