import { KeyRound } from "lucide-react";
import { revokeApiToken } from "@/app/actions/settings";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, PageHeader } from "@/components/ui/card";
import { requireUser } from "@/lib/data";
import { formatDateTime } from "@/lib/dates";
import { AtajosWizard, ExtraGuide, Ui } from "./wizard";

export const metadata = { title: "Atajos del iPhone" };

export default async function Atajos() {
  const { supabase } = await requireUser();
  const { data: tokens } = await supabase
    .from("api_tokens")
    .select("id, name, prefix, last_used_at, created_at")
    .is("revoked_at", null)
    .order("created_at", { ascending: false });

  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://tu-app.vercel.app").replace(/\/$/, "");
  const endpoint = `${site}/api/v1/ingest`;
  const installUrl = process.env.NEXT_PUBLIC_SHORTCUT_WALLET_URL || undefined;

  const tokenField = { k: "token", how: <>el mismo código de conexión del paso 1 (o crea uno nuevo).</> };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Conecta tu iPhone" subtitle="Para que tus pagos se registren solos" />

      <AtajosWizard endpoint={endpoint} installUrl={installUrl} />

      <section className="space-y-3 pt-4">
        <h2 className="text-lg font-bold">Más formas de registrar automático</h2>
        <p className="text-sm text-muted">
          Opcionales. Se arman igual que la de Apple Pay: mismo paso 2 con otro disparador y mismo paso 3 con otros campos.
        </p>

        <ExtraGuide
          title="SMS del banco"
          badge="Transferencias, PSE, tarjeta física"
          intro="Para lo que no pasa por Apple Pay: Pila lee el mensaje de texto que te manda el banco."
          steps={[
            <p key="1">
              En Atajos → <Ui>Automatización</Ui> → <Ui>+</Ui>, elige <Ui>Mensaje</Ui>.
            </p>,
            <p key="2">
              En <Ui>El mensaje contiene</Ui> escribe <b>$</b>. Si quieres, en <Ui>Remitente</Ui> elige el número de tu banco.
            </p>,
            <p key="3">
              Marca <Ui>Ejecutar inmediatamente</Ui> → <Ui>Siguiente</Ui> → <Ui>Nueva automatización en blanco</Ui>.
            </p>,
            <p key="4">
              Agrega <Ui>Obtener contenido de URL</Ui> con la misma URL, método <Ui>POST</Ui>, cuerpo <Ui>JSON</Ui> y estos campos:
            </p>,
          ]}
          fields={[
            tokenField,
            { k: "kind", how: <>escribe la palabra de abajo.</>, value: "sms" },
            { k: "text", how: <><Ui>Entrada del atajo</Ui> → toca la burbuja → <Ui>Contenido</Ui>.</> },
            { k: "sender", how: <><Ui>Entrada del atajo</Ui> → toca la burbuja → <Ui>Remitente</Ui>.</> },
          ]}
        />

        <ExtraGuide
          title="Notificaciones de apps (Nequi, Nu…)"
          badge="Si tu iOS lo tiene"
          intro="Si en la lista de automatizaciones ves “Notificación”, Pila puede leer los avisos de las apps de tus bancos."
          steps={[
            <p key="1">
              En Atajos → <Ui>Automatización</Ui> → <Ui>+</Ui>, elige <Ui>Notificación</Ui> y selecciona la app del banco.
            </p>,
            <p key="2">
              <Ui>Ejecutar inmediatamente</Ui> → <Ui>Siguiente</Ui> → <Ui>Nueva automatización en blanco</Ui>.
            </p>,
            <p key="3">
              Agrega <Ui>Obtener contenido de URL</Ui> con la misma URL, método <Ui>POST</Ui>, cuerpo <Ui>JSON</Ui> y estos campos:
            </p>,
          ]}
          fields={[
            tokenField,
            { k: "kind", how: <>escribe la palabra de abajo.</>, value: "notification" },
            { k: "title", how: <><Ui>Entrada del atajo</Ui> → <Ui>Título</Ui>.</> },
            { k: "text", how: <><Ui>Entrada del atajo</Ui> → <Ui>Cuerpo</Ui>.</> },
          ]}
        />

        <ExtraGuide
          title="“Oye Siri, gasto en Pila”"
          badge="Con la voz"
          intro="Para el efectivo o cualquier gasto rápido: lo dices y queda registrado."
          steps={[
            <p key="1">
              En Atajos, pestaña <Ui>Atajos</Ui> (no Automatización) → <Ui>+</Ui>. Ponle de nombre <b>Gasto en Pila</b>.
            </p>,
            <p key="2">
              Agrega <Ui>Solicitar entrada</Ui>, tipo <Ui>Número</Ui>, con la pregunta “¿Cuánto gastaste?”.
            </p>,
            <p key="3">
              Agrega otra <Ui>Solicitar entrada</Ui>, tipo <Ui>Texto</Ui>, con la pregunta “¿En qué?”.
            </p>,
            <p key="4">
              Agrega <Ui>Obtener contenido de URL</Ui> con la misma URL, método <Ui>POST</Ui>, cuerpo <Ui>JSON</Ui> y estos campos:
            </p>,
          ]}
          fields={[
            tokenField,
            { k: "kind", how: <>escribe la palabra de abajo.</>, value: "quick" },
            { k: "amount", how: <>elige la variable <Ui>Entrada proporcionada</Ui> de la primera pregunta.</> },
            { k: "description", how: <>elige la variable <Ui>Entrada proporcionada</Ui> de la segunda pregunta.</> },
          ]}
        />
      </section>

      {tokens && tokens.length > 0 && (
        <Card>
          <CardHeader title="Códigos de conexión activos" subtitle="Si cambias de celular o crees que alguien lo vio, revócalo." />
          <ul className="divide-y divide-border">
            {tokens.map((t) => (
              <li key={t.id} className="flex min-w-0 items-center gap-3 py-3">
                <KeyRound className="size-5 shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{t.name}</p>
                  <p className="truncate text-xs text-muted">
                    {t.prefix}… · {t.last_used_at ? `usado ${formatDateTime(t.last_used_at)}` : "aún sin usar"}
                  </p>
                </div>
                <form action={revokeApiToken} className="shrink-0">
                  <input type="hidden" name="id" value={t.id} />
                  <Button size="sm" variant="ghost" className="text-expense">
                    Revocar
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
