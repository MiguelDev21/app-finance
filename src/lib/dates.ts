// Fechas en hora de Colombia.
export const TZ = "America/Bogota";

/** Año y mes (1-12) en hora de Colombia (UTC-5 fijo, sin horario de verano). */
export function bogotaYearMonth(date = new Date()) {
  const b = new Date(date.getTime() - 5 * 3_600_000);
  return { year: b.getUTCFullYear(), month: b.getUTCMonth() + 1, day: b.getUTCDate() };
}

/** Inicio y fin del mes en hora de Colombia, sin importar dónde corra el servidor. */
export function monthRange(date = new Date()) {
  const { year, month } = bogotaYearMonth(date);
  const p = (n: number) => String(n).padStart(2, "0");
  const ny = month === 12 ? year + 1 : year;
  const nm = month === 12 ? 1 : month + 1;
  const start = new Date(`${year}-${p(month)}-01T00:00:00-05:00`);
  const end = new Date(`${ny}-${p(nm)}-01T00:00:00-05:00`);
  return { start, end, daysInMonth: new Date(Date.UTC(year, month, 0)).getUTCDate(), today: bogotaYearMonth(date).day };
}

type L = "es" | "en";
const loc = (lang: L = "es") => (lang === "en" ? "en-US" : "es-CO");

export const formatDay = (iso: string | Date, lang?: L) =>
  new Intl.DateTimeFormat(loc(lang), { day: "numeric", month: "short", timeZone: TZ }).format(new Date(iso));

export const formatDateTime = (iso: string | Date, lang?: L) =>
  new Intl.DateTimeFormat(loc(lang), {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: TZ,
  }).format(new Date(iso));

export const monthName = (d = new Date(), lang?: L) =>
  new Intl.DateTimeFormat(loc(lang), { month: "long", year: "numeric", timeZone: TZ }).format(d);

export const formatLongDay = (iso: string | Date, lang?: L) =>
  new Intl.DateTimeFormat(loc(lang), { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(new Date(iso));

/** Próxima fecha (hoy incluido) para un día del mes; ajusta meses cortos. */
export function nextDateForDay(day: number, from = new Date()) {
  const y = from.getFullYear();
  const m = from.getMonth();
  const clamp = (yy: number, mm: number) => Math.min(day, new Date(yy, mm + 1, 0).getDate());
  const candidate = new Date(y, m, clamp(y, m));
  const today = new Date(y, m, from.getDate());
  if (candidate >= today) return candidate;
  return new Date(y, m + 1, clamp(y, m + 1));
}

export function daysUntil(d: Date, from = new Date()) {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** Fecha de la próxima cuota de un plan según su primera fecha y cuotas pagadas. */
export function nextInstallmentDate(firstDue: string, paid: number) {
  const f = new Date(`${firstDue}T12:00:00`);
  const target = new Date(f.getFullYear(), f.getMonth() + paid, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(f.getDate(), lastDay));
  return target;
}

export function toDateInput(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Periodo del mes en hora de Colombia: "2026-12". Los pagos fijos se reinician cada periodo. */
export function periodKey(date = new Date()) {
  const { year, month } = bogotaYearMonth(date);
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** Fecha de vencimiento de un día del mes dentro del mes actual (ajusta meses cortos). */
export function dueDateThisMonth(day: number, from = new Date()) {
  const { year, month } = bogotaYearMonth(from);
  const last = new Date(year, month, 0).getDate();
  return new Date(year, month - 1, Math.min(day, last));
}

/** Hoy en hora de Colombia, a medianoche local del servidor (para comparar fechas). */
export function bogotaToday() {
  const { year, month, day } = bogotaYearMonth();
  return new Date(year, month - 1, day);
}

// ───────────── Pagos fijos con frecuencia ─────────────

/** Índice de mes (año*12 + mes-1) para sumar y restar meses sin líos. */
export const monthIndex = (year: number, month: number) => year * 12 + (month - 1);
export const fromMonthIndex = (i: number) => ({ year: Math.floor(i / 12), month: (i % 12) + 1 });
export const periodOfIndex = (i: number) => {
  const { year, month } = fromMonthIndex(i);
  return `${year}-${String(month).padStart(2, "0")}`;
};
export const parsePeriod = (p?: string | null) => {
  const m = p?.match(/^(\d{4})-(\d{2})/);
  return m ? monthIndex(Number(m[1]), Number(m[2])) : null;
};
/** Fecha de un día dentro de un mes (índice), ajustando meses cortos. */
export function dateInMonth(i: number, day: number) {
  const { year, month } = fromMonthIndex(i);
  const last = new Date(year, month, 0).getDate();
  return new Date(year, month - 1, Math.min(day, last));
}
/** Periodo desde el que se cargan pagos de pagos fijos (cubre los anuales). */
export function billPeriodsSince(date = new Date()) {
  const { year, month } = bogotaYearMonth(date);
  return periodOfIndex(monthIndex(year, month) - 13);
}
