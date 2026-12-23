import { useEffect, useState } from 'react';
import { validateTime } from '../api';

export type TimeCheckStatus = 'idle' | 'loading' | 'ok' | 'nonexistent' | 'ambiguous' | 'error';

export interface TimeCheckState {
  status: TimeCheckStatus;
  inspection?: import('../types').TimeInspection;
  message?: string;
}

export interface UseTimeInspectionParams {
  enabled: boolean;
  data: string;
  hora: string;
  fuso: string;
  utcOffsetMinutes?: number;
  debounceMs?: number;
}

/**
 * Valida data/hora/fuso no backend com debounce. Horários inexistentes e
 * ambíguos voltam como estados próprios para a interface oferecer escolha.
 */
export function useTimeInspection({
  enabled,
  data,
  hora,
  fuso,
  utcOffsetMinutes,
  debounceMs = 300,
}: UseTimeInspectionParams): TimeCheckState {
  const [state, setState] = useState<TimeCheckState>({ status: 'idle' });

  useEffect(() => {
    if (!enabled || !data || !hora || !fuso) {
      setState({ status: 'idle' });
      return;
    }
    let cancelled = false;
    setState((prev) => ({ status: 'loading', inspection: prev.inspection }));
    const timer = setTimeout(() => {
      validateTime({
        data,
        hora,
        fuso,
        ...(utcOffsetMinutes !== undefined ? { utcOffsetMinutes } : {}),
      })
        .then((inspection) => {
          if (cancelled) return;
          if (inspection.status === 'ok') {
            setState({ status: 'ok', inspection });
          } else if (inspection.status === 'ambiguous') {
            setState({ status: 'ambiguous', inspection, message: inspection.mensagem });
          } else {
            setState({ status: 'nonexistent', inspection, message: inspection.mensagem });
          }
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          const message = error instanceof Error ? error.message : String(error);
          setState({ status: 'error', message });
        });
    }, debounceMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, data, hora, fuso, utcOffsetMinutes, debounceMs]);

  return state;
}
