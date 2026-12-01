// Genera el script de Scriptable para el widget de Pila en la pantalla de inicio del iPhone.
// Scriptable (gratis en App Store) es la forma de tener un widget real con una web app.

export function widgetScript(site: string, token: string, errorText: string) {
  return `// Pila · widget para Scriptable (https://scriptable.app)
// Muestra cuánto te queda libre este mes. Se actualiza solo cada ~15 minutos.
const SITE = ${JSON.stringify(site)};
const TOKEN = ${JSON.stringify(token)};
const ERROR_TEXT = ${JSON.stringify(errorText)};

const C = {
  bg: new Color("#0F1A14"),
  lime: new Color("#C6F24E"),
  text: new Color("#F4F8EF"),
  muted: new Color("#F4F8EF", 0.62),
  red: new Color("#FF8A8E"),
  track: new Color("#FFFFFF", 0.14),
};

async function load() {
  const r = new Request(SITE + "/api/v1/summary");
  r.headers = { Authorization: "Bearer " + TOKEN };
  r.timeoutInterval = 15;
  return await r.loadJSON();
}

function rounded(ctx, x, y, w, h, color) {
  const p = new Path();
  p.addRoundedRect(new Rect(x, y, w, h), h / 2, h / 2);
  ctx.addPath(p);
  ctx.setFillColor(color);
  ctx.fillPath();
}

function bar(pctUsed, width) {
  const h = 8;
  const ctx = new DrawContext();
  ctx.size = new Size(width, h);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  rounded(ctx, 0, 0, width, h, C.track);
  const left = Math.max(0, Math.min(100, 100 - pctUsed));
  if (left > 0) rounded(ctx, 0, 0, Math.max(h, (width * left) / 100), h, C.lime);
  return ctx.getImage();
}

function logo() {
  const s = 18;
  const ctx = new DrawContext();
  ctx.size = new Size(s, s);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  const bars = [[2, 10, 4, 7, 0.55], [7, 6, 4, 11, 0.8], [12, 1, 4, 16, 1]];
  for (const [x, y, w, h, a] of bars) rounded(ctx, x, y, w, h, new Color("#C6F24E", a));
  return ctx.getImage();
}

function header(w) {
  const row = w.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  const img = row.addImage(logo());
  img.imageSize = new Size(16, 16);
  row.addSpacer(5);
  const name = row.addText("pila");
  name.font = Font.heavySystemFont(14);
  name.textColor = C.text;
}

function text(parent, value, font, color, scale) {
  const t = parent.addText(value);
  t.font = font;
  t.textColor = color;
  t.lineLimit = 1;
  if (scale) t.minimumScaleFactor = scale;
  return t;
}

const family = config.widgetFamily || "medium";
const small = family === "small";
const w = new ListWidget();
w.backgroundColor = C.bg;
w.setPadding(14, 14, 14, 14);
w.url = SITE + "/inicio";
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);

let d = null;
try {
  d = await load();
} catch (e) {}

header(w);
w.addSpacer(small ? 6 : 8);

if (!d || !d.ok) {
  text(w, ERROR_TEXT, Font.systemFont(12), C.muted, 0.7).lineLimit = 3;
} else {
  text(w, d.labels.free, Font.semiboldSystemFont(small ? 10 : 11), C.muted, 0.7);
  text(w, d.freeText, Font.heavySystemFont(small ? 24 : 30), d.free < 0 ? C.red : C.text, 0.45);
  text(w, d.labels.perDay, Font.systemFont(small ? 9 : 10), C.muted, 0.6);
  w.addSpacer(small ? 8 : 10);
  const b = w.addImage(bar(d.usedPct, small ? 130 : 300));
  b.imageSize = new Size(small ? 130 : 300, 8);

  if (!small) {
    w.addSpacer(10);
    const row = w.addStack();
    row.layoutHorizontally();
    const left = row.addStack();
    left.layoutVertically();
    text(left, d.labels.owe, Font.systemFont(10), C.muted);
    text(left, d.debtText, Font.boldSystemFont(13), new Color("#FFB224"), 0.6);
    row.addSpacer();
    if (d.next) {
      const right = row.addStack();
      right.layoutVertically();
      text(right, d.labels.next + " · " + d.next.inDaysText, Font.systemFont(10), C.muted, 0.6);
      text(right, d.next.label + (d.next.amountText ? " " + d.next.amountText : ""), Font.boldSystemFont(13), C.text, 0.5);
    }
  }
}

w.addSpacer();
Script.setWidget(w);
if (config.runsInApp) {
  if (small) await w.presentSmall();
  else await w.presentMedium();
}
Script.complete();
`;
}
