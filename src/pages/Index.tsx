import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Wallet, TrendingUp, PiggyBank, Landmark, Plus, Receipt, TrendingDown } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useAssets } from "@/hooks/useAssets";
import { AssetCard } from "@/components/AssetCard";
import { TopExpenses } from "@/components/TopExpenses";
import { useIncome } from "@/hooks/useIncome";
import { useExpenses } from "@/hooks/useExpenses";
import { IncomeVsExpenseChart } from "@/components/IncomeVsExpenseChart";
import { AddIncomeDialog } from "@/components/AddIncomeDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { NavigationMenu } from "@/components/NavigationMenu";
import { NotificationBell } from "@/components/NotificationBell";
import { SavingsAccountDetails } from "@/components/SavingsAccountDetails";
import { MutualFundDetails } from "@/components/MutualFundDetails";
import { FixedDepositDetails } from "@/components/FixedDepositDetails";
import { StockDetails } from "@/components/StockDetails";
import { AddAssetDialog } from "@/components/AddAssetDialog";
import { AddExpenseDialog } from "@/components/AddExpenseDialog";
import { Footer } from "@/components/Footer";
import { TransferFundsDialog } from "@/components/TransferFundsDialog";

type AssetType = 'savings' | 'mutualfunds' | 'fixeddeposits' | 'stocks' | null;

