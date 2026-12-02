// Entiende frases dictadas a Siri como:
//   "20 mil en almuerzo con Nequi"   "veinte mil pesos de taxi"
//   "1.5 millones arriendo"          "me pagaron 3 millones de salario a Bancolombia"
//   "$45.000 mercado en el Éxito con la Nu"   "spent 20k on lunch"

import { parseAmount } from "@/lib/money";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const UNITS: Record<string, number> = {
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18,
  diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
  veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40,
  cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200,
  doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500,
  quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800,
  ochocientas: 800, novecientos: 900, novecientas: 900,
  // inglés
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80,
  ninety: 90, hundred: 100,
};

const SCALES: Record<string, number> = {
  mil: 1_000, k: 1_000, lucas: 1_000, luca: 1_000, thousand: 1_000,
  millon: 1_000_000, millones: 1_000_000, palo: 1_000_000, palos: 1_000_000, million: 1_000_000, millions: 1_000_000, m: 1_000_000,
};

/** Números escritos con palabras: "veinticinco mil quinientos" → 25500. */
function wordsToNumber(words: string[]): number | null {
  let total = 0;
  let current = 0;
  let any = false;
  for (const w of words) {
    if (w === "y" || w === "and") continue;
    if (w in UNITS) {
      current += UNITS[w];
      any = true;
    } else if (w in SCALES) {
      const scale = SCALES[w];
      current = (current || 1) * scale;
      if (scale >= 1_000_000) {
        total += current;
        current = 0;
      } else {
        total += current;
        current = 0;
      }
      any = true;
    } else break;
  }
  return any ? total + current : null;
}

export interface SpokenExpense {
  amount: number | null;
  income: boolean;
  description: string;
  accountHint: string | null; // texto después de "con", "en mi", "desde", "a"
  /** "Saqué 200 mil del cajero de Bancolombia": es un retiro a efectivo, no un gasto. */
  withdrawal: boolean;
}

const BANKS = /\b(nequi|nu|nubank|bancolombia|davivienda|daviplata|falabella|lulo|bbva|bogota|scotiabank|colpatria|rappipay|dale|movii|av villas|popular|occidente|itau|caja social)\b/;

/** Saca monto, si es ingreso, y la descripción de una frase dictada. */
export function parseSpoken(input: string): SpokenExpense {
  const text = norm(input);
  let amount: number | null = null;
  let consumed = "";

  // 1) Cifras con escala: "20 mil", "1.5 millones", "20k", "2 palos"
  const scaled = text.match(/(\d+(?:[.,]\d+)?)\s*(mil|k|lucas?|millon(?:es)?|palos?|thousand|millions?|m)\b/);
  if (scaled) {
    const base = Number(scaled[1].replace(",", "."));
    if (Number.isFinite(base)) {
      amount = Math.round(base * SCALES[scaled[2]]);
      consumed = scaled[0];
    }
  }

  // 2) Cifras normales: "$45.000", "45000", "45.000 pesos"
  if (amount === null) {
    const plain = text.match(/\$?\s?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\$?\s?\d+(?:[.,]\d{1,2})?/);
    if (plain) {
      const n = parseAmount(plain[0]);
      if (n && n >= 100) {
        amount = n;
        consumed = plain[0];
      }
    }
  }

  // 3) Palabras: "veinte mil", "un millon quinientos mil"
  if (amount === null) {
    const tokens = text.split(" ");
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] in UNITS || tokens[i] in SCALES) {
        const run: string[] = [];
        for (let j = i; j < tokens.length && (tokens[j] in UNITS || tokens[j] in SCALES || tokens[j] === "y"); j++) run.push(tokens[j]);
        const n = wordsToNumber(run);
        if (n && n >= 100) {
          amount = n;
          consumed = run.join(" ");
          break;
        }
      }
    }
  }

  const withdrawal = /\b(saque|saco|sacar|retire|retiro|retirar|cajero|withdrew|withdraw|atm)\b/.test(text);
  const income = !withdrawal && /\b(me pagaron|me pago|recibi|me llego|me consignaron|ingreso|salario|sueldo|nomina|got paid|received|income|salary)\b/.test(text);

  // Cuenta: "con nequi", "con la nu", "desde bancolombia", "en efectivo", "a bancolombia" (ingresos)
  const acc = text.match(/\b(?:con|desde|por|from|with|via|pague con|pagado con)\s+(?:la |el |mi |my )?([a-z0-9 ]{2,30}?)(?:\s+(?:en|de|por|para|el|la)\b|$)/);
  const cash = /\b(en efectivo|efectivo|cash)\b/.test(text);
  const incomeTo = income ? text.match(/\b(?:a|en|to)\s+(?:la |el |mi |my )?(nequi|nu|bancolombia|davivienda|daviplata|falabella|lulo|bbva)\b/) : null;
  // En un retiro la cuenta es de donde sale la plata: "del cajero de Bancolombia", "de Nequi"
  const fromBank = withdrawal ? text.match(BANKS) : null;
  const accountHint = withdrawal ? (fromBank?.[1] ?? acc?.[1]?.trim() ?? null) : cash ? "efectivo" : (acc?.[1]?.trim() ?? incomeTo?.[1] ?? null);

  // Descripción: la frase original (con tildes) sin el monto, la cuenta ni muletillas
  const drop = new Set(
    [consumed, acc?.[0] ?? "", incomeTo?.[0] ?? ""]
      .join(" ")
      .split(" ")
      .filter(Boolean),
  );
  const STOP = new Set([
    "pesos", "cop", "gaste", "gasto", "pague", "pago", "compre", "spent", "paid", "on", "en", "de", "por", "un", "una",
    "el", "la", "los", "las", "me", "pagaron", "recibi", "efectivo", "cash", "con", "with", "from", "desde", "mi", "my", "a", "y",
  ]);
  const words = input.trim().split(/\s+/);
  const kept = words.filter((w) => {
    const n = norm(w).replace(/[^a-z0-9$.,]/g, "");
    return n && !drop.has(n) && !STOP.has(n) && !/^\$?\d/.test(n);
  });
  let description = kept.join(" ").replace(/[.,;:]+$/, "").trim();
  if (!description) description = input.trim();
  description = description.charAt(0).toUpperCase() + description.slice(1);
  // "transferí 20 mil a Andrés", "le pasé 50 mil a mi mamá" → "Transferencia a Andrés"
  const toPerson = !income && !withdrawal &&
    /\b(transfer\w*|le (?:pase|envie|mande|gire|consigne)|envie|gire)\b/.test(text)
    ? input.match(/\ba\s+(?:mi\s+|my\s+)?([A-Za-zÁÉÍÓÚÑáéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/)
    : null;
  if (toPerson) description = `Transferencia a ${toPerson[1].charAt(0).toUpperCase()}${toPerson[1].slice(1)}`;

  return { amount, income, description: description.slice(0, 120), accountHint, withdrawal };
}
