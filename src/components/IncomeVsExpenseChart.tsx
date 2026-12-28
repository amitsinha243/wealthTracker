import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ComposedChart,
  Area,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Receipt,
  TrendingUp,
  Wallet,
  PiggyBank,
  ArrowUpRight,
  ArrowDownRight,
  Award,
} from "lucide-react";
import { useExpenses } from "@/hooks/useExpenses";
import { useIncome } from "@/hooks/useIncome";
import { IncomeList } from "@/components/IncomeList";

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (v: number) =>
  Math.abs(v) >= 1_00_000
    ? `${v < 0 ? "-" : ""}₹${(Math.abs(v) / 1_00_000).toFixed(1)}L`
    : Math.abs(v) >= 1_000
      ? `${v < 0 ? "-" : ""}₹${(Math.abs(v) / 1_000).toFixed(1)}k`
      : `${v < 0 ? "-" : ""}₹${Math.abs(v).toFixed(0)}`;

const fmtFull = (v: number) =>
  `${v < 0 ? "-" : ""}₹${Math.abs(Math.round(v)).toLocaleString("en-IN")}`;

const pctChange = (curr: number, prev: number): number | null => {
  if (prev === 0) return curr === 0 ? 0 : null;
  return ((curr - prev) / Math.abs(prev)) * 100;
};

interface MonthPoint {
  month: string;
  fullMonth: string;
  income: number;
  expense: number;
  net: number;
  savingsRate: number;
  momNetDiff: number | null;
}

// ── Custom Tooltip ─────────────────────────────────────────────────────────────
const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;

  const row: MonthPoint = payload[0]?.payload;
  if (!row) return null;

  const { fullMonth, income, expense, net, savingsRate, momNetDiff } = row;
  const surplus = net >= 0;

  return (
    <div
      style={{
        background: "hsl(var(--card))",
        border: "1px solid hsl(var(--border))",
        borderRadius: 14,
        padding: "14px 18px",
        boxShadow: "0 12px 40px rgba(0,0,0,0.3)",
        minWidth: 235,
      }}
    >
      {/* Month header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 10,
          borderBottom: "1px solid hsl(var(--border))",
          paddingBottom: 8,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 700, color: "hsl(var(--foreground))" }}>
          {fullMonth}
        </span>
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            padding: "2px 7px",
            borderRadius: 999,
            background: surplus ? "#8b5cf620" : "#f43f5e20",
            color: surplus ? "#a78bfa" : "#f43f5e",
          }}
        >
          {savingsRate.toFixed(1)}% saved
        </span>
      </div>

      {/* Income row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#10b981", display: "inline-block" }} />
          <span style={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}>Income</span>
        </div>
        <span style={{ fontSize: 12, fontWeight: 600, color: "#10b981" }}>{fmtFull(income)}</span>
      </div>

      {/* Expense row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#f43f5e", display: "inline-block" }} />
          <span style={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}>Expenses</span>
        </div>
        <span style={{ fontSize: 12, fontWeight: 600, color: "#f43f5e" }}>{fmtFull(expense)}</span>
      </div>

      {/* Net savings pill */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          background: surplus ? "#3b82f620" : "#f43f5e20",
          border: `1px solid ${surplus ? "#3b82f640" : "#f43f5e40"}`,
          borderRadius: 8,
          padding: "6px 10px",
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 600, color: "hsl(var(--muted-foreground))" }}>
          Net {surplus ? "Savings" : "Deficit"}
        </span>
        <span
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: surplus ? "#3b82f6" : "#f43f5e",
          }}
        >
          {fmtFull(net)}
        </span>
      </div>

      {/* Month-over-month savings delta */}
      {momNetDiff !== null && (
        <div
          style={{
            marginTop: 8,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 11,
            color: "hsl(var(--muted-foreground))",
          }}
        >
          <span>vs previous month</span>
          <span
            style={{
              fontWeight: 600,
              color: momNetDiff >= 0 ? "#10b981" : "#f43f5e",
            }}
          >
            {momNetDiff >= 0 ? "+" : ""}
            {fmtFull(momNetDiff)}
          </span>
        </div>
      )}
    </div>
  );
};

