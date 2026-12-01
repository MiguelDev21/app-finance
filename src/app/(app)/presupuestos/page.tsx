import { setBudget } from "@/app/actions/budgets";
import { CategoryIcon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Card, PageHeader, Progress } from "@/components/ui/card";
import { MoneyInput } from "@/components/ui/money-input";
import { loadBudgets, loadCore, loadMonth } from "@/lib/data";
import { monthRange } from "@/lib/dates";
import { byCategory } from "@/lib/finance";
import { formatCOP, percent } from "@/lib/money";
import { catName } from "@/i18n";
import { getT } from "@/i18n/server";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t.budgets.title };
}

export default async function Presupuestos() {
  const [{ categories, profile }, txs, budgets, { t }] = await Promise.all([loadCore(), loadMonth(), loadBudgets(), getT()]);
  const b_ = t.budgets;
  const spent = byCategory(txs, categories);
  const { daysInMonth, today } = monthRange();
  const monthPct = (today / daysInMonth) * 100;
  const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpentBudgeted = budgets.reduce((s, b) => s + (spent.find((x) => x.id === b.category_id)?.value ?? 0), 0);
  const income = Number(profile.monthly_income);

  return (
    <div>
      <PageHeader title={b_.title} subtitle={b_.subtitle} />

      <Card className="mb-5">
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
          <p className="mt-1.5 text-xs text-muted">
            {b_.progress(formatCOP(totalSpentBudgeted), Math.round(monthPct))}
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
                    <p className="truncate font-bold">{catName(c.name, t)}</p>
                    <p className="text-xs text-muted">
                      {b ? b_.of(formatCOP(s), formatCOP(b.amount)) : b_.spent(formatCOP(s))}
                    </p>
                  </div>
                  {b && (
                    <span className={`text-sm font-bold ${s > b.amount ? "text-expense" : ahead ? "text-debt" : "text-income"}`}>
                      {s > b.amount ? b_.over : ahead ? b_.watch : b_.ok}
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
                    {b ? b_.update : b_.set}
                  </Button>
                </form>
              </Card>
            );
          })}
      </div>
    </div>
  );
}
