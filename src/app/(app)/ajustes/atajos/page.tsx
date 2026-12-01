import { KeyRound } from "lucide-react";
import { revokeApiToken } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui/card";
import { requireUser } from "@/lib/data";
import { formatDateTime } from "@/lib/dates";
import { CopyField, NewTokenForm } from "./token-client";

export const metadata = { title: "Atajos del iPhone" };

export default async function Atajos() {
  const { supabase } = await requireUser();
  const { data: tokens } = await supabase
    .from("api_tokens")
    .select("id, name, prefix, last_used_at, revoked_at, created_at")
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://tu-app.vercel.app";
  const endpoint = `${site.replace(/\/$/, "")}/api/v1/ingest`;

  return (
    <div className="space-y-5">
      <PageHeader title="Atajos del iPhone" subtitle="Para que tus pagos se registren solos" />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="1. Tu token personal" subtitle="Es la llave que conecta tus atajos con tu cuenta. No lo compartas." />
          <NewTokenForm />
          {tokens && tokens.length > 0 && (
            <ul className="mt-4 divide-y divide-border">
              {tokens.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-3">
                  <KeyRound className="size-5 text-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{t.name}</p>
                    <p className="text-xs text-muted">
                      {t.prefix}… · {t.last_used_at ? `usado ${formatDateTime(t.last_used_at)}` : "sin usar"}
                    </p>
                  </div>
                  <form action={revokeApiToken}>
                    <input type="hidden" name="id" value={t.id} />
                    <Button size="sm" variant="ghost" className="text-expense">Revocar</Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="2. La dirección de tu Pila" subtitle="Va en la acción “Obtener contenido de URL”" />
          <CopyField value={endpoint} />
          <p className="mt-3 text-sm text-muted">
            Método <b className="text-text">POST</b> · Encabezado <b className="text-text">Authorization</b> con valor{" "}
            <code className="rounded bg-surface-2 px-1">Bearer TU_TOKEN</code> · Cuerpo <b className="text-text">JSON</b>.
          </p>
        </Card>
      </div>

      <Guide
        badge="Automático"
        title="Pagos con Apple Pay (Wallet)"
        steps={[
          "Abre Atajos → pestaña Automatización → “+” → elige Transacción (en iOS 26 aparece como “Wallet”).",
          "Selecciona todas tus tarjetas, deja cualquier categoría y comercio, y activa “Ejecutar inmediatamente”.",
          "Crea una automatización en blanco y agrega la acción “Obtener contenido de URL” con la dirección de arriba.",
          "Método POST. Encabezado Authorization = Bearer + tu token. Cuerpo JSON con estos campos:",
        ]}
        fields={[
          ["kind", "Texto: wallet"],
          ["amount", "Entrada del atajo → Importe"],
          ["merchant", "Entrada del atajo → Comerciante"],
          ["card", "Entrada del atajo → Tarjeta o pase"],
        ]}
        after="Agrega “Obtener valor del diccionario” (clave: message) y “Mostrar notificación” para ver la confirmación. En Cuentas, pon en “Nombre en Apple Wallet” el nombre exacto de cada tarjeta."
      />

      <Guide
        badge="Automático"
        title="SMS del banco (transferencias, tarjeta física, PSE)"
        steps={[
          "Atajos → Automatización → “+” → Mensaje.",
          "En “El mensaje contiene” escribe una palabra que siempre traiga el aviso (por ejemplo “$”) y, si quieres, el remitente del banco.",
          "Activa “Ejecutar inmediatamente” y agrega “Obtener contenido de URL” igual que antes, con este cuerpo:",
        ]}
        fields={[
          ["kind", "Texto: sms"],
          ["text", "Entrada del atajo → Contenido"],
          ["sender", "Entrada del atajo → Remitente"],
        ]}
        after="Si un mismo pago llega por Apple Pay y por SMS, Pila lo detecta y no lo registra dos veces. Prueba cómo se lee un mensaje en Ajustes → Reglas de lectura."
      />

      <Guide
        badge="Si tu iOS lo tiene"
        title="Notificaciones de apps (Nequi, Nu…)"
        steps={[
          "Si en Automatización ves el disparador “Notificación”, elígelo y selecciona la app del banco.",
          "Agrega “Obtener contenido de URL” con este cuerpo:",
        ]}
        fields={[
          ["kind", "Texto: notification"],
          ["title", "Entrada del atajo → Título"],
          ["text", "Entrada del atajo → Cuerpo"],
        ]}
        after="Si no tienes ese disparador, usa los SMS o registra esos movimientos a mano."
      />

      <Guide
        badge="Con la voz"
        title="“Oye Siri, gasto en Pila”"
        steps={[
          "Crea un atajo normal (no automatización) llamado “Gasto en Pila”.",
          "Acciones: “Pedir entrada” (Número) para el monto, “Pedir entrada” (Texto) para la descripción y “Obtener contenido de URL” con:",
        ]}
        fields={[
          ["kind", "Texto: quick"],
          ["amount", "Número pedido"],
          ["description", "Texto pedido"],
        ]}
        after="Luego solo di “Oye Siri, gasto en Pila”. También puedes ponerlo como widget en tu pantalla de inicio."
      />
    </div>
  );
}

function Guide({
  badge,
  title,
  steps,
  fields,
  after,
}: {
  badge: string;
  title: string;
  steps: string[];
  fields: [string, string][];
  after: string;
}) {
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <Badge tone="brand">{badge}</Badge>
      </div>
      <ol className="space-y-2 text-sm">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-bold">{i + 1}</span>
            <span className="pt-0.5">{s}</span>
          </li>
        ))}
      </ol>
      <div className="mt-3 overflow-hidden rounded-2xl border border-border">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-2">Clave</th>
              <th className="px-4 py-2">Valor</th>
            </tr>
          </thead>
          <tbody>
            {fields.map(([k, v]) => (
              <tr key={k} className="border-t border-border">
                <td className="px-4 py-2 font-mono font-semibold">{k}</td>
                <td className="px-4 py-2">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted">{after}</p>
    </Card>
  );
}
