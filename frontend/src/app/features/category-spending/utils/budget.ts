import { Category } from "../../../core/models/category.model";
import { CategorySpendingOverview, CategorySpendingRequest } from "../../../core/models/category-spending.model";
import { Transaction } from "../../../core/models/transaction.model";
import { IconName } from "../../../shared/components/icon/icons";
import { getCategoryVisual, solidColor } from "../../../shared/utils/category-visual";
import { dayMonth, parseDay, toNumber } from "../../../shared/utils/finance";

export interface Folder {
  id: string;
  title: string;
  detail: string;
  amount: number;
}

export interface Drawer {
  categoryId: string;
  name: string;
  icon: IconName;
  color: string;
  percentage: number;
  limit: number;
  spent: number;
  left: number;
  usage: number;
  folders: Folder[];
}

const plain = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const asPlain = (value: number): string => plain.format(value);
export const asRound = (value: number): string => (Number.isInteger(value) ? value.toLocaleString("pt-BR") : plain.format(value));
export const asPercent = (value: number): string => `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export const colorOf = (category: Pick<Category, "name"> & { icon?: string | null; color?: string | null }): { icon: IconName; color: string } => {
  const visual = getCategoryVisual(category, "EXPENSE");
  return { icon: visual.icon, color: solidColor(visual) };
};

/** Só o que a API soma em cada categoria do planejamento. */
const counts = (transaction: Transaction, period: string): boolean =>
  // Transferência com categoria de despesa é dinheiro separado para ela.
  (transaction.type === "EXPENSE" || transaction.type === "TRANSFER") &&
  transaction.status !== "CANCELED" &&
  ["STANDARD", "SUBSCRIPTION_CHARGE"].includes(transaction.kind ?? "STANDARD") &&
  transaction.transactionDate.startsWith(period);

export function buildDrawers(overview: CategorySpendingOverview, transactions: Transaction[], period: string): Drawer[] {
  return (overview.plan?.items ?? []).map((item) => {
    const spent = toNumber(item.spentAmount);
    const limit = toNumber(item.limitAmount);
    const folders = transactions
      .filter((transaction) => transaction.categoryId === item.category.id && counts(transaction, period))
      .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate))
      .map((transaction) => ({
        id: transaction.id,
        title: transaction.description || item.category.name,
        detail: dayMonth(parseDay(transaction.transactionDate)),
        amount: toNumber(transaction.amount),
      }));

    // A API também soma faturas e reservas em algumas categorias. O que não veio como transação entra em uma pasta só.
    const rest = spent - folders.reduce((sum, folder) => sum + folder.amount, 0);
    if (rest > 0.009) folders.push({ id: `${item.id}-resto`, title: "Faturas e reservas", detail: "", amount: rest });

    return {
      categoryId: item.category.id,
      name: item.category.name,
      ...colorOf(item.category),
      percentage: toNumber(item.percentage),
      limit,
      spent,
      left: limit - spent,
      usage: limit > 0 ? (spent / limit) * 100 : 0,
      folders,
    };
  });
}

export function requestFrom(period: string, baseAmount: number, categories: { categoryId: string; percentage: number }[]): CategorySpendingRequest {
  const [referenceYear, referenceMonth] = period.split("-").map(Number);
  return { referenceMonth, referenceYear, baseAmount, categories };
}

/** Quanto da gaveta passa da linha do limite no desenho. Depois disso, só o número cresce. */
export const MAX_OVERFLOW = 0.25;

/** Altura de cada pasta, em fração do limite. Se o gasto passar muito, as pastas se apertam juntas. */
export function folderShares(drawer: Pick<Drawer, "limit" | "spent" | "folders">): number[] {
  const total = Math.max(drawer.limit, 0.01);
  const squeeze = Math.min(1, ((1 + MAX_OVERFLOW) * total) / Math.max(drawer.spent, 0.01));
  return drawer.folders.map((folder) => (folder.amount / total) * squeeze);
}
