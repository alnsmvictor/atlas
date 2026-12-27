import { Goal, GoalStatus } from "../../../core/models/goal.model";
import { IconName } from "../../../shared/components/icon/icons";
import { isHex, underWhiteText } from "../../../shared/utils/color";
import { parseDay, toNumber } from "../../../shared/utils/finance";

/** O valor salvo na API continua com os nomes antigos. */
export const GOAL_ICONS: { value: string; icon: IconName; label: string }[] = [
  { value: "track_changes", icon: "target-fill", label: "Alvo" },
  { value: "savings", icon: "coins-fill", label: "Reserva" },
  { value: "health_and_safety", icon: "first-aid-kit-fill", label: "Saúde" },
  { value: "flight_takeoff", icon: "airplane-takeoff-fill", label: "Viagem" },
  { value: "directions_car", icon: "car-fill", label: "Carro" },
  { value: "home", icon: "house-line-fill", label: "Casa" },
  { value: "school", icon: "graduation-cap-fill", label: "Estudos" },
  { value: "laptop_mac", icon: "laptop-fill", label: "Computador" },
  { value: "workspace_premium", icon: "medal-fill", label: "Conquista" },
  { value: "celebration", icon: "confetti-fill", label: "Festa" },
];
export const GOAL_COLORS = ["#22C55E", "#006E2F", "#3B82F6", "#8B5CF6", "#F59E0B", "#EF4444"];
export const GOAL_STATUSES: { value: GoalStatus; label: string }[] = [
  { value: "ACTIVE", label: "Ativa" },
  { value: "COMPLETED", label: "Concluída" },
  { value: "CANCELED", label: "Cancelada" },
];
export const INACTIVE_COLOR = "#84928b";

/** O formulário antigo gravava esta cor em maiúsculas mesmo quando ninguém escolhia. */
const LEGACY_COLOR = "#22C55E";
const LEGACY_ICON = "track_changes";

const BY_NAME: { pattern: RegExp; color: string; icon: IconName; image?: string }[] = [
  { pattern: /viag|férias|ferias|passagem|intercâmbio|intercambio/i, color: "#946500", icon: "airplane-takeoff-fill", image: "/images/meta-viagem.webp" },
  { pattern: /notebook|laptop|computador|macbook|\bpc\b/i, color: "#3563cc", icon: "laptop-fill", image: "/images/meta-notebook.webp" },
  { pattern: /reserva|emerg|cofre|poupan|economi/i, color: "#0c8653", icon: "coins-fill", image: "/images/meta-cofre.webp" },
  { pattern: /bicicleta|\bbike\b/i, color: "#0c8653", icon: "bicycle-fill" },
  { pattern: /fotogra|câmera|camera/i, color: "#6a45cf", icon: "camera-fill" },
];

export interface GoalVisual {
  icon: IconName;
  color: string;
  /** Objeto 3D da cabine, quando o nome da meta combina com um deles. */
  image?: string;
}

export function goalVisual(goal: { name: string; icon?: string | null; color?: string | null }): GoalVisual {
  const byName = BY_NAME.find(({ pattern }) => pattern.test(goal.name));
  const chosen = GOAL_ICONS.find((option) => option.value === goal.icon);
  const icon = (chosen && chosen.value !== LEGACY_ICON ? chosen.icon : byName?.icon) ?? "target-fill";
  const color = isHex(goal.color) && goal.color !== LEGACY_COLOR ? underWhiteText(goal.color, 4.5) : byName?.color ?? "#0c8653";
  return { icon, color, image: byName?.image };
}

export const progressOf = (current: number, target: number): number => (target > 0 ? Math.min(1, Math.max(0, current / target)) : 0);

/** Arredonda, mas só mostra 100% quando a meta realmente chegou lá. */
export const asPercentage = (value: number): string => `${value >= 100 ? 100 : Math.min(99, Math.round(value))}%`;

export const fullDate = (date: Date): string => new Intl.DateTimeFormat("pt-BR").format(date);

/** Meses que ainda dão para guardar, contando do mês atual até o do prazo. */
export function monthsUntil(due: Date, today = new Date()): number {
  return (due.getFullYear() - today.getFullYear()) * 12 + due.getMonth() - today.getMonth();
}

export const isPast = (due: Date, today = new Date()): boolean => due < new Date(today.getFullYear(), today.getMonth(), today.getDate());

/** Quanto guardar por mês. Sem prazo, com prazo vencido ou meta batida, não há conta a fazer. */
export function perMonth(current: number, target: number, due: Date | null, today = new Date()): number | null {
  const left = target - current;
  if (!due || left <= 0 || isPast(due, today)) return null;
  return left / Math.max(1, monthsUntil(due, today));
}

export const dueDateOf = (goal: Pick<Goal, "dueDate">): Date | null => (goal.dueDate ? parseDay(goal.dueDate) : null);
export const savedIn = (goals: Goal[]): number => goals.reduce((sum, goal) => sum + toNumber(goal.currentAmount), 0);

export interface Floor {
  label: string;
  amount: number;
  /** Altura no poço, de 0 a 1. */
  level: number;
}

/** Os andares entre hoje e o prazo. Se forem muitos, mostra só os que cabem sem encostar um no outro. */
export function floorsUntil(current: number, target: number, due: Date | null, today = new Date(), minimumGap = 0.09): Floor[] {
  const start = progressOf(current, target);
  const months = due && !isPast(due, today) ? monthsUntil(due, today) : 0;
  if (target <= 0 || start >= 1 || months < 2) return [];

  const fits = Math.max(1, Math.floor((1 - start) / minimumGap));
  const step = Math.ceil(months / fits);
  const floors: Floor[] = [];
  for (let month = step; month < months && months - month >= step / 2; month += step) {
    const date = new Date(today.getFullYear(), today.getMonth() + month, 1);
    const share = month / months;
    floors.push({ label: new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(date).slice(0, 3), amount: current + (target - current) * share, level: start + (1 - start) * share });
  }
  return floors.filter((floor) => floor.level - start >= minimumGap * 0.7 && 1 - floor.level >= minimumGap * 0.7);
}
