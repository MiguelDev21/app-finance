"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useT } from "@/i18n/client";
import { formatCOP, formatCOPCompact } from "@/lib/money";

const axis = { stroke: "var(--muted)", fontSize: 11, tickLine: false, axisLine: false } as const;

// Globo de los gráficos con los colores del tema (en modo oscuro se veía texto negro sobre negro)
const tip = {
  contentStyle: {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: 14,
    boxShadow: "0 10px 30px rgba(0,0,0,.25)",
    padding: "8px 12px",
  },
  labelStyle: { color: "var(--text)", fontWeight: 700, marginBottom: 2 },
  itemStyle: { color: "var(--text)", fontWeight: 600 },
  wrapperStyle: { outline: "none", zIndex: 20 },
} as const;

/** Dona de gastos por categoría, con el total al centro. */
export function SpendingDonut({ data, total }: { data: { name: string; value: number; color: string }[]; total: number }) {
  const { t } = useT();
  return (
    <div className="relative h-56 w-full">
      <ResponsiveContainer>
        <PieChart>
          <Pie
            data={data.length ? data : [{ name: t.charts.noExpenses, value: 1, color: "var(--surface-2)" }]}
            dataKey="value"
            nameKey="name"
            innerRadius="68%"
            outerRadius="100%"
            paddingAngle={data.length > 1 ? 2 : 0}
            cornerRadius={6}
            stroke="none"
            isAnimationActive={false}
          >
            {(data.length ? data : [{ color: "var(--surface-2)" }]).map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Pie>
          {data.length > 0 && <Tooltip {...tip} formatter={(v) => formatCOP(Number(v))} />}
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs font-medium text-muted">{t.charts.spent}</span>
        <span className="text-xl font-extrabold tabular-nums">{formatCOPCompact(total)}</span>
      </div>
    </div>
  );
}

/** Acumulado del mes: ingresos vs gastos, día a día. */
export function MonthFlowChart({ data }: { data: { day: number; gastos: number; ingresos: number }[] }) {
  const { t } = useT();
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="gIngresos" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.45} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gGastos" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--expense)" stopOpacity={0.3} />
              <stop offset="100%" stopColor="var(--expense)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
          <XAxis dataKey="day" {...axis} interval="preserveStartEnd" minTickGap={16} />
          <YAxis {...axis} width={52} tickFormatter={(v) => formatCOPCompact(Number(v))} />
          <Tooltip
            {...tip}
            formatter={(v, n) => [formatCOP(Number(v)), n === "gastos" ? t.charts.expenses : t.charts.income]}
            labelFormatter={(d) => t.charts.day(d as number)}
          />
          <Area type="monotone" dataKey="ingresos" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#gIngresos)" />
          <Area type="monotone" dataKey="gastos" stroke="var(--expense)" strokeWidth={2.5} fill="url(#gGastos)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Deuda por entidad (barras horizontales). */
export function DebtBars({ data }: { data: { name: string; value: number; color: string }[] }) {
  const { t } = useT();
  return (
    <div className="w-full" style={{ height: Math.max(140, data.length * 48) }}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="name" {...axis} width={110} />
          <Tooltip {...tip} formatter={(v) => [formatCOP(Number(v)), t.charts.owed]} cursor={{ fill: "var(--surface-2)", opacity: 0.6 }} />
          <Bar dataKey="value" radius={[0, 10, 10, 0]} barSize={22}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
