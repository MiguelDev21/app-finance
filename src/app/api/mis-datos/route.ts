import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Copia de todos tus datos en JSON (derecho de acceso, Ley 1581 art. 8).
// Usa tu sesión: la seguridad por fila garantiza que solo salgan tus datos.
const TABLAS: [string, string][] = [
  ["perfil", "profiles"],
  ["bancos", "user_institutions"],
  ["cuentas", "accounts"],
  ["categorias", "categories"],
  ["movimientos", "transactions"],
  ["presupuestos", "budgets"],
  ["compras_a_cuotas", "installment_plans"],
  ["pagos_fijos", "recurring_bills"],
  ["pagos_fijos_pagados", "bill_payments"],
  ["cargos_de_tarjeta", "card_charges"],
  ["pendientes", "inbox_items"],
  ["reglas_de_lectura", "parse_rules"],
  ["tarjetas_wallet", "wallet_cards"],
  ["conversacion_con_tu_agente", "agent_messages"],
];

export async function GET() {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ ok: false, message: "Inicia sesión" }, { status: 401 });

  const datos: Record<string, unknown> = {
    exportado: new Date().toISOString(),
    usuario: { id: user.id, correo: user.email, nombre: user.user_metadata?.full_name ?? null, creado: user.created_at },
  };
  for (const [nombre, tabla] of TABLAS) {
    const { data, error } = await supabase.from(tabla).select("*");
    datos[nombre] = error ? { error: error.message } : data;
  }
  // Del código de conexión y las notificaciones solo va lo descriptivo (nunca las llaves)
  const [{ data: codigos }, { data: avisos }] = await Promise.all([
    supabase.from("api_tokens").select("name, prefix, created_at, last_used_at, revoked_at"),
    supabase.from("push_subscriptions").select("created_at"),
  ]);
  datos.codigos_de_conexion = codigos ?? [];
  datos.dispositivos_con_notificaciones = avisos ?? [];

  const fecha = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(datos, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="pila-mis-datos-${fecha}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
