import { useState, useMemo, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ComposedChart,
  Area,
  Bar,
  Line,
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
  Check,
} from "lucide-react";
import { useExpenses } from "@/hooks/useExpenses";
import { useIncome } from "@/hooks/useIncome";
import { useAssets } from "@/hooks/useAssets";
import { IncomeList } from "@/components/IncomeList";

// ── Series Definitions ────────────────────────────────────────────────────────
const CASHFLOW_SERIES = [
  { key: "income", label: "Income", color: "#10b981", kind: "line" as const },
  { key: "expense", label: "Expenses", color: "#f43f5e", kind: "line" as const },
  { key: "net", label: "Net Savings", color: "#06b6d4", kind: "dashed" as const },
] as const;

const ASSET_SERIES = [
  {
    key: "Mutual Funds",
    label: "Mutual Funds",
    color: "#3b82f6",
    gradientStart: "#60a5fa",
    gradientEnd: "#1d4ed8",
    kind: "bar" as const,
  },
  {
    key: "Deposits",
    label: "Deposits",
    color: "#f59e0b",
    gradientStart: "#fcd34d",
    gradientEnd: "#d97706",
    kind: "bar" as const,
  },
  {
    key: "Stocks",
    label: "Stocks",
    color: "#8b5cf6",
    gradientStart: "#a78bfa",
    gradientEnd: "#6d28d9",
    kind: "bar" as const,
  },
] as const;

type SeriesKey =
  | (typeof CASHFLOW_SERIES)[number]["key"]
  | (typeof ASSET_SERIES)[number]["key"];

const ALL_SERIES = [...CASHFLOW_SERIES, ...ASSET_SERIES];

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
  "Mutual Funds": number;
  Deposits: number;
  Stocks: number;
}

// ── Custom Tooltip ─────────────────────────────────────────────────────────────
const createCustomTooltip = (activeSeries: Set<SeriesKey>) => {
  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;

    const row: MonthPoint = payload[0]?.payload;
    if (!row) return null;

    const { fullMonth, income, expense, net, savingsRate, momNetDiff } = row;
    const surplus = net >= 0;

    const visibleAssets = ASSET_SERIES.filter((s) => activeSeries.has(s.key));
    const totalInvested = visibleAssets.reduce((sum, s) => sum + (row[s.key] || 0), 0);
    const showCashflow =
      activeSeries.has("income") || activeSeries.has("expense") || activeSeries.has("net");

    return (
      <div
        style={{
          background: "hsl(var(--card))",
          border: "1px solid hsl(var(--border))",
          borderRadius: 14,
          padding: "14px 18px",
          boxShadow: "0 12px 40px rgba(0,0,0,0.3)",
          minWidth: 255,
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
              background: surplus ? "#06b6d420" : "#f43f5e20",
              color: surplus ? "#06b6d4" : "#f43f5e",
            }}
          >
            {savingsRate.toFixed(1)}% saved
          </span>
        </div>

        {/* Cash Flow Section */}
        {showCashflow && (
          <div style={{ marginBottom: visibleAssets.length > 0 ? 10 : 0 }}>
            {activeSeries.has("income") && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#10b981", display: "inline-block" }} />
                  <span style={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}>Income</span>
                </div>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#10b981" }}>{fmtFull(income)}</span>
              </div>
            )}

            {activeSeries.has("expense") && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#f43f5e", display: "inline-block" }} />
                  <span style={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}>Expenses</span>
                </div>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#f43f5e" }}>{fmtFull(expense)}</span>
              </div>
            )}

            {activeSeries.has("net") && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  background: surplus ? "#06b6d418" : "#f43f5e18",
                  border: `1px solid ${surplus ? "#06b6d440" : "#f43f5e40"}`,
                  borderRadius: 8,
                  padding: "5px 10px",
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 600, color: "hsl(var(--muted-foreground))" }}>
                  Net {surplus ? "Savings" : "Deficit"}
                </span>
                <span style={{ fontSize: 13, fontWeight: 700, color: surplus ? "#06b6d4" : "#f43f5e" }}>
                  {fmtFull(net)}
                </span>
              </div>
            )}

            {momNetDiff !== null && activeSeries.has("net") && (
              <div
                style={{
                  marginTop: 5,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: 11,
                  color: "hsl(var(--muted-foreground))",
                }}
              >
                <span>vs previous month</span>
                <span style={{ fontWeight: 600, color: momNetDiff >= 0 ? "#10b981" : "#f43f5e" }}>
                  {momNetDiff >= 0 ? "+" : ""}
                  {fmtFull(momNetDiff)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Asset Investments Section */}
        {visibleAssets.length > 0 && (
          <div
            style={{
              paddingTop: showCashflow ? 8 : 0,
              borderTop: showCashflow ? "1px solid hsl(var(--border))" : "none",
            }}
          >
            <p style={{ fontSize: 11, fontWeight: 600, color: "hsl(var(--muted-foreground))", marginBottom: 6 }}>
              Asset Investments
            </p>
            {visibleAssets.map((s) => {
              const val = row[s.key] || 0;
              const share = totalInvested > 0 ? ((val / totalInvested) * 100).toFixed(0) : "0";
              return (
                <div
                  key={s.key}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 9, height: 9, borderRadius: 2, background: s.color, display: "inline-block" }} />
                    <span style={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}>{s.label}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <span style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>({share}%)</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: s.color }}>{fmtFull(val)}</span>
                  </div>
                </div>
              );
            })}
            <div
              style={{
                marginTop: 6,
                paddingTop: 6,
                borderTop: "1px dashed hsl(var(--border))",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={{ fontSize: 11, fontWeight: 600, color: "hsl(var(--muted-foreground))" }}>
                Total Invested
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, color: "hsl(var(--foreground))" }}>
                {fmtFull(totalInvested)}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };
  return CustomTooltip;
};

