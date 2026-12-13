import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Edit2, Trash2, Filter } from "lucide-react";
import { useIncome, Income } from "@/hooks/useIncome";
import { useAssets } from "@/hooks/useAssets";
import { EditIncomeDialog } from "@/components/EditIncomeDialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { toast } from "sonner";

export const IncomeList = () => {
  const { incomes, deleteIncome } = useIncome();
  const { fetchAssets } = useAssets();
  const [editIncome, setEditIncome] = useState<Income | null>(null);
  const [deleteIncomeId, setDeleteIncomeId] = useState<string | null>(null);
  const [monthFilter, setMonthFilter] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [sourceFilter, setSourceFilter] = useState<string>("all");

  // Get unique months from incomes (always include current month for the default filter)
  const availableMonths = useMemo(() => {
    const months = new Map<string, string>();
    const now = new Date();
    const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const currentLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    months.set(currentKey, currentLabel);

    incomes.forEach(income => {
      const date = new Date(income.date);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const label = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      months.set(key, label);
    });
    return Array.from(months.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [incomes]);

  // Get unique income sources
  const availableSources = useMemo(() => {
    const sources = new Set<string>();
    incomes.forEach(income => {
      if (income.source) {
        sources.add(income.source);
      }
    });
    return Array.from(sources).sort((a, b) => a.localeCompare(b));
  }, [incomes]);

  // Filter incomes based on selected month and source
  const filteredIncomes = useMemo(() => {
    return incomes.filter(income => {
      if (monthFilter !== "all") {
        const date = new Date(income.date);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        if (key !== monthFilter) return false;
      }
      if (sourceFilter !== "all" && income.source !== sourceFilter) {
        return false;
      }
      return true;
    });
  }, [incomes, monthFilter, sourceFilter]);

  const filteredTotal = filteredIncomes.reduce((sum, inc) => sum + inc.amount, 0);

  const handleDelete = async () => {
    if (!deleteIncomeId) return;
    
    try {
      await deleteIncome(deleteIncomeId);
      await fetchAssets();
      toast.success("Income deleted successfully");
      setDeleteIncomeId(null);
    } catch (error) {
      toast.error("Failed to delete income");
    }
  };

  // Sort incomes by date (most recent first)
  const sortedIncomes = [...filteredIncomes].sort((a, b) => 
    new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  if (incomes.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          No income entries found. Add your first income entry to get started.
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      {/* Filter Section */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Filter:</span>
        </div>
        
        <Select value={monthFilter} onValueChange={setMonthFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Select month" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Time</SelectItem>
            {availableMonths.map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Select source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            {availableSources.map((source) => (
              <SelectItem key={source} value={source}>
                {source}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Badge variant="default" className="ml-auto">
          Total: ₹{filteredTotal.toLocaleString('en-IN')}
        </Badge>
      </div>

      {sortedIncomes.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No income entries for selected filters.
          </CardContent>
        </Card>
      ) : (
      <ScrollArea className="max-h-96">
        <div className="space-y-2">
          {sortedIncomes.map((income) => (
            <Card key={income.id}>
              <CardContent className="py-3">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex justify-between items-start mb-1">
                      <div>
                        <p className="font-semibold">{income.source}</p>
                        {income.description && (
                          <p className="text-sm text-muted-foreground">{income.description}</p>
                        )}
                      </div>
                      <Badge variant="outline" className="ml-2">
                        ₹{income.amount.toLocaleString('en-IN')}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {new Date(income.date).toLocaleDateString('en-IN', { 
                        year: 'numeric', 
                        month: 'short', 
                        day: 'numeric' 
                      })}
                    </div>
                  </div>
                  <div className="flex gap-1 ml-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEditIncome(income)}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteIncomeId(income.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </ScrollArea>
      )}

      {/* Edit Income Dialog */}
      {editIncome && (
        <EditIncomeDialog
          open={!!editIncome}
          onOpenChange={(open) => !open && setEditIncome(null)}
          income={editIncome}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteIncomeId} onOpenChange={() => setDeleteIncomeId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Income</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this income entry? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};