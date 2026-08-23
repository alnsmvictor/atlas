import { CommonModule } from "@angular/common";
import { Component, computed, inject, signal } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";

type InvestmentPeriod = "1M" | "3M" | "6M" | "1A" | "ALL";
type InvestmentCategory = "ALL" | "FIXED_INCOME" | "STOCK" | "FUND" | "FII" | "CRYPTO" | "TREASURY" | "OTHER";
type InvestmentSort = "VALUE_DESC" | "RETURN_DESC" | "RETURN_ASC" | "NAME_ASC";

interface Investment {
  id: string;
  icon: string;
  color: string;
  name: string;
  institution: string;
  category: Exclude<InvestmentCategory, "ALL">;
  categoryLabel: string;
  investedAmount: number;
  currentAmount: number;
  indexer?: string;
  quantity?: string;
  averagePrice?: number;
  firstContributionDate: string;
  maturityDate?: string;
  liquidity?: string;
  nextContribution?: {
    amount: number;
    date: string;
  };
  history: Array<{
    date: string;
    type: "Aporte" | "Rendimento";
    amount: number;
  }>;
}

interface EvolutionPoint {
  month: string;
  invested: number;
  current: number;
}

interface Allocation {
  label: string;
  value: number;
  color: string;
}

@Component({
  selector: "app-investments-page",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./investments.page.html",
  styleUrl: "./investments.page.scss",
})
export class InvestmentsPage {
  private readonly formBuilder = inject(FormBuilder);

  readonly selectedPeriod = signal<InvestmentPeriod>("6M");
  readonly selectedCategory = signal<InvestmentCategory>("ALL");
  readonly selectedSort = signal<InvestmentSort>("VALUE_DESC");
  readonly selectedInvestment = signal<Investment | null>(null);
  readonly isInvestmentModalOpen = signal(false);

  readonly periods: Array<{ value: InvestmentPeriod; label: string }> = [
    { value: "1M", label: "1M" },
    { value: "3M", label: "3M" },
    { value: "6M", label: "6M" },
    { value: "1A", label: "1A" },
    { value: "ALL", label: "Tudo" },
  ];

  readonly categories: Array<{ value: InvestmentCategory; label: string }> = [
    { value: "ALL", label: "Todos" },
    { value: "FIXED_INCOME", label: "Renda fixa" },
    { value: "STOCK", label: "Acoes" },
    { value: "FUND", label: "Fundos" },
    { value: "FII", label: "FIIs" },
    { value: "CRYPTO", label: "Cripto" },
    { value: "OTHER", label: "Outros" },
  ];

  readonly sortOptions: Array<{ value: InvestmentSort; label: string }> = [
    { value: "VALUE_DESC", label: "Maior valor" },
    { value: "RETURN_DESC", label: "Maior rentabilidade" },
    { value: "RETURN_ASC", label: "Menor rentabilidade" },
    { value: "NAME_ASC", label: "Nome" },
  ];

  readonly typeOptions = [
    "Renda fixa",
    "Acao",
    "FII",
    "Fundo",
    "Cripto",
    "Tesouro",
    "Outros",
  ];

  readonly indexerOptions = ["Nenhum", "CDI", "SELIC", "IPCA", "Prefixado"];
  readonly colorOptions = ["#22C55E", "#006E2F", "#3B82F6", "#8B5CF6", "#F59E0B", "#0F172A"];
  readonly iconOptions = ["monitoring", "savings", "show_chart", "apartment", "currency_bitcoin", "account_balance"];

