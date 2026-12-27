import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { finalize } from "rxjs";
import { Goal } from "../../../../core/models/goal.model";
import { GoalsService } from "../../../../core/services/goals.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { MotionService } from "../../../../shared/motion/motion";
import { folderColor } from "../../../../shared/utils/category-visual";
import { money, toNumber } from "../../../../shared/utils/finance";
import { EmptyElevatorComponent } from "../../components/empty-elevator/empty-elevator.component";
import { GoalDeleteComponent } from "../../components/goal-delete/goal-delete.component";
import { GoalFormComponent } from "../../components/goal-form/goal-form.component";
import { INACTIVE_COLOR, asPercentage, dueDateOf, fullDate, goalVisual, isPast, perMonth, progressOf, savedIn } from "../../utils/goal";

const PER_ROW = 3;

@Component({
  selector: "app-goals-page",
  standalone: true,
  imports: [IconComponent, CountUpDirective, EmptyElevatorComponent, GoalDeleteComponent, GoalFormComponent],
  templateUrl: "./goals.page.html",
  styleUrl: "./goals.page.scss",
})
export class GoalsPage implements OnInit {
  private readonly goalsService = inject(GoalsService);
  private readonly motion = inject(MotionService);

  readonly goals = signal<Goal[]>([]);
  readonly hasLoaded = signal(false);
  readonly errorMessage = signal("");
  readonly isFirstVisit = this.motion.firstVisit("metas");

  readonly isFormOpen = signal(false);
  readonly goalToEdit = signal<Goal | null>(null);
  readonly goalToDelete = signal<Goal | null>(null);

  readonly levels = [0, 25, 50, 75, 100];
  readonly asMoney = money;
  readonly asWhole = asPercentage;

  readonly shafts = computed(() =>
    this.goals()
      .filter((goal) => goal.status === "ACTIVE")
      .map((goal) => {
        const target = toNumber(goal.targetAmount);
        const saved = toNumber(goal.currentAmount);
        const due = dueDateOf(goal);
        const progress = progressOf(saved, target);
        const monthly = perMonth(saved, target, due);
        const visual = goalVisual(goal);
        return {
          goal,
          ...visual,
          fill: folderColor(visual.color, 0),
          progress,
          percentage: progress * 100,
          saved,
          target,
          left: Math.max(0, target - saved),
          monthly,
          plan: monthly !== null ? { label: "Por mês", value: money(monthly) } : { label: "Prazo", value: progress >= 1 ? "Meta batida" : !due ? "Sem prazo" : "Já venceu" },
          due: !due ? "Sem prazo" : fullDate(due),
          dueLine: !due ? "Sem prazo" : `${isPast(due) ? "Venceu em" : "Até"} ${fullDate(due)}`,
          shortName: goal.name.split(" ")[0],
        };
      }),
  );
  /** Cada prédio tem até três elevadores. */
  readonly buildings = computed(() => {
    const shafts = this.shafts();
    return Array.from({ length: Math.ceil(shafts.length / PER_ROW) }, (_, index) => shafts.slice(index * PER_ROW, (index + 1) * PER_ROW));
  });
  readonly finished = computed(() =>
    (["COMPLETED", "CANCELED"] as const).map((status) => ({
      status,
      title: status === "COMPLETED" ? "Concluídas" : "Canceladas",
      empty: status === "COMPLETED" ? "Quando uma meta chegar ao topo, ela aparece aqui." : "Nenhuma meta cancelada.",
      goals: this.goals()
        .filter((goal) => goal.status === status)
        .map((goal) => {
          const visual = goalVisual(goal);
          const amounts = `${money(toNumber(goal.currentAmount))} de ${money(toNumber(goal.targetAmount))}`;
          return { goal, icon: visual.icon, color: status === "COMPLETED" ? visual.color : INACTIVE_COLOR, detail: status === "COMPLETED" ? amounts : `Parou em ${amounts}` };
        }),
    })),
  );
  readonly totals = computed(() => {
    const saved = savedIn(this.goals());
    const target = this.goals().reduce((sum, goal) => sum + toNumber(goal.targetAmount), 0);
    return { saved, target, progress: progressOf(saved, target) * 100, completed: this.goals().filter((goal) => goal.status === "COMPLETED").length };
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.errorMessage.set("");
    this.goalsService
      .getAll()
      .pipe(finalize(() => this.hasLoaded.set(true)))
      .subscribe({
        next: (goals) => this.goals.set(goals),
        error: () => this.errorMessage.set("Não foi possível carregar suas metas."),
      });
  }

  openForm(goal: Goal | null = null): void {
    this.goalToEdit.set(goal);
    this.isFormOpen.set(true);
  }

  askToDelete(goal: Goal): void {
    this.isFormOpen.set(false);
    this.goalToDelete.set(goal);
  }

  onSaved(): void {
    this.isFormOpen.set(false);
    this.load();
  }

  onDeleted(): void {
    this.goalToDelete.set(null);
    this.load();
  }
}
