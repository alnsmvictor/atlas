import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { finalize } from "rxjs";
import { CategorySpendingDetails, CategorySpendingOverview, CategorySpendingPlan } from "../../../../core/models/category-spending.model";
import { CategorySpendingService } from "../../../../core/services/category-spending.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { EASE_OBJECT, MotionService } from "../../../../shared/motion/motion";
import { folderColor } from "../../../../shared/utils/category-visual";
import { apiErrorMessage, dayMonth, money, parseDay, toNumber } from "../../../../shared/utils/finance";
import { Drawer, Folder, asPercent, requestFrom } from "../../utils/budget";

/** Uma gaveta puxada até a pessoa: cada pasta é um lançamento do mês. */
@Component({
  selector: "app-drawer-detail",
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
      <button class="dialog__backdrop" type="button" tabindex="-1" aria-label="Fechar" data-still (click)="close()"></button>
      <div class="drawer" #window>
        <header>
          <span class="seal" [style.color]="drawer().color"><app-icon [name]="drawer().icon" [size]="25" /></span>
          <div><h2 id="drawer-title">{{ drawer().name }}</h2><p>{{ asPercent(drawer().percentage) }} da base, limite {{ asMoney(drawer().limit) }}</p></div>
          <button #closeButton type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button>
        </header>
        <div class="inside">
          @for (folder of folders(); track folder.id; let i = $index) {
            <div class="folder" [style.--grow]="folder.amount" [style.--i]="i" [style.background-color]="folderColor(drawer().color, i)"><span><strong>{{ folder.title }}</strong><small>{{ folder.detail }}</small></span><strong>{{ asMoney(folder.amount) }}</strong></div>
          } @empty {
            <p class="none">Nenhum gasto nesta gaveta em {{ month() }}.</p>
          }
          <div class="room" [class.is-over]="drawer().left < 0" [style.--grow]="drawer().left > 0 ? drawer().left : 0">{{ drawer().left < 0 ? "Passou " + asMoney(-drawer().left) + " do limite" : "Ainda cabe " + asMoney(drawer().left) }}</div>
        </div>
        <section class="front">
          <div class="spent"><div><span>Gasto em {{ month() }}</span><strong>{{ asMoney(drawer().spent) }}</strong></div><b [class.is-over]="drawer().left < 0">{{ usage() }} usado</b></div>
          <dl>
            <div><dt>Transações</dt><dd>{{ numbers().count }}</dd></div>
            <div><dt>Média por compra</dt><dd>{{ asMoney(numbers().average) }}</dd></div>
            <div><dt>Maior gasto</dt><dd>{{ asMoney(numbers().largest) }}</dd></div>
          </dl>
          @if (errorMessage()) { <p class="alert" role="alert" animate.enter="error-enter">{{ errorMessage() }}</p> }
          <div class="actions">
            <button type="button" [disabled]="isRemoving()" (click)="remove()"><app-icon name="minus-circle-fill" [size]="17" />{{ isRemoving() ? "Tirando…" : "Tirar do planejamento" }}</button>
            <button class="primary" type="button" [disabled]="isRemoving()" (click)="edited.emit(drawer().categoryId)"><app-icon name="pencil-simple-fill" [size]="17" />Editar categoria</button>
          </div>
        </section>
      </div>
    </div>
  `,
  styleUrl: "./drawer-detail.component.scss",
})
export class DrawerDetailComponent implements OnInit, AfterViewInit {
  private readonly spendingService = inject(CategorySpendingService);
  private readonly motion = inject(MotionService);
  private readonly window = viewChild.required<ElementRef<HTMLElement>>("window");
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>("closeButton");

  readonly drawer = input.required<Drawer>();
  readonly plan = input.required<CategorySpendingPlan>();
  readonly period = input.required<string>();
  readonly month = input.required<string>();
  /** De onde a gaveta sai na tela. */
  readonly origin = input<DOMRect | null>(null);
  readonly closed = output<void>();
  readonly edited = output<string>();
  readonly changed = output<CategorySpendingOverview>();
  /** Era a última gaveta: tirar dela é excluir o planejamento. */
  readonly emptied = output<void>();

  readonly details = signal<CategorySpendingDetails | null>(null);
  readonly isRemoving = signal(false);
  readonly errorMessage = signal("");
  readonly asMoney = money;
  readonly asPercent = asPercent;
  readonly folderColor = folderColor;

  readonly usage = computed(() => `${Math.round(this.drawer().usage)}%`);
  readonly folders = computed<Folder[]>(() => {
    const details = this.details();
    if (!details) return this.drawer().folders;

    const listed = details.transactions.map((transaction) => {
      const source = transaction.card?.name ?? transaction.sourceAccount?.name;
      return {
        id: transaction.id,
        title: transaction.description || details.category.name,
        detail: [dayMonth(parseDay(transaction.transactionDate)), source].filter(Boolean).join(", "),
        amount: toNumber(transaction.amount),
      };
    });
    const rest = this.drawer().spent - listed.reduce((sum, folder) => sum + folder.amount, 0);
    return rest > 0.009 ? [...listed, { id: "resto", title: "Faturas em aberto", detail: "Somadas pela API nesta categoria", amount: rest }] : listed;
  });
  readonly numbers = computed(() => {
    const amounts = this.folders().map((folder) => folder.amount);
    const total = amounts.reduce((sum, amount) => sum + amount, 0);
    return { count: amounts.length, average: amounts.length ? total / amounts.length : 0, largest: Math.max(0, ...amounts) };
  });

  ngOnInit(): void {
    this.spendingService.getCategoryDetails(this.plan().id, this.drawer().categoryId).subscribe({ next: (details) => this.details.set(details), error: () => undefined });
  }

  ngAfterViewInit(): void {
    this.closeButton().nativeElement.focus({ preventScroll: true });
    const origin = this.origin();
    const element = this.window().nativeElement;
    const box = element.getBoundingClientRect();
    if (!origin || this.motion.reduced || box.width >= window.innerWidth - 1) return;

    this.motion.play(
      element,
      [
        { opacity: 0.4, transform: `translate(${origin.x - box.x}px, ${origin.y - box.y}px) scale(${origin.width / box.width}, ${origin.height / box.height})` },
        { opacity: 1, offset: 0.35 },
        { opacity: 1, transform: "none" },
      ],
      { duration: 500, easing: EASE_OBJECT },
    );
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isRemoving()) this.closed.emit();
  }

  remove(): void {
    const plan = this.plan();
    const categories = plan.items.filter((item) => item.category.id !== this.drawer().categoryId).map((item) => ({ categoryId: item.category.id, percentage: toNumber(item.percentage) }));
    if (!categories.length) {
      this.emptied.emit();
      return;
    }

    this.isRemoving.set(true);
    this.errorMessage.set("");
    this.spendingService
      .update(plan.id, requestFrom(this.period(), toNumber(plan.baseAmount), categories))
      .pipe(finalize(() => this.isRemoving.set(false)))
      .subscribe({
        next: (overview) => this.changed.emit(overview),
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível tirar esta categoria. Tente de novo.")),
      });
  }
}
