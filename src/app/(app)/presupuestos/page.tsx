import Link from "next/link";
import { ChevronRight, Plus, Trash2, TrendingUp } from "lucide-react";
import { setBudget } from "@/app/actions/budgets";
import { deleteCategory, updateCategoryKeywords } from "@/app/actions/categories";
import { CategoryIcon } from "@/components/icon";
import { NewCategoryForm } from "@/components/category-new";
import { Button } from "@/components/ui/button";
import { Card, PageHeader, Progress } from "@/components/ui/card";
import { MoneyInput } from "@/components/ui/money-input";
import { loadBudgets, loadCore, loadInvestFlows, loadMonth } from "@/lib/data";
import { monthRange } from "@/lib/dates";
import { byCategory, investStats } from "@/lib/finance";
import { formatCOP, percent } from "@/lib/money";
import { catName } from "@/i18n";
import { getT } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.budgets.title };
}

// Las que vienen por defecto no se borran desde aquí (los atajos las usan para autocategorizar)
const DEFAULTS = new Set([
  "Mercado", "Comida y domicilios", "Transporte", "Vivienda", "Servicios", "Suscripciones", "Salud", "Compras",
  "Entretenimiento", "Educación", "Cuidado personal", "Otros gastos", "Salario", "Ingreso extra", "Reembolso", "Transferencias", "Deportes",
]);

export default async function Presupuestos() {
  const [{ accounts, categories, profile }, txs, budgets, { t }] = await Promise.all([loadCore(), loadMonth(), loadBudgets(), getT()]);
  const b_ = t.budgets;
  const spent = byCategory(txs, categories);
  const { daysInMonth, today, start } = monthRange();
  const monthPct = (today / daysInMonth) * 100;
  const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpentBudgeted = budgets.reduce((s, b) => s + (spent.find((x) => x.id === b.category_id)?.value ?? 0), 0);
  const income = Number(profile.monthly_income);

  const inv = accounts.filter((a) => a.type === "investment");
  const st = investStats(accounts, await loadInvestFlows(inv.map((a) => a.id)), start);
  const goal = Number(profile.invest_goal ?? 0);

  // Primero las que tienen tope, luego las que más se han gastado
  const expenseCats = categories
    .filter((c) => c.kind === "expense")
    .map((c) => ({ c, b: budgets.find((x) => x.category_id === c.id), s: spent.find((x) => x.id === c.id)?.value ?? 0 }))
    .sort((x, y) => Number(!x.b) - Number(!y.b) || y.s - x.s);

  return (
    <div>
      <PageHeader
        title={b_.title}
        subtitle={b_.subtitle}
        action={
          <a href="#nueva" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-brand-ink active:scale-95">
            <Plus className="size-4" /> {t.cats.newShort}
          </a>
        }
      />

      <div className="mb-5 grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm text-muted">{b_.budgeted}</p>
              <p className="text-2xl font-extrabold tabular-nums">{formatCOP(totalBudget)}</p>
            </div>
            {income > 0 && (
              <p className={`text-sm ${totalBudget > income ? "text-expense" : "text-muted"}`}>
                {b_.ofSalary(Math.round(percent(totalBudget, income)), formatCOP(income))}
              </p>
            )}
          </div>
          <div className="mt-4">
            <Progress value={percent(totalSpentBudgeted, totalBudget)} tone={totalSpentBudgeted > totalBudget ? "expense" : "brand"} />
            <p className="mt-1.5 text-xs text-muted">{b_.progress(formatCOP(totalSpentBudgeted), Math.round(monthPct))}</p>
          </div>
        </Card>

        <Link href="/inversiones" className="block">
          <Card className="h-full transition hover:bg-surface-2 active:scale-[0.99]">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand/20 text-brand-text">
                <TrendingUp className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{t.invest.goalTitle}</p>
                <p className="truncate text-xs text-muted">
                  {goal > 0 ? b_.of(formatCOP(Math.max(0, st.thisMonth)), formatCOP(goal)) : t.invest.goalEmptyShort}
                </p>
              </div>
              <ChevronRight className="size-5 text-muted" />
            </div>
            {goal > 0 && (
              <div className="mt-3">
                <Progress value={percent(Math.max(0, st.thisMonth), goal)} tone={st.thisMonth >= goal ? "income" : "brand"} />
              </div>
            )}
          </Card>
        </Link>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {expenseCats.map(({ c, b, s }) => {
          const pct = b ? percent(s, b.amount) : 0;
          const ahead = b && pct > monthPct + 10;
          const custom = !DEFAULTS.has(c.name);
          return (
            <Card key={c.id} className="p-4">
              <div className="flex items-center gap-3">
                <CategoryIcon name={c.icon} color={c.color} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{catName(c.name, t)}</p>
                  <p className="text-xs text-muted">{b ? b_.of(formatCOP(s), formatCOP(b.amount)) : b_.spent(formatCOP(s))}</p>
                </div>
                {b && (
                  <span className={`text-sm font-bold ${s > b.amount ? "text-expense" : ahead ? "text-debt" : "text-income"}`}>
                    {s > b.amount ? b_.over : ahead ? b_.watch : b_.ok}
                  </span>
                )}
                {custom && (
                  <form action={deleteCategory}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="rounded-full p-1.5 text-muted hover:text-expense" aria-label={`${t.common.delete} ${c.name}`} title={t.cats.deleteHint}>
                      <Trash2 className="size-4" />
                    </button>
                  </form>
                )}
              </div>
              {b && (
                <div className="mt-3">
                  <Progress value={pct} tone={s > b.amount ? "expense" : ahead ? "debt" : "brand"} />
                  {s <= b.amount && <p className="mt-1 text-xs text-muted">{t.cats.left(formatCOP(b.amount - s))}</p>}
                </div>
              )}
              <form action={setBudget} className="mt-3 flex gap-2">
                <input type="hidden" name="category_id" value={c.id} />
                <MoneyInput name="amount" defaultValue={b?.amount} className="flex-1" />
                <Button type="submit" variant="outline">
                  {b ? b_.update : b_.set}
                </Button>
              </form>
              {/* Palabras con las que Siri, los SMS y los avisos reconocen esta categoría */}
              <details className="group mt-3">
                <summary className="cursor-pointer list-none text-xs font-semibold text-muted hover:text-text">
                  {t.cats.keywordsCount((c.keywords ?? []).length)} <span className="group-open:hidden">›</span>
                </summary>
                <form action={updateCategoryKeywords} className="mt-2 space-y-2">
                  <input type="hidden" name="id" value={c.id} />
                  <textarea
                    name="keywords"
                    defaultValue={(c.keywords ?? []).join(", ")}
                    rows={3}
                    className="w-full rounded-xl border border-border bg-surface-2 p-2.5 text-sm"
                    placeholder={t.cats.keywordsPh}
                  />
                  <p className="text-[11px] text-muted">{t.cats.keywordsHint}</p>
                  <Button type="submit" variant="outline" size="sm">
                    {t.common.save}
                  </Button>
                </form>
              </details>
            </Card>
          );
        })}
      </div>

      <Card id="nueva" className="mt-6 scroll-mt-20">
        <h2 className="text-lg font-bold">{t.cats.formTitle}</h2>
        <p className="mb-4 text-sm text-muted">{t.cats.formSub}</p>
        <NewCategoryForm />
      </Card>
    </div>
  );
}
