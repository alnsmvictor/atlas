import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from "@angular/core";
import { finalize } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { Card, CardInvoice, CardInvoiceInstallment } from "../../../../core/models/card.model";
import { Category } from "../../../../core/models/category.model";
import { AccountsService } from "../../../../core/services/accounts.service";
import { CardsService } from "../../../../core/services/cards.service";
import { CategoriesService } from "../../../../core/services/categories.service";
import { CardMachineComponent } from "../../../../shared/components/card-machine/card-machine.component";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { MotionService } from "../../../../shared/motion/motion";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { getCategoryVisual } from "../../../../shared/utils/category-visual";
import { dayMonth, invoiceDue, invoiceTotal, money, parseDay, toNumber } from "../../../../shared/utils/finance";
import { cardVisual } from "../../../../shared/utils/wallet-visual";
import { CardDeleteComponent } from "../../components/card-delete/card-delete.component";
import { CardFormComponent } from "../../components/card-form/card-form.component";
import { EmptyMachineComponent } from "../../components/empty-machine/empty-machine.component";
import { PayInvoiceComponent } from "../../components/pay-invoice/pay-invoice.component";
import { cardSubtitle, currentInvoice, dueTime, invoiceName, invoiceTitle, startOfToday } from "../../utils/invoices";

type InvoiceFilter = "PAID" | "PREVIOUS" | "FUTURE" | "OPEN" | "OVERDUE";
type Tab = "history" | "installments";

const PAGE_SIZE = 6;
const capitalize = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

