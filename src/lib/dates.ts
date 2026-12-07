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

/**
 * Una fecha de calendario (sin hora) a mediodía de Colombia (17:00 UTC).
 * Así se ve el mismo día corra donde corra el servidor: antes se creaba a medianoche UTC,
 * que en Colombia todavía es el día anterior (por eso un pago del 20 salía "19").
 */
export const calDate = (year: number, month0: number, day: number) => new Date(Date.UTC(year, month0, day, 17));
const daysIn = (year: number, month0: number) => new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();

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
  const { year: y, month, day: today } = bogotaYearMonth(from);
  const m = month - 1;
  const here = Math.min(day, daysIn(y, m));
  if (here >= today) return calDate(y, m, here);
  const ny = m === 11 ? y + 1 : y;
  const nm = (m + 1) % 12;
  return calDate(ny, nm, Math.min(day, daysIn(ny, nm)));
}

/**
 * Próxima fecha de pago de una tarjeta. Si ya le hiciste un pago en este ciclo
 * (después de la fecha límite anterior), ese mes queda cubierto y pasa al siguiente.
 */
export function cardNextDue(dueDay: number, lastPayment?: string | Date | null, from = new Date()) {
  const next = nextDateForDay(dueDay, from);
  if (!lastPayment) return next;
  const prev = nextDateForDay(dueDay, new Date(next.getTime() - 31 * 86_400_000));
  const paid = new Date(lastPayment);
  const prevDue = prev.getTime() < next.getTime() ? prev : nextDateForDay(dueDay, new Date(next.getTime() - 35 * 86_400_000));
  if (paid.getTime() > prevDue.getTime() + 86_400_000 / 2 && paid.getTime() <= next.getTime() + 86_400_000 / 2) {
    return nextDateForDay(dueDay, new Date(next.getTime() + 86_400_000));
  }
  return next;
}

/** Días entre dos fechas contando días de calendario en Colombia (negativo = ya pasó). */
export function daysUntil(d: Date, from = new Date()) {
  const a = bogotaYearMonth(from);
  const b = bogotaYearMonth(d);
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000);
}

/** Día del mes en Colombia (para la etiqueta "20 / DIC"). */
export const dayOfMonth = (d: Date) => bogotaYearMonth(d).day;

/** Mes corto sin punto ni "de": "DIC", "DEC". */
export const monthShort = (d: Date | string, lang?: L) =>
  new Intl.DateTimeFormat(loc(lang), { month: "short", timeZone: TZ }).format(new Date(d)).replace(".", "");

/** Fecha de la próxima cuota de un plan según su primera fecha y cuotas pagadas. */
export function nextInstallmentDate(firstDue: string, paid: number) {
  const [y, m, d] = firstDue.slice(0, 10).split("-").map(Number);
  const i = y * 12 + (m - 1) + paid;
  const ty = Math.floor(i / 12);
  const tm = i % 12;
  return calDate(ty, tm, Math.min(d, daysIn(ty, tm)));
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
  return calDate(year, month - 1, Math.min(day, daysIn(year, month - 1)));
}

/** Hoy en hora de Colombia (como fecha de calendario). */
export function bogotaToday() {
  const { year, month, day } = bogotaYearMonth();
  return calDate(year, month - 1, day);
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
  return calDate(year, month - 1, Math.min(day, daysIn(year, month - 1)));
}
/** Periodo desde el que se cargan pagos de pagos fijos (cubre los anuales). */
export function billPeriodsSince(date = new Date()) {
  const { year, month } = bogotaYearMonth(date);
  return periodOfIndex(monthIndex(year, month) - 13);
}
