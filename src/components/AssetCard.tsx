import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LucideIcon, Eye, Plus, TrendingUp, TrendingDown, Minus } from "lucide-react";

interface AssetCardProps {
  title: string;
  amount: number;
  icon: LucideIcon;
  change?: number;
  description?: string;
  onViewDetails?: () => void;
  onAdd?: () => void;
  addLabel?: string;
  portfolioShare?: number;
  accentGradient?: string;
  accentLight?: string;
  accentBorder?: string;
  accentColor?: string;
  thisMonth?: number;
  lastMonth?: number;
  count?: number;
  countLabel?: string;
}

export const AssetCard = ({
  title,
  amount,
  icon: Icon,
  onViewDetails,
  onAdd,
  addLabel = "Add",
  portfolioShare,
  accentGradient = "from-primary to-primary/70",
  accentLight = "hsl(var(--primary) / 0.08)",
  accentBorder = "hsl(var(--primary) / 0.25)",
  accentColor = "hsl(var(--primary))",
  thisMonth,
  lastMonth,
  count,
  countLabel,
}: AssetCardProps) => {
  const momDelta =
    thisMonth !== undefined && lastMonth !== undefined ? thisMonth - lastMonth : undefined;
  const momPositive = momDelta !== undefined && momDelta >= 0;
  const momPct =
    momDelta !== undefined && lastMonth !== undefined && lastMonth !== 0
      ? (momDelta / Math.abs(lastMonth)) * 100
      : null;

  return (
    <Card className="overflow-hidden border-border/50 bg-card/90 backdrop-blur-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 group relative flex flex-col">
      {/* Top gradient bar */}
      <div className={`h-1 w-full bg-gradient-to-r ${accentGradient}`} />

      {/* Decorative glow */}
      <div
        className={`absolute -top-8 -right-8 w-28 h-28 rounded-full bg-gradient-to-br ${accentGradient} opacity-10 blur-2xl pointer-events-none group-hover:opacity-20 transition-opacity duration-500`}
      />

      <CardContent className="p-4 sm:p-5 flex-1 flex flex-col">
        {/* Header: Icon + Title + Share % */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`p-2 rounded-xl bg-gradient-to-br ${accentGradient} shadow-sm flex-shrink-0`}
            >
              <Icon className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                {title}
              </p>
              {count !== undefined && countLabel && (
                <p className="text-[11px] text-muted-foreground/80">
                  {count} {countLabel}
                </p>
              )}
            </div>
          </div>

          {portfolioShare !== undefined && (
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
              style={{
                background: accentLight,
                border: `1px solid ${accentBorder}`,
                color: accentColor,
              }}
            >
              {portfolioShare.toFixed(1)}%
            </span>
          )}
        </div>

        {/* Main Value */}
        <p className="text-2xl font-bold text-foreground tracking-tight truncate mb-2">
          ₹{amount.toLocaleString("en-IN")}
        </p>

        {/* Portfolio share progress bar */}
        {portfolioShare !== undefined && (
          <div className="h-1.5 w-full bg-muted/60 rounded-full overflow-hidden mb-3">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${accentGradient} transition-all duration-700`}
              style={{ width: `${Math.min(100, Math.max(0, portfolioShare))}%` }}
            />
          </div>
        )}

        {/* MoM Comparison */}
        {momDelta !== undefined && (
          <div className="rounded-lg bg-muted/30 border border-border/40 px-2.5 py-2 mb-3 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">Last month</span>
              <span className="font-medium text-foreground/80 tabular-nums">
                {lastMonth !== undefined && lastMonth < 0
                  ? `-₹${Math.abs(lastMonth).toLocaleString("en-IN")}`
                  : `₹${(lastMonth ?? 0).toLocaleString("en-IN")}`}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">Change</span>
              <span
                className="inline-flex items-center gap-1 font-semibold tabular-nums"
                style={{
                  color:
                    momDelta === 0
                      ? "hsl(var(--muted-foreground))"
                      : momPositive
                        ? "#10b981"
                        : "#f43f5e",
                }}
              >
                {momDelta === 0 ? (
                  <Minus className="h-3 w-3" />
                ) : momPositive ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {momDelta === 0
                  ? "No change"
                  : `${momPositive ? "+" : "-"}₹${Math.abs(momDelta).toLocaleString("en-IN")}${
                      momPct !== null ? ` (${momPositive ? "+" : ""}${momPct.toFixed(1)}%)` : ""
                    }`}
              </span>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        {(onViewDetails || onAdd) && (
          <div className="mt-auto pt-1 flex items-center gap-2">
            {onViewDetails && (
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs font-medium border-border/60 hover:bg-muted/60"
                onClick={onViewDetails}
              >
                <Eye className="h-3.5 w-3.5 mr-1.5" />
                Details
              </Button>
            )}
            {onAdd && (
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs font-semibold transition-all duration-200"
                style={{
                  background: accentLight,
                  borderColor: accentBorder,
                  color: accentColor,
                }}
                onClick={onAdd}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                {addLabel}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
