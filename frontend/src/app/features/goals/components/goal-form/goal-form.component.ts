import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { finalize, map } from "rxjs";
import { CreateGoalRequest, Goal, GoalStatus } from "../../../../core/models/goal.model";
import { GoalsService } from "../../../../core/services/goals.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { folderColor } from "../../../../shared/utils/category-visual";
import { inkOn } from "../../../../shared/utils/color";
import { apiErrorMessage, joinWords, money, parseDay, toNumber } from "../../../../shared/utils/finance";
import { GOAL_COLORS, GOAL_ICONS, GOAL_STATUSES, INACTIVE_COLOR, asPercentage, floorsUntil, fullDate, goalVisual, isPast, perMonth, progressOf } from "../../utils/goal";

const plain = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Criar e editar: o elevador ao lado mostra até onde o dinheiro já chegou e quanto falta por mês. */
@Component({
  selector: "app-goal-form",
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent, MoneyInputDirective, CountUpDirective, SlidingPillDirective],
  templateUrl: "./goal-form.component.html",
  styleUrl: "./goal-form.component.scss",
})
export class GoalFormComponent implements OnInit, AfterViewInit {
  private readonly goalsService = inject(GoalsService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>("nameInput");

  /** Preenchida quando é edição. */
  readonly goal = input<Goal | null>(null);
  readonly closed = output<void>();
  readonly saved = output<void>();
  readonly deleteRequested = output<Goal>();

  readonly isSaving = signal(false);
  readonly wasSubmitted = signal(false);
  readonly errorMessage = signal("");

  readonly icons = GOAL_ICONS;
  readonly colors = GOAL_COLORS;
  readonly statuses = GOAL_STATUSES;
  readonly asMoney = money;
  readonly asPlain = (value: number): string => plain.format(value);
  readonly asWhole = asPercentage;
  readonly inkOn = inkOn;

  readonly form = this.formBuilder.nonNullable.group({
    name: [""],
    description: [""],
    targetAmount: [0],
    currentAmount: [0],
    dueDate: [""],
    status: ["ACTIVE" as GoalStatus],
    color: [GOAL_COLORS[0].toLowerCase()],
    icon: ["track_changes"],
  });
  readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), { initialValue: this.form.getRawValue() });

  readonly isEdit = computed(() => this.goal() !== null);
  readonly isCustomColor = computed(() => !this.colors.some((color) => color.toLowerCase() === this.value().color.toLowerCase()));
  readonly nameError = computed(() => {
    const { length } = this.value().name.trim();
    return length === 0 ? "Informe o nome da meta." : length < 2 ? "Use pelo menos 2 caracteres." : "";
  });
  readonly targetError = computed(() => (this.value().targetAmount > 0 ? "" : "O valor alvo deve ser maior que zero."));
  /** A API ainda não apaga o prazo de uma meta. Melhor avisar do que fingir que salvou. */
  readonly dueError = computed(() => (this.goal()?.dueDate && !this.value().dueDate ? "Dá para mudar o prazo, mas ainda não para tirar." : ""));
  readonly isInvalid = computed(() => !!(this.nameError() || this.targetError() || this.dueError()));

  readonly elevator = computed(() => {
    const value = this.value();
    const due = value.dueDate ? parseDay(value.dueDate) : null;
    const progress = progressOf(value.currentAmount, value.targetAmount);
    const monthly = perMonth(value.currentAmount, value.targetAmount, due);
    const visual = goalVisual({ name: "", icon: value.icon, color: value.color });
    const isBlank = !!this.nameError() && !!this.targetError();
    const missing = joinWords([this.nameError() && "o nome", this.targetError() && "o valor alvo"].filter(Boolean));
    const left = Math.max(0, value.targetAmount - value.currentAmount);

    const ground = missing
      ? { title: value.name.trim() || "Minha meta", detail: `Falta ${missing}` }
      : left === 0
        ? { title: "Meta batida", detail: "O elevador chegou ao último andar" }
        : monthly !== null
          ? { title: `${money(monthly)} por mês`, detail: `para chegar lá em ${fullDate(due!)}` }
          : { title: `Faltam ${money(left)}`, detail: due && isPast(due) ? "O prazo já passou" : "Sem prazo para chegar lá" };

    return {
      progress,
      percentage: progress * 100,
      icon: visual.icon,
      color: isBlank ? INACTIVE_COLOR : visual.color,
      fill: folderColor(visual.color, 0),
      ground,
      floors: missing.includes("alvo") ? [] : floorsUntil(value.currentAmount, value.targetAmount, due),
      top: this.targetError() ? null : due ? new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(due).slice(0, 3) : "alvo",
      showsToday: !this.targetError() && 1 - progress > 0.065,
    };
  });

  ngOnInit(): void {
    const goal = this.goal();
    if (!goal) return;

    const visual = goalVisual(goal);
    this.form.reset({
      name: goal.name,
      description: goal.description ?? "",
      targetAmount: toNumber(goal.targetAmount),
      currentAmount: toNumber(goal.currentAmount),
      dueDate: goal.dueDate?.slice(0, 10) ?? "",
      status: goal.status,
      color: goal.color && goal.color !== GOAL_COLORS[0] ? goal.color : visual.color,
      icon: this.icons.find((option) => option.icon === visual.icon)?.value ?? goal.icon ?? "track_changes",
    });
  }

  ngAfterViewInit(): void {
    if (!this.isEdit()) this.nameInput().nativeElement.focus({ preventScroll: true });
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.isSaving() || this.isInvalid()) return;

    const value = this.value();
    const goal = this.goal();
    const description = value.description.trim();
    const payload: CreateGoalRequest = {
      name: value.name.trim(),
      targetAmount: value.targetAmount,
      currentAmount: value.currentAmount,
      color: value.color.toLowerCase(),
      icon: value.icon,
      ...((description || goal?.description) && { description }),
      ...(value.dueDate && { dueDate: value.dueDate }),
    };

    this.isSaving.set(true);
    (goal ? this.goalsService.update(goal.id, { ...payload, status: value.status }) : this.goalsService.create(payload)).pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: () => {
        this.host.classList.add("is-finishing");
        this.saved.emit();
      },
      error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar a meta. Tente de novo.")),
    });
  }
}