const Index = () => {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const {
    savingsAccounts,
    mutualFunds,
    fixedDeposits,
    stocks,
    mutualFundTransactions,
    stockTransactions,
    fetchAssets,
    updateSavingsAccount,
    updateMutualFund,
    updateFixedDeposit,
    updateStock,
    deleteSavingsAccount,
    deleteMutualFund,
    deleteFixedDeposit,
    deleteStock
  } = useAssets();
  const { incomes } = useIncome();
  const { expenses } = useExpenses();
  const [selectedAsset, setSelectedAsset] = useState<AssetType>(null);
  const [addAssetType, setAddAssetType] = useState<'savings' | 'mutual-fund' | 'fixed-deposit' | 'stock' | null>(null);
  const [showAddExpense, setShowAddExpense] = useState(false);

  if (loading) return null;

  const totalSavings = savingsAccounts.reduce((sum, acc) => sum + acc.balance, 0);
  const totalMutualFunds = mutualFunds.reduce((sum, fund) => sum + (fund.units * fund.nav), 0);
  const totalFixedDeposits = fixedDeposits.reduce((sum, fd) => {
    if (fd.depositType === 'RD') {
      const startDate = new Date(fd.startDate || fd.createdAt || new Date());
      const now = new Date();
      const monthsElapsed = Math.max(1,
        (now.getFullYear() - startDate.getFullYear()) * 12 +
        (now.getMonth() - startDate.getMonth()) + 1
      );
      const maturityDate = new Date(fd.maturityDate);
      const totalMonths = Math.max(1,
        (maturityDate.getFullYear() - startDate.getFullYear()) * 12 +
        (maturityDate.getMonth() - startDate.getMonth())
      );
      return sum + (fd.amount * Math.min(monthsElapsed, totalMonths));
    }
    return sum + fd.amount;
  }, 0);
  const totalStocks = stocks.reduce((sum, stock) => sum + (stock.quantity * stock.purchasePrice), 0);
  const totalAssets = totalSavings + totalMutualFunds + totalFixedDeposits + totalStocks;

  // Calculate monthly additions (current month and previous month)
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const previousMonth = currentMonth === 0 ? 11 : currentMonth - 1;
  const previousYear = currentMonth === 0 ? currentYear - 1 : currentYear;

  const getMonthlyAddition = (assets: any[], month: number, year: number, amountKey?: string) => {
    return assets
      .filter(asset => {
        if (!asset.createdAt) return false;
        const createdDate = new Date(asset.createdAt);
        return createdDate.getMonth() === month && createdDate.getFullYear() === year;
      })
      .reduce((sum, asset) => {
        if (amountKey) {
          return sum + (asset[amountKey] || 0);
        }
        // For mutual funds/stocks (backward compatibility if no transactions)
        if (asset.units && asset.nav) {
          return sum + (asset.units * asset.nav);
        }
        if (asset.quantity && asset.purchasePrice) {
          return sum + (asset.quantity * asset.purchasePrice);
        }
        return sum;
      }, 0);
  };

  /**
   * Computes additions from transaction records for MF and Stocks.
   */
  const getMonthlyTransactionAddition = (transactions: any[], month: number, year: number, type: 'MF' | 'Stock') => {
    return transactions
      .filter(tx => {
        const txDate = new Date(tx.purchaseDate || tx.createdAt);
        return txDate.getMonth() === month && txDate.getFullYear() === year;
      })
      .reduce((sum, tx) => {
        if (type === 'MF') {
          return sum + (tx.units * tx.nav);
        } else {
          return sum + (tx.quantity * tx.purchasePrice);
        }
      }, 0);
  };

  /**
   * Computes fixed-deposit additions for a given month+year.
   * - FD: counted once in the month it was created (like before).
   * - RD: counted every month the RD is actively running (startDate → maturityDate),
   *       because a monthly instalment is invested each of those months.
   */
  const getMonthlyFDAddition = (deposits: any[], month: number, year: number): number => {
    return deposits.reduce((sum, fd) => {
      if (fd.depositType === 'RD') {
        // Active if target month is within [startDate, maturityDate)
        const start = new Date(fd.startDate || fd.createdAt || new Date());
        const maturity = new Date(fd.maturityDate);
        const targetFirst = new Date(year, month, 1);
        const startFirst = new Date(start.getFullYear(), start.getMonth(), 1);
        const maturityFirst = new Date(maturity.getFullYear(), maturity.getMonth(), 1);
        if (targetFirst >= startFirst && targetFirst < maturityFirst) {
          return sum + (fd.amount || 0);
        }
        return sum;
      } else {
        // Regular FD: count it in the month it was created
        if (!fd.createdAt) return sum;
        const createdDate = new Date(fd.createdAt);
        if (createdDate.getMonth() === month && createdDate.getFullYear() === year) {
          return sum + (fd.amount || 0);
        }
        return sum;
      }
    }, 0);
  };

  const getMonthlySavingsAddition = (month: number, year: number): number => {
    const mIncome = incomes
      .filter(i => {
        const d = new Date(i.date);
        return d.getMonth() === month && d.getFullYear() === year;
      })
      .reduce((sum, i) => sum + i.amount, 0);

    const mExpense = expenses
      .filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === month && d.getFullYear() === year;
      })
      .reduce((sum, e) => sum + e.amount, 0);

    const mFunds = getMonthlyTransactionAddition(mutualFundTransactions, month, year, 'MF');
    const mStocks = getMonthlyTransactionAddition(stockTransactions, month, year, 'Stock');
    const mDeposits = getMonthlyFDAddition(fixedDeposits, month, year);

    // Signed delta: how much the savings account actually grew this month
    const netSavingsFlow = mIncome - mExpense;
    return netSavingsFlow - (mFunds + mStocks + mDeposits);
  };

  const getSavingsBalanceAsOf = (targetMonth: number, targetYear: number): number => {
    const now = new Date();
    const isCurrentMonth = now.getMonth() === targetMonth && now.getFullYear() === targetYear;
    if (isCurrentMonth) {
      return totalSavings;
    }

    const cutoffDate = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59, 999);

    const postIncomes = incomes
      .filter(i => {
        if (!i.savingsAccountId) return false;
        const d = new Date(i.date);
        return d > cutoffDate;
      })
      .reduce((sum, i) => sum + i.amount, 0);

    const postExpenses = expenses
      .filter(e => {
        if (!e.savingsAccountId) return false;
        const d = new Date(e.date);
        return d > cutoffDate;
      })
      .reduce((sum, e) => sum + e.amount, 0);

    const newAccountsBalance = savingsAccounts
      .filter(acc => {
        if (!acc.createdAt) return false;
        const d = new Date(acc.createdAt);
        return d > cutoffDate;
      })
      .reduce((sum, acc) => sum + acc.balance, 0);

    return totalSavings - newAccountsBalance - postIncomes + postExpenses;
  };

  const getFixedDepositsValueAsOf = (targetMonth: number, targetYear: number): number => {
    const cutoffDate = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59, 999);

    return fixedDeposits.reduce((sum, fd) => {
      const createdDate = new Date(fd.startDate || fd.createdAt || new Date());
      if (createdDate > cutoffDate) {
        return sum;
      }

      if (fd.depositType === 'RD') {
        const startDate = new Date(fd.startDate || fd.createdAt || new Date());
        const monthsElapsed = Math.max(1,
          (targetYear - startDate.getFullYear()) * 12 +
          (targetMonth - startDate.getMonth()) + 1
        );
        const maturityDate = new Date(fd.maturityDate);
        const totalMonths = Math.max(1,
          (maturityDate.getFullYear() - startDate.getFullYear()) * 12 +
          (maturityDate.getMonth() - startDate.getMonth())
        );
        return sum + (fd.amount * Math.min(monthsElapsed, totalMonths));
      }

      return sum + fd.amount;
    }, 0);
  };

  const getMutualFundsValueAsOf = (targetMonth: number, targetYear: number): number => {
    const cutoffDate = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59, 999);

    return mutualFunds.reduce((sum, fund) => {
      const fundCreatedDate = new Date(fund.purchaseDate || fund.createdAt || new Date());
      if (fundCreatedDate > cutoffDate) {
        return sum;
      }

      const postTxUnits = mutualFundTransactions
        .filter(tx => tx.mutualFundId === fund.id && new Date(tx.purchaseDate || tx.createdAt) > cutoffDate)
        .reduce((s, tx) => s + tx.units, 0);

      const historicalUnits = Math.max(0, fund.units - postTxUnits);
      return sum + (historicalUnits * fund.nav);
    }, 0);
  };

  const getStocksValueAsOf = (targetMonth: number, targetYear: number): number => {
    const cutoffDate = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59, 999);

    return stocks.reduce((sum, stock) => {
      const stockCreatedDate = new Date(stock.purchaseDate || stock.createdAt || new Date());
      if (stockCreatedDate > cutoffDate) {
        return sum;
      }

      const postTxQty = stockTransactions
        .filter(tx => tx.stockId === stock.id && new Date(tx.purchaseDate || tx.createdAt) > cutoffDate)
        .reduce((s, tx) => s + tx.quantity, 0);

      const historicalQty = Math.max(0, stock.quantity - postTxQty);
      return sum + (historicalQty * stock.purchasePrice);
    }, 0);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <div className="p-2 rounded-lg bg-gradient-to-br from-primary to-primary/80">
                <Wallet className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-foreground">WealthTracker</h1>
                <p className="text-xs text-muted-foreground">Welcome, {user.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
              <div className="text-right min-w-0 overflow-hidden">
                <p className="text-xs sm:text-sm text-muted-foreground">Total Assets</p>
                <p className="text-base sm:text-2xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent truncate">
                  ₹{totalAssets.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="shrink-0 flex items-center gap-2">
                <NotificationBell />
                <NavigationMenu />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 flex-1">
        {/* Assets Overview */}
        <section className="mb-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-xl font-semibold text-foreground">Your Assets</h2>
              <p className="text-xs text-muted-foreground">
                Portfolio allocation across {savingsAccounts.length + mutualFunds.length + fixedDeposits.length + stocks.length} holdings
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                Deposits {totalAssets > 0 ? ((totalFixedDeposits / totalAssets) * 100).toFixed(0) : 0}%
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                MF {totalAssets > 0 ? ((totalMutualFunds / totalAssets) * 100).toFixed(0) : 0}%
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Savings {totalAssets > 0 ? ((totalSavings / totalAssets) * 100).toFixed(0) : 0}%
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-violet-500" />
                Stocks {totalAssets > 0 ? ((totalStocks / totalAssets) * 100).toFixed(0) : 0}%
              </span>
            </div>
          </div>

          {/* Portfolio Allocation Bar */}
          {totalAssets > 0 && (
            <div className="h-2 w-full rounded-full bg-muted/50 overflow-hidden flex gap-0.5 mb-5">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-700"
                style={{ width: `${Math.max(0, (totalFixedDeposits / totalAssets) * 100)}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-indigo-500 transition-all duration-700"
                style={{ width: `${Math.max(0, (totalMutualFunds / totalAssets) * 100)}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-700"
                style={{ width: `${Math.max(0, (totalSavings / totalAssets) * 100)}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-violet-600 to-purple-400 transition-all duration-700"
                style={{ width: `${Math.max(0, (totalStocks / totalAssets) * 100)}%` }}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            <AssetCard
              title="Deposits"
              amount={totalFixedDeposits}
              icon={Landmark}
              accentGradient="from-amber-600 to-yellow-400"
              accentLight="#f59e0b14"
              accentBorder="#f59e0b30"
              accentColor="#f59e0b"
              thisMonth={totalFixedDeposits}
              lastMonth={getFixedDepositsValueAsOf(previousMonth, previousYear)}
              portfolioShare={totalAssets > 0 ? (totalFixedDeposits / totalAssets) * 100 : 0}
              count={fixedDeposits.length}
              countLabel={`deposit${fixedDeposits.length !== 1 ? 's' : ''}`}
              onViewDetails={() => setSelectedAsset('fixeddeposits')}
              onAdd={() => setAddAssetType('fixed-deposit')}
              addLabel="Deposit"
            />
            <AssetCard
              title="Mutual Funds"
              amount={totalMutualFunds}
              icon={TrendingUp}
              accentGradient="from-blue-600 to-indigo-500"
              accentLight="#3b82f614"
              accentBorder="#3b82f630"
              accentColor="#3b82f6"
              thisMonth={totalMutualFunds}
              lastMonth={getMutualFundsValueAsOf(previousMonth, previousYear)}
              portfolioShare={totalAssets > 0 ? (totalMutualFunds / totalAssets) * 100 : 0}
              count={mutualFunds.length}
              countLabel={`fund${mutualFunds.length !== 1 ? 's' : ''}`}
              onViewDetails={() => setSelectedAsset('mutualfunds')}
              onAdd={() => setAddAssetType('mutual-fund')}
              addLabel="Fund"
            />
            <AssetCard
              title="Savings Account"
              amount={totalSavings}
              icon={PiggyBank}
              accentGradient="from-emerald-600 to-teal-400"
              accentLight="#10b98114"
              accentBorder="#10b98130"
              accentColor="#10b981"
              thisMonth={totalSavings}
              lastMonth={getSavingsBalanceAsOf(previousMonth, previousYear)}
              portfolioShare={totalAssets > 0 ? (totalSavings / totalAssets) * 100 : 0}
              count={savingsAccounts.length}
              countLabel={`account${savingsAccounts.length !== 1 ? 's' : ''}`}
              onViewDetails={() => setSelectedAsset('savings')}
              onAdd={() => setAddAssetType('savings')}
              addLabel="Account"
            />
            <AssetCard
              title="Stocks"
              amount={totalStocks}
              icon={TrendingUp}
              accentGradient="from-violet-600 to-purple-400"
              accentLight="#8b5cf614"
              accentBorder="#8b5cf630"
              accentColor="#8b5cf6"
              thisMonth={totalStocks}
              lastMonth={getStocksValueAsOf(previousMonth, previousYear)}
              portfolioShare={totalAssets > 0 ? (totalStocks / totalAssets) * 100 : 0}
              count={stocks.length}
              countLabel={`holding${stocks.length !== 1 ? 's' : ''}`}
              onViewDetails={() => setSelectedAsset('stocks')}
              onAdd={() => setAddAssetType('stock')}
              addLabel="Stock"
            />
          </div>
        </section>

        {/* Savings & Expenses */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <h2 className="text-xl font-semibold text-foreground">Financial Insights</h2>
            <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-muted/30 border border-border/40">
              <AddIncomeDialog />
              <TransferFundsDialog />
              <Button
                onClick={() => setShowAddExpense(true)}
                size="sm"
                className="group relative h-9 overflow-hidden rounded-xl bg-gradient-to-r from-rose-600 to-pink-500 hover:from-rose-500 hover:to-pink-400 text-white border border-rose-400/30 shadow-md shadow-rose-500/20 hover:shadow-lg hover:shadow-rose-500/30 transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 px-3.5"
              >
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
                <div className="flex items-center gap-2 relative z-10">
                  <span className="p-1 rounded-lg bg-white/15 group-hover:bg-white/25 transition-colors">
                    <Receipt className="h-3.5 w-3.5 text-white" />
                  </span>
                  <span className="font-semibold tracking-wide text-xs">Add Expense</span>
                </div>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <IncomeVsExpenseChart />
            <TopExpenses />
          </div>
        </section>
      </main>

      <Footer />

      {/* Asset Details Dialog */}
      <Dialog open={selectedAsset !== null} onOpenChange={() => setSelectedAsset(null)}>
        <DialogContent className="w-[95vw] sm:max-w-2xl p-0 overflow-hidden border-none sm:rounded-2xl">
          {selectedAsset && (() => {
            const meta = {
              fixeddeposits: {
                title: "Deposits",
                subtitle: `${fixedDeposits.length} deposit${fixedDeposits.length !== 1 ? "s" : ""} · FD & RD`,
                total: totalFixedDeposits,
                gradient: "from-amber-600 to-yellow-500",
                icon: Landmark,
              },
              mutualfunds: {
                title: "Mutual Funds",
                subtitle: `${mutualFunds.length} fund${mutualFunds.length !== 1 ? "s" : ""} in portfolio`,
                total: totalMutualFunds,
                gradient: "from-blue-600 to-indigo-500",
                icon: TrendingUp,
              },
              savings: {
                title: "Savings Accounts",
                subtitle: `${savingsAccounts.length} linked account${savingsAccounts.length !== 1 ? "s" : ""}`,
                total: totalSavings,
                gradient: "from-emerald-600 to-teal-500",
                icon: PiggyBank,
              },
              stocks: {
                title: "Stock Holdings",
                subtitle: `${stocks.length} holding${stocks.length !== 1 ? "s" : ""} in portfolio`,
                total: totalStocks,
                gradient: "from-violet-600 to-purple-500",
                icon: TrendingUp,
              },
            }[selectedAsset];
            const HeaderIcon = meta.icon;

            return (
              <>
                <div className={`bg-gradient-to-br ${meta.gradient} px-5 py-5 sm:px-6 text-white relative overflow-hidden`}>
                  <div className="absolute -right-4 -top-4 opacity-10 pointer-events-none">
                    <HeaderIcon size={120} />
                  </div>
                  <DialogHeader className="relative z-10 pr-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-white/15 backdrop-blur-sm">
                          <HeaderIcon className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <DialogTitle className="text-xl font-bold text-white">
                            {meta.title}
                          </DialogTitle>
                          <p className="text-xs text-white/80 mt-0.5">{meta.subtitle}</p>
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="text-[11px] uppercase tracking-wider text-white/75">Total Value</p>
                        <p className="text-lg sm:text-xl font-bold text-white">
                          ₹{meta.total.toLocaleString("en-IN")}
                        </p>
                      </div>
                    </div>
                  </DialogHeader>
                </div>

                <div className="p-4 sm:p-6 max-h-[68vh] overflow-y-auto">
                  {selectedAsset === 'savings' && (
                    <SavingsAccountDetails
                      accounts={savingsAccounts}
                      onUpdate={updateSavingsAccount}
                      onDelete={deleteSavingsAccount}
                      incomes={incomes}
                      expenses={expenses}
                    />
                  )}
                  {selectedAsset === 'mutualfunds' && (
                    <MutualFundDetails
                      funds={mutualFunds}
                      onRefresh={() => window.location.reload()}
                      onUpdate={updateMutualFund}
                      onDelete={deleteMutualFund}
                    />
                  )}
                  {selectedAsset === 'fixeddeposits' && (
                    <FixedDepositDetails
                      deposits={fixedDeposits}
                      onUpdate={updateFixedDeposit}
                      onDelete={deleteFixedDeposit}
                    />
                  )}
                  {selectedAsset === 'stocks' && (
                    <StockDetails
                      stocks={stocks}
                      onUpdate={updateStock}
                      onDelete={deleteStock}
                      onRefresh={fetchAssets}
                    />
                  )}
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Add Asset Dialog */}
      <AddAssetDialog
        open={addAssetType !== null}
        onOpenChange={(open) => !open && setAddAssetType(null)}
        type={addAssetType!}
      />

      {/* Add Expense Dialog */}
      <AddExpenseDialog
        open={showAddExpense}
        onOpenChange={setShowAddExpense}
      />
    </div>
  );
};

export default Index;
