import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { useAssets } from "@/hooks/useAssets";
import { useMemo, useState, useCallback } from "react";
import { TrendingUp, Check } from "lucide-react";

// ── Colour palette (Investment asset types) ──────────────────────────────────
const SERIES = [
  {
    key: "Mutual Funds",
    color: "#3b82f6", // blue
    gradientStart: "#60a5fa",
    gradientEnd: "#1d4ed8",
  },
  {
    key: "Deposits",
    color: "#f59e0b", // amber
    gradientStart: "#fcd34d",
    gradientEnd: "#d97706",
  },
  {
    key: "Stocks",
    color: "#8b5cf6", // violet
    gradientStart: "#a78bfa",
    gradientEnd: "#6d28d9",
  },
] as const;

type SeriesKey = (typeof SERIES)[number]["key"];

interface ChartRow {
  month: string;
  fullMonth: string;
  "Mutual Funds": number;
  Deposits: number;
  Stocks: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (v: number) =>
  v >= 1_00_000
    ? `₹${(v / 1_00_000).toFixed(1)}L`
    : v >= 1_000
      ? `₹${(v / 1_000).toFixed(1)}k`
      : `₹${v.toFixed(0)}`;

const fmtFull = (v: number) =>
  `${v < 0 ? "-" : ""}₹${Math.abs(Math.round(v)).toLocaleString("en-IN")}`;

// ── Custom Tooltip (receives activeSeries & chartData via closure) ────────────
const createCustomTooltip = (activeSeries: Set<SeriesKey>, chartData: ChartRow[]) => {
  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;

    const rawRow: ChartRow = payload[0]?.payload;
    if (!rawRow) return null;

    const visibleSeries = SERIES.filter((s) => activeSeries.has(s.key));
    const total = visibleSeries.reduce((sum, s) => sum + (rawRow[s.key] || 0), 0);

    // Compute delta vs previous month for active series
    const idx = chartData.findIndex((r) => r.month === rawRow.month);
    const prevRow = idx > 0 ? chartData[idx - 1] : null;
    const prevTotal = prevRow
      ? visibleSeries.reduce((sum, s) => sum + (prevRow[s.key] || 0), 0)
      : null;
    const momDiff = prevTotal !== null ? total - prevTotal : null;

    return (
      <div
        style={{
          background: "hsl(var(--card))",
          border: "1px solid hsl(var(--border))",
          borderRadius: "12px",
          padding: "12px 16px",
          boxShadow: "0 10px 40px rgba(0,0,0,0.25)",
          minWidth: 235,
        }}
      >
        <p
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: "hsl(var(--foreground))",
            marginBottom: 10,
            borderBottom: "1px solid hsl(var(--border))",
            paddingBottom: 6,
          }}
        >
          {rawRow.fullMonth}
        </p>

        {visibleSeries.map((s) => {
          const val = rawRow[s.key] || 0;
          const share = total > 0 ? ((val / total) * 100).toFixed(0) : "0";
          return (
            <div
              key={s.key}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16,
                marginBottom: 6,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    background: s.color,
                    display: "inline-block",
                    flexShrink: 0,
                  }}
                />
                <span style={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}>
                  {s.key}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 10, color: "hsl(var(--muted-foreground))" }}>
                  ({share}%)
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: s.color,
                  }}
                >
                  {fmtFull(val)}
                </span>
              </div>
            </div>
          );
        })}

        <div
          style={{
            marginTop: 8,
            paddingTop: 8,
            borderTop: "1px solid hsl(var(--border))",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}>
            Month Total
          </span>
          <span
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: "hsl(var(--foreground))",
            }}
          >
            {fmtFull(total)}
          </span>
        </div>

        {momDiff !== null && (
          <div
            style={{
              marginTop: 6,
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
                color: momDiff >= 0 ? "#10b981" : "#f43f5e",
              }}
            >
              {momDiff >= 0 ? "+" : ""}
              {fmtFull(momDiff)}
            </span>
          </div>
        )}
      </div>
    );
  };
  return CustomTooltip;
};

