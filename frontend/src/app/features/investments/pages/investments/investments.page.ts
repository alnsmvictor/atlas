import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { finalize } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { Investment, InvestmentContribution, InvestmentType } from "../../../../core/models/investment.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { InvestmentsService } from "../../../../core/services/investments.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { MotionService } from "../../../../shared/motion/motion";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { inkOn } from "../../../../shared/utils/color";
import { money, toNumber } from "../../../../shared/utils/finance";
import { EmptyGroundComponent } from "../../components/empty-ground/empty-ground.component";
import { InvestmentAction, InvestmentActionComponent } from "../../components/investment-action/investment-action.component";
import { InvestmentDetailComponent } from "../../components/investment-detail/investment-detail.component";
import { InvestmentFormComponent } from "../../components/investment-form/investment-form.component";
import { INVESTMENT_TYPES, NARROW_PLAN, WIDE_PLAN, investmentVisual, pack, share, signedMoney, signedPercent, statusName, summaryOf, typeName } from "../../utils/investment";

type Filter = InvestmentType | "ALL";
type Sort = "value" | "best" | "worst" | "name";

/** Mais que isso não cabe na mesa; todos continuam na lista. */
const ON_BOARD = 12;
const sizeName = (size: number): string => (size >= 280 ? "xl" : size >= 170 ? "l" : size >= 112 ? "m" : size >= 92 ? "s" : size >= 80 ? "xs" : "icon");

@Component({
  selector: "app-investments-page",
  standalone: true,
  imports: [IconComponent, CountUpDirective, SlidingPillDirective, EmptyGroundComponent, InvestmentActionComponent, InvestmentDetailComponent, InvestmentFormComponent],
  templateUrl: "./investments.page.html",
  styleUrl: "./investments.page.scss",
})
export class InvestmentsPage implements OnInit {
  private readonly investmentsService = inject(InvestmentsService);
  private readonly accountsService = inject(AccountsService);
  private readonly motion = inject(MotionService);

  readonly investments = signal<Investment[]>([]);
  readonly accounts = signal<Account[]>([]);
  readonly history = signal<InvestmentContribution[] | null>(null);
  readonly hasLoaded = signal(false);
  readonly errorMessage = signal("");
  readonly isFirstVisit = this.motion.firstVisit("investimentos");

  readonly filter = signal<Filter>("ALL");
  readonly sort = signal<Sort>("value");
  readonly selectedId = signal<string | null>(null);
  readonly origin = signal<DOMRect | null>(null);
  readonly screen = signal<"none" | "detail" | "form" | InvestmentAction>("none");

  readonly filters: { value: Filter; label: string }[] = [{ value: "ALL", label: "Todos" }, ...INVESTMENT_TYPES];
  readonly sorts: { value: Sort; label: string }[] = [
    { value: "value", label: "Maior valor" },
    { value: "best", label: "Rendeu mais" },
    { value: "worst", label: "Rendeu menos" },
    { value: "name", label: "Nome" },
  ];
  readonly asMoney = money;
  readonly asSignedMoney = signedMoney;
  readonly asSignedPercent = signedPercent;

  readonly selected = computed(() => this.investments().find((investment) => investment.id === this.selectedId()) ?? null);
  readonly action = computed<InvestmentAction | null>(() => {
    const screen = this.screen();
    return screen === "none" || screen === "detail" || screen === "form" ? null : screen;
  });
  private readonly active = computed(() => this.investments().filter((investment) => investment.status === "ACTIVE").sort((first, second) => toNumber(second.currentAmount) - toNumber(first.currentAmount)));

  readonly totals = computed(() => {
    const current = this.active().reduce((sum, investment) => sum + toNumber(investment.currentAmount), 0);
    const invested = this.active().reduce((sum, investment) => sum + toNumber(investment.investedAmount), 0);
    const gain = current - invested;
    return { current, invested, gain, percentage: invested > 0 ? (gain / invested) * 100 : 0 };
  });