  readonly investments = signal<Investment[]>([
    {
      id: "cdb-nubank",
      icon: "savings",
      color: "#22C55E",
      name: "CDB Nubank",
      institution: "Nubank",
      category: "FIXED_INCOME",
      categoryLabel: "Renda fixa",
      investedAmount: 10000,
      currentAmount: 10842,
      indexer: "120% CDI",
      firstContributionDate: "2026-02-12",
      maturityDate: "2028-02-12",
      liquidity: "D+1",
      nextContribution: { amount: 1000, date: "2026-09-05" },
      history: [
        { date: "2026-06-12", type: "Aporte", amount: 1000 },
        { date: "2026-05-05", type: "Rendimento", amount: 42.8 },
        { date: "2026-05-02", type: "Aporte", amount: 500 },
      ],
    },
    {
      id: "tesouro-selic",
      icon: "account_balance",
      color: "#006E2F",
      name: "Tesouro Selic 2029",
      institution: "Tesouro Direto",
      category: "TREASURY",
      categoryLabel: "Tesouro",
      investedAmount: 5000,
      currentAmount: 5360,
      indexer: "SELIC",
      firstContributionDate: "2026-01-08",
      maturityDate: "2029-03-01",
      liquidity: "D+1",
      nextContribution: { amount: 500, date: "2026-09-10" },
      history: [
        { date: "2026-06-01", type: "Rendimento", amount: 38.2 },
        { date: "2026-04-10", type: "Aporte", amount: 750 },
      ],
    },
    {
      id: "petr4",
      icon: "show_chart",
      color: "#3B82F6",
      name: "PETR4",
      institution: "XP Investimentos",
      category: "STOCK",
      categoryLabel: "Acoes",
      investedAmount: 812.5,
      currentAmount: 890,
      quantity: "25 acoes",
      averagePrice: 32.5,
      firstContributionDate: "2026-03-18",
      liquidity: "D+2",
      history: [
        { date: "2026-06-12", type: "Rendimento", amount: 18.4 },
        { date: "2026-03-18", type: "Aporte", amount: 812.5 },
      ],
    },
    {
      id: "fii-hglg11",
      icon: "apartment",
      color: "#8B5CF6",
      name: "HGLG11",
      institution: "BTG Pactual",
      category: "FII",
      categoryLabel: "FIIs",
      investedAmount: 6200,
      currentAmount: 6710,
      indexer: "Dividendos",
      firstContributionDate: "2025-11-22",
      liquidity: "D+2",
      history: [
        { date: "2026-06-14", type: "Rendimento", amount: 56.1 },
        { date: "2026-02-12", type: "Aporte", amount: 1200 },
      ],
    },
    {
      id: "btc",
      icon: "currency_bitcoin",
      color: "#F59E0B",
      name: "Bitcoin",
      institution: "Mercado Bitcoin",
      category: "CRYPTO",
      categoryLabel: "Cripto",
      investedAmount: 4000,
      currentAmount: 4768,
      firstContributionDate: "2026-04-04",
      liquidity: "Imediata",
      history: [
        { date: "2026-06-20", type: "Rendimento", amount: 108.8 },
        { date: "2026-04-04", type: "Aporte", amount: 4000 },
      ],
    },
    {
      id: "fundo-global",
      icon: "public",
      color: "#0F172A",
      name: "Fundo Global Tech",
      institution: "Itau",
      category: "FUND",
      categoryLabel: "Fundos",
      investedAmount: 15987.5,
      currentAmount: 20180,
      indexer: "Dolar",
      firstContributionDate: "2025-08-15",
      liquidity: "D+30",
      history: [
        { date: "2026-07-01", type: "Rendimento", amount: 320 },
        { date: "2026-01-15", type: "Aporte", amount: 2500 },
      ],
    },
  ]);

  readonly evolution = signal<EvolutionPoint[]>([
    { month: "Jan", invested: 24000, current: 24780 },
    { month: "Fev", invested: 28500, current: 29890 },
    { month: "Mar", invested: 32000, current: 33840 },
    { month: "Abr", invested: 36000, current: 38620 },
    { month: "Mai", invested: 39500, current: 43100 },
    { month: "Jun", invested: 42000, current: 48750 },
  ]);

  readonly investmentForm = this.formBuilder.nonNullable.group({
    name: ["", [Validators.required, Validators.minLength(2)]],
    type: ["Renda fixa", [Validators.required]],
    institution: ["", [Validators.required]],
    investedAmount: [0, [Validators.required, Validators.min(0.01)]],
    currentAmount: [0, [Validators.required, Validators.min(0)]],
    investmentDate: ["", [Validators.required]],
    indexer: ["Nenhum"],
    indexerPercent: [100, [Validators.min(0)]],
    maturityDate: [""],
    liquidity: [""],
    notes: [""],
    color: ["#22C55E"],
    icon: ["monitoring"],
  });

  readonly totalInvested = computed(() =>
    this.investments().reduce((total, investment) => total + investment.investedAmount, 0)
  );

  readonly currentEquity = computed(() =>
    this.investments().reduce((total, investment) => total + investment.currentAmount, 0)
  );

  readonly accumulatedReturn = computed(() => this.currentEquity() - this.totalInvested());

  readonly profitability = computed(() => {
    const total = this.totalInvested();
    return total > 0 ? (this.accumulatedReturn() / total) * 100 : 0;
  });