// ── Interactive Legend with Square Checkboxes ─────────────────────────────────
const InteractiveLegend = ({
  activeSeries,
  onToggle,
}: {
  activeSeries: Set<SeriesKey>;
  onToggle: (key: SeriesKey) => void;
}) => (
  <div
    style={{
      display: "flex",
      justifyContent: "center",
      gap: 6,
      flexWrap: "wrap",
      marginTop: 14,
    }}
  >
    {SERIES.map((s) => {
      const isActive = activeSeries.has(s.key);
      return (
        <button
          key={s.key}
          type="button"
          onClick={() => onToggle(s.key)}
          className="group"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            padding: "5px 12px 5px 8px",
            borderRadius: 8,
            border: `1.5px solid ${isActive ? s.color + "50" : "hsl(var(--border))"}`,
            background: isActive ? s.color + "12" : "transparent",
            cursor: "pointer",
            transition: "all 0.2s ease",
            opacity: isActive ? 1 : 0.5,
          }}
        >
          {/* Square checkbox */}
          <span
            style={{
              width: 16,
              height: 16,
              borderRadius: 3,
              border: `2px solid ${isActive ? s.color : "hsl(var(--muted-foreground))"}`,
              background: isActive
                ? `linear-gradient(135deg, ${s.gradientStart}, ${s.gradientEnd})`
                : "transparent",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              transition: "all 0.2s ease",
              boxShadow: isActive ? `0 0 6px ${s.color}40` : "none",
            }}
          >
            {isActive && <Check size={11} strokeWidth={3} style={{ color: "#fff" }} />}
          </span>

          {/* Label */}
          <span
            style={{
              fontSize: 12,
              fontWeight: 500,
              color: isActive ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))",
              transition: "color 0.2s ease",
              whiteSpace: "nowrap",
            }}
          >
            {s.key}
          </span>
        </button>
      );
    })}
  </div>
);