  readonly slices = computed(() => {
    const shown = this.active().slice(0, ON_BOARD);
    const amounts = shown.map((investment) => ({ current: toNumber(investment.currentAmount), invested: toNumber(investment.investedAmount) }));
    const wide = pack(amounts, WIDE_PLAN);
    const narrow = pack(amounts, NARROW_PLAN);
    return shown.map((investment, index) => {
      const { current, invested } = amounts[index];
      return {
        investment,
        ...investmentVisual(investment),
        shortName: investment.name.split(" ")[0],
        value: money(current),
        percentage: signedPercent(investment.profitability),
        isLoss: investment.profitability < 0,
        gains: current > invested,
        wood: Math.min(1, share(invested, current || 1)),
        wide: { ...wide[index], kind: sizeName(wide[index].size) },
        narrow: { ...narrow[index], kind: sizeName(narrow[index].size) },
      };
    });
  });
  readonly hidden = computed(() => Math.max(0, this.active().length - ON_BOARD));

  readonly rows = computed(() => {
    const total = this.totals().current;
    const filter = this.filter();
    const order: Record<Sort, (first: Investment, second: Investment) => number> = {
      value: (first, second) => toNumber(second.currentAmount) - toNumber(first.currentAmount),
      best: (first, second) => second.profitability - first.profitability,
      worst: (first, second) => first.profitability - second.profitability,
      name: (first, second) => first.name.localeCompare(second.name, "pt-BR"),
    };
    return this.investments()
      .filter((investment) => filter === "ALL" || investment.type === filter)
      .sort((first, second) => Number(first.status !== "ACTIVE") - Number(second.status !== "ACTIVE") || order[this.sort()](first, second))
      .map((investment) => {
        const visual = investmentVisual(investment);
        const current = toNumber(investment.currentAmount);
        const isActive = investment.status === "ACTIVE";
        const part = isActive ? `${(total > 0 ? (current / total) * 100 : 0).toFixed(1).replace(".", ",")}%` : "–";
        return {
          investment,
          icon: visual.icon,
          color: isActive ? visual.color : "#84928b",
          ink: isActive ? inkOn(visual.color) : "#ffffff",
          summary: summaryOf(investment),
          short: `${typeName(investment.type)}, ${isActive ? part : statusName(investment.status)}`,
          part,
          invested: money(toNumber(investment.investedAmount)),
          current: money(current),
          gain: signedMoney(current - toNumber(investment.investedAmount)),
          percentage: signedPercent(investment.profitability),
          isLoss: investment.profitability < 0,
        };
      });
  });

  ngOnInit(): void {
    this.load();
    this.loadAccounts();
  }

  load(): void {
    this.errorMessage.set("");
    this.investmentsService
      .getAll()
      .pipe(finalize(() => this.hasLoaded.set(true)))
      .subscribe({
        next: (investments) => this.investments.set(investments),
        error: () => this.errorMessage.set("Não foi possível carregar seus investimentos."),
      });
  }

  open(investment: Investment, event: Event): void {
    this.origin.set((event.currentTarget as HTMLElement).querySelector("[data-log]")?.getBoundingClientRect() ?? null);
    this.selectedId.set(investment.id);
    this.history.set(null);
    this.screen.set("detail");
    this.loadHistory(investment.id);
  }

  create(): void {
    this.selectedId.set(null);
    this.screen.set("form");
  }

  /** Aporte, resgate, valor e edição voltam para o investimento aberto. */
  goBack(): void {
    this.origin.set(null);
    this.screen.set(this.selected() ? "detail" : "none");
  }

  onChanged(): void {
    if (this.screen() === "delete") this.screen.set("none");
    else this.goBack();
    this.load();
    this.loadAccounts();
    const id = this.selectedId();
    if (id && this.screen() === "detail") this.loadHistory(id);
  }

  /** Aporte e resgate mudam o saldo das contas. */
  private loadAccounts(): void {
    this.accountsService.getAll().subscribe({ next: (accounts) => this.accounts.set(accounts), error: () => undefined });
  }

  private loadHistory(id: string): void {
    this.investmentsService.getContributions(id).subscribe({
      next: (history) => this.selectedId() === id && this.history.set(history),
      error: () => this.selectedId() === id && this.history.set([]),
    });
  }
}
