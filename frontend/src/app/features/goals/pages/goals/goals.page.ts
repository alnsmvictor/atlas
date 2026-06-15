import { CommonModule } from "@angular/common";
import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { finalize } from "rxjs";
import {
  CreateGoalRequest,
  Goal,
  GoalStatus,
  UpdateGoalRequest,
} from "../../../../core/models/goal.model";
import { GoalsService } from "../../../../core/services/goals.service";

type GoalModalMode = "create" | "edit";

interface GoalSummaryCard {
  icon: string;
  label: string;
  value: string;
  helper: string;
  tone: "primary" | "neutral" | "success";
}

@Component({
  selector: "app-goals-page",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./goals.page.html",
  styleUrl: "./goals.page.scss",
})
export class GoalsPage implements OnInit {
  private readonly goalsService = inject(GoalsService);
  private readonly formBuilder = inject(FormBuilder);

  readonly goals = signal<Goal[]>([]);
  readonly isLoading = signal(false);
  readonly isSubmitting = signal(false);
  readonly isDeleting = signal(false);
  readonly isGoalModalOpen = signal(false);
  readonly isGoalModalClosing = signal(false);
  readonly selectedGoal = signal<Goal | null>(null);
  readonly goalToDelete = signal<Goal | null>(null);
  readonly mode = signal<GoalModalMode>("create");
  readonly activeGoalsLimit = signal(6);
  readonly completedGoalsLimit = signal(4);
  readonly canceledGoalsLimit = signal(4);
  readonly errorMessage = signal("");
  readonly modalErrorMessage = signal("");
  readonly deleteErrorMessage = signal("");

  readonly goalStatuses: { value: GoalStatus; label: string }[] = [
    { value: "ACTIVE", label: "Ativa" },
    { value: "COMPLETED", label: "Concluida" },
    { value: "CANCELED", label: "Cancelada" },
  ];

  readonly goalIconOptions = [
    "track_changes",
    "savings",
    "health_and_safety",
    "flight_takeoff",
    "directions_car",
    "home",
    "school",
    "laptop_mac",
    "workspace_premium",
    "celebration",
  ];

  readonly goalColorOptions = [
    "#22C55E",
    "#006E2F",
    "#3B82F6",
    "#8B5CF6",
    "#F59E0B",
    "#EF4444",
  ];

  readonly goalForm = this.formBuilder.nonNullable.group({
    name: ["", [Validators.required, Validators.minLength(2)]],
    description: [""],
    targetAmount: [0, [Validators.required, Validators.min(0.01)]],
    currentAmount: [0, [Validators.required, Validators.min(0)]],
    status: ["ACTIVE" as GoalStatus, [Validators.required]],
    dueDate: [""],
    color: ["#22C55E"],
    icon: ["track_changes"],
  });

  readonly activeGoals = computed(() =>
    this.goals().filter((goal) => goal.status === "ACTIVE")
  );

  readonly completedGoals = computed(() =>
    this.goals().filter((goal) => goal.status === "COMPLETED")
  );

  readonly canceledGoals = computed(() =>
    this.goals().filter((goal) => goal.status === "CANCELED")
  );

  readonly totalTarget = computed(() =>
    this.goals().reduce((total, goal) => total + this.toNumber(goal.targetAmount), 0)
  );

  readonly totalCurrent = computed(() =>
    this.goals().reduce((total, goal) => total + this.toNumber(goal.currentAmount), 0)
  );

  readonly overallProgress = computed(() => {
    const target = this.totalTarget();
    return target > 0 ? Math.round((this.totalCurrent() / target) * 100) : 0;
  });

  readonly summaryCards = computed<GoalSummaryCard[]>(() => [
    {
      icon: "flag",
      label: "Valor total das metas",
      value: this.formatCurrency(this.totalTarget()),
      helper: `${this.goals().length} meta(s) cadastrada(s)`,
      tone: "primary",
    },
    {
      icon: "savings",
      label: "Total acumulado",
      value: this.formatCurrency(this.totalCurrent()),
      helper: `${this.getLimitedProgress(this.overallProgress())}% do objetivo geral`,
      tone: "neutral",
    },
    {
      icon: "workspace_premium",
      label: "Metas concluidas",
      value: `${this.completedGoals().length}`,
      helper: `de ${this.goals().length} meta(s) totais`,
      tone: "success",
    },
  ]);

  ngOnInit(): void {
    this.loadGoals();
  }

