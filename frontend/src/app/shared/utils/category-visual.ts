import { IconName } from "../components/icon/icons";

export interface CategoryVisual {
  icon: IconName;
  color: string;
  background: string;
}

const visual = (icon: IconName, color: string, background: string): CategoryVisual => ({ icon, color, background });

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
  [/lazer|jogo|game|esports|movie/, visual("game-controller-fill", "#8453e8", "#f1ebfd")],
  [/pet|cachorro|gato/, visual("paw-print-fill", "#7a5c46", "#f3ece7")],
  [/presente|gift|redeem/, visual("gift-fill", "#d34a8c", "#fce9f2")],
  [/investimento|monitoring/, visual("chart-line-up-fill", "#4c5b54", "#f1f4f3")],
];

const TRANSFER = visual("arrows-left-right-fill", "#4c5b54", "#f1f4f3");
const INCOME = visual("briefcase-fill", "#07804c", "#e3f6eb");

const normalize = (value: string): string =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** O nome da categoria decide primeiro; o ícone salvo só desempata quando o nome não diz nada. */
export function getCategoryVisual(
  category: { name?: string | null; icon?: string | null; color?: string | null } | null | undefined,
  type?: string,
): CategoryVisual {
  const byName = RULES.find(([pattern]) => pattern.test(normalize(category?.name ?? "")));
  const byIcon = RULES.find(([pattern]) => pattern.test(normalize(category?.icon ?? "")));
  const match = byName ?? byIcon;

  if (match) return match[1];
  if (type === "TRANSFER") return TRANSFER;
  if (type === "INCOME") return INCOME;

  const color = /^#[0-9a-f]{6}$/i.test(category?.color ?? "") ? category!.color! : "#4c5b54";
  return visual("tag-fill", color, `${color}1f`);
}
