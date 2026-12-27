import { IconName } from "../components/icon/icons";
import { mix, underWhiteText } from "./color";

export interface CategoryVisual {
  icon: IconName;
  color: string;
  /** A cor para ícone e texto: a mesma no claro, mais clara no escuro. */
  ink: string;
  background: string;
}

/** No claro sai a própria cor. No escuro ela clareia, para aparecer sobre o painel. */
export const inkOf = (color: string): string => (color === "#07804c" ? "var(--atlas-primary)" : `color-mix(in srgb, ${color}, #ffffff calc(var(--atlas-dark) * 0.45))`);

const visual = (icon: IconName, color: string, background: string): CategoryVisual => ({
  icon,
  color,
  ink: inkOf(color),
  background: `color-mix(in srgb, ${background}, ${mix(color, "#131d18", 0.24)} var(--atlas-dark))`,
});

const RULES: [RegExp, CategoryVisual][] = [
  [/moradia|casa|aluguel|condominio|essencia|home|house|apartment/, visual("house-line-fill", "#3b6fe0", "#e9effc")],
  [/restaurant|refeic|alimenta|lanche|dining|utensils|fastfood|local_cafe/, visual("fork-knife-fill", "#a67a00", "#faf2d6")],
  [/mercado|shopping_cart|grocery/, visual("shopping-cart-fill", "#d9780b", "#fdf0e0")],
  [/compra|roupa|vestuario|shopping_bag|checkroom/, visual("shopping-bag-fill", "#8453e8", "#f1ebfd")],
  [/transporte|carro|combustivel|uber|directions_car|local_gas|commute/, visual("car-fill", "#0b8e9b", "#e0f4f6")],
  [/saude|farmacia|academia|medic|health|favorite|fitness/, visual("heartbeat-fill", "#d34a8c", "#fce9f2")],
  [/educa|curso|escola|faculdade|livro|school|menu_book/, visual("graduation-cap-fill", "#7a5c46", "#f3ece7")],
  [/salario|renda|freela|trabalho|work|payments|trending_up/, visual("briefcase-fill", "#07804c", "#e3f6eb")],
  [/assinatura|streaming|subscriptions|event_repeat/, visual("repeat-fill", "#4c5b54", "#f1f4f3")],
  [/viagem|ferias|flight|travel/, visual("airplane-tilt-fill", "#0b8e9b", "#e0f4f6")],
  [/lazer|cinema|ingresso/, visual("ticket-fill", "#8453e8", "#f1ebfd")],
  [/jogo|game|esports|movie/, visual("game-controller-fill", "#8453e8", "#f1ebfd")],
  [/pet|animal|animais|cachorro|gato/, visual("paw-print-fill", "#7a5c46", "#f3ece7")],
  [/presente|gift|redeem/, visual("gift-fill", "#d34a8c", "#fce9f2")],
  [/imposto|taxa|tributo/, visual("receipt-fill", "#4c5b54", "#f1f4f3")],
  [/investimento|monitoring/, visual("chart-line-up-fill", "#4c5b54", "#f1f4f3")],
];

const TRANSFER = visual("arrows-left-right-fill", "#4c5b54", "#f1f4f3");
const INCOME = visual("briefcase-fill", "#07804c", "#e3f6eb");

const normalize = (value: string): string =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Ícones do carimbo: o valor salvo na API (nomes antigos, mantidos) e o desenho atual. */
export const CATEGORY_ICONS: { value: string; icon: IconName; label: string }[] = [
  { value: "category", icon: "squares-four-fill", label: "Geral" },
  { value: "shopping_cart", icon: "shopping-cart-fill", label: "Compras" },
  { value: "restaurant", icon: "fork-knife-fill", label: "Restaurante" },
  { value: "directions_car", icon: "car-fill", label: "Transporte" },
  { value: "home", icon: "house-line-fill", label: "Casa" },
  { value: "medical_services", icon: "first-aid-kit-fill", label: "Saúde" },
  { value: "fitness_center", icon: "barbell-fill", label: "Academia" },
  { value: "school", icon: "graduation-cap-fill", label: "Estudos" },
  { value: "payments", icon: "money-fill", label: "Pagamentos" },
  { value: "redeem", icon: "gift-fill", label: "Presentes" },
  { value: "flight", icon: "airplane-fill", label: "Viagem" },
  { value: "savings", icon: "coins-fill", label: "Reserva" },
];

export const DEFAULT_CATEGORY_ICON = "category";
export const DEFAULT_CATEGORY_COLOR = "#22C55E";

export const iconOf = (value: string): IconName =>
  CATEGORY_ICONS.find((option) => option.value === value)?.icon ?? "squares-four-fill";

/** Desenhos que só existem no visual automático, com o carimbo mais próximo. */
const NEAREST_ICON: Partial<Record<IconName, string>> = {
  "heartbeat-fill": "medical_services",
  "shopping-bag-fill": "shopping_cart",
  "briefcase-fill": "payments",
  "airplane-tilt-fill": "flight",
};

/** Ao editar, o carimbo começa com o visual que a pessoa já vê nas telas. */
export const stampChoice = (current: CategoryVisual): { icon: string; color: string } => ({
  icon: CATEGORY_ICONS.find((option) => option.icon === current.icon)?.value ?? NEAREST_ICON[current.icon] ?? DEFAULT_CATEGORY_ICON,
  color: current.color,
});

/**
 * O formulário antigo gravava "#22C55E" mesmo quando ninguém escolhia cor.
 * O novo grava sempre em minúsculas, e assim dá para saber o que foi escolha de verdade.
 */
export const markAsChosen = (color: string): string => color.toLowerCase();

/** A escolha feita no carimbo vale em todas as telas; sem escolha, o nome da categoria define o visual. */
export function getCategoryVisual(
  category: { name?: string | null; icon?: string | null; color?: string | null } | null | undefined,
  type?: string,
): CategoryVisual {
  const color = /^#[0-9a-f]{6}$/i.test(category?.color ?? "") ? category!.color! : null;
  const isKnownIcon = CATEGORY_ICONS.some((option) => option.value === category?.icon);
  const isUntouched = category?.icon === DEFAULT_CATEGORY_ICON && color === DEFAULT_CATEGORY_COLOR;

  if (color && isKnownIcon && !isUntouched) return visual(iconOf(category!.icon!), color, `${color}1f`);

  const byName = RULES.find(([pattern]) => pattern.test(normalize(category?.name ?? "")));
  const byIcon = RULES.find(([pattern]) => pattern.test(normalize(category?.icon ?? "")));
  const match = byName ?? byIcon;

  if (match) return match[1];
  if (type === "TRANSFER") return TRANSFER;
  if (type === "INCOME") return INCOME;
  return visual("tag-fill", color ?? "#4c5b54", `${color ?? "#4c5b54"}1f`);
}

/** Versão cheia das cores automáticas, para selos e pastas com texto branco em cima. */
const SOLID: Record<string, string> = {
  "#3b6fe0": "#3563cc",
  "#a67a00": "#856200",
  "#d9780b": "#b45f06",
  "#8453e8": "#7440d6",
  "#0b8e9b": "#0b7681",
  "#d34a8c": "#b83674",
};

export const solidColor = (visual: Pick<CategoryVisual, "color">): string => SOLID[visual.color] ?? underWhiteText(visual.color, 4.5);

/** As pastas alternam dois tons da mesma cor, para uma não se confundir com a outra. */
export const folderColor = (solid: string, index: number): string => {
  const light = mix(solid, "#ffffff", 0.93);
  return index % 2 ? mix(light, "#000000", 0.86) : light;
};
