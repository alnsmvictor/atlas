import { NgTemplateOutlet } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { finalize, map } from "rxjs";
import { Card, CardBrand, CardInvoice, CardStatus, CreateCardRequest } from "../../../../core/models/card.model";
import { CardsService } from "../../../../core/services/cards.service";
import { CardMachineComponent } from "../../../../shared/components/card-machine/card-machine.component";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { apiErrorMessage, dayMonth, invoiceDueDate, invoiceMonth, invoiceTotal, joinWords, money, toDateInput, toNumber } from "../../../../shared/utils/finance";
import { CARD_BRANDS, CARD_COLORS, CARD_ICONS, cardVisual } from "../../../../shared/utils/wallet-visual";
import { cardSubtitle, invoiceTitle } from "../../utils/invoices";

const isDay = (day: number): boolean => Number.isInteger(day) && day >= 1 && day <= 31;

@Component({
  selector: "app-card-form",
  standalone: true,
  imports: [NgTemplateOutlet, ReactiveFormsModule, IconComponent, CardMachineComponent, MoneyInputDirective, SlidingPillDirective],
  templateUrl: "./card-form.component.html",
  styleUrl: "./card-form.component.scss",
})
export class CardFormComponent implements OnInit, AfterViewInit {
  private readonly cardsService = inject(CardsService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>("nameInput");

  /** Preenchido quando é edição. */
  readonly card = input<Card | null>(null);
  readonly invoice = input<CardInvoice | null>(null);
  readonly closed = output<void>();
  readonly saved = output<string>();

  readonly isSaving = signal(false);
  readonly wasSubmitted = signal(false);
  readonly errorMessage = signal("");

  readonly brands = CARD_BRANDS;
  readonly icons = CARD_ICONS;
  readonly colors = CARD_COLORS;
  readonly statuses: { value: CardStatus; label: string }[] = [
    { value: "ACTIVE", label: "Ativo" },
    { value: "INACTIVE", label: "Inativo" },
    { value: "BLOCKED", label: "Bloqueado" },
  ];
  readonly asMoney = money;

  readonly form = this.formBuilder.nonNullable.group({
    name: [""],
    institution: [""],
    brand: ["VISA" as CardBrand],
    limit: [0],
    closingDay: [1],
    dueDay: [1],
    color: [CARD_COLORS[0].toLowerCase()],
    icon: ["credit_card"],
    status: ["ACTIVE" as CardStatus],
  });
  readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  readonly isEdit = computed(() => this.card() !== null);
  readonly visual = computed(() => cardVisual(this.value()));
  readonly subtitle = computed(() => cardSubtitle(this.value()));
  readonly isCustomColor = computed(() => !this.colors.some((color) => color.toLowerCase() === this.value().color.toLowerCase()));
  readonly used = computed(() => toNumber(this.card()?.usedLimit));
  readonly nameError = computed(() => {
    const { length } = this.value().name.trim();
    return length === 0 ? "Informe o nome do cartão." : length < 2 ? "Use pelo menos 2 caracteres." : "";
  });
  readonly limitError = computed(() => (this.value().limit > 0 ? "" : "O limite deve ser maior que zero."));
  readonly closingError = computed(() => (isDay(Number(this.value().closingDay)) ? "" : "De 1 a 31."));
  readonly dueError = computed(() => (isDay(Number(this.value().dueDay)) ? "" : "De 1 a 31."));
  readonly missing = computed(() =>
    joinWords([this.nameError() && "o nome", this.limitError() && "o limite", this.closingError() && "o fechamento", this.dueError() && "o vencimento"].filter(Boolean)),
  );

  /** O papel: a primeira fatura de um cartão novo ou a fatura atual do cartão editado. */
  readonly paper = computed(() => {
    if (this.closingError() || this.dueError()) return null;

    const invoice = this.invoice();
    const dates = { closingDay: Number(this.value().closingDay), dueDay: Number(this.value().dueDay) } as Card;
    const month = invoice
      ? new Date(invoice.referenceYear, invoice.referenceMonth - 1, 1)
      : invoiceMonth(dates, toDateInput(new Date()));
    const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

    return {
      title: invoice ? invoiceTitle(invoice.status) : "Primeira fatura",
      total: invoice ? invoiceTotal(invoice) : null,
      closing: dayMonth(new Date(month.getFullYear(), month.getMonth(), Math.min(dates.closingDay, lastDay))),
      due: dayMonth(invoiceDueDate(dates, month)),
    };
  });

  ngOnInit(): void {
    const card = this.card();
    if (!card) return;

    const current = cardVisual(card);
    this.form.reset({
      name: card.name,
      institution: card.institution ?? "",
      brand: card.brand,
      limit: toNumber(card.limit),
      closingDay: card.closingDay,
      dueDay: card.dueDay,
      color: card.color ?? CARD_COLORS[0],
      icon: this.icons.find((option) => option.icon === current.icon)?.value ?? "credit_card",
      status: card.status,
    });
  }

  ngAfterViewInit(): void {
    this.nameInput().nativeElement.focus({ preventScroll: true });
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.missing() || this.isSaving()) return;

    const value = this.value();
    const card = this.card();
    // A cor padrão só vira escolha quando a pessoa toca em uma cor.
    const payload: CreateCardRequest = {
      name: value.name.trim(),
      institution: value.institution.trim() || undefined,
      brand: value.brand,
      limit: value.limit,
      closingDay: Number(value.closingDay),
      dueDay: Number(value.dueDay),
      color: value.color,
      icon: value.icon,
      ...(card?.accountId && { accountId: card.accountId }),
    };
    const request = card
      ? this.cardsService.update(card.id, { ...payload, status: value.status })
      : this.cardsService.create(payload);

    this.isSaving.set(true);
    request.pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: (saved) => {
        this.host.classList.add("is-finishing");
        this.saved.emit(saved?.id ?? card?.id ?? "");
      },
      error: (error: HttpErrorResponse) =>
        this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar o cartão. Tente de novo.")),
    });
  }
}