  loadGoals(): void {
    this.isLoading.set(true);
    this.errorMessage.set("");

    this.goalsService.getAll().pipe(
      finalize(() => {
        this.isLoading.set(false);
      })
    ).subscribe({
      next: (goals) => {
        this.goals.set(goals);
        this.activeGoalsLimit.set(6);
        this.completedGoalsLimit.set(4);
        this.canceledGoalsLimit.set(4);
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel carregar suas metas.");
      },
    });
  }

  openCreateModal(): void {
    this.mode.set("create");
    this.selectedGoal.set(null);
    this.modalErrorMessage.set("");
    this.resetGoalForm();
    this.isGoalModalClosing.set(false);
    this.isGoalModalOpen.set(true);
  }

  openEditModal(goal: Goal): void {
    this.mode.set("edit");
    this.selectedGoal.set(goal);
    this.modalErrorMessage.set("");
    this.fillGoalForm(goal);
    this.isGoalModalClosing.set(false);
    this.isGoalModalOpen.set(true);
  }

  closeGoalModal(): void {
    if (this.isSubmitting()) {
      return;
    }

    this.isGoalModalClosing.set(true);
    window.setTimeout(() => {
      this.isGoalModalOpen.set(false);
      this.isGoalModalClosing.set(false);
      this.modalErrorMessage.set("");
      this.mode.set("create");
      this.selectedGoal.set(null);
      this.resetGoalForm();
    }, 220);
  }

  submitGoal(): void {
    this.modalErrorMessage.set("");

    if (this.goalForm.invalid) {
      this.goalForm.markAllAsTouched();
      this.modalErrorMessage.set("Preencha os campos obrigatorios para salvar a meta.");
      return;
    }

    if (this.mode() === "edit") {
      this.updateGoal();
      return;
    }

    this.createGoal();
  }

  openDeleteConfirmation(goal: Goal): void {
    this.deleteErrorMessage.set("");
    this.goalToDelete.set(goal);
  }

  closeDeleteConfirmation(): void {
    if (this.isDeleting()) {
      return;
    }

    this.goalToDelete.set(null);
    this.deleteErrorMessage.set("");
  }

  confirmDeleteGoal(): void {
    const goal = this.goalToDelete();

    if (!goal) {
      return;
    }

    this.isDeleting.set(true);
    this.deleteErrorMessage.set("");

    this.goalsService.delete(goal.id).pipe(
      finalize(() => {
        this.isDeleting.set(false);
      })
    ).subscribe({
      next: () => {
        this.goalToDelete.set(null);
        this.loadGoals();
      },
      error: () => {
        this.deleteErrorMessage.set("Nao foi possivel excluir esta meta.");
      },
    });
  }

  selectGoalIcon(icon: string): void {
    this.goalForm.controls.icon.setValue(icon);
  }

  selectGoalColor(color: string): void {
    this.goalForm.controls.color.setValue(color);
  }

  isCustomGoalColor(): boolean {
    return !this.goalColorOptions.includes(this.goalForm.controls.color.value);
  }

  hasFieldError(field: keyof typeof this.goalForm.controls, error: string): boolean {
    const control = this.goalForm.controls[field];
    return control.hasError(error) && (control.dirty || control.touched);
  }

  getProgress(goal: Goal): number {
    if (typeof goal.progress === "number" && Number.isFinite(goal.progress)) {
      return Math.round(goal.progress);
    }

    const target = this.toNumber(goal.targetAmount);
    const current = this.toNumber(goal.currentAmount);

    return target > 0 ? Math.round((current / target) * 100) : 0;
  }

  getLimitedProgress(progress: number): number {
    return Math.min(Math.max(progress, 0), 100);
  }

  getGoalIcon(goal: Goal): string {
    return goal.icon || "track_changes";
  }

  getGoalColor(goal: Goal): string {
    return goal.color || "#22C55E";
  }

  getStatusLabel(status: GoalStatus): string {
    const labels: Record<GoalStatus, string> = {
      ACTIVE: "Ativa",
      COMPLETED: "Concluida",
      CANCELED: "Cancelada",
    };

    return labels[status];
  }

  formatCurrency(value: number | string): string {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(this.toNumber(value));
  }

