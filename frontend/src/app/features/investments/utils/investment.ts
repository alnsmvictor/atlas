import { Investment, InvestmentContribution, InvestmentIndexType, InvestmentStatus, InvestmentType } from "../../../core/models/investment.model";
import { IconName } from "../../../shared/components/icon/icons";
import { isHex } from "../../../shared/utils/color";
import { money, parseDay, toNumber } from "../../../shared/utils/finance";

export const INVESTMENT_TYPES: { value: InvestmentType; label: string; icon: IconName; iconValue: string; color: string }[] = [
  { value: "FIXED_INCOME", label: "Renda fixa", icon: "coins-fill", iconValue: "savings", color: "#2f62d0" },
  { value: "STOCK", label: "Ações", icon: "chart-bar-fill", iconValue: "show_chart", color: "#b45f06" },
  { value: "FII", label: "FIIs", icon: "buildings-fill", iconValue: "apartment", color: "#0b7681" },
  { value: "FUND", label: "Fundos", icon: "chart-line-up-fill", iconValue: "monitoring", color: "#7440d6" },
  { value: "CRYPTO", label: "Cripto", icon: "currency-btc-bold", iconValue: "currency_bitcoin", color: "#a67a00" },
  { value: "TREASURY", label: "Tesouro", icon: "bank-fill", iconValue: "account_balance", color: "#123d2c" },
  { value: "OTHER", label: "Outros", icon: "chart-line-up-fill", iconValue: "monitoring", color: "#4c5b54" },
];
export const INVESTMENT_INDEXES: { value: InvestmentIndexType; label: string }[] = [
  { value: "NONE", label: "Nenhum" },
  { value: "CDI", label: "CDI" },
  { value: "SELIC", label: "SELIC" },
  { value: "IPCA", label: "IPCA" },
  { value: "PREFIXED", label: "Prefixado" },
];
export const INVESTMENT_STATUSES: { value: InvestmentStatus; label: string }[] = [
  { value: "ACTIVE", label: "Ativo" },
  { value: "REDEEMED", label: "Resgatado" },
  { value: "CLOSED", label: "Encerrado" },
];
/** O valor salvo na API continua com os nomes antigos. */
export const INVESTMENT_ICONS: { value: string; icon: IconName; label: string }[] = [
  { value: "monitoring", icon: "chart-line-up-fill", label: "Gráfico" },
  { value: "savings", icon: "coins-fill", label: "Moedas" },
  { value: "show_chart", icon: "chart-bar-fill", label: "Barras" },
  { value: "apartment", icon: "buildings-fill", label: "Imóveis" },
  { value: "currency_bitcoin", icon: "currency-btc-bold", label: "Bitcoin" },
  { value: "account_balance", icon: "bank-fill", label: "Banco" },
];
export const INVESTMENT_COLORS = ["#22C55E", "#006E2F", "#3B82F6", "#8B5CF6", "#F59E0B", "#0F172A"];

/** O formulário antigo gravava esta dupla mesmo quando ninguém escolhia; o novo grava a cor em minúsculas. */
const LEGACY_COLOR = "#22C55E";
const LEGACY_ICON = "monitoring";

const typeOf = (type: InvestmentType) => INVESTMENT_TYPES.find((item) => item.value === type) ?? INVESTMENT_TYPES[INVESTMENT_TYPES.length - 1];
export const typeName = (type: InvestmentType): string => typeOf(type).label;
export const statusName = (status: InvestmentStatus): string => (INVESTMENT_STATUSES.find((item) => item.value === status)?.label ?? "").toLowerCase();

export function investmentVisual(investment: Pick<Investment, "type" | "color" | "icon">): { icon: IconName; iconValue: string; color: string } {
  const type = typeOf(investment.type);
  const isLegacy = !isHex(investment.color) || investment.color === LEGACY_COLOR;
  const chosen = INVESTMENT_ICONS.find((option) => option.value === investment.icon);
  const icon = chosen && !(isLegacy && chosen.value === LEGACY_ICON) ? chosen : { icon: type.icon, value: type.iconValue };
  return { icon: icon.icon, iconValue: icon.value, color: isLegacy ? type.color : investment.color! };
}

/** Valor do campo quando o dinheiro não passa por uma conta do Atlas. */
export const NO_ACCOUNT = "NONE";

const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 8 });
const percent = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const signedMoney = (value: number): string => (value === 0 ? money(0) : `${value < 0 ? "−" : "+"} ${money(Math.abs(value))}`);
export const signedPercent = (value: number): string => {
  const text = percent.format(Math.abs(value));
  return `${text === "0,00" ? "" : value < 0 ? "−" : "+"}${text}%`;
};
export const plainPercent = (value: number): string => `${percent.format(Math.abs(value))}%`;
export const fullDay = (date: string): string => new Intl.DateTimeFormat("pt-BR").format(parseDay(date));