@Component({
  selector: "app-cards-page",
  standalone: true,
  imports: [
    IconComponent,
    CardMachineComponent,
    CountUpDirective,
    SlidingPillDirective,
    CardDeleteComponent,
    CardFormComponent,
    EmptyMachineComponent,
    PayInvoiceComponent,
  ],
  templateUrl: "./cards.page.html",
  styleUrl: "./cards.page.scss",
})
export class CardsPage implements OnInit {
  private readonly cardsService = inject(CardsService);
  private readonly accountsService = inject(AccountsService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly motion = inject(MotionService);
  private readonly stamp = viewChild<ElementRef<HTMLElement>>("stamp");

  readonly cards = signal<Card[]>([]);
  readonly invoices = signal<CardInvoice[]>([]);
  readonly accounts = signal<Account[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly hasLoaded = signal(false);
  readonly areInvoicesReady = signal(false);
  readonly errorMessage = signal("");
  readonly invoicesError = signal(false);
  readonly selectedId = signal("");
  readonly justPaid = signal<{ invoiceId: string; account: string } | null>(null);

  readonly tab = signal<Tab>("history");
  readonly filter = signal<InvoiceFilter>("PAID");
  readonly purchasesLimit = signal(PAGE_SIZE);
  readonly invoicesLimit = signal(PAGE_SIZE);
  readonly installmentsLimit = signal(PAGE_SIZE);

  readonly isFormOpen = signal(false);
  readonly cardToEdit = signal<Card | null>(null);
  readonly cardToDelete = signal<Card | null>(null);
  readonly invoiceToPay = signal<CardInvoice | null>(null);

  readonly filters: { value: InvoiceFilter; label: string; title: string }[] = [
    { value: "PAID", label: "Pagas", title: "Faturas anteriores" },
    { value: "PREVIOUS", label: "Fechadas", title: "Faturas anteriores" },
    { value: "FUTURE", label: "Futuras", title: "Próximas faturas" },
    { value: "OPEN", label: "Em aberto", title: "Faturas em aberto" },
    { value: "OVERDUE", label: "Atrasadas", title: "Faturas atrasadas" },
  ];
  readonly asMoney = money;

  readonly card = computed(() => this.cards().find((card) => card.id === this.selectedId()) ?? this.cards()[0] ?? null);
  readonly current = computed(() => {
    const card = this.card();
    return currentInvoice(this.invoices()) ?? (this.areInvoicesReady() ? null : card?.currentInvoice ?? null);
  });

  readonly machine = computed(() => {
    const card = this.card();
    return card && {
      card,
      visual: cardVisual(card),
      subtitle: cardSubtitle(card),
      status: { ACTIVE: "Ativo", INACTIVE: "Inativo", BLOCKED: "Bloqueado" }[card.status],
      limit: toNumber(card.limit),
      used: toNumber(card.usedLimit),
    };
  });

  /** A fatura impressa: a que acabou de ser paga fica com o carimbo até a pessoa sair dela. */
  readonly printed = computed(() => {
    const paid = this.justPaid();
    const invoice = (paid && this.invoices().find((item) => item.id === paid.invoiceId)) || this.current();
    if (!invoice) return null;

    const installments = [...(invoice.installments ?? [])].sort((a, b) => this.purchaseDay(b).localeCompare(this.purchaseDay(a)));
    return {
      invoice,
      isPaid: invoice.status === "PAID",
      isOverdue: invoice.status === "OVERDUE",
      title: invoice.status === "PAID" ? `Fatura de ${invoiceName(invoice)}` : invoiceTitle(invoice.status),
      total: invoice.status === "PAID" ? invoiceTotal(invoice) : invoiceDue(invoice),
      alreadyPaid: invoice.status === "PAID" ? 0 : toNumber(invoice.paidAmount),
      opening: dayMonth(parseDay(invoice.openingDate)),
      closing: dayMonth(parseDay(invoice.closingDate)),
      due: dayMonth(parseDay(invoice.dueDate)),
      paidWith: paid?.account ?? "",
      paidAt: new Intl.DateTimeFormat("pt-BR").format(invoice.paidAt ? new Date(invoice.paidAt) : new Date()),
      purchases: installments.map((installment) => this.toPurchase(installment)),
    };
  });
  readonly visiblePurchases = computed(() => this.printed()?.purchases.slice(0, this.purchasesLimit()) ?? []);
  readonly nextPurchases = computed(() => Math.min(PAGE_SIZE, Math.max(0, (this.printed()?.purchases.length ?? 0) - this.purchasesLimit())));

  /** Só imprime de novo quando muda o cartão ou a fatura. */
  readonly printKey = computed(() => (this.areInvoicesReady() ? `${this.card()?.id}-${this.printed()?.invoice.id ?? "vazia"}` : ""));

  readonly filterTitle = computed(() => this.filters.find((filter) => filter.value === this.filter())!.title);
  readonly history = computed(() => {
    const today = startOfToday();
    const invoices = this.invoices().filter((invoice) => {
      if (this.filter() === "PREVIOUS") return parseDay(invoice.closingDate) < today;
      if (this.filter() === "FUTURE") return parseDay(invoice.openingDate) > today;
      return invoice.status === this.filter();
    });
    const isAhead = this.filter() === "FUTURE" || this.filter() === "OPEN";
    const max = Math.max(1, ...invoices.map(invoiceTotal));

    return invoices
      .sort((a, b) => (isAhead ? dueTime(a) - dueTime(b) : dueTime(b) - dueTime(a)))
      .map((invoice) => ({
        id: invoice.id,
        name: capitalize(invoiceName(invoice)) + (invoice.referenceYear === today.getFullYear() ? "" : ` de ${invoice.referenceYear}`),
        total: money(invoiceTotal(invoice)),
        share: (invoiceTotal(invoice) / max) * 100,
        isOverdue: invoice.status === "OVERDUE",
        situation:
          invoice.status === "PAID"
            ? `Paga${invoice.paidAt ? `, ${dayMonth(new Date(invoice.paidAt))}` : ""}`
            : `${invoice.status === "OVERDUE" ? "Venceu" : "Vence"} ${dayMonth(parseDay(invoice.dueDate))}`,
      }));
  });

  readonly installments = computed(() => {
    const groups = new Map<string, { title: string; total: number; amount: string; left: number; paid: number }>();

    for (const invoice of this.invoices()) {
      for (const item of invoice.installments ?? []) {
        if (item.totalInstallments <= 1) continue;
        const group = groups.get(item.transactionId) ?? {
          title: item.transaction?.description || "Compra parcelada",
          total: item.totalInstallments,
          amount: money(toNumber(item.amount)),
          left: 0,
          paid: 0,
        };
        if (invoice.status === "PAID") group.paid++;
        else group.left += toNumber(item.amount);
        groups.set(item.transactionId, group);
      }
    }

    // Quem ainda tem parcela a pagar vem primeiro.
    return [...groups].map(([id, group]) => ({ id, ...group })).sort((a, b) => b.left - a.left);
  });

  ngOnInit(): void {
    this.load();
    this.loadAccounts();
    this.categoriesService.getAll().subscribe({ next: (categories) => this.categories.set(categories), error: () => undefined });
  }

  load(selectedId = this.selectedId()): void {
    this.errorMessage.set("");
    this.cardsService.getAll().pipe(finalize(() => this.hasLoaded.set(true))).subscribe({
      next: (cards) => {
        this.cards.set(cards);
        this.selectedId.set((cards.find((card) => card.id === selectedId) ?? cards[0])?.id ?? "");
        this.loadInvoices();
      },
      error: () => this.errorMessage.set("Não foi possível carregar seus cartões."),
    });
  }

  loadInvoices(): void {
    const cardId = this.card()?.id;
    this.invoicesError.set(false);
    if (!cardId) return;

    this.cardsService.getInvoices(cardId).subscribe({
      next: (invoices) => {
        if (cardId !== this.card()?.id) return;
        this.invoices.set(invoices);
        this.areInvoicesReady.set(true);
        if (this.justPaid()) requestAnimationFrame(() => requestAnimationFrame(() => this.pressStamp()));
      },
      error: () => {
        if (cardId === this.card()?.id) this.invoicesError.set(true);
      },
    });
  }

  select(card: Card): void {
    if (card.id === this.card()?.id) return;
    this.selectedId.set(card.id);
    this.resetCard();
    this.loadInvoices();
  }

  thumbnail(card: Card): { visual: string; used: number } {
    const limit = toNumber(card.limit);
    return { visual: cardVisual(card).gradient, used: limit > 0 ? Math.min(100, (toNumber(card.usedLimit) / limit) * 100) : 0 };
  }

  setFilter(event: Event): void {
    this.filter.set((event.target as HTMLSelectElement).value as InvoiceFilter);
    this.invoicesLimit.set(PAGE_SIZE);
  }

  openForm(card: Card | null = null): void {
    this.cardToEdit.set(card);
    this.isFormOpen.set(true);
  }

  onSaved(id: string): void {
    this.isFormOpen.set(false);
    this.resetCard();
    this.load(id);
  }

  onDeleted(): void {
    this.cardToDelete.set(null);
    this.resetCard();
    this.load("");
  }

  onPaid(account: string): void {
    this.justPaid.set({ invoiceId: this.invoiceToPay()!.id, account });
    this.invoiceToPay.set(null);
    this.load();
    this.loadAccounts();
  }

  /** Depois de ver o carimbo, a pessoa pode seguir para a próxima fatura. */
  showNext(): void {
    this.justPaid.set(null);
    this.purchasesLimit.set(PAGE_SIZE);
  }

  private loadAccounts(): void {
    this.accountsService.getAll().subscribe({
      next: (accounts) => this.accounts.set(accounts.filter((account) => account.isActive)),
      error: () => this.accounts.set([]),
    });
  }

  private resetCard(): void {
    this.justPaid.set(null);
    this.invoices.set([]);
    this.areInvoicesReady.set(false);
    this.purchasesLimit.set(PAGE_SIZE);
    this.invoicesLimit.set(PAGE_SIZE);
    this.installmentsLimit.set(PAGE_SIZE);
  }

  /** O carimbo desce e bate no papel. */
  private pressStamp(): void {
    this.motion.play(this.stamp()?.nativeElement, [{ opacity: 0, transform: "scale(1.9)" }, { opacity: 1, transform: "scale(0.94)", offset: 0.75 }, { opacity: 1, transform: "none" }], { duration: 180, easing: "ease-in" });
  }

  private purchaseDay(installment: CardInvoiceInstallment): string {
    return installment.transaction?.transactionDate?.slice(0, 10) ?? "";
  }

  private toPurchase(installment: CardInvoiceInstallment) {
    const categoryId = installment.transaction?.categoryId;
    const category = this.categories().find((item) => item.id === categoryId);
    const day = this.purchaseDay(installment);
    const count = installment.totalInstallments > 1 ? `${installment.installmentNumber} de ${installment.totalInstallments}` : "1x";

    return {
      id: installment.id,
      title: installment.transaction?.description || "Compra",
      detail: [day && dayMonth(parseDay(day)), count].filter(Boolean).join(", "),
      amount: money(toNumber(installment.amount)),
      visual: getCategoryVisual(category, "EXPENSE"),
    };
  }
}