  formatDueDate(date: string | null): string {
    if (!date) {
      return "Sem prazo";
    }

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Sem prazo";
    }

    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(parsedDate);
  }

  visibleActiveGoals(): Goal[] {
    return this.activeGoals().slice(0, this.activeGoalsLimit());
  }

  visibleCompletedGoals(): Goal[] {
    return this.completedGoals().slice(0, this.completedGoalsLimit());
  }

  visibleCanceledGoals(): Goal[] {
    return this.canceledGoals().slice(0, this.canceledGoalsLimit());
  }

  canShowMoreActiveGoals(): boolean {
    return this.activeGoals().length > this.activeGoalsLimit();
  }

  canShowMoreCompletedGoals(): boolean {
    return this.completedGoals().length > this.completedGoalsLimit();
  }

  canShowMoreCanceledGoals(): boolean {
    return this.canceledGoals().length > this.canceledGoalsLimit();
  }

  showMoreActiveGoals(): void {
    this.activeGoalsLimit.update((limit) => limit + 6);
  }

  showMoreCompletedGoals(): void {
    this.completedGoalsLimit.update((limit) => limit + 4);
  }

  showMoreCanceledGoals(): void {
    this.canceledGoalsLimit.update((limit) => limit + 4);
  }

  private createGoal(): void {
    const payload = this.buildCreatePayload();
    this.isSubmitting.set(true);

    this.goalsService.create(payload).pipe(
      finalize(() => {
        this.isSubmitting.set(false);
      })
    ).subscribe({
      next: () => {
        this.finishSubmit();
      },
      error: () => {
        this.modalErrorMessage.set("Nao foi possivel salvar esta meta.");
      },
    });
  }

  private updateGoal(): void {
    const goal = this.selectedGoal();

    if (!goal) {
      this.modalErrorMessage.set("Nao foi possivel salvar esta meta.");
      return;
    }

    const payload = this.buildUpdatePayload();
    this.isSubmitting.set(true);

    this.goalsService.update(goal.id, payload).pipe(
      finalize(() => {
        this.isSubmitting.set(false);
      })
    ).subscribe({
      next: () => {
        this.finishSubmit();
      },
      error: () => {
        this.modalErrorMessage.set("Nao foi possivel salvar esta meta.");
      },
    });
  }

  private finishSubmit(): void {
    this.isGoalModalOpen.set(false);
    this.isGoalModalClosing.set(false);
    this.mode.set("create");
    this.selectedGoal.set(null);
    this.resetGoalForm();
    this.loadGoals();
  }

  private buildCreatePayload(): CreateGoalRequest {
    const formValue = this.goalForm.getRawValue();
    const payload: CreateGoalRequest = {
      name: formValue.name.trim(),
      targetAmount: this.toNumber(formValue.targetAmount),
      currentAmount: this.toNumber(formValue.currentAmount),
    };

    this.assignOptionalFields(payload, formValue);
    return payload;
  }

  private buildUpdatePayload(): UpdateGoalRequest {
    const formValue = this.goalForm.getRawValue();
    const payload: UpdateGoalRequest = {
      name: formValue.name.trim(),
      targetAmount: this.toNumber(formValue.targetAmount),
      currentAmount: this.toNumber(formValue.currentAmount),
      status: formValue.status,
    };

    this.assignOptionalFields(payload, formValue);
    return payload;
  }

  private assignOptionalFields(
    payload: CreateGoalRequest | UpdateGoalRequest,
    formValue: ReturnType<typeof this.goalForm.getRawValue>
  ): void {
    const description = formValue.description.trim();
    const dueDate = formValue.dueDate.trim();
    const color = formValue.color.trim();
    const icon = formValue.icon.trim();

    if (description) {
      payload.description = description;
    }

    if (dueDate) {
      payload.dueDate = dueDate;
    }

    if (color) {
      payload.color = color;
    }

    if (icon) {
      payload.icon = icon;
    }
  }

  private fillGoalForm(goal: Goal): void {
    this.goalForm.reset({
      name: goal.name,
      description: goal.description ?? "",
      targetAmount: this.toNumber(goal.targetAmount),
      currentAmount: this.toNumber(goal.currentAmount),
      status: goal.status,
      dueDate: this.formatDateInput(goal.dueDate),
      color: goal.color || "#22C55E",
      icon: goal.icon || "track_changes",
    });
  }

  private resetGoalForm(): void {
    this.goalForm.reset({
      name: "",
      description: "",
      targetAmount: 0,
      currentAmount: 0,
      status: "ACTIVE",
      dueDate: "",
      color: "#22C55E",
      icon: "track_changes",
    });
  }

  private formatDateInput(date: string | null): string {
    if (!date) {
      return "";
    }

    const dateOnly = date.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(dateOnly) ? dateOnly : "";
  }

  private toNumber(value: number | string): number {
    const amount = Number(value);
    return Number.isFinite(amount) ? amount : 0;
  }
}