export function indexName(investment: Pick<Investment, "indexType" | "indexPercent">): string {
  const rate = investment.indexPercent === null ? "" : `${number.format(toNumber(investment.indexPercent))}%`;
  if (investment.indexType === "NONE") return "Nenhum";
  if (investment.indexType === "PREFIXED") return rate ? `${rate} ao ano` : "Prefixado";
  if (!rate) return investment.indexType;
  return investment.indexType === "IPCA" ? `IPCA + ${rate}` : `${rate} ${investment.indexType}`;
}

/** "Renda fixa, XP, 102% CDI" ou "Ações, XP, 100 ações". */
export function summaryOf(investment: Investment): string {
  const quantity = toNumber(investment.quantity);
  const extra =
    investment.indexType !== "NONE" ? indexName(investment) : quantity > 0 && investment.type !== "CRYPTO" ? `${number.format(quantity)} ${investment.type === "STOCK" ? (quantity === 1 ? "ação" : "ações") : "un."}` : "";
  return [typeName(investment.type), investment.institution, extra, investment.status !== "ACTIVE" && statusName(investment.status)].filter(Boolean).join(", ");
}

// ---------- A fatia de tronco ----------
/** A área da fatia acompanha o valor: por isso toda medida passa pela raiz. */
export const share = (part: number, whole: number): number => (whole > 0 ? Math.sqrt(Math.max(0, part) / whole) : 0);

export interface Ring {
  key: string;
  label: string;
  amount: number;
  color: string;
}
const WOOD = ["#f5e0bd", "#ebcb9a", "#ddb27a"];

const byDate = (first: InvestmentContribution, second: InvestmentContribution): number =>
  first.referenceDate.slice(0, 10).localeCompare(second.referenceDate.slice(0, 10)) || first.createdAt.localeCompare(second.createdAt);

export function historyLabel(entry: InvestmentContribution, isFirst: boolean): string {
  const day = fullDay(entry.referenceDate);
  if (entry.type === "WITHDRAWAL") return `Resgate de ${day}`;
  if (entry.type === "YIELD") return `Rendimento de ${day}`;
  return isFirst ? `Aporte inicial, ${day}` : `Aporte de ${day}`;
}

/** Do miolo para fora. Com mais de três aportes, os mais antigos viram um miolo só. */
export function ringsOf(investment: Investment, history: InvestmentContribution[]): Ring[] {
  const entries = history.filter((entry) => entry.type === "CONTRIBUTION" && toNumber(entry.amount) > 0).sort(byDate);
  if (!entries.length) {
    const amount = toNumber(investment.investedAmount);
    return amount > 0 ? [{ key: "invested", label: `Investido em ${fullDay(investment.investmentDate)}`, amount, color: WOOD[0] }] : [];
  }
  const rings = entries.map((entry, index) => ({ key: entry.id, label: historyLabel(entry, index === 0), amount: toNumber(entry.amount) }));
  const older = rings.splice(0, Math.max(1, rings.length - 2));
  const core = older.length === 1 ? older[0] : { key: "older", label: `${older.length} primeiros aportes`, amount: older.reduce((sum, ring) => sum + ring.amount, 0) };
  return [core, ...rings].map((ring, index) => ({ ...ring, color: WOOD[index] }));
}

export interface Circle {
  key: string;
  radius: number;
  color: string;
  isWood: boolean;
}

/** Círculos de fora para dentro: rendimento e aportes, sem a casca. */
export function trunk(current: number, invested: number, rings: Ring[], radius: number): Circle[] {
  const wood = radius * Math.min(1, share(invested, Math.max(current, 0.01)));
  const total = rings.reduce((sum, ring) => sum + ring.amount, 0);
  let sum = 0;
  const circles = rings.map((ring) => ({ key: ring.key, radius: wood * share((sum += ring.amount), total), color: ring.color, isWood: true })).reverse();
  return current > invested ? [{ key: "yield", radius, color: "#3fd08e", isWood: false }, ...circles] : circles;
}

// ---------- Carteira ----------
export interface PackPlan {
  scale: number;
  max: number;
  min: number;
  box: { left: number; top: number; right: number; bottom: number };
  slots: [number, number][];
}
export interface Disc {
  x: number;
  y: number;
  size: number;
  /** Diâmetro que teria se não tivesse perdido; 0 quando rendeu. */
  before: number;
}
export const WIDE_PLAN: PackPlan = {
  scale: 3.2,
  max: 339.4,
  min: 54,
  box: { left: 34, top: 136, right: 1110, bottom: 574 },
  slots: [[212, 351], [546, 371], [810, 258], [856, 468], [1022, 350], [1010, 204], [690, 510], [380, 190], [690, 180], [1040, 500], [390, 540], [930, 160]],
};
export const NARROW_PLAN: PackPlan = {
  scale: 1.9,
  max: 201.5,
  min: 46,
  box: { left: 8, top: 194, right: 350, bottom: 640 },
  slots: [[113, 298], [250, 448], [80, 470], [154, 576], [273, 254], [58, 574], [230, 600], [320, 340], [30, 390], [320, 560], [320, 610], [190, 210]],
};
const REFERENCE_TOTAL = 32500;
const GAP = 6;

