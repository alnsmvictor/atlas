import { Subscription, SubscriptionBillingCycle, SubscriptionStatus } from "../../../core/models/subscription.model";
import { IconName } from "../../../shared/components/icon/icons";
import { isHex, underWhiteText } from "../../../shared/utils/color";
import { dayMonth, monthName, parseDay, toNumber } from "../../../shared/utils/finance";

export const CYCLES: { value: SubscriptionBillingCycle; label: string; months: number }[] = [
  { value: "MONTHLY", label: "Mensal", months: 1 },
  { value: "BIMONTHLY", label: "Bimestral", months: 2 },
  { value: "QUARTERLY", label: "Trimestral", months: 3 },
  { value: "SEMIANNUAL", label: "Semestral", months: 6 },
  { value: "ANNUAL", label: "Anual", months: 12 },
];

export const STATUSES: { value: SubscriptionStatus; label: string }[] = [
  { value: "ACTIVE", label: "Ativa" },
  { value: "PAUSED", label: "Pausada" },
  { value: "CANCELED", label: "Cancelada" },
];

/** O valor salvo na API continua com os nomes antigos. */
export const SUBSCRIPTION_ICONS: { value: string; icon: IconName; label: string; color: string }[] = [
  { value: "subscriptions", icon: "monitor-play-fill", label: "Streaming", color: "#07804c" },
  { value: "movie", icon: "film-strip-fill", label: "Filmes", color: "#5b6b64" },
  { value: "music_note", icon: "music-note-fill", label: "Música", color: "#8a3b12" },
  { value: "cloud", icon: "cloud-fill", label: "Nuvem", color: "#2f62d0" },
  { value: "fitness_center", icon: "barbell-fill", label: "Academia", color: "#c92a5e" },
  { value: "wifi", icon: "wifi-high-bold", label: "Internet", color: "#0e7490" },
  { value: "school", icon: "graduation-cap-fill", label: "Estudos", color: "#6a45cf" },
  { value: "sports_esports", icon: "game-controller-fill", label: "Jogos", color: "#6a45cf" },
  { value: "newspaper", icon: "newspaper-fill", label: "Notícias", color: "#3d5a6c" },
  { value: "workspace_premium", icon: "medal-fill", label: "Clube", color: "#b85c00" },
];
export const SUBSCRIPTION_COLORS = ["#22C55E", "#006E2F", "#E50914", "#1DB954", "#3B82F6", "#8B5CF6", "#F59E0B", "#EF4444"];

/** O formulário antigo gravava esta cor em maiúsculas mesmo quando ninguém escolhia. */
const LEGACY_COLOR = "#22C55E";
export const INACTIVE_COLOR = "#84928b";

export interface SubscriptionVisual {
  icon: IconName;
  color: string;
}

export function subscriptionVisual(subscription: { icon?: string | null; color?: string | null }): SubscriptionVisual {
  const option = SUBSCRIPTION_ICONS.find((item) => item.value === subscription.icon) ?? SUBSCRIPTION_ICONS[0];
  const { color } = subscription;
  return { icon: option.icon, color: isHex(color) && color !== LEGACY_COLOR ? underWhiteText(color) : option.color };
}

const cycleOf = (value: SubscriptionBillingCycle) => CYCLES.find((cycle) => cycle.value === value) ?? CYCLES[0];

export const cycleLabel = (value: SubscriptionBillingCycle): string => cycleOf(value).label;

export const monthlyAmount = (amount: number | string, cycle: SubscriptionBillingCycle): number =>
  toNumber(amount) / cycleOf(cycle).months;

export const monthlyTotal = (subscriptions: Subscription[]): number =>
  subscriptions
    .filter((subscription) => subscription.status === "ACTIVE")
    .reduce((sum, subscription) => sum + monthlyAmount(subscription.amount, subscription.billingCycle), 0);

export interface ChargeMonth {
  date: Date;
  /** "jan" */
  short: string;
  /** "janeiro" */
  name: string;
}

/** Os 12 meses do rolo, a partir do mês informado. */
export function chargeWindow(start: Date): ChargeMonth[] {
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth() + index, 1);
    return { date, short: monthName(date).slice(0, 3), name: monthName(date) };
  });
}

export const windowTitle = (months: ChargeMonth[]): string => {
  const [first, last] = [months[0].date.getFullYear(), months[months.length - 1].date.getFullYear()];
  return first === last ? `em ${first}` : "em 12 meses";
};

/** O dia da cobrança em cada mês da janela. Repete a conta da API: cada data sai da anterior. */
export function chargeDays(nextBillingDate: string, cycle: SubscriptionBillingCycle, months: ChargeMonth[]): (number | null)[] {
  const days: (number | null)[] = months.map(() => null);
  const start = months[0].date;
  let date = parseDay(nextBillingDate);

  for (let guard = 0; guard < 600; guard++) {
    const index = (date.getFullYear() - start.getFullYear()) * 12 + date.getMonth() - start.getMonth();
    if (index >= months.length || Number.isNaN(index)) break;
    if (index >= 0) days[index] = date.getDate();

    const target = new Date(date.getFullYear(), date.getMonth() + cycleOf(cycle).months, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    date = new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
  }
  return days;
}

export const daysUntil = (date: Date): number => {
  const today = new Date();
  return Math.round((date.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86400000);
};

export function dueText(date: Date): string {
  const days = daysUntil(date);
  if (days === 0) return "Vence hoje";
  if (days === 1) return "Vence amanhã";
  return days > 1 ? `Vence em ${days} dias` : `Venceu em ${dayMonth(date)}`;
}
