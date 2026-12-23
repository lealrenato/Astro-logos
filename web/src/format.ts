export function formatDateBR(date: string): string {
  const [year, month, day] = date.split('-');
  if (!year || !month || !day) return date;
  return `${day}/${month}/${year}`;
}

/** Formata um ISO local vindo do backend (ex.: 2026-05-15T07:34:03.000-03:00). */
export function formatLocalShort(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!match) return iso;
  const [, year, month, day, hour, minute] = match;
  return `${day}/${month}/${year} ${hour}:${minute}`;
}

export function formatLocalTime(iso: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(iso);
  return match ? `${match[1]}:${match[2]}` : iso;
}

export function formatTimeShort(time: string): string {
  return time.slice(0, 5);
}

export function formatNumber(value: number, digits = 2): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatCoord(value: number, digits = 4): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatOffset(offsetMinutes: number): string {
  const sign = offsetMinutes < 0 ? '-' : '+';
  const abs = Math.abs(offsetMinutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, '0');
  const minutes = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hours}:${minutes}`;
}

export function offsetOptionLabel(
  option: { offsetMinutes: number; localIso: string },
  index: number,
): string {
  const occurrence = index === 0 ? 'primeira ocorrência' : index === 1 ? 'segunda ocorrência' : `ocorrência ${index + 1}`;
  const local = /T(\d{2}:\d{2})/.exec(option.localIso)?.[1] ?? '';
  return `${local} — ${formatOffset(option.offsetMinutes)} (${occurrence})`;
}

export function todayInTimezone(timezone: string): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) return formatted;
  } catch {
    // fuso inválido ou não suportado
  }
  return new Date().toISOString().slice(0, 10);
}

export function currentYearInTimezone(timezone: string): number {
  return Number(todayInTimezone(timezone).slice(0, 4));
}

export function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function isValidTimezone(timezone: string): boolean {
  const value = timezone.trim();
  if (!value) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function listTimezones(): string[] {
  try {
    const zones = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone');
    if (zones && zones.length > 0) return zones;
  } catch {
    // fallback abaixo
  }
  return [
    'America/Sao_Paulo',
    'America/Manaus',
    'America/Belem',
    'America/Fortaleza',
    'America/Recife',
    'America/Bahia',
    'America/Cuiaba',
    'America/Porto_Velho',
    'America/Rio_Branco',
    'America/Noronha',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'Europe/Lisbon',
    'Europe/London',
    'Europe/Madrid',
    'Europe/Paris',
    'Asia/Tokyo',
    'UTC',
  ];
}

export function eventKindLabel(tipo: string): string {
  switch (tipo) {
    case 'retornoSolar':
      return 'Retorno solar';
    case 'luaNova':
      return 'Lua nova';
    case 'luaCheia':
      return 'Lua cheia';
    case 'ingresso':
      return 'Ingresso';
    case 'estacao':
      return 'Estação';
    case 'transitoExato':
      return 'Trânsito exato';
    default:
      return tipo;
  }
}

export function periodTypeLabel(tipo: string): string {
  switch (tipo) {
    case 'natal':
      return 'Mapa natal';
    case 'ano':
      return 'Ano solar';
    case 'civil':
      return 'Ano civil';
    case 'mes':
      return 'Mês solar';
    case 'semana':
      return 'Semana';
    case 'dia':
      return 'Dia';
    default:
      return tipo;
  }
}
