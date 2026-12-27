import { Component, DestroyRef, ElementRef, Injector, OnInit, computed, inject, signal, viewChild } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Subscription, catchError, finalize, forkJoin, of } from "rxjs";
import { Category } from "../../../../core/models/category.model";
import { CategorySpendingOverview } from "../../../../core/models/category-spending.model";
import { Transaction } from "../../../../core/models/transaction.model";
import { CategoriesService } from "../../../../core/services/categories.service";
import { CategorySpendingService } from "../../../../core/services/category-spending.service";
import { DashboardPeriodService } from "../../../../core/services/dashboard-period.service";
import { TransactionsService } from "../../../../core/services/transaction.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { flipList } from "../../../../shared/motion/flip-list";
import { MotionService } from "../../../../shared/motion/motion";
import { folderColor } from "../../../../shared/utils/category-visual";
import { money, monthName, toNumber } from "../../../../shared/utils/finance";
import { BudgetDeleteComponent } from "../../components/budget-delete/budget-delete.component";
import { BudgetFormComponent, BudgetStep } from "../../components/budget-form/budget-form.component";
import { DrawerDetailComponent } from "../../components/drawer-detail/drawer-detail.component";
import { EmptyDrawersComponent } from "../../components/empty-drawers/empty-drawers.component";
import { Drawer, MAX_OVERFLOW, asPlain, asRound, buildDrawers, folderShares } from "../../utils/budget";

type Sort = "all" | "spent" | "usage" | "left";

@Component({
  selector: "app-category-spending-page",
  standalone: true,
  imports: [IconComponent, CountUpDirective, BudgetDeleteComponent, BudgetFormComponent, DrawerDetailComponent, EmptyDrawersComponent],
  templateUrl: "./category-spending.page.html",
  styleUrl: "./category-spending.page.scss",
})
export class CategorySpendingPage implements OnInit {
  private readonly spendingService = inject(CategorySpendingService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly transactionsService = inject(TransactionsService);
  private readonly periodService = inject(DashboardPeriodService);
  private readonly motion = inject(MotionService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly list = viewChild<ElementRef<HTMLElement>>("list");
  private request?: Subscription;

  readonly period = signal(this.periodService.getSelectedMonth());
  readonly overview = signal<CategorySpendingOverview>({ plan: null, summary: null });
  readonly transactions = signal<Transaction[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly hasLoaded = signal(false);
  readonly errorMessage = signal("");
  readonly sort = signal<Sort>("all");
  readonly isFirstVisit = this.motion.firstVisit("gastos");

  readonly openDrawer = signal<{ drawer: Drawer; origin: DOMRect | null } | null>(null);
  readonly formStep = signal<BudgetStep | null>(null);
  readonly focusedCategory = signal("");
  readonly isDeleting = signal(false);

  readonly sorts: { value: Sort; label: string }[] = [
    { value: "all", label: "Todas" },
    { value: "spent", label: "Maior gasto" },
    { value: "usage", label: "Maior uso" },
    { value: "left", label: "Menor sobra" },
  ];
  readonly asMoney = money;
  readonly asPlain = asPlain;
  readonly asRound = asRound;
  readonly asWhole = (value: number): string => `${Math.round(value)}%`;
  readonly folderColor = folderColor;

  readonly month = computed(() => {
    const [year, month] = this.period().split("-").map(Number);
    return monthName(new Date(year, month - 1, 1));
  });
  readonly plan = computed(() => this.overview().plan);
  readonly drawers = computed(() =>
    buildDrawers(this.overview(), this.transactions(), this.period()).map((drawer) => {
      const shares = folderShares(drawer);
      const isOver = drawer.usage > 100.0001;
      return {
        ...drawer,
        isOver,
        // A gaveta estourada abre um pouco mais, para a parte vermelha aparecer.
        reach: isOver ? Math.min(1 + MAX_OVERFLOW, Math.max(1.09, drawer.usage / 100)) : 1,
        filled: shares.reduce((sum, share) => sum + share, 0),
        blocks: drawer.folders.map((folder, index) => ({ ...folder, share: shares[index], height: shares[index] * 300 - 2 })),
        situation: isOver ? "Passou do limite" : `Resta ${asPlain(drawer.left)}`,
      };
    }),
  );
  readonly sorted = computed(() => {
    const drawers = [...this.drawers()];
    if (this.sort() === "spent") return drawers.sort((a, b) => b.spent - a.spent);
    if (this.sort() === "usage") return drawers.sort((a, b) => b.usage - a.usage);
    if (this.sort() === "left") return drawers.sort((a, b) => a.left - b.left);
    return drawers;
  });
  readonly totals = computed(() => {
    const planned = this.drawers().reduce((sum, drawer) => sum + drawer.limit, 0);
    const spent = this.drawers().reduce((sum, drawer) => sum + drawer.spent, 0);
    const base = toNumber(this.plan()?.baseAmount);
    const allocated = this.drawers().reduce((sum, drawer) => sum + drawer.percentage, 0);
    return { planned, spent, left: planned - spent, usage: planned > 0 ? (spent / planned) * 100 : 0, base, allocated, outside: toNumber(this.overview().summary?.unplannedSpentAmount) };
  });
  readonly attention = computed(() => this.drawers().filter((drawer) => drawer.usage >= 90).sort((a, b) => b.usage - a.usage).slice(0, 3));

  ngOnInit(): void {
    this.categoriesService.getAll().subscribe({ next: (categories) => this.categories.set(categories.filter((category) => category.type === "EXPENSE")), error: () => undefined });
    this.periodService.selectedMonth$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((period) => {
      this.period.set(period);
      this.load();
    });
  }

  load(): void {
    const [year, month] = this.period().split("-").map(Number);
    this.request?.unsubscribe();
    this.errorMessage.set("");
    this.request = forkJoin({
      overview: this.spendingService.getByPeriod(month, year),
      transactions: this.transactionsService.getAll().pipe(catchError(() => of<Transaction[]>([]))),
    })
      .pipe(finalize(() => this.hasLoaded.set(true)))
      .subscribe({
        next: ({ overview, transactions }) => {
          this.transactions.set(transactions);
          this.overview.set(overview);
        },
        error: () => this.errorMessage.set("Não foi possível carregar os gastos por categoria."),
      });
  }

  changeSort(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as Sort;
    flipList(this.list()?.nativeElement, this.motion, this.injector, () => this.sort.set(value));
  }

  /** A gaveta cresce do lugar dela até virar janela. */
  open(drawer: Drawer): void {
    const element = [...(this.list()?.nativeElement.querySelectorAll<HTMLElement>("[data-flip]") ?? [])].find((item) => item.dataset["flip"] === drawer.categoryId);
    this.openDrawer.set({ drawer, origin: element?.getBoundingClientRect() ?? null });
  }

  openForm(step: BudgetStep, categoryId = ""): void {
    this.openDrawer.set(null);
    this.focusedCategory.set(categoryId);
    this.formStep.set(step);
  }

  askToDelete(): void {
    this.openDrawer.set(null);
    this.formStep.set(null);
    this.isDeleting.set(true);
  }

  onSaved(overview: CategorySpendingOverview): void {
    this.formStep.set(null);
    this.openDrawer.set(null);
    this.overview.set(overview);
  }

  onDeleted(): void {
    this.isDeleting.set(false);
    this.overview.set({ plan: null, summary: null });
  }
}
