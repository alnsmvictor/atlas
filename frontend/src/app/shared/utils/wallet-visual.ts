import { Account, AccountType } from "../../core/models/account.model";
import { Card, CardBrand } from "../../core/models/card.model";
import { IconName } from "../components/icon/icons";
import { isHex, mix, underWhiteText } from "./color";

export interface SurfaceVisual {
  icon: IconName;
  /** Cor cheia, para selos. */
  color: string;
  /** Tom claro da mesma cor, para barras e legendas sobre o verde. */
  light: string;
  gradient: string;
}

interface IconOption {
  value: string;
  icon: IconName;
  label: string;
}

export const ACCOUNT_TYPES: { value: AccountType; label: string; helper: string; icon: IconName; iconValue: string; color: string }[] = [
  { value: "CHECKING", label: "Corrente", helper: "Uso diário", icon: "bank-fill", iconValue: "account_balance", color: "#2f62d0" },
  { value: "SAVINGS", label: "Poupança", helper: "Reserva", icon: "lock-key-fill", iconValue: "savings", color: "#b85c00" },
  { value: "INVESTMENT", label: "Investimento", helper: "Carteira", icon: "chart-line-up-fill", iconValue: "monitoring", color: "#6a45cf" },
  { value: "CASH", label: "Dinheiro", helper: "Físico", icon: "money-fill", iconValue: "payments", color: "#0b7a4b" },
];

/** O valor salvo na API continua com os nomes antigos. */
export const ACCOUNT_ICONS: IconOption[] = [
  { value: "account_balance", icon: "bank-fill", label: "Banco" },
  { value: "savings", icon: "lock-key-fill", label: "Poupança" },
  { value: "monitoring", icon: "chart-line-up-fill", label: "Investimento" },
  { value: "payments", icon: "money-fill", label: "Dinheiro" },
  { value: "wallet", icon: "wallet-fill", label: "Carteira" },
];
export const ACCOUNT_COLORS = ["#22C55E", "#006E2F", "#117ACA", "#CC9900", "#7C3AED", "#BA1A1A"];

export const CARD_ICONS: IconOption[] = [
  { value: "credit_card", icon: "credit-card-fill", label: "Cartão" },
  { value: "contactless", icon: "contactless-bold", label: "Aproximação" },
  { value: "finance_chip", icon: "cpu-fill", label: "Chip" },
  { value: "shield", icon: "shield-fill", label: "Escudo" },
  { value: "payments", icon: "money-fill", label: "Dinheiro" },
  { value: "account_balance", icon: "bank-fill", label: "Banco" },
];
export const CARD_COLORS = ["#1E293B", "#22C55E", "#006E2F", "#3B82F6", "#8B5CF6", "#F59E0B"];
export const CARD_BRANDS: { value: CardBrand; label: string }[] = [
  { value: "VISA", label: "Visa" },
  { value: "MASTERCARD", label: "Mastercard" },
  { value: "ELO", label: "Elo" },
  { value: "AMEX", label: "Amex" },
  { value: "HIPERCARD", label: "Hipercard" },
  { value: "OTHER", label: "Outra" },
];

/** Os formulários antigos gravavam a cor padrão em maiúsculas; os novos, a escolhida em minúsculas. */
const LEGACY_ACCOUNT_COLOR = "#22C55E";
const LEGACY_CARD_COLOR = "#1E293B";

const accountType = (type: AccountType) => ACCOUNT_TYPES.find((item) => item.value === type) ?? ACCOUNT_TYPES[0];

export const accountTypeLabel = (type: AccountType): string => accountType(type).label;
export const brandLabel = (brand: CardBrand): string => CARD_BRANDS.find((item) => item.value === brand)?.label ?? "Outra";

export function accountVisual(account: Pick<Account, "type" | "color" | "icon">): SurfaceVisual {
  const type = accountType(account.type);
  const icon = ACCOUNT_ICONS.find((option) => option.value === account.icon)?.icon ?? type.icon;
  const color = isHex(account.color) && account.color !== LEGACY_ACCOUNT_COLOR ? underWhiteText(account.color) : type.color;

  return { icon, color, light: mix(color, "#ffffff", 0.48), gradient: `linear-gradient(180deg, ${color}, ${mix(color, "#000000", 0.7)})` };
}

export function cardVisual(card: Pick<Card, "color" | "icon">): SurfaceVisual {
  const icon = CARD_ICONS.find((option) => option.value === card.icon)?.icon ?? "credit-card-fill";

  if (!isHex(card.color) || card.color === LEGACY_CARD_COLOR) {
    return { icon, color: "#24513f", light: "#8fe3ba", gradient: "linear-gradient(115deg, #24513f 14.645%, #0b1712 85.355%)" };
  }
  const color = underWhiteText(card.color);
  return { icon, color, light: mix(color, "#ffffff", 0.48), gradient: `linear-gradient(115deg, ${color} 14.645%, ${mix(color, "#000000", 0.58)} 85.355%)` };
}