// ── Main Component ─────────────────────────────────────────────────────────────
export const IncomeVsExpenseChart = () => {
  const { expenses } = useExpenses();
  const { incomes } = useIncome();
  const { fixedDeposits, mutualFundTransactions, stockTransactions } = useAssets();

  const [showIncomeList, setShowIncomeList] = useState(false);
  const [monthsRange, setMonthsRange] = useState<6 | 12>(6);
  const [activeSeries, setActiveSeries] = useState<Set<SeriesKey>>(
    () => new Set(ALL_SERIES.map((s) => s.key))
  );

  const toggleSeries = useCallback((key: SeriesKey) => {
    setActiveSeries((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        if (next.size === 1) return prev;
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }, []);

  const chartData = useMemo<MonthPoint[]>(() => {
    const monthlyExpenses: { [key: string]: number } = {};
    const monthlyIncomes: { [key: string]: number } = {};
    const monthlyFunds: { [key: string]: number } = {};
    const monthlyDeposits: { [key: string]: number } = {};
    const monthlyStocks: { [key: string]: number } = {};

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

    mutualFundTransactions.forEach((transaction) => {
      const date = new Date(transaction.purchaseDate);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      monthlyFunds[monthKey] =
        (monthlyFunds[monthKey] || 0) + transaction.units * transaction.nav;
    });

    fixedDeposits.forEach((deposit) => {
      if (deposit.depositType === "RD") {
        const startDate = new Date(deposit.startDate || deposit.createdAt || new Date());
        const maturityDate = new Date(deposit.maturityDate);
        const now = new Date();
        const endDate = maturityDate < now ? maturityDate : now;

        const currentDate = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
        while (currentDate <= endDate) {
          const monthKey = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}`;
          monthlyDeposits[monthKey] = (monthlyDeposits[monthKey] || 0) + deposit.amount;
          currentDate.setMonth(currentDate.getMonth() + 1);
        }
      } else {
        const date = new Date(deposit.createdAt || new Date());
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        monthlyDeposits[monthKey] = (monthlyDeposits[monthKey] || 0) + deposit.amount;
      }
    });

    stockTransactions.forEach((transaction) => {
      const date = new Date(transaction.purchaseDate);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      monthlyStocks[monthKey] =
        (monthlyStocks[monthKey] || 0) + transaction.quantity * transaction.purchasePrice;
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
        "Mutual Funds": monthlyFunds[monthKey] || 0,
        Deposits: monthlyDeposits[monthKey] || 0,
        Stocks: monthlyStocks[monthKey] || 0,
      });
    }

    for (let i = 1; i < months.length; i++) {
      months[i].momNetDiff = months[i].net - months[i - 1].net;
    }

    return months.slice(1);
  }, [expenses, incomes, mutualFundTransactions, fixedDeposits, stockTransactions, monthsRange]);

  // ── Current Month & Previous Month Summary ───────────────────────────────
  const currentMonth = chartData[chartData.length - 1] ?? {
    month: "",
    fullMonth: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    income: 0,
    expense: 0,
    net: 0,
    savingsRate: 0,
    momNetDiff: null,
    "Mutual Funds": 0,
    Deposits: 0,
    Stocks: 0,
  };
  const previousMonth = chartData[chartData.length - 2];

  const incomeMomPct = previousMonth ? pctChange(currentMonth.income, previousMonth.income) : null;
  const expenseMomPct = previousMonth ? pctChange(currentMonth.expense, previousMonth.expense) : null;
  const netMomDiff = previousMonth ? currentMonth.net - previousMonth.net : null;

  // ── Period Cash Flow & Asset Investment Stats ────────────────────────────
  const periodTotalIncome = useMemo(() => chartData.reduce((s, r) => s + r.income, 0), [chartData]);
  const periodTotalNet = useMemo(() => chartData.reduce((s, r) => s + r.net, 0), [chartData]);
  const avgMonthlySavings = chartData.length > 0 ? periodTotalNet / chartData.length : 0;
  const periodSavingsRate = periodTotalIncome > 0 ? (periodTotalNet / periodTotalIncome) * 100 : 0;

  const visibleAssets = useMemo(
    () => ASSET_SERIES.filter((s) => activeSeries.has(s.key)),
    [activeSeries]
  );

  const assetTotals = useMemo(() => {
    const raw = visibleAssets.map((s) => {
      const total = chartData.reduce((sum, row) => sum + (row[s.key] || 0), 0);
      const thisMonth = currentMonth[s.key] || 0;
      return { ...s, total, thisMonth };
    });
    const sumAll = raw.reduce((acc, item) => acc + item.total, 0);
    return raw.map((item) => ({
      ...item,
      share: sumAll > 0 ? (item.total / sumAll) * 100 : 0,
    }));
  }, [chartData, visibleAssets, currentMonth]);

  const totalPeriodInvested = assetTotals.reduce((s, t) => s + t.total, 0);

  const bestSavingsMonth = useMemo(() => {
    if (chartData.length === 0) return null;
    return chartData.reduce((best, cur) => (cur.net > best.net ? cur : best), chartData[0]);
  }, [chartData]);

  const TooltipComponent = useMemo(() => createCustomTooltip(activeSeries), [activeSeries]);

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
                  Income, Expenses &amp; Asset Savings
                </CardTitle>
              </div>
              <p className="text-xs text-muted-foreground ml-9">
                {currentMonth.fullMonth} summary &amp; {monthsRange}-month cash flow + investment breakdown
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
                  ? "border-cyan-500/20 bg-cyan-500/5"
                  : "border-rose-500/20 bg-rose-500/5"
              }`}
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                <span>{currentMonth.net >= 0 ? "This Month Saved" : "This Month Deficit"}</span>
                <PiggyBank
                  className={`h-3.5 w-3.5 ${
                    currentMonth.net >= 0 ? "text-cyan-500" : "text-rose-500"
                  }`}
                />
              </div>
              <div
                className={`text-base sm:text-lg font-bold ${
                  currentMonth.net >= 0 ? "text-cyan-500" : "text-rose-500"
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

          {/* ── Asset Investment Breakdown Pills ───────────────────────── */}
          {assetTotals.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {assetTotals.map((t) => (
                <div
                  key={t.key}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium"
                  style={{
                    background: `${t.color}14`,
                    border: `1px solid ${t.color}38`,
                    color: t.color,
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      background: t.color,
                      display: "inline-block",
                    }}
                  />
                  <span>
                    {t.label}: <strong>{fmt(t.total)}</strong>
                  </span>
                  <span className="opacity-75 text-[11px]">
                    ({t.share.toFixed(0)}% · this mo {fmt(t.thisMonth)})
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardHeader>

        {/* ── Chart ────────────────────────────────────────────────────── */}
        <CardContent className="pt-2">
          <ResponsiveContainer width="100%" height={330}>
            <ComposedChart
              data={chartData}
              barCategoryGap="24%"
              margin={{ top: 10, right: 10, left: 8, bottom: 0 }}
            >
              <defs>
                <linearGradient id="gradIncome" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gradExpense" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.02} />
                </linearGradient>
                {ASSET_SERIES.map((s) => (
                  <linearGradient
                    key={s.key}
                    id={`grad-${s.key.replace(/\s/g, "")}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor={s.gradientStart} stopOpacity={0.9} />
                    <stop offset="100%" stopColor={s.gradientEnd} stopOpacity={0.8} />
                  </linearGradient>
                ))}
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
                content={<TooltipComponent />}
                cursor={{ fill: "hsl(var(--muted))", fillOpacity: 0.25 }}
              />

              <ReferenceLine y={0} stroke="hsl(var(--border))" strokeDasharray="4 4" strokeOpacity={0.7} />

              {/* Stacked Asset Investment Bars */}
              {visibleAssets.map((s, idx) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  stackId="assets"
                  fill={`url(#grad-${s.key.replace(/\s/g, "")})`}
                  maxBarSize={36}
                  radius={idx === visibleAssets.length - 1 ? [5, 5, 0, 0] : [0, 0, 0, 0]}
                  isAnimationActive={true}
                  animationDuration={750}
                />
              ))}

              {/* Income Area */}
              {activeSeries.has("income") && (
                <Area
                  type="monotone"
                  dataKey="income"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  fill="url(#gradIncome)"
                  dot={{ fill: "#10b981", stroke: "#fff", strokeWidth: 2, r: 3.5 }}
                  activeDot={{ r: 5.5, stroke: "#10b981", strokeWidth: 2, fill: "#fff" }}
                  isAnimationActive={true}
                  animationDuration={800}
                />
              )}

              {/* Expense Area */}
              {activeSeries.has("expense") && (
                <Area
                  type="monotone"
                  dataKey="expense"
                  stroke="#f43f5e"
                  strokeWidth={2.5}
                  fill="url(#gradExpense)"
                  dot={{ fill: "#f43f5e", stroke: "#fff", strokeWidth: 2, r: 3.5 }}
                  activeDot={{ r: 5.5, stroke: "#f43f5e", strokeWidth: 2, fill: "#fff" }}
                  isAnimationActive={true}
                  animationDuration={800}
                />
              )}

              {/* Net Savings Line */}
              {activeSeries.has("net") && (
                <Line
                  type="monotone"
                  dataKey="net"
                  stroke="#06b6d4"
                  strokeWidth={2.2}
                  strokeDasharray="5 3"
                  dot={{ fill: "#06b6d4", stroke: "#fff", strokeWidth: 1.5, r: 3 }}
                  activeDot={{ r: 5, stroke: "#06b6d4", strokeWidth: 2, fill: "#fff" }}
                  isAnimationActive={true}
                  animationDuration={800}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>

          {/* Interactive Square Checkbox Legend */}
          <div className="flex flex-wrap justify-center gap-2 mt-3">
            {ALL_SERIES.map((s) => {
              const isActive = activeSeries.has(s.key);
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleSeries(s.key)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 10px 4px 7px",
                    borderRadius: 8,
                    border: `1.5px solid ${isActive ? s.color + "50" : "hsl(var(--border))"}`,
                    background: isActive ? s.color + "12" : "transparent",
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                    opacity: isActive ? 1 : 0.45,
                  }}
                >
                  <span
                    style={{
                      width: 15,
                      height: 15,
                      borderRadius: 3,
                      border: `2px solid ${isActive ? s.color : "hsl(var(--muted-foreground))"}`,
                      background: isActive ? s.color : "transparent",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {isActive && <Check size={10} strokeWidth={3} style={{ color: "#fff" }} />}
                  </span>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 500,
                      color: isActive ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {s.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* ── Detailed Savings & Investment Trend Strip ────────────────── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-3 border-t border-border/50 text-xs">
            <div className="flex items-center justify-between sm:justify-start sm:gap-2 px-3 py-2 rounded-lg bg-muted/30">
              <span className="text-muted-foreground">{monthsRange}M Net Saved:</span>
              <span className={`font-semibold ${periodTotalNet >= 0 ? "text-cyan-500" : "text-rose-500"}`}>
                {fmtFull(periodTotalNet)}
              </span>
            </div>

            <div className="flex items-center justify-between sm:justify-start sm:gap-2 px-3 py-2 rounded-lg bg-muted/30">
              <span className="text-muted-foreground">Avg Saved/mo:</span>
              <span className={`font-semibold ${avgMonthlySavings >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
                {fmtFull(avgMonthlySavings)}
              </span>
            </div>

            <div className="flex items-center justify-between sm:justify-start sm:gap-2 px-3 py-2 rounded-lg bg-muted/30">
              <span className="text-muted-foreground">{monthsRange}M Invested:</span>
              <span className="font-semibold text-blue-500">{fmtFull(totalPeriodInvested)}</span>
            </div>

            <div className="flex items-center justify-between sm:justify-start sm:gap-2 px-3 py-2 rounded-lg bg-muted/30">
              <span className="text-muted-foreground">Best Month:</span>
              <span className="font-semibold text-foreground">
                {bestSavingsMonth ? `${bestSavingsMonth.month} (${fmt(bestSavingsMonth.net)})` : "—"}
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
