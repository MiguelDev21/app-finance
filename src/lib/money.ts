// Formato y lectura de montos en pesos colombianos.

const cop = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

const copCompact = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  notation: "compact",
  maximumFractionDigits: 1,
});

export const formatCOP = (n: number) => cop.format(Math.round(n || 0));
export const formatCOPCompact = (n: number) => copCompact.format(n || 0);

/**
 * Convierte cualquier texto de monto a número.
 * Soporta: "12500", "$12.500", "$ 12.500,50", "12,500.50", "COP 1.250.000", "-$8.900".
 * Regla: el último separador seguido de 1–2 dígitos es decimal; los demás son de miles.
 */
export function parseAmount(input: unknown): number | null {
  if (typeof input === "number") return Number.isFinite(input) ? Math.abs(input) : null;
  if (typeof input !== "string") return null;
  let s = input.replace(/[^\d.,]/g, "");
  if (!s) return null;

  const lastSep = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  if (lastSep !== -1) {
    const decimals = s.length - lastSep - 1;
    if (decimals > 0 && decimals <= 2) {
      const intPart = s.slice(0, lastSep).replace(/[.,]/g, "");
      s = `${intPart}.${s.slice(lastSep + 1)}`;
    } else {
      s = s.replace(/[.,]/g, "");
    }
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function percent(part: number, total: number) {
  if (!total) return 0;
  return Math.max(0, Math.min(100, (part / total) * 100));
}
