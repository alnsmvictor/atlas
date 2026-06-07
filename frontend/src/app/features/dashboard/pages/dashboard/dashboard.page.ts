import { CommonModule } from "@angular/common";
import { Component, OnInit, signal } from "@angular/core";
import { finalize } from "rxjs";
import { DashboardSummary } from "../../../../core/models/dashboard.model";
import { DashboardService } from "../../../../core/services/dashboard.service";
import { WorkspaceService } from "../../../../core/services/workspace.service";

interface SummaryCard {
  icon: string;
  label: string;
  value: string;
  trend: string;
  tone: "primary" | "tertiary" | "error" | "secondary" | "neutral";
}

interface CategoryItem {
  label: string;
  value: string;
  tone: "primary" | "tertiary" | "secondary" | "surface";
}

interface FinancialEvent {
  icon: string;
  title: string;
  description: string;
  value: string;
  actionIcon: string;
  tone: "primary" | "tertiary" | "error" | "secondary";
}

@Component({
  selector: "app-dashboard-page",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./dashboard.page.html",
  styleUrl: "./dashboard.page.scss",
})
export class DashboardPage implements OnInit {
  readonly summaryCards = signal<SummaryCard[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal("");

  constructor(
    private readonly dashboardService: DashboardService,
    private readonly workspaceService: WorkspaceService
  ) {}

  readonly categories: CategoryItem[] = [
    { label: "Moradia", value: "R$ 3.360", tone: "primary" },
    { label: "Alimentacao", value: "R$ 2.520", tone: "tertiary" },
    { label: "Lazer", value: "R$ 1.680", tone: "secondary" },
    { label: "Outros", value: "R$ 840", tone: "surface" },
  ];

  readonly months = [
    { label: "Jan", income: 80, expense: 40, active: false },
    { label: "Fev", income: 85, expense: 45, active: false },
    { label: "Mar", income: 90, expense: 35, active: false },
    { label: "Abr", income: 100, expense: 55, active: true },
  ];

  readonly events: FinancialEvent[] = [
    { icon: "description", title: "Fatura Nubank", description: "Vence em 2 dias", value: "R$ 4.820,00", actionIcon: "payments", tone: "error" },
    { icon: "event_repeat", title: "Netflix & Spotify", description: "Assinatura Mensal", value: "R$ 89,90", actionIcon: "task_alt", tone: "primary" },
    { icon: "flag", title: "Meta: Viagem Japao", description: "Aporte programado", value: "R$ 1.500,00", actionIcon: "savings", tone: "tertiary" },
    { icon: "account_balance_wallet", title: "Parcela Imovel", description: "Divida de Longo Prazo", value: "R$ 2.450,00", actionIcon: "schedule", tone: "secondary" },
  ];

  ngOnInit(): void {
    const workspaceId = this.workspaceService.getWorkspace();

    if (workspaceId) {
      this.loadSummary();
      return;
    }

    this.workspaceService.getAll().subscribe({
      next: (workspaces) => {
        const firstWorkspace = workspaces[0];

        if (!firstWorkspace) {
          this.errorMessage.set("Nenhum workspace encontrado para carregar o dashboard.");
          return;
        }

        this.workspaceService.saveWorkspace(firstWorkspace.id);
        this.loadSummary();
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel carregar seu workspace.");
      },
    });
  }

  private loadSummary(): void {
    this.isLoading.set(true);
    this.errorMessage.set("");

    this.dashboardService.getSummary().pipe(
      finalize(() => {
        this.isLoading.set(false);
      })
    ).subscribe({
      next: (summary) => {
        console.log("summary recebido:", summary);

        this.summaryCards.set(this.buildSummaryCards(summary));

        console.log("cards montados:", this.summaryCards());
      },
      error: (error) => {
        console.error("erro dashboard:", error);
        this.errorMessage.set("Nao foi possivel carregar o resumo financeiro.");
      },
    });
  }

  private buildSummaryCards(summary: DashboardSummary): SummaryCard[] {
    return [
      { icon: "account_balance", label: "Patrimonio Liquido", value: this.formatCurrency(summary.balance), trend: "Atual", tone: "primary" },
      { icon: "wallet", label: "Saldo Disponivel", value: this.formatCurrency(summary.balance), trend: `${summary.accounts ?? 0} contas`, tone: "tertiary" },
      { icon: "trending_up", label: "Renda Mensal", value: this.formatCurrency(summary.income), trend: "Receitas", tone: "primary" },
      { icon: "trending_down", label: "Gastos Mensais", value: this.formatCurrency(summary.expense), trend: "Despesas", tone: "error" },
      { icon: "receipt_long", label: "Transacoes", value: String(summary.transactions ?? 0), trend: "Movimentacoes", tone: "secondary" },
      { icon: "account_balance_wallet", label: "Contas", value: String(summary.accounts ?? 0), trend: "Ativas", tone: "neutral" },
    ];
  }

  private formatCurrency(value: number | string | null): string {
    const amount = Number(value ?? 0);

    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(Number.isFinite(amount) ? amount : 0);
  }
}
