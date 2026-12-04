// Comprobantes de pago leídos de un pantallazo (atajo "Pila · Comprobante").
//
// Nequi (y otras apps) no avisan cuando ENVÍAS plata, pero sí muestran un comprobante:
//   Comprobante de pago · Envío Realizado
//   Para            Heidi Andrea Rocha Duran
//   ¿Cuánto?        $ 1,00
//   Número Nequi    312 506 7547
//   Fecha           02 de diciembre de 2026 a las 04:55 p. m.
//   Referencia      M20877630
// El atajo saca el texto del pantallazo (en el iPhone) y lo manda. Aquí lo convertimos en
// una frase como la de un aviso ("Enviaste $1,00 a … en su cuenta de Nequi a la cuenta …")
// para que siga el mismo camino que cualquier notificación.

import { detectInstitution } from "@/lib/parsers";

export interface Receipt {
  /** Frase equivalente a un aviso del banco. */
  text: string;
  /** App de origen ("Nequi"), para elegir la cuenta. */
  sender: string | null;
  /** Fecha del comprobante (ISO, hora Colombia). */
  date: string | null;
  /** Referencia: si mandas el mismo comprobante dos veces, no se registra doble. */
  ref: string | null;
}

const NAMES: Record<string, string> = {
  nequi: "Nequi",
  bancolombia: "Bancolombia",
  nu: "Nu",
  falabella: "Falabella",
  davivienda: "Davivienda",
  daviplata: "Daviplata",
  bbva: "BBVA",
  banco_bogota: "Banco de Bogotá",
  lulo: "Lulo",
  rappipay: "RappiPay",
  scotiabank: "Scotiabank",
  addi: "Addi",
  sistecredito: "Sistecrédito",
};

const n = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[¿?¡!:]/g, "").replace(/\s+/g, " ").trim();

type Field = "who" | "amount" | "number" | "bank" | "date" | "ref";
const LABELS: [Field, RegExp][] = [
  ["who", /^(para|destinatario|nombre( del destinatario)?|comercio|enviado a|pagaste a|beneficiario|de parte de|quien envia|remitente)$/],
  ["amount", /^(cuanto|valor|monto|total|valor (enviado|del pago|pagado|transferido)|monto (enviado|pagado))$/],
  ["number", /^(numero (nequi|de celular|celular|de cuenta|daviplata)|celular|cuenta( destino)?|llave|numero)$/],
  ["bank", /^(banco( destino)?|entidad( destino)?|banco que recibe)$/],
  ["date", /^(fecha( y hora)?|fecha del (pago|envio))$/],
  ["ref", /^(referencia|ref|numero de (referencia|aprobacion|comprobante)|codigo|comprobante( no)?|aprobacion)$/],
];

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "02 de diciembre de 2026 a las 04:55 p. m." → ISO con hora de Colombia. */
export function receiptDate(s: string): string | null {
  const t = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\./g, "").replace(/\s+/g, " ");
  const m = t.match(/(\d{1,2})\s*(?:de\s+)?([a-z]{3})[a-z]*\s*(?:de\s+|,\s*)?(\d{4})(?:.*?(\d{1,2}):(\d{2})\s*([ap])?\s*m?)?/);
  let d: number, mo: number, y: number, h = 12, mi = 0;
  if (m && MONTHS.includes(m[2])) {
    d = +m[1];
    mo = MONTHS.indexOf(m[2]) + 1;
    y = +m[3];
    if (m[4]) {
      h = +m[4];
      mi = +m[5];
      if (m[6] === "p" && h < 12) h += 12;
      if (m[6] === "a" && h === 12) h = 0;
    }
  } else {
    const k = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:.*?(\d{1,2}):(\d{2})\s*([ap])?)?/);
    if (!k) return null;
    d = +k[1];
    mo = +k[2];
    y = k[3].length === 2 ? 2000 + +k[3] : +k[3];
    if (k[4]) {
      h = +k[4];
      mi = +k[5];
      if (k[6] === "p" && h < 12) h += 12;
      if (k[6] === "a" && h === 12) h = 0;
    }
  }
  if (!d || !mo || mo > 12 || d > 31 || h > 23 || mi > 59) return null;
  const p = (x: number) => String(x).padStart(2, "0");
  return `${y}-${p(mo)}-${p(d)}T${p(h)}:${p(mi)}:00-05:00`;
}

/** ¿Es el texto de un comprobante? Si sí, lo convierte en un aviso. */
export function readReceipt(raw: string): Receipt | null {
  if (!raw) return null;
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const all = lines.join(" ");
  const isReceipt =
    /comprobante|env[ií]o realizado|pago (exitoso|realizado)|transferencia (exitosa|realizada)|transacci[oó]n (exitosa|aprobada)|¿?\s*cu[aá]nto\s*\?/i.test(all);
  if (!isReceipt || lines.length < 3) return null;

  // Etiqueta sola en una línea → el valor es la siguiente; "Etiqueta: valor" → lo que sigue
  const f: Partial<Record<Field, string>> = {};
  const labelOf = (l: string) => LABELS.find(([, re]) => re.test(n(l)))?.[0];
  let numberLabel = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let field = labelOf(line);
    let value: string | undefined;
    if (field) {
      const next = lines[i + 1];
      if (next && !labelOf(next)) {
        value = next;
        i++;
      }
    } else {
      const c = line.match(/^([^:]{2,30}):\s*(.+)$/);
      if (c && (field = labelOf(c[1]))) value = c[2];
    }
    if (field && value && !f[field]) {
      f[field] = value;
      if (field === "number") numberLabel = line;
    }
  }
  // Sin etiqueta de monto, el primer "$ …" que aparezca
  const amountStr = (f.amount ?? all).match(/\$\s*([\d.,]+)/)?.[1] ?? f.amount?.match(/[\d][\d.,]*/)?.[0];
  if (!amountStr) return null;

  const income = /recibiste|te enviaron|dinero recibido|recibido de|de parte de/i.test(all);
  // Origen: la app del comprobante, sin contar las líneas que hablan del destino
  const destText = [f.bank, numberLabel].filter(Boolean).join(" ");
  const originText = lines.filter((l) => l !== f.bank && l !== numberLabel && l !== f.who).join(" ");
  const originId = detectInstitution(originText);
  const destId = (f.bank && detectInstitution(f.bank)) || (destText ? detectInstitution(destText) : null);
  const who = f.who?.replace(/[^\p{L}\p{N} .*&'-]/gu, "").trim() || null;
  const number = f.number?.replace(/\D/g, "") || null;

  let text: string;
  if (income) {
    text = `Recibiste $${amountStr}${who ? ` de ${who}` : ""}.`;
  } else {
    text = `Enviaste $${amountStr} a ${who ?? "un destinatario"}`;
    if (destId) text += ` en su cuenta de ${NAMES[destId] ?? destId}`;
    if (number && number.length >= 4) text += ` a la cuenta ${number}`;
    text += ".";
  }
  const sender = originId ? (NAMES[originId] ?? originId) : null;
  if (sender) text = `${sender}: ${text}`;

  return {
    text,
    sender,
    date: f.date ? receiptDate(f.date) : null,
    ref: f.ref?.replace(/[^\w-]/g, "").slice(0, 60) || null,
  };
}