/** Encaixa as fatias sem encostar: cada uma parte do seu lugar e empurra as vizinhas; se não couber, todas encolhem. */
export function pack(items: { current: number; invested: number }[], plan: PackPlan): Disc[] {
  if (!items.length) return [];
  const total = items.reduce((sum, item) => sum + item.current, 0) || 1;
  const biggest = Math.max(...items.map((item) => item.current), 1);
  const start = Math.min(plan.scale * Math.sqrt(REFERENCE_TOTAL / total), plan.max / Math.sqrt(biggest));
  let discs: Disc[] = [];

  for (let attempt = 0; attempt < 60; attempt++) {
    const scale = start * 0.95 ** attempt;
    discs = items.map(({ current, invested }, index) => {
      const size = Math.max(plan.min, scale * Math.sqrt(current));
      const [x, y] = plan.slots[index % plan.slots.length];
      return { x, y, size, before: invested > current ? Math.min(size * 1.6, Math.max(size + 8, scale * Math.sqrt(invested) + 6)) : 0 };
    });
    if (settle(discs, plan)) break;
  }

  if (discs.length < 6) {
    const edges = discs.map((disc) => [disc.x - radiusOf(disc), disc.x + radiusOf(disc)]);
    const shift = (plan.box.left + plan.box.right - Math.min(...edges.map(([left]) => left)) - Math.max(...edges.map(([, right]) => right))) / 2;
    for (const disc of discs) disc.x += shift;
  }
  return discs;
}

export const radiusOf = (disc: Disc): number => Math.max(disc.size, disc.before) / 2;

function settle(discs: Disc[], { box }: PackPlan): boolean {
  for (let round = 0; round < 500; round++) {
    let worst = 0;
    for (const disc of discs) {
      const radius = radiusOf(disc);
      if (radius * 2 > box.right - box.left || radius * 2 > box.bottom - box.top) return false;
      disc.x = Math.min(box.right - radius, Math.max(box.left + radius, disc.x));
      disc.y = Math.min(box.bottom - radius, Math.max(box.top + radius, disc.y));
    }
    for (let i = 0; i < discs.length; i++) {
      for (let j = i + 1; j < discs.length; j++) {
        const [a, b] = [discs[i], discs[j]];
        const dx = b.x - a.x || 0.01;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy) || 0.01;
        const overlap = radiusOf(a) + radiusOf(b) + GAP - distance;
        if (overlap <= 0.05) continue;
        worst = Math.max(worst, overlap);
        const push = overlap / 2 / distance;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
    if (worst === 0) return true;
  }
  return false;
}

// ---------- Paquímetro ----------
/** Diâmetro, em px, de uma fatia de R$ 1. Encolhe quando o valor não cabe entre as garras. */
export const caliperScale = (biggest: number): number => 380 / Math.sqrt(Math.max(4320, biggest));

export interface Tick {
  at: number;
  label: string;
  isBig: boolean;
}
const short = (value: number): string => {
  const [size, name] = value >= 1e9 ? [1e9, "bi"] : value >= 1e6 ? [1e6, "mi"] : value >= 1000 ? [1000, "mil"] : [1, ""];
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(value / size)} ${name}`.trim();
};

/** Marcas da régua. O espaço diminui para a direita porque a medida é a raiz do valor. */
export function caliperTicks(scale: number, length = 570): Tick[] {
  const top = (length / scale) ** 2;
  const power = 10 ** Math.floor(Math.log10(top / 5));
  const unit = [1, 2, 5, 10].map((step) => step * power).find((step) => top / step < 12)!;
  const ticks: Tick[] = [{ at: 0, label: "0", isBig: true }];
  let lastLabel = 0;
  for (const step of [0.5, 0.75]) ticks.push({ at: scale * Math.sqrt(step * unit), label: "", isBig: false });
  for (let half = 2; half * unit * 0.5 <= top; half++) {
    const value = half * unit * 0.5;
    const at = scale * Math.sqrt(value);
    const isBig = half % 2 === 0;
    const fits = isBig && at - lastLabel >= 48 && length - at > 24;
    if (fits) lastLabel = at;
    ticks.push({ at, label: fits ? short(value) : "", isBig });
  }
  return ticks;
}
