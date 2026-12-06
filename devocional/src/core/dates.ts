/**
 * Datas sempre no fuso local do aparelho, no formato ISO "YYYY-MM-DD".
 * Nada de Date.toISOString() aqui: ele converte para UTC e erra o dia à noite.
 */

export type ISODate = string; // "2026-09-10"

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Data de hoje pelo relógio real do aparelho (fuso local). */
export function todayISO(now: Date = new Date()): ISODate {
  return toISO(now);
}

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidISO(s: unknown): s is ISODate {
  if (typeof s !== 'string') return false;
  const m = ISO_RE.exec(s);
  if (!m) return false;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo);
}

/** Converte "YYYY-MM-DD" para Date ao meio-dia local (evita problemas de horário de verão). */
export function fromISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Chave do conteúdo (sem ano): "MM-DD". */
export function mmdd(s: ISODate): string {
  return s.slice(5);
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/** month: 1..12 */
export function daysInMonth(y: number, month: number): number {
  if (month === 2) return isLeapYear(y) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** Valida uma chave "MM-DD". 02-29 é válida (aparece só em anos bissextos). */
export function isValidMMDD(key: string): boolean {
  const m = /^(\d{2})-(\d{2})$/.exec(key);
  if (!m) return false;
  const mo = +m[1];
  const d = +m[2];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(2024, mo);
}

/** Lista todas as datas de um mês. month: 1..12 */
export function datesOfMonth(y: number, month: number): ISODate[] {
  const out: ISODate[] = [];
  for (let d = 1; d <= daysInMonth(y, month); d++) out.push(`${y}-${pad(month)}-${pad(d)}`);
  return out;
}

/** Milissegundos até a próxima meia-noite local. */
export function msUntilMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, next.getTime() - now.getTime());
}

/** "05h 12min 09s" */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${pad(h)}h ${pad(m)}min ${pad(s)}s`;
}

export const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
export const DIAS_SEMANA = [
  'domingo', 'segunda-feira', 'terça-feira', 'quarta-feira',
  'quinta-feira', 'sexta-feira', 'sábado',
];
export const DIAS_SEMANA_CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** "10 de setembro" */
export function formatDiaMes(s: ISODate): string {
  const d = fromISO(s);
  return `${d.getDate()} de ${MESES[d.getMonth()]}`;
}

/** "10 de setembro de 2026" */
export function formatDataLonga(s: ISODate): string {
  return `${formatDiaMes(s)} de ${fromISO(s).getFullYear()}`;
}

export function weekday(s: ISODate): string {
  return DIAS_SEMANA[fromISO(s).getDay()];
}

export function weekdayShort(s: ISODate): string {
  return DIAS_SEMANA_CURTO[fromISO(s).getDay()];
}

/** Número de dias de `a` até `b` (b − a), ignorando horário de verão. */
export function diasEntre(a: ISODate, b: ISODate): number {
  const utc = (s: ISODate) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(b) - utc(a)) / 86_400_000);
}

/** "hoje", "ontem", "há 3 dias"; depois de uma semana, a data ("em 2 de novembro"). */
export function quandoFoi(dia: ISODate, hoje: ISODate): string {
  const n = diasEntre(dia, hoje);
  if (n <= 0) return 'hoje';
  if (n === 1) return 'ontem';
  if (n <= 7) return `há ${n} dias`;
  return `em ${formatDiaMes(dia)}`;
}
