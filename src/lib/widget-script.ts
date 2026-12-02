// Genera el script de Scriptable para el widget de Pila en la pantalla de inicio del iPhone.
// Scriptable (gratis en App Store) es la forma de tener un widget real con una web app.
//
// Diseños (se eligen en el campo "Parameter" del widget, al editarlo):
//   libre · completo · pagos · gastos · semana · cuentas · ultimos
//   + tema opcional: oscuro (por defecto) · claro · auto       ej.: "pagos claro"
// También funciona en la pantalla bloqueada (circular, rectangular y en línea).
// OJO: este texto va dentro de un template string de TS → el script no usa comillas invertidas ni ${}.

export const WIDGET_DESIGNS = ["libre", "completo", "pagos", "gastos", "semana", "cuentas", "ultimos"] as const;

export function widgetScript(site: string, token: string, errorText: string) {
  return `// Pila · widget para Scriptable (https://scriptable.app)
// Elige el diseño al editar el widget → "Parameter": libre, completo, pagos, gastos, semana, cuentas, ultimos
// Puedes agregar el tema: "pagos claro", "gastos auto". Si lo corres dentro de Scriptable, te muestra
// un menú para ver cómo queda cada diseño en cada tamaño.
const SITE = ${JSON.stringify(site)};
const TOKEN = ${JSON.stringify(token)};
const ERROR_TEXT = ${JSON.stringify(errorText)};
const DESIGNS = ["libre", "completo", "pagos", "gastos", "semana", "cuentas", "ultimos"];

// ───────────── Parámetros ─────────────
const WORDS = String(args.widgetParameter || "").toLowerCase().split(/[\\s,]+/).filter(Boolean);
const DESIGN = DESIGNS.find((d) => WORDS.indexOf(d) >= 0) || null;
const THEME = WORDS.indexOf("claro") >= 0 || WORDS.indexOf("light") >= 0 ? "claro"
  : WORDS.indexOf("auto") >= 0 ? "auto" : "oscuro";

// ───────────── Colores ─────────────
function pick(dark, light, a) {
  const al = a === undefined ? 1 : a;
  if (THEME === "claro") return new Color(light, al);
  if (THEME === "auto") return Color.dynamic(new Color(light, al), new Color(dark, al));
  return new Color(dark, al);
}
const C = {
  bg: pick("#0F1A14", "#F4F6F3"),
  text: pick("#F4F8EF", "#0F1A14"),
  muted: pick("#F4F8EF", "#0F1A14", 0.6),
  lime: pick("#C6F24E", "#4D7A00"),
  red: pick("#FF8A8E", "#D92D33"),
  amber: pick("#FFB224", "#B86E00"),
};
// Las imágenes dibujadas no entienden colores dinámicos: usan el tema real del momento
const DARK_NOW = THEME === "oscuro" || (THEME === "auto" && Device.isUsingDarkAppearance());
const INK = DARK_NOW ? "#FFFFFF" : "#0F1A14";
const LIME = "#C6F24E";

// ───────────── Datos (con copia guardada por si no hay internet) ─────────────
const fm = FileManager.local();
const CACHE = fm.joinPath(fm.documentsDirectory(), "pila-widget-cache.json");

async function load() {
  try {
    const r = new Request(SITE + "/api/v1/summary");
    r.headers = { Authorization: "Bearer " + TOKEN };
    r.timeoutInterval = 15;
    const d = await r.loadJSON();
    if (d && d.ok) fm.writeString(CACHE, JSON.stringify(d));
    return { d: d, stale: false };
  } catch (e) {
    if (fm.fileExists(CACHE)) {
      try { return { d: JSON.parse(fm.readString(CACHE)), stale: true }; } catch (_) {}
    }
    return { d: null, stale: false };
  }
}

// ───────────── Medidas según el iPhone ─────────────
const FAMILY = config.widgetFamily || "medium";
const SCREEN = Device.screenSize();
const SW = Math.min(SCREEN.width, SCREEN.height);
const PAD = 14;
function contentWidth(fam) {
  const w = fam === "small" ? Math.round(SW * 0.395) : Math.round(SW * 0.85);
  return w - PAD * 2;
}

// ───────────── Piezas ─────────────
function canvas(w, h) {
  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  return ctx;
}
function rounded(ctx, x, y, w, h, color, r) {
  const rr = r === undefined ? Math.min(w, h) / 2 : r;
  const p = new Path();
  p.addRoundedRect(new Rect(x, y, w, h), rr, rr);
  ctx.addPath(p);
  ctx.setFillColor(color);
  ctx.fillPath();
}
// Barra "cuánto te queda": lo verde es lo libre
function barLeft(pctUsed, width) {
  const h = 8;
  const ctx = canvas(width, h);
  rounded(ctx, 0, 0, width, h, new Color(INK, 0.14));
  const left = Math.max(0, Math.min(100, 100 - pctUsed));
  if (left > 0) rounded(ctx, 0, 0, Math.max(h, (width * left) / 100), h, new Color(LIME));
  return ctx.getImage();
}
// Barra por categorías (cada color es una categoría)
function stacked(items, width) {
  const h = 10;
  const ctx = canvas(width, h);
  rounded(ctx, 0, 0, width, h, new Color(INK, 0.12));
  let x = 0;
  items.forEach((it) => {
    const w = Math.max(3, ((width - 2 * (items.length - 1)) * it.pct) / 100);
    rounded(ctx, x, 0, Math.min(w, width - x), h, new Color(it.color), 3);
    x += w + 2;
  });
  return ctx.getImage();
}
// Gráfica de los últimos 7 días
function weekChart(week, width, height) {
  const ctx = canvas(width, height);
  const labelH = 12;
  const avail = height - labelH - 3;
  const max = Math.max.apply(null, week.map((d) => d.value).concat([1]));
  const gap = 6;
  const bw = (width - gap * (week.length - 1)) / week.length;
  ctx.setFont(Font.semiboldSystemFont(9));
  ctx.setTextAlignedCenter();
  week.forEach((d, i) => {
    const x = i * (bw + gap);
    const today = i === week.length - 1;
    rounded(ctx, x, 0, bw, avail, new Color(INK, 0.08), 4);
    const bh = d.value > 0 ? Math.max(4, (avail * d.value) / max) : 0;
    if (bh > 0) rounded(ctx, x, avail - bh, bw, bh, new Color(LIME, today ? 1 : 0.65), 4);
    ctx.setTextColor(new Color(INK, today ? 0.95 : 0.5));
    ctx.drawTextInRect(d.label, new Rect(x - 2, height - labelH, bw + 4, labelH));
  });
  return ctx.getImage();
}
function logo() {
  const ctx = canvas(18, 18);
  [[2, 10, 4, 7, 0.55], [7, 6, 4, 11, 0.8], [12, 1, 4, 16, 1]].forEach((b) => rounded(ctx, b[0], b[1], b[2], b[3], new Color(LIME, b[4])));
  return ctx.getImage();
}
function text(parent, value, font, color, scale, lines) {
  const t = parent.addText(String(value == null ? "" : value));
  t.font = font;
  t.textColor = color;
  t.lineLimit = lines || 1;
  if (scale) t.minimumScaleFactor = scale;
  return t;
}
function hstack(parent) { const s = parent.addStack(); s.layoutHorizontally(); return s; }
function vstack(parent) { const s = parent.addStack(); s.layoutVertically(); return s; }
function dot(parent, color, size) {
  const d = parent.addStack();
  d.size = new Size(size || 8, size || 8);
  d.cornerRadius = (size || 8) / 2;
  d.backgroundColor = new Color(color);
}
function header(parent, right) {
  const row = hstack(parent);
  row.centerAlignContent();
  const img = row.addImage(logo());
  img.imageSize = new Size(15, 15);
  row.addSpacer(5);
  text(row, "pila", Font.heavySystemFont(13), C.text);
  if (right) {
    row.addSpacer();
    text(row, right, Font.semiboldSystemFont(10), C.muted, 0.7);
  }
}
// Fila "nombre ........ valor" (con punto de color y subtítulo opcionales)
function lineRow(parent, left, right, opts) {
  const o = opts || {};
  const row = hstack(parent);
  row.centerAlignContent();
  if (o.dot) { dot(row, o.dot); row.addSpacer(6); }
  const l = vstack(row);
  text(l, left, Font.semiboldSystemFont(12), C.text, 0.7);
  if (o.sub) text(l, o.sub, Font.systemFont(9.5), o.subColor || C.muted, 0.7);
  row.addSpacer();
  text(row, right, Font.boldSystemFont(12), o.color || C.text, 0.6);
}
function stat(parent, label, value, color) {
  const s = vstack(parent);
  text(s, label, Font.systemFont(9.5), C.muted, 0.7);
  text(s, value, Font.boldSystemFont(13), color || C.text, 0.5);
}
function bigFree(parent, d, fam) {
  text(parent, d.labels.free, Font.semiboldSystemFont(fam === "small" ? 10 : 11), C.muted, 0.7);
  text(parent, d.freeText, Font.heavySystemFont(fam === "small" ? 26 : fam === "large" ? 36 : 32), d.free < 0 ? C.red : C.text, 0.4);
  text(parent, d.labels.perDay, Font.systemFont(fam === "small" ? 9 : 10), C.muted, 0.6);
}
function image(parent, img, w, h) {
  const i = parent.addImage(img);
  i.imageSize = new Size(w, h);
}
function dueColor(u) { return u.inDays < 0 ? C.red : u.inDays <= 3 ? C.amber : C.muted; }

// ───────────── Diseños ─────────────
// Regla de espacios: encabezado arriba, un espaciador flexible y el contenido pegado abajo.
// Así el widget se llena completo y no queda un hueco al final.

function dLibre(w, d, fam) {
  const cw = contentWidth(fam);
  header(w);
  w.addSpacer();
  bigFree(w, d, fam);
  w.addSpacer(8);
  image(w, barLeft(d.usedPct, cw), cw, 8);
  if (fam === "small") return;
  w.addSpacer();
  const row = hstack(w);
  stat(row, d.labels.owe, d.debtText, C.amber);
  row.addSpacer();
  if (d.next) {
    const r = vstack(row);
    text(r, d.labels.next + " · " + d.next.inDaysText, Font.systemFont(9.5), C.muted, 0.6);
    text(r, d.next.label + (d.next.amountText ? " " + d.next.amountText : ""), Font.boldSystemFont(13), C.text, 0.5);
  } else stat(row, d.words.spentMonth, d.spentText);
}

function dCompleto(w, d, fam) {
  if (fam !== "large") return dLibre(w, d, fam);
  const cw = contentWidth(fam);
  header(w);
  w.addSpacer(10);
  bigFree(w, d, "large");
  w.addSpacer(8);
  image(w, barLeft(d.usedPct, cw), cw, 8);
  w.addSpacer(12);
  const stats = hstack(w);
  stat(stats, d.words.spentMonth, d.spentText);
  stats.addSpacer();
  stat(stats, d.labels.have, d.assetsText);
  stats.addSpacer();
  stat(stats, d.labels.owe, d.debtText, C.amber);
  w.addSpacer();
  text(w, d.labels.next, Font.boldSystemFont(11), C.muted);
  w.addSpacer(5);
  const ups = (d.upcomingList || []).slice(0, 3);
  if (!ups.length) text(w, d.words.noUpcoming, Font.systemFont(12), C.muted);
  ups.forEach((u, i) => {
    lineRow(w, u.label, u.amountText, { sub: u.inDaysText, subColor: dueColor(u) });
    if (i < ups.length - 1) w.addSpacer(5);
  });
  w.addSpacer();
  text(w, d.words.categories, Font.boldSystemFont(11), C.muted);
  w.addSpacer(6);
  const cats = (d.topCats || []).slice(0, 3);
  if (!cats.length) return text(w, d.words.nothing, Font.systemFont(12), C.muted);
  image(w, stacked(cats, cw), cw, 10);
  w.addSpacer(6);
  cats.forEach((c, i) => {
    lineRow(w, c.name, c.valueText, { dot: c.color });
    if (i < cats.length - 1) w.addSpacer(4);
  });
}

function dPagos(w, d, fam) {
  const ups = d.upcomingList || [];
  header(w, fam === "small" ? null : d.labels.next);
  w.addSpacer();
  if (!ups.length) return text(w, d.words.noUpcoming, Font.semiboldSystemFont(fam === "small" ? 12 : 14), C.text, 0.7, 2);
  if (fam === "small") {
    const u = ups[0];
    text(w, u.inDaysText, Font.semiboldSystemFont(10), u.inDays < 0 ? C.red : u.inDays <= 3 ? C.amber : C.lime, 0.7);
    text(w, u.label, Font.boldSystemFont(14), C.text, 0.6, 2);
    text(w, u.amountText, Font.heavySystemFont(20), C.text, 0.5);
    if (ups[1]) {
      w.addSpacer(6);
      text(w, ups[1].label + " · " + ups[1].inDaysText, Font.systemFont(9.5), C.muted, 0.6);
    }
    return;
  }
  const n = Math.min(ups.length, fam === "medium" ? 3 : 6);
  ups.slice(0, n).forEach((u, i) => {
    lineRow(w, u.label, u.amountText, { sub: u.inDaysText, subColor: dueColor(u) });
    if (i < n - 1) w.addSpacer(fam === "large" ? 10 : 6);
  });
}

function dGastos(w, d, fam) {
  const cw = contentWidth(fam);
  const cats = (d.topCats || []).slice(0, 4);
  header(w, fam === "small" ? null : d.words.categories);
  w.addSpacer();
  text(w, d.words.spentMonth, Font.semiboldSystemFont(10), C.muted, 0.7);
  text(w, d.spentText, Font.heavySystemFont(fam === "small" ? 24 : 28), C.text, 0.45);
  w.addSpacer(8);
  if (!cats.length) return text(w, d.words.nothing, Font.systemFont(11), C.muted);
  image(w, stacked(cats, cw), cw, 10);
  if (fam === "small") {
    w.addSpacer(6);
    const row = hstack(w);
    row.centerAlignContent();
    dot(row, cats[0].color);
    row.addSpacer(5);
    text(row, cats[0].name + " · " + cats[0].pct + "%", Font.semiboldSystemFont(10), C.text, 0.6);
    return;
  }
  if (fam === "medium") {
    // Dos columnas para que quepan sin apretar
    w.addSpacer(7);
    const grid = hstack(w);
    const cols = [vstack(grid), null];
    grid.addSpacer(14);
    cols[1] = vstack(grid);
    cats.forEach((c, i) => {
      const r = hstack(cols[i % 2]);
      r.centerAlignContent();
      dot(r, c.color, 7);
      r.addSpacer(5);
      text(r, c.name, Font.semiboldSystemFont(10.5), C.text, 0.6);
      r.addSpacer(4);
      text(r, c.pct + "%", Font.systemFont(10), C.muted);
      if (i < 2) cols[i % 2].addSpacer(3);
    });
    return;
  }
  w.addSpacer(12);
  cats.forEach((c, i) => {
    lineRow(w, c.name, c.valueText, { dot: c.color, sub: c.pct + "%" });
    if (i < cats.length - 1) w.addSpacer(9);
  });
}

function dSemana(w, d, fam) {
  const cw = contentWidth(fam);
  header(w, fam === "small" ? null : d.words.week);
  w.addSpacer(fam === "small" ? 4 : 6);
  const top = hstack(w);
  const l = vstack(top);
  text(l, fam === "small" ? d.words.week : d.words.spentMonth, Font.semiboldSystemFont(9.5), C.muted, 0.7);
  text(l, fam === "small" ? d.weekTotalText : d.spentText, Font.heavySystemFont(fam === "small" ? 18 : 22), C.text, 0.5);
  if (fam !== "small") {
    top.addSpacer();
    const r = vstack(top);
    text(r, d.words.week, Font.semiboldSystemFont(9.5), C.muted, 0.7);
    text(r, d.weekTotalText, Font.boldSystemFont(15), C.lime, 0.5);
  }
  w.addSpacer();
  const h = fam === "small" ? 58 : fam === "medium" ? 62 : 200;
  image(w, weekChart(d.week || [], cw, h), cw, h);
}

function dCuentas(w, d, fam) {
  header(w, fam === "small" ? null : d.words.accounts);
  w.addSpacer();
  if (fam === "small") {
    text(w, d.labels.have, Font.semiboldSystemFont(10), C.muted);
    text(w, d.assetsText, Font.heavySystemFont(20), C.text, 0.5);
    w.addSpacer(6);
    text(w, d.labels.owe, Font.semiboldSystemFont(10), C.muted);
    text(w, d.debtText, Font.heavySystemFont(16), C.amber, 0.5);
    return;
  }
  const list = (d.accountsList || []).slice(0, fam === "medium" ? 3 : 6);
  list.forEach((a, i) => {
    lineRow(w, a.name, a.balanceText, { dot: a.color });
    if (i < list.length - 1) w.addSpacer(fam === "large" ? 9 : 5);
  });
  w.addSpacer(fam === "large" ? 14 : 8);
  const row = hstack(w);
  stat(row, d.labels.have, d.assetsText);
  row.addSpacer();
  stat(row, d.labels.owe, d.debtText, C.amber);
  row.addSpacer();
  stat(row, d.words.netWorth, d.netWorthText, d.netWorth < 0 ? C.red : C.lime);
}

function dUltimos(w, d, fam) {
  const list = (d.recent || []).slice(0, fam === "small" ? 2 : fam === "medium" ? 3 : 4);
  header(w, fam === "small" ? null : d.words.recent);
  w.addSpacer();
  if (!list.length) return text(w, d.words.nothing, Font.systemFont(12), C.muted);
  list.forEach((r, i) => {
    const color = r.type === "income" ? C.lime : r.type === "expense" ? C.text : C.muted;
    if (fam === "small") {
      text(w, r.label, Font.semiboldSystemFont(11), C.text, 0.6);
      text(w, r.amountText, Font.boldSystemFont(14), color, 0.5);
    } else lineRow(w, r.label, r.amountText, { color: color });
    if (i < list.length - 1) w.addSpacer(fam === "large" ? 10 : 6);
  });
  if (fam === "large") {
    const cw = contentWidth(fam);
    w.addSpacer();
    bigFree(w, d, "medium");
    w.addSpacer(8);
    image(w, barLeft(d.usedPct, cw), cw, 8);
  }
}

// ───────────── Pantalla bloqueada ─────────────
function lockScreen(w, d, fam) {
  if (!d || !d.ok) return text(w, "Pila", Font.boldSystemFont(12), Color.white());
  const left = Math.max(0, Math.min(100, 100 - d.usedPct));
  if (fam === "accessoryInline") {
    text(w, "Pila · " + d.freeText + " " + d.words.left, Font.systemFont(12), Color.white(), 0.6);
  } else if (fam === "accessoryCircular") {
    const s = 60;
    const ctx = canvas(s, s);
    const steps = 44;
    for (let i = 0; i < steps; i++) {
      const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
      ctx.setFillColor(new Color("#FFFFFF", i / steps < left / 100 ? 1 : 0.25));
      const x = s / 2 + Math.cos(a) * (s / 2 - 4);
      const y = s / 2 + Math.sin(a) * (s / 2 - 4);
      ctx.fillEllipse(new Rect(x - 2.3, y - 2.3, 4.6, 4.6));
    }
    ctx.setFont(Font.boldSystemFont(15));
    ctx.setTextColor(Color.white());
    ctx.setTextAlignedCenter();
    ctx.drawTextInRect(left + "%", new Rect(0, s / 2 - 10, s, 20));
    image(w, ctx.getImage(), s, s);
  } else {
    text(w, d.labels.free, Font.semiboldSystemFont(11), Color.white(), 0.6);
    text(w, d.freeText, Font.boldSystemFont(18), Color.white(), 0.5);
    w.addSpacer(3);
    const ctx = canvas(140, 6);
    rounded(ctx, 0, 0, 140, 6, new Color("#FFFFFF", 0.25));
    if (left > 0) rounded(ctx, 0, 0, Math.max(6, (140 * left) / 100), 6, Color.white());
    image(w, ctx.getImage(), 140, 6);
  }
}

// ───────────── Armar el widget ─────────────
const ROUTES = { pagos: "/deudas", gastos: "/presupuestos", semana: "/movimientos", ultimos: "/movimientos", cuentas: "/cuentas" };

async function build(fam, design) {
  const res = await load();
  const d = res.d;
  const w = new ListWidget();
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  if (fam.indexOf("accessory") === 0) {
    w.url = SITE + "/inicio";
    lockScreen(w, d, fam);
    return w;
  }
  w.backgroundColor = C.bg;
  w.setPadding(PAD, PAD, PAD, PAD);
  const chosen = design || (fam === "large" ? "completo" : "libre");
  w.url = SITE + (ROUTES[chosen] || "/inicio");
  if (!d || !d.ok) {
    header(w);
    w.addSpacer();
    text(w, ERROR_TEXT, Font.systemFont(12), C.muted, 0.7, 4);
    w.addSpacer();
    return w;
  }
  const fn = { libre: dLibre, completo: dCompleto, pagos: dPagos, gastos: dGastos, semana: dSemana, cuentas: dCuentas, ultimos: dUltimos }[chosen] || dLibre;
  fn(w, d, fam);
  if (res.stale) {
    // Sin internet: se muestra lo último guardado, con la hora
    w.addSpacer(3);
    text(w, "⟲ " + new Date(d.updatedAt).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" }), Font.systemFont(8), C.muted).rightAlignText();
  }
  return w;
}

if (config.runsInWidget) {
  Script.setWidget(await build(FAMILY, DESIGN));
} else {
  // Dentro de Scriptable: menú para ver cada diseño antes de elegirlo
  const a = new Alert();
  a.title = "Pila · diseños del widget";
  a.message = "Elige uno para verlo. Para usarlo: mantén presionado el widget → Editar widget → Parameter, y escribe su nombre (ej.: pagos). Agrega claro o auto para cambiar el tema (ej.: pagos claro).";
  DESIGNS.forEach((x) => a.addAction(x));
  a.addCancelAction("Cerrar");
  const i = await a.presentSheet();
  if (i >= 0) {
    const s = new Alert();
    s.title = DESIGNS[i];
    ["Pequeño", "Mediano", "Grande"].forEach((x) => s.addAction(x));
    s.addCancelAction("Cancelar");
    const j = await s.presentSheet();
    const fam = ["small", "medium", "large"][j];
    if (fam) {
      const w = await build(fam, DESIGNS[i]);
      if (fam === "small") await w.presentSmall();
      else if (fam === "medium") await w.presentMedium();
      else await w.presentLarge();
    }
  }
}
Script.complete();
`;
}
