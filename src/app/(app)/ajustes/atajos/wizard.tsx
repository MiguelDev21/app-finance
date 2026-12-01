"use client";

import { useActionState, useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink, Lightbulb, TriangleAlert } from "lucide-react";
import { createApiToken } from "@/app/actions/settings";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { cn } from "@/lib/cn";

/* ───────────── Piezas reutilizables ───────────── */

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      /* el usuario puede seleccionar y copiar a mano */
    }
  };
  return { copied, copy };
}

/** Un valor para pegar en el atajo, con botón grande de copiar. */
function CopyValue({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const { copied, copy } = useCopy();
  const done = copied === value;
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-surface p-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </div>
      <div className="flex min-w-0 items-stretch gap-2">
        <code className="min-w-0 flex-1 select-all break-all rounded-xl bg-surface-2 px-3 py-2.5 font-mono text-[13px] leading-relaxed">
          {value}
        </code>
        <button
          type="button"
          onClick={() => copy(value)}
          className={cn(
            "flex w-20 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-bold transition active:scale-95",
            done ? "bg-income text-white" : "bg-brand text-brand-ink",
          )}
        >
          {done ? <Check className="size-4" /> : <Copy className="size-4" />}
          {done ? "Copiado" : "Copiar"}
        </button>
      </div>
    </div>
  );
}

/** Paso numerado con texto exacto de botones en **negrita**. */
function Sub({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-text text-xs font-extrabold text-bg">{n}</span>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5 text-[15px] leading-relaxed">{children}</div>
    </li>
  );
}

