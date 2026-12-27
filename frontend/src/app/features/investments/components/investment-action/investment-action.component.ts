import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { Observable, finalize, map } from "rxjs";
import { Account } from "../../../../core/models/account.model";
import { AddContributionRequest, Investment, InvestmentContribution } from "../../../../core/models/investment.model";
import { InvestmentsService } from "../../../../core/services/investments.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { apiErrorMessage, money, toDateInput, toNumber } from "../../../../shared/utils/finance";
import { Circle, NO_ACCOUNT, investmentVisual, ringsOf, share, signedPercent, trunk } from "../../utils/investment";

export type InvestmentAction = "contribute" | "withdraw" | "value" | "delete";

const TEXT: Record<InvestmentAction, { title: string; field: string; confirm: string; working: string; failure: string }> = {
  contribute: { title: "Novo aporte", field: "Valor do aporte", confirm: "Confirmar", working: "Confirmando…", failure: "Não foi possível registrar o aporte. Tente de novo." },
  withdraw: { title: "Resgatar", field: "Valor do resgate", confirm: "Confirmar", working: "Confirmando…", failure: "Não foi possível registrar o resgate. Tente de novo." },
  value: { title: "Atualizar valor", field: "Valor atual", confirm: "Confirmar", working: "Confirmando…", failure: "Não foi possível atualizar o valor. Tente de novo." },
  delete: { title: "Excluir investimento?", field: "", confirm: "Excluir investimento", working: "Excluindo…", failure: "Não foi possível excluir o investimento. Tente de novo." },
};
const RADIUS = 230;
const SHELL = 8;
/** Bordas da rachadura, em centésimos do raio. */
const CRACK = {
  left: [[-6, -104], [-6.3, -99.6], [2.1, -53.4], [-6.6, -30.5], [6.6, -7.6], [-5.2, 14.4], [8.4, 36.8], [0.9, 58.9], [11.8, 82.2], [7.9, 104]],
  right: [[11.5, -104], [10.5, -97.9], [1.3, -76.8], [11.3, -52.2], [-1.6, -27.8], [7.8, -6.3], [-7.6, 13.3], [1.9, 37.8], [-9.5, 61], [-2.6, 83], [-9, 104]],
};
const crackSide = (points: number[][], side: -1 | 1): string => {
  const scale = (RADIUS + SHELL) / 100;
  const edge = points.map(([x, y]) => `${x * scale},${y * scale}`).join(" ");
  return `${side * 280},-280 ${edge} ${side * 280},280`;
};
/** Meio anel, da borda de fora até a de dentro. */
const halfRing = (outer: number, inner: number, isTop: boolean): string => {
  const sweep = isTop ? 1 : 0;
  return `M${-outer} 0A${outer} ${outer} 0 0 ${sweep} ${outer} 0H${inner}A${inner} ${inner} 0 0 ${1 - sweep} ${-inner} 0Z`;
};

interface Slice {
  circles: Circle[];
  shell: number;
  before: number;
  tag: { text: string; isLoss?: boolean } | null;
  main: { label: string; value: string };
  /** Aporte: o anel novo, em duas metades. */
  halves?: { isTop: boolean; shell: string; wood: string }[];
  /** Resgate: recorte do pedaço que sai e do que fica. */
  wedge?: { piece: string; rest: string };
  part?: number;
  piece?: { label: string; value: string };
  /** Atualizar valor: faixas ampliadas. */
  lens?: { y: number; height: number; color: string; text: string; ink: string }[];
}

