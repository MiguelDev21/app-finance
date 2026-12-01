import { setBudget } from "@/app/actions/budgets";
import { CategoryIcon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Card, PageHeader, Progress } from "@/components/ui/card";
import { MoneyInput } from "@/components/ui/money-input";
import { loadBudgets, loadCore, loadMonth } from "@/lib/data";
import { monthRange } from "@/lib/dates";
import { byCategory } from "@/lib/finance";
import { formatCOP, percent } from "@/lib/money";

export const metadata = { title: "Presupuestos" };

export default async function Presupuestos() {
  const [{ categories, profile }, txs, budgets] = await Promise.all([loadCore(), loadMonth(), loadBudgets()]);
  const spent = byCategory(txs, categories);
  const { daysInMonth, today } = monthRange();
  const monthPct = (today / daysInMonth) * 100;
  const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpentBudgeted = budgets.reduce((s, b) => s + (spent.find((x) => x.id === b.category_id)?.value ?? 0), 0);
  const income = Number(profile.monthly_income);

  return (
    <div>
      <PageHeader title="Presupuestos" subtitle="Ponle un tope mensual a cada categoría" />

      <Card className="mb-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-muted">Presupuestado</p>
            <p className="text-2xl font-extrabold tabular-nums">{formatCOP(totalBudget)}</p>
          </div>
          {income > 0 && (
            <p className={`text-sm ${totalBudget > income ? "text-expense" : "text-muted"}`}>
              {Math.round(percent(totalBudget, income))}% de tu salario ({formatCOP(income)})
            </p>
          )}
        </div>
        <div className="mt-4">
          <Progress value={percent(totalSpentBudgeted, totalBudget)} tone={totalSpentBudgeted > totalBudget ? "expense" : "brand"} />
          <p className="mt-1.5 text-xs text-muted">
            Llevas {formatCOP(totalSpentBudgeted)} · el mes va en {Math.round(monthPct)}%
          </p>
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        {categories
          .filter((c) => c.kind === "expense")
          .map((c) => {
            const b = budgets.find((x) => x.category_id === c.id);
            const s = spent.find((x) => x.id === c.id)?.value ?? 0;
            const pct = b ? percent(s, b.amount) : 0;
            const ahead = b && pct > monthPct + 10;
            return (
              <Card key={c.id} className="p-4">
                <div className="flex items-center gap-3">
                  <CategoryIcon name={c.icon} color={c.color} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{c.name}</p>
                    <p className="text-xs text-muted">
                      {formatCOP(s)}
                      {b ? ` de ${formatCOP(b.amount)}` : " gastado"}
                    </p>
                  </div>
                  {b && (
                    <span className={`text-sm font-bold ${s > b.amount ? "text-expense" : ahead ? "text-debt" : "text-income"}`}>
                      {s > b.amount ? "Pasado" : ahead ? "Ojo" : "Bien"}
                    </span>
                  )}
                </div>
                {b && (
                  <div className="mt-3">
                    <Progress value={pct} tone={s > b.amount ? "expense" : ahead ? "debt" : "brand"} />
                  </div>
                )}
                <form action={setBudget} className="mt-3 flex gap-2">
                  <input type="hidden" name="category_id" value={c.id} />
                  <MoneyInput name="amount" defaultValue={b?.amount} className="flex-1" />
                  <Button type="submit" variant="outline">
                    {b ? "Actualizar" : "Poner tope"}
                  </Button>
                </form>
              </Card>
            );
          })}
      </div>
    </div>
  );
}