// ── Main Component ─────────────────────────────────────────────────────────────
export const IncomeVsExpenseChart = () => {
  const { expenses } = useExpenses();
  const { incomes } = useIncome();
  const [showIncomeList, setShowIncomeList] = useState(false);
  const [monthsRange, setMonthsRange] = useState<6 | 12>(6);
  const [visibleSeries, setVisibleSeries] = useState({
    income: true,
    expense: true,
    net: true,
  });

  const toggleSeries = (key: "income" | "expense" | "net") => {
    setVisibleSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.income && !next.expense && !next.net) return prev;
      return next;
    });
  };

  const chartData = useMemo<MonthPoint[]>(() => {
    const monthlyExpenses: { [key: string]: number } = {};
    const monthlyIncomes: { [key: string]: number } = {};

    expenses.forEach((expense) => {
      if (expense.category === "Investments" || expense.category === "RD Installment") {
        return;
      }
      const date = new Date(expense.date);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      monthlyExpenses[monthKey] = (monthlyExpenses[monthKey] || 0) + expense.amount;
    });

    incomes.forEach((income) => {
      const date = new Date(income.date);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      monthlyIncomes[monthKey] = (monthlyIncomes[monthKey] || 0) + income.amount;
    });

    const months: MonthPoint[] = [];
    const now = new Date();
    // Build 1 extra prior month so the first displayed month still has MoM diff
    for (let i = monthsRange; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const monthName = date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      const fullMonth = date.toLocaleDateString("en-US", { month: "long", year: "numeric" });

      const income = monthlyIncomes[monthKey] || 0;
      const expense = monthlyExpenses[monthKey] || 0;
      const net = income - expense;
      const savingsRate = income > 0 ? (net / income) * 100 : 0;

      months.push({
        month: monthName,
        fullMonth,
        income,
        expense,
        net,
        savingsRate,
        momNetDiff: null,
      });
    }

    for (let i = 1; i < months.length; i++) {
      months[i].momNetDiff = months[i].net - months[i - 1].net;
    }

    return months.slice(1);
  }, [expenses, incomes, monthsRange]);

  // ── Current Month & Previous Month Summary ───────────────────────────────
  const currentMonth = chartData[chartData.length - 1] ?? {
    month: "",
    fullMonth: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    income: 0,
    expense: 0,
    net: 0,
    savingsRate: 0,
    momNetDiff: null,
  };
  const previousMonth = chartData[chartData.length - 2];

  const incomeMomPct = previousMonth ? pctChange(currentMonth.income, previousMonth.income) : null;
  const expenseMomPct = previousMonth ? pctChange(currentMonth.expense, previousMonth.expense) : null;
  const netMomDiff = previousMonth ? currentMonth.net - previousMonth.net : null;

  // ── Period Savings Trend Stats ───────────────────────────────────────────
  const periodTotalIncome = useMemo(() => chartData.reduce((s, r) => s + r.income, 0), [chartData]);
  const periodTotalNet = useMemo(() => chartData.reduce((s, r) => s + r.net, 0), [chartData]);
  const avgMonthlySavings = chartData.length > 0 ? periodTotalNet / chartData.length : 0;
  const periodSavingsRate = periodTotalIncome > 0 ? (periodTotalNet / periodTotalIncome) * 100 : 0;
  const bestMonth = useMemo(() => {
    if (chartData.length === 0) return null;
    return chartData.reduce((best, cur) => (cur.net > best.net ? cur : best), chartData[0]);
  }, [chartData]);

  return (
    <>
      <Card className="col-span-full lg:col-span-2 border-border/50 overflow-hidden">
        {/* ── Card Header ──────────────────────────────────────────────── */}
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="p-1.5 rounded-lg bg-blue-500/10">
                  <Wallet className="h-4 w-4 text-blue-500" />
                </div>
                <CardTitle className="text-foreground text-lg">
                  Income vs Expenses &amp; Savings
                </CardTitle>
              </div>
              <p className="text-xs text-muted-foreground ml-9">
                {currentMonth.fullMonth} summary &amp; {monthsRange}-month savings trends
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* 6M / 12M Range Switcher */}
              <div className="flex items-center rounded-lg border border-border/60 bg-muted/30 p-0.5">
                {([6, 12] as const).map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setMonthsRange(range)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      monthsRange === range
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {range}M
                  </button>
                ))}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowIncomeList(true)}
                className="flex items-center gap-1.5 text-xs h-8"
              >
                <Receipt className="h-3.5 w-3.5" />
                View Incomes
              </Button>
            </div>
          </div>

          {/* ── Current Month Summary Cards ────────────────────────────── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
            {/* Current Month Income */}
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                <span>This Month Income</span>
                <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
              </div>
              <div className="text-base sm:text-lg font-bold text-emerald-500">
                {fmtFull(currentMonth.income)}
              </div>
              {incomeMomPct !== null && (
                <div className="flex items-center gap-0.5 text-[11px] text-muted-foreground mt-0.5">
                  {incomeMomPct >= 0 ? (
                    <ArrowUpRight className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <ArrowDownRight className="h-3 w-3 text-rose-500" />
                  )}
                  <span className={incomeMomPct >= 0 ? "text-emerald-500" : "text-rose-500"}>
                    {incomeMomPct >= 0 ? "+" : ""}
                    {incomeMomPct.toFixed(1)}%
                  </span>
                  <span>vs last mo</span>
                </div>
              )}
            </div>

            {/* Current Month Expenses */}
            <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                <span>This Month Expenses</span>
                <Receipt className="h-3.5 w-3.5 text-rose-500" />
              </div>
              <div className="text-base sm:text-lg font-bold text-rose-500">
                {fmtFull(currentMonth.expense)}
              </div>
              {expenseMomPct !== null && (
                <div className="flex items-center gap-0.5 text-[11px] text-muted-foreground mt-0.5">
                  {expenseMomPct <= 0 ? (
                    <ArrowDownRight className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <ArrowUpRight className="h-3 w-3 text-rose-500" />
                  )}
                  <span className={expenseMomPct <= 0 ? "text-emerald-500" : "text-rose-500"}>
                    {expenseMomPct >= 0 ? "+" : ""}
                    {expenseMomPct.toFixed(1)}%
                  </span>
                  <span>vs last mo</span>
                </div>
              )}
            </div>

            {/* Current Month Net Savings */}
            <div
              className={`rounded-xl border p-3 ${
                currentMonth.net >= 0
                  ? "border-blue-500/20 bg-blue-500/5"
                  : "border-rose-500/20 bg-rose-500/5"
              }`}
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                <span>{currentMonth.net >= 0 ? "This Month Saved" : "This Month Deficit"}</span>
                <PiggyBank
                  className={`h-3.5 w-3.5 ${
                    currentMonth.net >= 0 ? "text-blue-500" : "text-rose-500"
                  }`}
                />
              </div>
              <div
                className={`text-base sm:text-lg font-bold ${
                  currentMonth.net >= 0 ? "text-blue-500" : "text-rose-500"
                }`}
              >
                {fmtFull(currentMonth.net)}
              </div>
              {netMomDiff !== null && (
                <div className="flex items-center gap-0.5 text-[11px] text-muted-foreground mt-0.5">
                  <span className={netMomDiff >= 0 ? "text-emerald-500" : "text-rose-500"}>
                    {netMomDiff >= 0 ? "+" : ""}
                    {fmt(netMomDiff)}
                  </span>
                  <span>vs last mo</span>
                </div>
              )}
            </div>

            {/* Current Month Savings Rate */}
            <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                <span>Savings Rate</span>
                <Award className="h-3.5 w-3.5 text-violet-500" />
              </div>
              <div className="text-base sm:text-lg font-bold text-violet-500">
                {currentMonth.savingsRate.toFixed(1)}%
              </div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                {monthsRange}M avg: {periodSavingsRate.toFixed(1)}%
              </div>
            </div>
          </div>
        </CardHeader>

        {/* ── Chart ────────────────────────────────────────────────────── */}
        <CardContent className="pt-2">
          <ResponsiveContainer width="100%" height={310}>
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 10, left: 8, bottom: 0 }}
            >
              <defs>
                <linearGradient id="gradIncome" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gradExpense" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.02} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="4 4"
                stroke="hsl(var(--border))"
                vertical={false}
                strokeOpacity={0.5}
              />

              <XAxis
                dataKey="month"
                stroke="hsl(var(--border))"
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "hsl(var(--border))", strokeOpacity: 0.5 }}
              />

              <YAxis
                stroke="hsl(var(--border))"
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={fmt}
                width={58}
              />

              <Tooltip
                content={<CustomTooltip />}
                cursor={{ stroke: "hsl(var(--border))", strokeWidth: 1, strokeDasharray: "4 4" }}
              />

              <ReferenceLine y={0} stroke="hsl(var(--border))" strokeDasharray="4 4" strokeOpacity={0.7} />

              {/* Net Savings Bars */}
              {visibleSeries.net && (
                <Bar dataKey="net" barSize={20} radius={[5, 5, 0, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={`net-${idx}`}
                      fill={entry.net >= 0 ? "#3b82f6" : "#f97316"}
                      fillOpacity={0.55}
                    />
                  ))}
                </Bar>
              )}

              {/* Income Area */}
              {visibleSeries.income && (
                <Area
                  type="monotone"
                  dataKey="income"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill="url(#gradIncome)"
                  dot={{ fill: "#10b981", stroke: "#fff", strokeWidth: 2, r: 4 }}
                  activeDot={{ r: 6, stroke: "#10b981", strokeWidth: 2, fill: "#fff" }}
                  isAnimationActive={true}
                  animationDuration={800}
                  animationEasing="ease-out"
                />
              )}

              {/* Expense Area */}
              {visibleSeries.expense && (
                <Area
                  type="monotone"
                  dataKey="expense"
                  stroke="#f43f5e"
                  strokeWidth={2.5}
                  fill="url(#gradExpense)"
                  dot={{ fill: "#f43f5e", stroke: "#fff", strokeWidth: 2, r: 4 }}
                  activeDot={{ r: 6, stroke: "#f43f5e", strokeWidth: 2, fill: "#fff" }}
                  isAnimationActive={true}
                  animationBegin={100}
                  animationDuration={800}
                  animationEasing="ease-out"
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>

          {/* Interactive Legend */}
          <div className="flex flex-wrap justify-center gap-4 mt-3">
            {[
              { key: "income" as const, label: "Income", color: "#10b981", type: "line" },
              { key: "expense" as const, label: "Expenses", color: "#f43f5e", type: "line" },
              { key: "net" as const, label: "Net Savings", color: "#3b82f6", type: "bar" },
            ].map((s) => {
              const active = visibleSeries[s.key];
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleSeries(s.key)}
                  className="flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-medium transition-opacity cursor-pointer"
                  style={{ opacity: active ? 1 : 0.45 }}
                >
                  {s.type === "line" ? (
                    <span
                      style={{
                        width: 22,
                        height: 3,
                        borderRadius: 2,
                        background: s.color,
                        display: "inline-block",
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 3,
                        background: s.color,
                        opacity: 0.75,
                        display: "inline-block",
                      }}
                    />
                  )}
                  <span className="text-muted-foreground">{s.label}</span>
                </button>
              );
            })}
          </div>

          {/* ── Detailed Savings Trend Strip ─────────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4 pt-3 border-t border-border/50 text-xs">
            <div className="flex items-center justify-between sm:justify-start sm:gap-2 px-3 py-2 rounded-lg bg-muted/30">
              <span className="text-muted-foreground">{monthsRange}M Net Saved:</span>
              <span
                className={`font-semibold ${
                  periodTotalNet >= 0 ? "text-blue-500" : "text-rose-500"
                }`}
              >
                {fmtFull(periodTotalNet)}
              </span>
            </div>

            <div className="flex items-center justify-between sm:justify-start sm:gap-2 px-3 py-2 rounded-lg bg-muted/30">
              <span className="text-muted-foreground">Avg Monthly Savings:</span>
              <span
                className={`font-semibold ${
                  avgMonthlySavings >= 0 ? "text-emerald-500" : "text-rose-500"
                }`}
              >
                {fmtFull(avgMonthlySavings)}
              </span>
            </div>

            <div className="flex items-center justify-between sm:justify-start sm:gap-2 px-3 py-2 rounded-lg bg-muted/30">
              <span className="text-muted-foreground">Best Month:</span>
              <span className="font-semibold text-foreground">
                {bestMonth ? `${bestMonth.month} (${fmtFull(bestMonth.net)})` : "—"}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Income List Dialog ────────────────────────────────────────── */}
      <Dialog open={showIncomeList} onOpenChange={setShowIncomeList}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Income Entries</DialogTitle>
          </DialogHeader>
          <IncomeList />
        </DialogContent>
      </Dialog>
    </>
  );
};