/** Aporte, resgate, valor e exclusão: a mesma fatia, com um gesto diferente em cada uma. */
@Component({
  selector: "app-investment-action",
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent, MoneyInputDirective],
  templateUrl: "./investment-action.component.html",
  styleUrl: "./investment-action.component.scss",
})
export class InvestmentActionComponent implements OnInit, AfterViewInit {
  private readonly investmentsService = inject(InvestmentsService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly start = viewChild<ElementRef<HTMLElement>>("start");

  readonly action = input.required<InvestmentAction>();
  readonly investment = input.required<Investment>();
  readonly history = input<InvestmentContribution[]>([]);
  readonly accounts = input<Account[]>([]);
  readonly closed = output<void>();
  readonly done = output<void>();

  readonly isSaving = signal(false);
  readonly wasSubmitted = signal(false);
  readonly errorMessage = signal("");

  readonly form = this.formBuilder.nonNullable.group({ amount: [0], date: [toDateInput(new Date())], notes: [""], accountId: [""] });
  readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), { initialValue: this.form.getRawValue() });

  readonly noAccount = NO_ACCOUNT;
  readonly asMoney = (value: number | string): string => money(toNumber(value));
  readonly account = computed(() => this.accounts().find((account) => account.id === this.value().accountId) ?? null);

  readonly shell = RADIUS + SHELL;
  readonly crack = { left: crackSide(CRACK.left, -1), right: crackSide(CRACK.right, 1) };
  readonly grain = Array.from({ length: 9 }, (_, index) => 17 * (index + 1));
  readonly text = computed(() => TEXT[this.action()]);
  readonly color = computed(() => investmentVisual(this.investment()).color);
  readonly current = computed(() => toNumber(this.investment().currentAmount));
  readonly invested = computed(() => toNumber(this.investment().investedAmount));
  readonly available = computed(() => money(this.current()));
  readonly rings = computed(() => ringsOf(this.investment(), this.history()));

  readonly amountError = computed(() => {
    const { amount } = this.value();
    if (this.action() === "withdraw" && amount > this.current()) return "Valor do resgate excede o valor atual disponível.";
    const account = this.account();
    if (this.action() === "contribute" && account && amount > toNumber(account.currentBalance)) return `Saldo insuficiente em ${account.name}.`;
    if (!this.wasSubmitted() || amount > 0) return "";
    return this.action() === "value" || this.action() === "delete" ? "" : "Informe um valor maior que zero.";
  });
  readonly today = toDateInput(new Date());
  readonly dateError = computed(() => {
    if (this.action() === "value" || this.action() === "delete") return "";
    const { date } = this.value();
    return !date ? "Informe a data." : date > this.today ? "A data não pode ser futura." : "";
  });

  readonly accountError = computed(() => {
    if (this.value().accountId || (this.action() !== "contribute" && this.action() !== "withdraw")) return "";
    return this.action() === "contribute" ? "Escolha de onde sai o dinheiro." : "Escolha para onde vai o dinheiro.";
  });

  readonly slice = computed<Slice>(() => {
    const amount = this.action() === "delete" ? 0 : this.value().amount;
    const current = this.current();
    const invested = this.invested();
    const base: Slice = { circles: trunk(current, invested, this.rings(), RADIUS), shell: this.shell, before: 0, tag: null, main: { label: "Vale hoje", value: money(current) } };

    switch (this.action()) {
      case "contribute": {
        const after = current + amount;
        const outer = Math.min(252.8, RADIUS * share(after, Math.max(current, 0.01)));
        const inner = Math.min(RADIUS, outer * share(current, after || 1));
        return {
          ...base,
          circles: trunk(current, invested, this.rings(), inner),
          halves: [true, false].map((isTop) => ({ isTop, shell: halfRing(outer + SHELL, outer, isTop), wood: amount > 0 ? halfRing(outer, inner, isTop) : "" })),
          tag: amount > 0 ? { text: `+ ${money(amount)}` } : null,
          main: { label: "Fica valendo", value: money(after) },
        };
      }
      case "withdraw": {
        if (amount > current) return { ...base, before: Math.min(282, Math.max(RADIUS + SHELL + 8, RADIUS * share(amount, Math.max(current, 0.01)) + 4)), tag: { text: `Faltam ${money(amount - current)}`, isLoss: true } };
        const part = current > 0 ? amount / current : 0;
        const left = { label: "Fica valendo", value: money(current - amount) };
        if (part === 0) return { ...base, main: left };
        return { ...base, wedge: this.wedge(part), part, piece: { label: "Resgate", value: money(amount) }, tag: part < 0.13 ? { text: `− ${money(amount)}`, isLoss: true } : part > 0.72 && part < 1 ? { text: `Ficam ${left.value}` } : null, main: left };
      }
      case "value": {
        const radius = Math.min(262, Math.max(80, RADIUS * share(amount, Math.max(current, 0.01))));
        const wood = radius * Math.min(1, share(invested, Math.max(amount, 0.01)));
        const kept = Math.max(0, Math.min(current, amount) - invested);
        const old = radius * share(invested + kept, Math.max(amount, 0.01));
        const circles = trunk(Math.max(invested, 0.01), invested, this.rings(), wood);
        const bands: Circle[] = [];
        if (amount > current && amount > invested) bands.push({ key: "new", radius, color: "#c4f7db", isWood: false });
        if (kept > 0) bands.push({ key: "kept", radius: Math.min(radius, old), color: "#3fd08e", isWood: false });
        return { ...base, circles: [...bands, ...circles], shell: radius + SHELL, before: amount < current ? RADIUS + SHELL + 4 : 0, lens: this.lens(amount, current, invested), main: { label: "Fica valendo", value: money(amount) } };
      }
      default:
        return base;
    }
  });

  readonly rows = computed<{ label: string; value: string; tone?: "gain" | "loss" }[]>(() => {
    const { amount } = this.value();
    const account = this.account();
    const balance = (after: number) => (account && amount > 0 ? [{ label: `${account.name} fica com`, value: money(after) }] : []);
    switch (this.action()) {
      case "contribute":
        return [{ label: "Investido depois do aporte", value: money(this.invested() + amount) }, ...balance(toNumber(account?.currentBalance) - amount)];
      case "withdraw": {
        if (amount <= 0 || amount > this.current()) return [];
        const gain = amount - (this.invested() * amount) / this.current();
        const tone = gain < 0 ? ("loss" as const) : ("gain" as const);
        const result = Math.abs(gain) >= 0.005 ? [{ label: gain < 0 ? "Prejuízo neste resgate" : "Lucro neste resgate", value: money(Math.abs(gain)), tone }] : [];
        return [...result, ...balance(toNumber(account?.currentBalance) + amount)];
      }
      case "value": {
        const gain = amount - this.invested();
        const tone = gain < 0 ? "loss" : "gain";
        return [
          { label: "Valor anterior", value: money(this.current()) },
          { label: gain < 0 ? "Perdeu até hoje" : "Rendeu até hoje", value: money(Math.abs(gain)), tone },
          { label: "Rentabilidade", value: signedPercent(this.invested() > 0 ? (gain / this.invested()) * 100 : 0), tone },
        ];
      }
      case "delete":
        return [{ label: "Vale hoje", value: money(this.current()) }, ...[...this.rings()].reverse().map((ring) => ({ label: ring.label, value: money(ring.amount) }))];
      default:
        return [];
    }
  });

  ngOnInit(): void {
    if (this.action() === "value") this.form.controls.amount.setValue(this.current());
    const linked = this.investment().accountId;
    if (linked && this.accounts().some((account) => account.id === linked)) this.form.controls.accountId.setValue(linked);
  }

  ngAfterViewInit(): void {
    this.start()?.nativeElement.focus({ preventScroll: true });
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.isSaving() || this.amountError() || this.dateError() || this.accountError()) return;

    this.isSaving.set(true);
    this.request()
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: () => {
          this.host.classList.add("is-finishing");
          this.done.emit();
        },
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, this.text().failure)),
      });
  }

  private request(): Observable<unknown> {
    const { id } = this.investment();
    const { amount, date, notes } = this.value();
    const payload: AddContributionRequest = { amount, referenceDate: date, notes: notes.trim() || undefined, movementAccountId: this.account()?.id };
    switch (this.action()) {
      case "contribute":
        return this.investmentsService.addContribution(id, payload);
      case "withdraw":
        return this.investmentsService.withdraw(id, payload);
      case "value":
        return this.investmentsService.updateCurrentValue(id, { currentAmount: amount });
      case "delete":
        return this.investmentsService.delete(id);
    }
  }

  /** O pedaço que sai aponta para a esquerda; o ângulo é a parte do valor. */
  private wedge(part: number): NonNullable<Slice["wedge"]> {
    const half = Math.min(part, 0.9999) * Math.PI;
    const corner = (angle: number): string => `${-300 * Math.cos(angle)},${-300 * Math.sin(angle)}`;
    const arc = (from: number, to: number): string => Array.from({ length: 17 }, (_, index) => corner(from + ((to - from) * index) / 16)).join(" ");
    return { piece: `0,0 ${arc(-half, half)}`, rest: `0,0 ${arc(half, 2 * Math.PI - half)}` };
  }

  /** Faixas vistas na lupa: o que mudou agora e o que já existia, na proporção certa. */
  private lens(amount: number, current: number, invested: number): NonNullable<Slice["lens"]> {
    const change = Math.abs(amount - current);
    const gain = Math.min(amount, current) - invested;
    const parts: { size: number; color: string; text: string; ink: string }[] = [];
    if (amount > current && amount > invested) parts.push({ size: change, color: "#c4f7db", text: `+ ${money(change)}`, ink: "#063d27" });
    if (amount < current) parts.push({ size: change, color: "#ffd9d4", text: `− ${money(change)}`, ink: "#8f1a12" });
    if (gain > 0) parts.push({ size: gain, color: "#3fd08e", text: `${amount > current ? "Já rendia" : amount < current ? "Ainda rende" : "Rende"} ${money(gain)}`, ink: "#063d27" });

    const total = parts.reduce((sum, part) => sum + part.size, 0);
    const room = 122 - 36 * parts.length;
    let y = 80;
    return parts.map((part) => {
      const height = 36 + room * (part.size / total);
      const band = { y, height, color: part.color, text: part.text, ink: part.ink };
      y += height;
      return band;
    });
  }
}
