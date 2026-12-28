import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Building2, Edit, Trash2, Percent, TrendingUp, Landmark, Calendar } from "lucide-react";
import { SavingsAccount } from "@/hooks/useAssets";
import { EditSavingsAccountDialog } from "./EditSavingsAccountDialog";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { maskAccountNumber, getAccountBalanceHistory } from "@/lib/utils";

interface SavingsAccountDetailsProps {
  accounts: SavingsAccount[];
  onUpdate: (id: string, data: Partial<SavingsAccount>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  incomes: any[];
  expenses: any[];
}


const BANK_COLORS = [
  { bg: "from-blue-600 to-blue-400", light: "#3b82f618", border: "#3b82f640", text: "#3b82f6" },
  { bg: "from-emerald-600 to-emerald-400", light: "#10b98118", border: "#10b98140", text: "#10b981" },
  { bg: "from-violet-600 to-violet-400", light: "#8b5cf618", border: "#8b5cf640", text: "#8b5cf6" },
  { bg: "from-amber-600 to-amber-400", light: "#f59e0b18", border: "#f59e0b40", text: "#f59e0b" },
  { bg: "from-rose-600 to-rose-400", light: "#f43f5e18", border: "#f43f5e40", text: "#f43f5e" },
];

export const SavingsAccountDetails = ({ accounts, onUpdate, onDelete, incomes, expenses }: SavingsAccountDetailsProps) => {
  const [editAccount, setEditAccount] = useState<SavingsAccount | null>(null);
  const [deleteAccountId, setDeleteAccountId] = useState<string | null>(null);
  const [expandedAccountId, setExpandedAccountId] = useState<string | null>(null);

  const toggleHistory = (accountId: string) => {
    setExpandedAccountId(expandedAccountId === accountId ? null : accountId);
  };


  const handleDelete = async () => {
    if (!deleteAccountId) return;
    try {
      await onDelete(deleteAccountId);
      toast.success("Savings account deleted successfully!");
    } catch {
      toast.error("Failed to delete savings account");
    } finally {
      setDeleteAccountId(null);
    }
  };

  if (accounts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-14 text-muted-foreground gap-3">
        <Landmark className="h-10 w-10 opacity-20" />
        <p className="text-sm">No savings accounts added yet.</p>
      </div>
    );
  }

  const totalBalance = accounts.reduce((sum, acc) => sum + acc.balance, 0);
  const totalAnnualInterest = accounts.reduce((sum, acc) => sum + (acc.balance * acc.interestRate) / 100, 0);
  const avgRate = accounts.length > 0 ? accounts.reduce((sum, acc) => sum + acc.interestRate, 0) / accounts.length : 0;