// ── Main Component ────────────────────────────────────────────────────────────
export const SavingsChart = () => {
  const { fixedDeposits, mutualFundTransactions, stockTransactions } = useAssets();

  const [monthsRange, setMonthsRange] = useState<6 | 12>(12);
  const [activeSeries, setActiveSeries] = useState<Set<SeriesKey>>(
    () => new Set(SERIES.map((s) => s.key))
  );

  const handleToggle = useCallback((key: SeriesKey) => {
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

  const chartData = useMemo<ChartRow[]>(() => {
    const monthlyFunds: { [key: string]: number } = {};
    const monthlyDeposits: { [key: string]: number } = {};
    const monthlyStocks: { [key: string]: number } = {};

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

    const months: ChartRow[] = [];
    const now = new Date();
    for (let i = monthsRange - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const monthName = date.toLocaleDateString("en-US", {
        month: "short",
        year: "2-digit",
      });
      const fullMonth = date.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });

      months.push({
        month: monthName,
        fullMonth,
        "Mutual Funds": monthlyFunds[monthKey] || 0,
        Deposits: monthlyDeposits[monthKey] || 0,
        Stocks: monthlyStocks[monthKey] || 0,
      });
    }

    return months;
  }, [mutualFundTransactions, stockTransactions, fixedDeposits, monthsRange]);

  const visibleSeries = useMemo(
    () => SERIES.filter((s) => activeSeries.has(s.key)),
    [activeSeries]
  );

  // ── Detailed summary stats per active asset type ─────────────────────────
  const currentRow = chartData[chartData.length - 1];

  const totals = useMemo(() => {
    const raw = visibleSeries.map((s) => {
      const total = chartData.reduce((sum, row) => sum + (row[s.key] || 0), 0);
      const thisMonth = currentRow ? currentRow[s.key] || 0 : 0;
      const avg = chartData.length > 0 ? total / chartData.length : 0;
      return { ...s, total, thisMonth, avg };
    });
    const sumAll = raw.reduce((acc, item) => acc + item.total, 0);
    return raw.map((item) => ({
      ...item,
      share: sumAll > 0 ? (item.total / sumAll) * 100 : 0,
    }));
  }, [chartData, visibleSeries, currentRow]);

  const grandTotal = totals.reduce((s, t) => s + t.total, 0);
  const thisMonthTotal = totals.reduce((s, t) => s + t.thisMonth, 0);
  const avgMonthlyTotal = chartData.length > 0 ? grandTotal / chartData.length : 0;

  const peakMonth = useMemo(() => {
    if (chartData.length === 0) return null;
    let bestMonth = chartData[0].month;
    let bestVal = 0;
    chartData.forEach((row) => {
      const rowTotal = visibleSeries.reduce((sum, s) => sum + (row[s.key] || 0), 0);
      if (rowTotal >= bestVal) {
        bestVal = rowTotal;
        bestMonth = row.month;
      }
    });
    return { month: bestMonth, total: bestVal };
  }, [chartData, visibleSeries]);

  const TooltipComponent = useMemo(
    () => createCustomTooltip(activeSeries, chartData),
    [activeSeries, chartData]
  );

  return (
    <Card className="col-span-full lg:col-span-2 border-border/50 overflow-hidden">
      {/* ── Card Header ─────────────────────────────────────────────────── */}
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="p-1.5 rounded-lg bg-blue-500/10">
                <TrendingUp className="h-4 w-4 text-blue-500" />
              </div>
              <CardTitle className="text-foreground text-lg">
                Monthly Savings by Asset Type
              </CardTitle>
            </div>
            <p className="text-xs text-muted-foreground ml-9">
              Investment additions across Mutual Funds, Deposits &amp; Stocks ({monthsRange}M)
            </p>
          </div>

          <div className="flex items-center gap-4">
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

            {/* Grand total */}
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-xs text-muted-foreground">{monthsRange}-Month Invested</span>
              <span className="text-xl font-bold text-foreground">
                {fmtFull(grandTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* Detailed per-series stat cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3">
          {totals.map((t) => (
            <div
              key={t.key}
              className="rounded-xl p-3 border"
              style={{
                background: `${t.color}0e`,
                borderColor: `${t.color}35`,
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: t.color,
                      display: "inline-block",
                    }}
                  />
                  <span className="text-xs font-medium text-muted-foreground">{t.key}</span>
                </div>
                <span
                  className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full"
                  style={{ background: `${t.color}20`, color: t.color }}
                >
                  {t.share.toFixed(0)}%
                </span>
              </div>
              <div className="text-base font-bold" style={{ color: t.color }}>
                {fmtFull(t.total)}
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-1">
                <span>This mo: {fmt(t.thisMonth)}</span>
                <span>Avg: {fmt(t.avg)}/mo</span>
              </div>
            </div>
          ))}
        </div>
      </CardHeader>

      {/* ── Chart ───────────────────────────────────────────────────────── */}
      <CardContent className="pt-2">
        <ResponsiveContainer width="100%" height={360}>
          <BarChart
            data={chartData}
            barCategoryGap="22%"
            margin={{ top: 8, right: 8, left: 8, bottom: 0 }}
          >
            {/* Gradient definitions */}
            <defs>
              {SERIES.map((s) => (
                <linearGradient
                  key={s.key}
                  id={`grad-${s.key.replace(/\s/g, "")}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={s.gradientStart} stopOpacity={0.95} />
                  <stop offset="100%" stopColor={s.gradientEnd} stopOpacity={0.85} />
                </linearGradient>
              ))}
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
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
              width={56}
            />

            <Tooltip
              content={<TooltipComponent />}
              cursor={{
                fill: "hsl(var(--muted))",
                radius: 4,
                fillOpacity: 0.4,
              }}
            />

            <Legend
              content={
                <InteractiveLegend
                  activeSeries={activeSeries}
                  onToggle={handleToggle}
                />
              }
            />

            {visibleSeries.map((s, idx) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                stackId="a"
                fill={`url(#grad-${s.key.replace(/\s/g, "")})`}
                maxBarSize={48}
                radius={idx === visibleSeries.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                isAnimationActive={true}
                animationBegin={idx * 100}
                animationDuration={800}
                animationEasing="ease-out"
              />
            ))}
          </BarChart>
        </ResponsiveContainer>

        {/* ── Investment Trend Footer Strip ──────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4 pt-3 border-t border-border/50 text-xs">
          <div className="flex items-center justify-between sm:justify-start sm:gap-2 px-3 py-2 rounded-lg bg-muted/30">
            <span className="text-muted-foreground">This Month Invested:</span>
            <span className="font-semibold text-foreground">{fmtFull(thisMonthTotal)}</span>
          </div>

          <div className="flex items-center justify-between sm:justify-start sm:gap-2 px-3 py-2 rounded-lg bg-muted/30">
            <span className="text-muted-foreground">Avg Monthly Investment:</span>
            <span className="font-semibold text-blue-500">{fmtFull(avgMonthlyTotal)}</span>
          </div>

          <div className="flex items-center justify-between sm:justify-start sm:gap-2 px-3 py-2 rounded-lg bg-muted/30">
            <span className="text-muted-foreground">Peak Month:</span>
            <span className="font-semibold text-foreground">
              {peakMonth ? `${peakMonth.month} (${fmtFull(peakMonth.total)})` : "—"}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
