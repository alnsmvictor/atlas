import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { finalize } from "rxjs";
import { Category } from "../../../../core/models/category.model";
import { CategorySpendingOverview, CategorySpendingPlan } from "../../../../core/models/category-spending.model";
import { CategorySpendingService } from "../../../../core/services/category-spending.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { IconName } from "../../../../shared/components/icon/icons";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { folderColor } from "../../../../shared/utils/category-visual";
import { apiErrorMessage, money, toNumber } from "../../../../shared/utils/finance";
import { asPercent, colorOf, requestFrom } from "../../utils/budget";

export type BudgetStep = "base" | "categories" | "split";

interface Option {
  id: string;
  name: string;
  icon: IconName;
  color: string;
}

/** Medidas da gaveta em pé, em pixels. */
const DRAWER = { height: 500, maxHeight: 560, ribbon: 86, row: 54, firstRow: 116, seal: 36 };
const round = (value: number): number => Math.round(value * 10) / 10;

/** O orçamento como uma gaveta: quanto cabe, quem entra e quanto espaço cada um ocupa. */
@Component({
  selector: "app-budget-form",
  standalone: true,
  imports: [FormsModule, IconComponent, MoneyInputDirective, CountUpDirective, SlidingPillDirective],
  templateUrl: "./budget-form.component.html",
  styleUrl: "./budget-form.component.scss",
})
export class BudgetFormComponent implements OnInit {
  private readonly spendingService = inject(CategorySpendingService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly step = input<BudgetStep>("base");
  readonly plan = input<CategorySpendingPlan | null>(null);
  readonly period = input.required<string>();
  readonly categories = input<Category[]>([]);
  /** Categoria que a pessoa veio ajustar. */
  readonly focused = input("");
  readonly closed = output<void>();
  readonly saved = output<CategorySpendingOverview>();
  readonly deleteRequested = output<void>();

  readonly current = signal<BudgetStep>("base");
  readonly base = signal(0);
  /** Percentual de cada categoria escolhida, na ordem em que entrou. */
  readonly shares = signal<{ id: string; percentage: number }[]>([]);
  readonly lastChanged = signal("");
  readonly isSaving = signal(false);
  readonly stepError = signal("");

  readonly steps: { value: BudgetStep; label: string }[] = [
    { value: "base", label: "Valor" },
    { value: "categories", label: "Categorias" },
    { value: "split", label: "Divisão" },
  ];
  readonly asMoney = money;
  readonly asPercent = asPercent;
  readonly folderColor = folderColor;
  readonly quarters = [0, 25, 50, 75, 100];

  readonly options = computed<Option[]>(() => {
    const known = this.categories().map((category) => ({ id: category.id, name: category.name, ...colorOf(category) }));
    const planned = (this.plan()?.items ?? []).filter((item) => !known.some((option) => option.id === item.category.id)).map((item) => ({ id: item.category.id, name: item.category.name, ...colorOf(item.category) }));
    const chosenFirst = new Map(this.plan()?.items.map((item, index) => [item.category.id, index]));
    return [...known, ...planned].sort((a, b) => (chosenFirst.get(a.id) ?? 999) - (chosenFirst.get(b.id) ?? 999));
  });
  readonly chosen = computed(() =>
    this.shares().flatMap((share) => {
      const option = this.options().find((item) => item.id === share.id);
      return option ? [{ ...option, percentage: share.percentage, amount: (this.base() * share.percentage) / 100 }] : [];
    }),
  );
  readonly total = computed(() => round(this.shares().reduce((sum, share) => sum + share.percentage, 0)));
  readonly isOver = computed(() => this.total() > 100);
  readonly isEveryoneChosen = computed(() => this.options().length > 0 && this.options().every((option) => this.isChosen(option.id)));
  readonly invalidId = computed(() => {
    if (!this.isOver()) return "";
    if (this.lastChanged()) return this.lastChanged();
    return [...this.shares()].sort((a, b) => b.percentage - a.percentage)[0]?.id ?? "";
  });

  /** Tudo que a gaveta em pé desenha no passo da divisão. */
  readonly drawing = computed(() => {
    const total = Math.max(this.total(), 100);
    const scale = Math.min(DRAWER.height / 100, DRAWER.maxHeight / total);
    const items = this.chosen();
    let top = 0;
    let lastHandle = -99;

    const blocks = items.map((item, index) => {
      const height = item.percentage * scale;
      const start = top;
      top += height;
      const row = DRAWER.firstRow + index * DRAWER.row;
      const [a, b, r] = [start, top, row].map(round);
      const isLast = index === items.length - 1;
      const end = scale * this.total();
      const hasHandle = isLast || (top - lastHandle >= 24 && end - top >= 24);
      if (hasHandle) lastHandle = top;
      return { ...item, start, height, end: top, hasHandle, ribbon: `M0 ${a}C43 ${a} 43 ${r} 86 ${r}v${DRAWER.seal}C43 ${r + DRAWER.seal} 43 ${b} 0 ${b}z` };
    });
    return { scale, blocks, end: top, height: total * scale, free: round(100 - this.total()) };
  });
  readonly extraHeight = computed(() => (this.current() === "split" ? Math.max(0, this.chosen().length - 7) * DRAWER.row : 0));

  ngOnInit(): void {
    const plan = this.plan();
    this.current.set(this.step());
    if (!plan) return;
    this.base.set(toNumber(plan.baseAmount));
    this.shares.set(plan.items.map((item) => ({ id: item.category.id, percentage: toNumber(item.percentage) })));
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  isChosen(id: string): boolean {
    return this.shares().some((share) => share.id === id);
  }

  toggle(id: string): void {
    this.stepError.set("");
    this.shares.update((shares) => (shares.some((share) => share.id === id) ? shares.filter((share) => share.id !== id) : [...shares, { id, percentage: this.suggestion(shares) }]));
  }

  toggleAll(): void {
    this.stepError.set("");
    if (this.isEveryoneChosen()) {
      this.shares.set([]);
      return;
    }
    this.shares.update((current) => this.options().reduce((shares, option) => (shares.some((share) => share.id === option.id) ? shares : [...shares, { id: option.id, percentage: this.suggestion(shares) }]), current));
  }

  setShare(id: string, percentage: number): void {
    const value = Math.min(100, Math.max(0.5, round(percentage) || 0.5));
    this.lastChanged.set(id);
    this.shares.update((shares) => shares.map((share) => (share.id === id ? { ...share, percentage: value } : share)));
  }

  nudge(id: string, percentage: number, change: number): void {
    this.setShare(id, percentage + change < 1 ? (change < 0 ? 0.5 : 1) : percentage + change);
  }

  typeShare(id: string, event: Event): void {
    const field = event.target as HTMLInputElement;
    const value = Number(field.value.replace(/[^\d.,]/g, "").replace(",", "."));
    if (value > 0) this.setShare(id, value);
    field.value = asPercent(this.shares().find((share) => share.id === id)?.percentage ?? 0);
  }

  /** Puxar a divisória muda o espaço da categoria de cima. */
  drag(id: string, event: PointerEvent): void {
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    const start = this.shares().find((share) => share.id === id)!.percentage;
    const { scale } = this.drawing();
    handle.setPointerCapture(event.pointerId);
    const move = (moved: PointerEvent): void => this.setShare(id, Math.round((start + (moved.clientY - event.clientY) / scale) * 2) / 2);
    const stop = (): void => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", stop);
      handle.removeEventListener("pointercancel", stop);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
  }

  goTo(step: BudgetStep): void {
    const order = this.steps.map((item) => item.value);
    if (order.indexOf(step) > 0 && this.base() <= 0) {
      this.current.set("base");
      this.stepError.set("Informe um valor maior que zero.");
      return;
    }
    if (step === "split" && !this.shares().length) {
      this.current.set("categories");
      this.stepError.set("Selecione pelo menos uma categoria.");
      return;
    }
    this.stepError.set("");
    this.current.set(step);
  }

  submit(): void {
    if (this.current() !== "split") {
      this.goTo(this.current() === "base" ? "categories" : "split");
      return;
    }
    if (this.isOver() || this.isSaving()) return;

    const plan = this.plan();
    const request = requestFrom(this.period(), this.base(), this.shares().map((share) => ({ categoryId: share.id, percentage: share.percentage })));
    this.isSaving.set(true);
    this.stepError.set("");
    (plan ? this.spendingService.update(plan.id, request) : this.spendingService.create(request)).pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: (overview) => {
        this.host.classList.add("is-finishing");
        this.saved.emit(overview);
      },
      error: (error: HttpErrorResponse) => this.stepError.set(apiErrorMessage(error, "Não foi possível salvar o planejamento. Tente de novo.")),
    });
  }

  /** Categoria nova entra com 10%, ou com o que ainda sobra livre. */
  private suggestion(shares: { percentage: number }[]): number {
    const free = 100 - shares.reduce((sum, share) => sum + share.percentage, 0);
    return Math.min(10, Math.max(1, Math.floor(free)));
  }
}