function Tip({ tone = "tip", children }: { tone?: "tip" | "warn"; children: React.ReactNode }) {
  const Icon = tone === "warn" ? TriangleAlert : Lightbulb;
  return (
    <div
      className={cn(
        "flex gap-2.5 rounded-2xl px-3.5 py-3 text-sm leading-relaxed",
        tone === "warn" ? "bg-debt/12 text-text" : "bg-brand/25 text-text dark:bg-brand/12",
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", tone === "warn" ? "text-debt" : "text-brand-text")} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Así se ve un botón o una opción en el iPhone. */
function Ui({ children }: { children: React.ReactNode }) {
  return (
    <span className="mx-0.5 inline-block rounded-lg border border-border bg-surface-2 px-1.5 py-0.5 text-[13px] font-semibold">
      {children}
    </span>
  );
}

function StepCard({
  n,
  title,
  subtitle,
  done,
  children,
}: {
  n: number;
  title: string;
  subtitle?: string;
  done?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card className="space-y-4">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold",
            done ? "bg-income text-white" : "bg-brand text-brand-ink",
          )}
        >
          {done ? <Check className="size-5" /> : n}
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {children}
    </Card>
  );
}

/** Tabla de campos del JSON: clave, qué poner y cómo. */
function FieldRow({ k, how, value }: { k: string; how: React.ReactNode; value?: string }) {
  const { copied, copy } = useCopy();
  return (
    <li className="min-w-0 rounded-2xl border border-border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">Clave</span>
        <code className="rounded-lg bg-surface-2 px-2 py-0.5 font-mono text-sm font-bold">{k}</code>
        <button
          type="button"
          onClick={() => copy(k)}
          className="ml-auto rounded-lg px-2 py-1 text-xs font-semibold text-brand-text hover:bg-surface-2"
        >
          {copied === k ? "Copiado ✓" : "Copiar clave"}
        </button>
      </div>
      <div className="mt-2 text-sm leading-relaxed">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">Valor · </span>
        {how}
      </div>
      {value && (
        <div className="mt-2">
          <CopyValue label="Pega esto como valor" value={value} />
        </div>
      )}
    </li>
  );
}

/* ───────────── Guía principal ───────────── */

export function AtajosWizard({ endpoint, installUrl }: { endpoint: string; installUrl?: string }) {
  const [state, action, pending] = useActionState(createApiToken, null);
  const token = state?.token;
  const tokenValue = token ?? "pila_… (créalo en el paso 1)";

  return (
    <div className="space-y-5">
      {/* Qué vas a lograr */}
      <Card className="bg-hero text-hero-text">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand">En 10 minutos, una sola vez</p>
        <h2 className="mt-1 text-xl font-extrabold leading-tight sm:text-2xl">
          Cada vez que pagues con Apple Pay, el gasto aparece solo en Pila.
        </h2>
        <p className="mt-2 text-sm text-hero-text/70">
          Vas a crear una “automatización” en la app <b>Atajos</b> del iPhone. Es como una regla: <i>“cuando pague con mi tarjeta, avísale a
          Pila”</i>. Sigue los pasos en orden. Cada valor que debes escribir tiene un botón para copiarlo.
        </p>
        <a href="shortcuts://" className={buttonClass("brand", "md", "mt-4 w-full sm:w-auto")}>
          <ExternalLink className="size-4" /> Abrir la app Atajos
        </a>
      </Card>

      {installUrl && (
        <Card className="border-brand">
          <Badge tone="brand">Más fácil</Badge>
          <h2 className="mt-2 text-lg font-bold">Instala el atajo listo</h2>
          <p className="mt-1 text-sm text-muted">
            Con esto te saltas el paso 3. Al instalarlo, el iPhone te pedirá tu código de conexión (el del paso 1).
          </p>
          <a href={installUrl} className={buttonClass("brand", "md", "mt-3 w-full sm:w-auto")}>
            Instalar atajo “Pila · Apple Pay”
          </a>
        </Card>
      )}

      {/* PASO 1: token */}
      <StepCard n={1} title="Crea tu código de conexión" subtitle="Es la llave que le dice a Pila que los pagos son tuyos." done={!!token}>
        {token ? (
          <>
            <CopyValue label="Tu código de conexión" value={token} />
            <Tip tone="warn">
              Por seguridad, <b>solo se muestra esta vez</b>. No cierres esta pantalla hasta terminar el paso 3. Si la cierras, crea uno nuevo y
              listo.
            </Tip>
          </>
        ) : (
          <form action={action} className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input name="name" placeholder="Nombre del dispositivo (ej. Mi iPhone)" className="min-w-0 sm:flex-1" />
              <Button type="submit" variant="brand" size="lg" className="w-full shrink-0 sm:w-auto" disabled={pending}>
                {pending ? "Creando…" : "Crear código"}
              </Button>
            </div>
            {state?.error && <p className="text-sm text-expense">{state.error}</p>}
            <p className="text-xs text-muted">Hazlo desde el iPhone donde vas a crear el atajo: así copias y pegas directo.</p>
          </form>
        )}
      </StepCard>

      {/* PASO 2: automatización */}
      <StepCard n={2} title="Crea la automatización" subtitle="Le dice al iPhone cuándo debe actuar: cada vez que pagues.">
        <ol className="space-y-4">
          <Sub n={1}>
            <p>
              Abre la app <b>Atajos</b> (ícono de cuadros de colores). Abajo toca la pestaña <Ui>Automatización</Ui>.
            </p>
          </Sub>
          <Sub n={2}>
            <p>
              Toca <Ui>+</Ui> arriba a la derecha. Si nunca has creado una, verás el botón <Ui>Nueva automatización</Ui> en el centro.
            </p>
          </Sub>
          <Sub n={3}>
            <p>
              Baja en la lista y toca <Ui>Transacción</Ui> (tiene el ícono de Wallet). En iOS 26 se llama <Ui>Wallet</Ui>.
            </p>
          </Sub>
          <Sub n={4}>
            <p>
              Toca <Ui>Tarjetas</Ui> y marca <b>todas</b> tus tarjetas (Nu, Bancolombia…).
            </p>
            <Tip tone="warn">
              <b>¿Te quedaste aquí sin opciones?</b> Es normal: estás dentro de la lista de tarjetas. Después de marcarlas toca{" "}
              <Ui>Listo</Ui> o la flecha <Ui>‹ Atrás</Ui> arriba a la izquierda para volver. Ahí reaparecen las demás opciones.
            </Tip>
          </Sub>
          <Sub n={5}>
            <p>
              Deja <Ui>Categorías: Cualquiera</Ui> y <Ui>Comerciantes: Cualquiera</Ui> como están.
            </p>
          </Sub>
          <Sub n={6}>
            <p>
              Abajo, en la misma pantalla, elige <Ui>Ejecutar inmediatamente</Ui>. Puedes apagar <Ui>Notificar al ejecutarse</Ui>.
            </p>
            <Tip>Si eliges “Ejecutar tras confirmación”, el iPhone te preguntará cada vez y no será automático.</Tip>
          </Sub>
          <Sub n={7}>
            <p>
              Toca <Ui>Siguiente</Ui> arriba a la derecha y luego <Ui>Nueva automatización en blanco</Ui>. Se abre un editor vacío. Sigue
              con el paso 3.
            </p>
            <Tip tone="warn">
              <b>¿Tienes iOS 26 y no ves “Siguiente”?</b> Es normal: en iOS 26 la misma pantalla ya es el editor. Arriba ves la regla (
              <i>“When All is tapped”</i> / <i>“Cuando se pulse…”</i>) con el interruptor <Ui>Automation</Ui> encendido. Las acciones se
              agregan con el buscador <Ui>Search</Ui> de abajo. Sigue con el paso 3.
            </Tip>
          </Sub>
        </ol>
      </StepCard>

      {/* PASO 3: acción */}
      <StepCard n={3} title="Agrega la acción que avisa a Pila" subtitle="Le dice al iPhone qué hacer: mandar el pago a tu cuenta de Pila.">
        <ol className="space-y-4">
          <Sub n={1}>
            <p>
              Toca <Ui>Añadir acción</Ui> (en iOS 26, el buscador de abajo). Escribe <b>contenido de URL</b> y elige{" "}
              <Ui>Obtener contenido de URL</Ui>.
            </p>
          </Sub>
          <Sub n={2}>
            <p>
              Toca el texto azul <Ui>URL</Ui>, borra lo que tenga y pega esta dirección:
            </p>
            <CopyValue label="URL" value={endpoint} />
          </Sub>
          <Sub n={3}>
            <p>
              Toca la flecha <Ui>›</Ui> (o <Ui>Mostrar más</Ui>) a la derecha de la acción para abrir sus opciones.
            </p>
          </Sub>
          <Sub n={4}>
            <p>
              En <Ui>Método</Ui> toca <Ui>GET</Ui> y cámbialo por <Ui>POST</Ui>.
            </p>
          </Sub>
          <Sub n={5}>
            <p>
              En <Ui>Cuerpo de la solicitud</Ui> deja <Ui>JSON</Ui>. Ahora vas a agregar <b>5 campos</b>. Para cada uno toca{" "}
              <Ui>Añadir nuevo campo</Ui> → <Ui>Texto</Ui>. En la izquierda va la <b>clave</b> y en la derecha el <b>valor</b>.
            </p>
            <Tip>No toques la sección “Encabezados”. Ya no hace falta.</Tip>
            <Tip>
              <b>¿Tu iPhone está en inglés?</b> Busca <Ui>Get Contents of URL</Ui> · <Ui>Method</Ui> → <Ui>POST</Ui> ·{" "}
              <Ui>Request Body</Ui> → <Ui>JSON</Ui> · <Ui>Add new field</Ui> → <Ui>Text</Ui>. Para las variables usa <Ui>Shortcut Input</Ui> y
              elige <Ui>Amount</Ui>, <Ui>Merchant</Ui> y <Ui>Card or Pass</Ui>.
            </Tip>
            <ul className="space-y-2">
              <FieldRow k="token" how={<>tu código de conexión del paso 1.</>} value={tokenValue} />
              <FieldRow k="kind" how={<>escribe exactamente la palabra de abajo.</>} value="wallet" />
              <FieldRow
                k="amount"
                how={
                  <>
                    toca el campo del valor. Encima del teclado aparece <Ui>Entrada del atajo</Ui>: tócalo. Luego toca otra vez esa burbuja azul que
                    quedó y elige <Ui>Importe</Ui>.
                  </>
                }
              />
              <FieldRow
                k="merchant"
                how={
                  <>
                    igual que el anterior: <Ui>Entrada del atajo</Ui> → toca la burbuja → <Ui>Comerciante</Ui>.
                  </>
                }
              />
              <FieldRow
                k="card"
                how={
                  <>
                    igual: <Ui>Entrada del atajo</Ui> → toca la burbuja → <Ui>Tarjeta o pase</Ui> (si no aparece, elige <Ui>Nombre</Ui>).
                  </>
                }
              />
            </ul>
            <Tip>
              Los nombres pueden variar un poco según tu versión de iOS (por ejemplo <i>Importe</i> o <i>Cantidad</i>). Escoge el que más se parezca.
            </Tip>
          </Sub>
          <Sub n={6}>
            <p>
              Toca <Ui>OK</Ui> arriba a la derecha (en iOS 26, la flecha <Ui>‹</Ui> arriba a la izquierda) para guardar. ¡Listo!
            </p>
          </Sub>
        </ol>
      </StepCard>

      {/* PASO 4: Wallet names */}
      <StepCard n={4} title="Conecta cada tarjeta con su cuenta" subtitle="Así Pila sabe si pagaste con Nu, Bancolombia u otra.">
        <ol className="space-y-4">
          <Sub n={1}>
            <p>
              Abre <b>Wallet</b> y mira el nombre exacto de cada tarjeta (por ejemplo “Nu” o “Bancolombia Débito”).
            </p>
          </Sub>
          <Sub n={2}>
            <p>
              En Pila ve a <Ui>Cuentas</Ui> (o a <Ui>Deudas</Ui> si es de crédito), toca la tarjeta y escribe ese nombre en{" "}
              <Ui>Nombre en Apple Wallet</Ui>.
            </p>
          </Sub>
        </ol>
        <Tip>Si no lo haces, igual se registra en tu cuenta por defecto y queda marcado “por revisar” para que lo corrijas.</Tip>
      </StepCard>

      {/* PASO 5: probar */}
      <StepCard n={5} title="Pruébalo" subtitle="Haz una compra pequeña con Apple Pay.">
        <p className="text-[15px]">
          Paga algo acercando el iPhone. En unos segundos el gasto aparece en <Ui>Movimientos</Ui>.
        </p>
        <details className="group rounded-2xl border border-border">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 font-semibold">
            ¿No funcionó? Revisa esto
            <ChevronDown className="size-4 shrink-0 transition group-open:rotate-180" />
          </summary>
          <ul className="space-y-2 px-4 pb-4 text-sm leading-relaxed text-muted">
            <li>
              • En Atajos → Automatización, confirma que la automatización esté <b className="text-text">activada</b> y en{" "}
              <b className="text-text">Ejecutar inmediatamente</b>.
            </li>
            <li>
              • El campo <b className="text-text">token</b> debe tener el código completo, sin espacios al final. Si dudas, crea uno nuevo y
              pégalo otra vez.
            </li>
            <li>
              • Las claves van en minúscula y tal cual: <code>token</code>, <code>kind</code>, <code>amount</code>, <code>merchant</code>,{" "}
              <code>card</code>.
            </li>
            <li>
              • El método debe ser <b className="text-text">POST</b> y la URL la del paso 3.
            </li>
            <li>
              • A veces el banco tarda en avisarle a Wallet y la automatización falla. Si pasa seguido, registra ese gasto a mano.
            </li>
          </ul>
        </details>
      </StepCard>
    </div>
  );
}

/* ───────────── Guías extra (SMS, notificaciones, Siri) ───────────── */

export function ExtraGuide({
  title,
  badge,
  intro,
  steps,
  fields,
}: {
  title: string;
  badge: string;
  intro: string;
  steps: React.ReactNode[];
  fields: { k: string; how: React.ReactNode; value?: string }[];
}) {
  return (
    <details className="group min-w-0 rounded-card border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold">{title}</h3>
            <Badge>{badge}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">{intro}</p>
        </div>
        <ChevronDown className="mt-1 size-5 shrink-0 text-muted transition group-open:rotate-180" />
      </summary>
      <div className="space-y-4 px-4 pb-5 sm:px-5">
        <ol className="space-y-4">
          {steps.map((s, i) => (
            <Sub key={i} n={i + 1}>
              {s}
            </Sub>
          ))}
        </ol>
        <ul className="space-y-2">
          {fields.map((f) => (
            <FieldRow key={f.k} k={f.k} how={f.how} value={f.value} />
          ))}
        </ul>
      </div>
    </details>
  );
}

export { Ui };
