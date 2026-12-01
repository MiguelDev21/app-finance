import "server-only";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

/**
 * Vincula un nombre de tarjeta de Apple Wallet con una cuenta:
 *  1. Lo guarda en wallet_cards.
 *  2. Lo agrega a accounts.wallet_names de esa cuenta (y lo quita de las demás).
 *  3. Mueve a esa cuenta los pagos que ya llegaron con esa tarjeta (el trigger recalcula saldos).
 * Devuelve cuántos movimientos se movieron.
 */
export async function linkWalletCard(db: Db, userId: string, walletName: string, accountId: string) {
  const name = walletName.trim();
  if (!name) return 0;

  await db
    .from("wallet_cards")
    .upsert({ user_id: userId, wallet_name: name, account_id: accountId }, { onConflict: "user_id,wallet_name" });

  const { data: accounts } = await db.from("accounts").select("id, wallet_names").eq("user_id", userId);
  for (const a of (accounts ?? []) as { id: string; wallet_names: string[] | null }[]) {
    const names = a.wallet_names ?? [];
    const has = names.includes(name);
    if (a.id === accountId && !has) {
      await db.from("accounts").update({ wallet_names: [...names, name] }).eq("id", a.id);
    } else if (a.id !== accountId && has) {
      await db.from("accounts").update({ wallet_names: names.filter((n) => n !== name) }).eq("id", a.id);
    }
  }

  const { data: moved } = await db
    .from("transactions")
    .update({ account_id: accountId })
    .eq("user_id", userId)
    .eq("wallet_card", name)
    .eq("type", "expense")
    .neq("account_id", accountId)
    .select("id");

  // Si ya tienen categoría, dejan de estar "por revisar"
  await db
    .from("transactions")
    .update({ needs_review: false })
    .eq("user_id", userId)
    .eq("wallet_card", name)
    .not("category_id", "is", null);

  return (moved ?? []).length as number;
}

/** Al guardar una cuenta: vincula todos sus nombres de Wallet. */
export async function syncAccountWalletNames(db: Db, userId: string, accountId: string, names: string[]) {
  let moved = 0;
  for (const n of names) moved += await linkWalletCard(db, userId, n, accountId);
  return moved;
}
