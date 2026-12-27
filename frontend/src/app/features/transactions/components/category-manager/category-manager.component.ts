import { NgTemplateOutlet } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { inkOn } from "../../../../shared/utils/color";
import { AfterViewInit, Component, ElementRef, HostListener, Injector, afterNextRender, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { finalize, map } from "rxjs";
import { Category, CategoryType, CreateCategoryRequest } from "../../../../core/models/category.model";
import { CategoriesService } from "../../../../core/services/categories.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { EASE_OBJECT, MotionService } from "../../../../shared/motion/motion";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import {
  CATEGORY_ICONS,
  DEFAULT_CATEGORY_COLOR,
  DEFAULT_CATEGORY_ICON,
  getCategoryVisual,
  iconOf,
  markAsChosen,
  stampChoice,
} from "../../../../shared/utils/category-visual";
import { apiErrorMessage } from "../../../../shared/utils/finance";
import { StampComponent } from "./stamp.component";

const normalize = (name: string): string => name.trim().toLocaleLowerCase("pt-BR");

@Component({
  selector: "app-category-manager",
  standalone: true,
  imports: [NgTemplateOutlet, ReactiveFormsModule, IconComponent, SlidingPillDirective, StampComponent],
  templateUrl: "./category-manager.component.html",
  styleUrl: "./category-manager.component.scss",
})
export class CategoryManagerComponent implements AfterViewInit {
  private readonly categoriesService = inject(CategoriesService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly motion = inject(MotionService);
  private readonly injector = inject(Injector);
  private readonly proof = viewChild.required<ElementRef<HTMLElement>>("proof");
  private readonly stamp = viewChild.required("stamp", { read: ElementRef<HTMLElement> });
  private readonly mark = viewChild.required<ElementRef<HTMLElement>>("mark");
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>("nameInput");
  private running: Animation[] = [];

  readonly categories = input.required<Category[]>();
  readonly isLoading = input(false);
  readonly loadError = input("");
  readonly closed = output<void>();
  readonly changed = output<void>();

  readonly isSaving = signal(false);
  readonly wasSubmitted = signal(false);
  readonly errorMessage = signal("");
  readonly notice = signal("");
  readonly selected = signal<Category | null>(null);
  /** O carimbo recém-salvo cai na estante. */
  readonly landedId = signal("");

  readonly icons = CATEGORY_ICONS;
  readonly inkOn = inkOn;
  readonly colors = [
    { value: DEFAULT_CATEGORY_COLOR, label: "Verde" },
    { value: "#3B82F6", label: "Azul" },
    { value: "#F59E0B", label: "Amarelo" },
    { value: "#EF4444", label: "Vermelho" },
    { value: "#8B5CF6", label: "Roxo" },
    { value: "#EC4899", label: "Rosa" },
  ];
  readonly types: { value: CategoryType; label: string }[] = [
    { value: "INCOME", label: "Receita" },
    { value: "EXPENSE", label: "Despesa" },
    { value: "TRANSFER", label: "Transferência" },
  ];

  readonly form = this.formBuilder.nonNullable.group({
    name: [""],
    type: ["INCOME" as CategoryType],
    color: [DEFAULT_CATEGORY_COLOR],
    icon: [DEFAULT_CATEGORY_ICON],
  });
  readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });

  readonly isCustomColor = computed(() => !this.colors.some((color) => color.value === this.value().color.toUpperCase()));
  readonly previewIcon = computed(() => iconOf(this.value().icon));

  readonly groups = computed(() =>
    [
      { type: "EXPENSE", title: "Despesas" },
      { type: "INCOME", title: "Receitas" },
      { type: "TRANSFER", title: "Transferências" },
    ].map((group) => ({
      ...group,
      stamps: this.categories()
        .filter((category) => category.type.toUpperCase() === group.type)
        .map((category) => ({ category, visual: getCategoryVisual(category, category.type) })),
    })),
  );

  readonly nameError = computed(() => {
    const name = this.value().name.trim();
    if (!name) return "Informe o nome da categoria.";
    if (name.length < 2) return "Use pelo menos 2 caracteres.";

    const isRepeated = this.categories().some(
      (category) => category.id !== this.selected()?.id && normalize(category.name) === normalize(name),
    );
    return isRepeated ? "Esta categoria já existe neste espaço." : "";
  });

  ngAfterViewInit(): void {
    this.nameInput().nativeElement.focus({ preventScroll: true });
    this.press();
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  chooseIcon(icon: string): void {
    if (icon === this.value().icon) return;
    this.form.controls.icon.setValue(icon);
    this.press();
  }

  chooseColor(color: string): void {
    if (color === this.value().color) return;
    this.form.controls.color.setValue(color);
    this.press();
  }

  /** Editar tira o carimbo da estante; tocar no lugar vazio devolve e começa uma categoria nova. */
  pick(category: Category, event: Event): void {
    if (this.isSaving()) return;
    if (this.selected()?.id === category.id) {
      this.startNew(category.type);
      this.press();
      return;
    }

    const from = (event.currentTarget as HTMLElement).querySelector("app-stamp")?.getBoundingClientRect();
    this.selected.set(category);
    this.landedId.set("");
    this.wasSubmitted.set(false);
    this.errorMessage.set("");
    this.notice.set("");
    this.form.reset({
      name: category.name,
      type: category.type.toUpperCase() as CategoryType,
      ...stampChoice(getCategoryVisual(category, category.type)),
    });
    afterNextRender(() => this.fly(from), { injector: this.injector });
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    this.notice.set("");
    if (this.nameError() || this.isSaving()) return;

    const { name, type, color, icon } = this.value();
    const payload: CreateCategoryRequest = { name: name.trim(), type, icon, color: markAsChosen(color) };
    const selected = this.selected();
    const request = selected ? this.categoriesService.update(selected.id, payload) : this.categoriesService.create(payload);

    this.isSaving.set(true);
    request.pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: (category) => {
        this.press();
        this.landedId.set(category?.id ?? "");
        this.changed.emit();
        this.startNew(type);
        this.notice.set(`${payload.name} ${selected ? "foi atualizada" : "entrou na estante"}.`);
      },
      error: (error: HttpErrorResponse) =>
        this.errorMessage.set(
          error.status === 409
            ? "Esta categoria já existe neste espaço."
            : apiErrorMessage(error, "Não foi possível salvar a categoria. Tente de novo."),
        ),
    });
  }

  private startNew(type: CategoryType): void {
    this.selected.set(null);
    this.wasSubmitted.set(false);
    this.errorMessage.set("");
    this.notice.set("");
    this.form.reset({ name: "", type: type.toUpperCase() as CategoryType, color: DEFAULT_CATEGORY_COLOR, icon: DEFAULT_CATEGORY_ICON });
  }

  private stop(): void {
    this.running.forEach((animation) => animation.cancel());
    this.running = [];
  }

  /** O carimbo vai até o papel, bate, e a marca aparece no toque. */
  private press(): void {
    this.stop();
    if (this.motion.reduced) return;

    const stamp = this.stamp().nativeElement as HTMLElement;
    const mark = this.mark().nativeElement;
    const x = mark.offsetLeft + mark.offsetWidth / 2 - (stamp.offsetLeft + stamp.offsetWidth / 2);
    const y = mark.offsetTop + mark.offsetHeight / 2 - (stamp.offsetTop + stamp.offsetHeight) + 8;

    this.running = [
      stamp.animate(
        [
          { transform: "none" },
          { transform: `translate(${x}px, ${y - 34}px)`, offset: 0.38, easing: "ease-in" },
          { transform: `translate(${x}px, ${y}px)`, offset: 0.5 },
          { transform: `translate(${x}px, ${y}px)`, offset: 0.58 },
          { transform: "none" },
        ],
        { duration: 700, easing: EASE_OBJECT },
      ),
      mark.animate([{ opacity: 0 }, { opacity: 0, offset: 0.54 }, { opacity: 1, offset: 0.56 }, { opacity: 1 }], 700),
    ];
  }

  private fly(from: DOMRect | undefined): void {
    this.stop();
    const stamp = this.stamp().nativeElement as HTMLElement;
    const to = stamp.getBoundingClientRect();
    const isVisible = to.bottom > 0 && to.top < window.innerHeight;

    if (!from || this.motion.reduced || !isVisible) {
      // No celular a folha fica abaixo da estante.
      this.proof().nativeElement.scrollIntoView({ block: "start", behavior: this.motion.reduced ? "auto" : "smooth" });
      this.press();
      return;
    }

    const flight = stamp.animate(
      [
        { transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` },
        { transformOrigin: "0 0", transform: "none" },
      ],
      { duration: 460, easing: EASE_OBJECT },
    );
    this.running = [flight, this.mark().nativeElement.animate([{ opacity: 0 }, { opacity: 0 }], 460)];
    flight.onfinish = () => this.press();
  }
}