  return (
    <div className="space-y-4">
      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
          <p className="text-[11px] text-muted-foreground">Total Balance</p>
          <p className="text-sm sm:text-base font-bold text-emerald-500 truncate">
            ₹{totalBalance.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-xl border border-border/50 bg-muted/30 p-3">
          <p className="text-[11px] text-muted-foreground">Avg Interest</p>
          <p className="text-sm sm:text-base font-bold text-foreground">
            {avgRate.toFixed(1)}% p.a.
          </p>
        </div>
        <div className="rounded-xl border border-border/50 bg-muted/30 p-3">
          <p className="text-[11px] text-muted-foreground">Est. Annual Yield</p>
          <p className="text-sm sm:text-base font-bold text-emerald-500 truncate">
            +₹{totalAnnualInterest.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </p>
        </div>
      </div>

      {/* Account cards */}
      <div className="space-y-3">
        {accounts.map((account, idx) => {
          const palette = BANK_COLORS[idx % BANK_COLORS.length];
          const sharePercent = totalBalance > 0 ? (account.balance / totalBalance) * 100 : 0;
          // Estimated annual interest
          const annualInterest = (account.balance * account.interestRate) / 100;

          // History and last month balance
          const history = getAccountBalanceHistory(account, expenses, incomes, 6);
          const isExpanded = expandedAccountId === account.id;
          const lastMonthData = history[0];
          const lastMonthBalance = lastMonthData ? lastMonthData.balance : account.balance;

          return (
            <div
              key={account.id}
              className="rounded-2xl border border-border/50 overflow-hidden hover:shadow-lg transition-all duration-300 bg-card"
            >
              {/* Coloured top strip */}
              <div className={`h-1.5 w-full bg-gradient-to-r ${palette.bg}`} />

              <div className="p-4 space-y-3">
                {/* Top row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`p-2.5 rounded-xl bg-gradient-to-br ${palette.bg} flex-shrink-0`}>
                      <Building2 className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground leading-tight">{account.bankName}</h4>
                      <p className="text-xs text-muted-foreground mt-0.5 font-mono">
                        A/c {maskAccountNumber(account.accountNumber)}
                      </p>
                    </div>
                  </div>
                  <p className="text-xl font-bold text-foreground whitespace-nowrap">
                    ₹{account.balance.toLocaleString("en-IN")}
                  </p>
                </div>

                {/* Last Month Balance Info */}
                <div className="flex items-center justify-between text-xs py-1.5 px-3 rounded-xl bg-muted/40 border border-border/20">
                  <span className="text-muted-foreground font-medium flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground/75" />
                    End of {lastMonthData ? lastMonthData.monthName : "last month"}
                  </span>
                  <span className="font-bold text-foreground">
                    ₹{lastMonthBalance.toLocaleString("en-IN")}
                  </span>
                </div>

                {/* Stat chips */}
                <div className="flex flex-wrap gap-2">
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium"
                    style={{ background: palette.light, border: `1px solid ${palette.border}`, color: palette.text }}
                  >
                    <Percent className="h-3 w-3" />
                    {account.interestRate}% p.a.
                  </span>
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium"
                    style={{ background: "#10b98114", border: "1px solid #10b98130", color: "#10b981" }}
                  >
                    <TrendingUp className="h-3 w-3" />
                    ~₹{annualInterest.toLocaleString("en-IN", { maximumFractionDigits: 0 })} / yr
                  </span>
                  <Badge variant="secondary" className="text-xs">
                    {sharePercent.toFixed(1)}% of total
                  </Badge>
                </div>

                {/* Share-of-total mini progress bar */}
                <div>
                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${palette.bg} transition-all duration-700`}
                      style={{ width: `${sharePercent}%` }}
                    />
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex gap-2 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 h-8 text-xs font-medium"
                    onClick={() => toggleHistory(account.id)}
                  >
                    <TrendingUp className={`h-3.5 w-3.5 mr-1.5 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
                    {isExpanded ? "Hide History" : "History"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 px-3"
                    onClick={() => setEditAccount(account)}
                  >
                    <Edit className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    className="h-8 px-3"
                    onClick={() => setDeleteAccountId(account.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>

                {/* Expanded Month-End Balance History */}
                {isExpanded && (
                  <div className="pt-3 border-t border-border/40 space-y-2 animate-in fade-in-50 slide-in-from-top-2 duration-200">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                      Month-End Balance History
                    </p>
                    <div className="rounded-xl border border-border/30 overflow-hidden bg-muted/20">
                      {history.length === 0 ? (
                        <p className="text-xs text-muted-foreground p-3 text-center">No history available</p>
                      ) : (
                        <div className="divide-y divide-border/20">
                          {history.map((hist, hIdx) => (
                            <div key={hIdx} className="flex justify-between items-center px-3 py-2 text-xs hover:bg-muted/30 transition-colors">
                              <span className="text-muted-foreground font-medium">{hist.dateLabel}</span>
                              <span className="font-bold text-foreground">₹{hist.balance.toLocaleString("en-IN")}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {editAccount && (
        <EditSavingsAccountDialog
          open={!!editAccount}
          onOpenChange={(open) => !open && setEditAccount(null)}
          account={editAccount}
          onUpdate={onUpdate}
        />
      )}

      <AlertDialog open={!!deleteAccountId} onOpenChange={(open) => !open && setDeleteAccountId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Savings Account</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this savings account? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
