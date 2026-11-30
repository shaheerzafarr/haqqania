const API_BASE = process.env.NEXT_PUBLIC_API_BASE || '/api/v1';

const TOKEN_STORAGE_KEY = 'haqqania_access_token';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  statusCode: number;
  /** Machine-readable reason, when the server supplies one. */
  code?: string;
  constructor(message: string, statusCode = 400, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const payload = await res.json().catch(() => ({}));

  if (!res.ok) {
    const errors = payload?.message?.error;
    const msg = Array.isArray(errors)
      ? errors.join(', ')
      : payload?.message || payload?.error || 'Request failed';
    // The server refuses everything else until enrollment is done, including when
    // an administrator starts requiring it while the teacher is signed in.
    if (
      payload?.code === 'FACE_ENROLLMENT_REQUIRED' &&
      typeof window !== 'undefined' &&
      window.location.pathname !== '/teacher/biometric'
    ) {
      window.location.assign('/teacher/biometric');
    }
    throw new ApiError(msg, res.status, payload?.code);
  }

  return (payload?.data !== undefined ? payload.data : payload) as T;
}

const CURRENCY_STORAGE_KEY = 'haqqania_currency_symbol';
let currencySymbol: string | null = null;

/** The symbol saved under Fee Configuration. Kept locally for the next visit. */
export function getCurrencySymbol(): string {
  if (currencySymbol === null && typeof window !== 'undefined') {
    currencySymbol = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
  }
  return currencySymbol || 'Rs.';
}

export function setCurrencySymbol(symbol: string | undefined) {
  if (!symbol) return;
  currencySymbol = symbol;
  window.localStorage.setItem(CURRENCY_STORAGE_KEY, symbol);
}

export function formatCurrency(
  amount: number | undefined | null,
  symbol = getCurrencySymbol(),
) {
  const num = Number(amount || 0);
  return `${symbol} ${num.toLocaleString('en-PK')}`;
}

export function formatMinutes(minutes: number | undefined | null): string {
  const mins = Math.max(0, Math.round(Number(minutes || 0)));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

export function formatDate(dateInput?: string | Date | null): string {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function inPakistanTime(date: Date): Date {
  // Madrasa attendance times are stored and displayed in Asia/Karachi (+05:00)
  return new Date(date.getTime() + 5 * 60 * 60 * 1000);
}

function padNumber(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatTime(dateInput?: string | Date | null): string {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  const pkt = inPakistanTime(d);
  return `${padNumber(pkt.getUTCHours())}:${padNumber(pkt.getUTCMinutes())}`;
}

export function toDateTimeLocalValue(input?: string | Date | null): string {
  if (!input) return '';
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const pkt = inPakistanTime(date);
  return `${pkt.getUTCFullYear()}-${padNumber(pkt.getUTCMonth() + 1)}-${padNumber(pkt.getUTCDate())}T${padNumber(pkt.getUTCHours())}:${padNumber(pkt.getUTCMinutes())}`;
}

export function toIsoFromDateTimeLocal(value?: string): string | undefined {
  if (!value) return undefined;
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})$/.exec(value);
  return match ? `${match[1]}:00+05:00` : undefined;
}

export function toIsoFromDateAndTime(
  dateKey: string,
  time?: string,
): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !/^\d{2}:\d{2}$/.test(time || '')) {
    return undefined;
  }
  return toIsoFromDateTimeLocal(`${dateKey}T${time as string}`);
}

export function currentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function previousMonthKey(): string {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function currentDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}