  readonly allocation = computed<Allocation[]>(() => {
    const colors: Record<Exclude<InvestmentCategory, "ALL">, string> = {
      FIXED_INCOME: "#22C55E",
      STOCK: "#3B82F6",
      FUND: "#8B5CF6",
      FII: "#14B8A6",
      CRYPTO: "#F59E0B",
      TREASURY: "#006E2F",
      OTHER: "#64748B",
    };
    const total = this.currentEquity();
    const groups = new Map<string, { label: string; amount: number; color: string }>();

    this.investments().forEach((investment) => {
      const current = groups.get(investment.category) ?? {
        label: investment.categoryLabel,
        amount: 0,
        color: colors[investment.category],
      };
      current.amount += investment.currentAmount;
      groups.set(investment.category, current);
    });

    return Array.from(groups.values())
      .map((item) => ({
        label: item.label,
        value: total > 0 ? Math.round((item.amount / total) * 100) : 0,
        color: item.color,
      }))
      .sort((first, second) => second.value - first.value);
  });

  readonly filteredInvestments = computed(() => {
    const category = this.selectedCategory();
    const investments = category === "ALL"
      ? [...this.investments()]
      : this.investments().filter((investment) => investment.category === category);

    return investments.sort((first, second) => {
      switch (this.selectedSort()) {
        case "RETURN_DESC":
          return this.getProfitability(second) - this.getProfitability(first);
        case "RETURN_ASC":
          return this.getProfitability(first) - this.getProfitability(second);
        case "NAME_ASC":
          return first.name.localeCompare(second.name);
        case "VALUE_DESC":
          return second.currentAmount - first.currentAmount;
      }
    });
  });

  readonly nextContributions = computed(() =>
    this.investments()
      .filter((investment) => investment.nextContribution)
      .slice(0, 3)
  );

  setPeriod(period: InvestmentPeriod): void {
    this.selectedPeriod.set(period);
  }

  setCategory(category: InvestmentCategory): void {
    this.selectedCategory.set(category);
  }

  openInvestmentModal(): void {
    this.isInvestmentModalOpen.set(true);
  }

  closeInvestmentModal(): void {
    this.isInvestmentModalOpen.set(false);
    this.investmentForm.reset({
      name: "",
      type: "Renda fixa",
      institution: "",
      investedAmount: 0,
      currentAmount: 0,
      investmentDate: "",
      indexer: "Nenhum",
      indexerPercent: 100,
      maturityDate: "",
      liquidity: "",
      notes: "",
      color: "#22C55E",
      icon: "monitoring",
    });
  }

  openInvestmentDetails(investment: Investment): void {
    this.selectedInvestment.set(investment);
  }

  closeInvestmentDetails(): void {
    this.selectedInvestment.set(null);
  }

  selectColor(color: string): void {
    this.investmentForm.controls.color.setValue(color);
  }

  selectIcon(icon: string): void {
    this.investmentForm.controls.icon.setValue(icon);
  }

  hasFieldError(field: keyof typeof this.investmentForm.controls, error: string): boolean {
    const control = this.investmentForm.controls[field];
    return control.hasError(error) && (control.dirty || control.touched);
  }

  formatCurrency(value: number): string {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  }

  formatPercent(value: number): string {
    const sign = value > 0 ? "+" : "";
    return `${sign}${new Intl.NumberFormat("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)}%`;
  }

  formatDate(date: string | undefined): string {
    if (!date) {
      return "--";
    }

    const [year, month, day] = date.split("-").map(Number);
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(year, month - 1, day));
  }

  getReturn(investment: Investment): number {
    return investment.currentAmount - investment.investedAmount;
  }

  getProfitability(investment: Investment): number {
    return investment.investedAmount > 0 ? (this.getReturn(investment) / investment.investedAmount) * 100 : 0;
  }

  getPointX(index: number): number {
    const points = this.evolution().length;
    return points <= 1 ? 0 : (index / (points - 1)) * 100;
  }

  getPointY(value: number): number {
    const values = this.evolution().flatMap((point) => [point.invested, point.current]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    return max === min ? 50 : 88 - ((value - min) / (max - min)) * 70;
  }

  getEvolutionPath(key: "invested" | "current"): string {
    return this.evolution()
      .map((point, index) => `${index === 0 ? "M" : "L"} ${this.getPointX(index)} ${this.getPointY(point[key])}`)
      .join(" ");
  }

  getAllocationGradient(): string {
    let cursor = 0;
    const parts = this.allocation().map((item) => {
      const start = cursor;
      cursor += item.value;
      return `${item.color} ${start}% ${cursor}%`;
    });

    return `conic-gradient(${parts.join(", ")})`;
  }
}
