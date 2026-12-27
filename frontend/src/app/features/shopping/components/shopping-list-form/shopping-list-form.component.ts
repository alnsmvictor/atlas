import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, OnInit, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { finalize } from "rxjs";
import { Category } from "../../../../core/models/category.model";
import { ShoppingList } from "../../../../core/models/shopping.model";
import { CategoriesService } from "../../../../core/services/categories.service";
import { ShoppingService } from "../../../../core/services/shopping.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { getCategoryVisual, solidColor } from "../../../../shared/utils/category-visual";
import { apiErrorMessage } from "../../../../shared/utils/finance";

/** Criar, renomear e excluir uma lista. */
@Component({
  selector: "app-shopping-list-form",
  standalone: true,
  imports: [FormsModule, RouterLink, IconComponent],
  templateUrl: "./shopping-list-form.component.html",
  styleUrl: "../shopping-window.scss",
})
export class ShoppingListFormComponent implements OnInit, AfterViewInit {
  private readonly shopping = inject(ShoppingService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>("nameInput");

  /** Preenchida quando é edição. */
  readonly list = input<ShoppingList | null>(null);
  readonly closed = output<void>();
  readonly saved = output<ShoppingList>();
  readonly deleted = output<string>();

  readonly name = signal("");
  readonly categoryId = signal("");
  readonly categories = signal<Category[] | null>(null);
  readonly wasSubmitted = signal(false);
  readonly isSaving = signal(false);
  readonly isConfirming = signal(false);
  readonly errorMessage = signal("");

  readonly title = computed(() => (this.isConfirming() ? `Excluir ${this.list()?.name}?` : this.list() ? "Editar lista" : "Nova lista"));
  readonly nameError = computed(() => (this.name().trim().length >= 2 ? "" : this.name().trim() ? "Use pelo menos 2 caracteres." : "Informe o nome da lista."));
  readonly seal = computed(() => {
    const visual = getCategoryVisual(this.categories()?.find((category) => category.id === this.categoryId()) ?? this.list()?.category);
    return { icon: visual.icon, color: solidColor(visual) };
  });

  ngOnInit(): void {
    const list = this.list();
    if (list) {
      this.name.set(list.name);
      this.categoryId.set(list.category.id);
    }

    this.categoriesService.getAll().subscribe({
      next: (categories) => {
        const expenses = categories.filter((category) => category.type === "EXPENSE");
        this.categories.set(expenses);
        // A maioria das listas é de mercado: já começa nela quando existir.
        if (!this.categoryId()) this.categoryId.set(expenses.find((category) => /mercado/i.test(category.name))?.id ?? "");
      },
      error: () => this.errorMessage.set("Não foi possível carregar as categorias. Feche e abra de novo."),
    });
  }

  ngAfterViewInit(): void {
    if (!this.list()) this.nameInput()?.nativeElement.focus({ preventScroll: true });
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.isSaving() || this.nameError() || !this.categoryId()) return;

    const list = this.list();
    const data = { name: this.name().trim(), categoryId: this.categoryId() };
    this.isSaving.set(true);
    (list ? this.shopping.update(list.id, data) : this.shopping.create(data)).pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: (saved) => {
        this.host.classList.add("is-finishing");
        this.saved.emit(saved);
      },
      error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar a lista. Tente de novo.")),
    });
  }

  remove(): void {
    const id = this.list()!.id;
    this.errorMessage.set("");
    this.isSaving.set(true);
    this.shopping.delete(id).pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: () => this.deleted.emit(id),
      error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível excluir a lista. Tente de novo.")),
    });
  }
}
