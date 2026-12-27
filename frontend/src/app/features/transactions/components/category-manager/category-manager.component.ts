import { CommonModule } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { Component, HostListener, inject, input, output, signal } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { finalize } from "rxjs";
import {
  Category,
  CategoryType,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from "../../../../core/models/category.model";
import { TransactionType } from "../../../../core/models/transaction.model";
import { CategoriesService } from "../../../../core/services/categories.service";
import { apiErrorMessage } from "../../utils/finance";

interface CategoryIconOption {
  value: string;
  label: string;
}

interface CategoryColorOption {
  value: string;
  label: string;
}

/** Janela de categorias ainda no visual antigo; só saiu de dentro da página de transações. */
@Component({
  selector: "app-category-manager",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./category-manager.component.html",
  styleUrl: "./category-manager.component.scss",
})
export class CategoryManagerComponent {
  private readonly categoriesService = inject(CategoriesService);
  private readonly formBuilder = inject(FormBuilder);

  readonly categories = input.required<Category[]>();
  readonly isLoading = input(false);
  readonly loadError = input("");
  readonly closed = output<void>();
  readonly changed = output<void>();

  readonly isClosing = signal(false);
  readonly isCreatingCategory = signal(false);
  readonly categoryCreateErrorMessage = signal("");
  readonly categoryMode = signal<"create" | "edit">("create");
  readonly selectedCategory = signal<Category | null>(null);

  readonly transactionTypes: { value: TransactionType; label: string; icon: string }[] = [
    { value: "INCOME", label: "Receita", icon: "arrow_downward" },
    { value: "EXPENSE", label: "Despesa", icon: "arrow_upward" },
    { value: "TRANSFER", label: "Transferência", icon: "swap_horiz" },
  ];

  readonly categoryIconOptions: CategoryIconOption[] = [
    { value: "category", label: "Geral" },
    { value: "shopping_cart", label: "Compras" },
    { value: "restaurant", label: "Restaurante" },
    { value: "directions_car", label: "Transporte" },
    { value: "home", label: "Casa" },
    { value: "medical_services", label: "Saude" },
    { value: "fitness_center", label: "Fitness" },
    { value: "school", label: "Estudos" },
    { value: "payments", label: "Pagamentos" },
    { value: "redeem", label: "Presentes" },
    { value: "flight", label: "Viagem" },
    { value: "savings", label: "Reserva" },
  ];

  readonly categoryColorOptions: CategoryColorOption[] = [
    { value: "#22C55E", label: "Verde" },
    { value: "#3B82F6", label: "Azul" },
    { value: "#F59E0B", label: "Amarelo" },
    { value: "#EF4444", label: "Vermelho" },
    { value: "#8B5CF6", label: "Roxo" },
    { value: "#EC4899", label: "Rosa" },
  ];

  readonly categoryForm = this.formBuilder.nonNullable.group({
    name: ["", [Validators.required, Validators.minLength(2)]],
    type: ["INCOME" as CategoryType, [Validators.required]],
    color: ["#22C55E"],
    icon: ["category"],
  });

  @HostListener("document:keydown.escape")
  close(): void {
    if (this.isCreatingCategory()) return;

    this.isClosing.set(true);
    window.setTimeout(() => this.closed.emit(), 220);
  }

  submitCategory(): void {
    this.categoryCreateErrorMessage.set("");

    if (this.categoryForm.invalid) {
      this.categoryForm.markAllAsTouched();
      this.categoryCreateErrorMessage.set("Preencha os campos obrigatorios para criar a categoria.");
      return;
    }

    const formValue = this.categoryForm.getRawValue();
    const payload: CreateCategoryRequest | UpdateCategoryRequest = {
      name: formValue.name.trim(),
      type: this.normalizeCategoryType(formValue.type),
    };
    const color = formValue.color.trim();
    const icon = formValue.icon.trim();

    if (color) {
      payload.color = color;
    }

    if (icon) {
      payload.icon = icon;
    }

    this.isCreatingCategory.set(true);

    const request = this.categoryMode() === "edit" && this.selectedCategory()
      ? this.categoriesService.update(this.selectedCategory()!.id, payload)
      : this.categoriesService.create(payload);

    request.pipe(
      finalize(() => {
        this.isCreatingCategory.set(false);
      })
    ).subscribe({
      next: () => {
        this.changed.emit();
        this.closed.emit();
      },
      error: (error: HttpErrorResponse) => {
        this.categoryCreateErrorMessage.set(apiErrorMessage(error, "Nao foi possivel criar a categoria."));
      },
    });
  }

  selectCategoryType(type: CategoryType): void {
    this.categoryForm.controls.type.setValue(this.normalizeCategoryType(type));
    this.categoryForm.controls.type.markAsDirty();
    this.categoryForm.controls.type.updateValueAndValidity();
    this.categoryCreateErrorMessage.set("");
  }

  selectCategoryIcon(icon: string): void {
    this.categoryForm.controls.icon.setValue(icon);
    this.categoryCreateErrorMessage.set("");
  }

  selectCategoryColor(color: string): void {
    this.categoryForm.controls.color.setValue(color);
    this.categoryCreateErrorMessage.set("");
  }

  editCategory(category: Category): void {
    this.categoryMode.set("edit");
    this.selectedCategory.set(category);
    this.categoryCreateErrorMessage.set("");
    this.categoryForm.reset({
      name: category.name,
      type: this.normalizeCategoryType(category.type),
      color: category.color || "#22C55E",
      icon: this.getCategoryIcon(category),
    });
  }

  categorySubmitLabel(): string {
    if (this.isCreatingCategory()) {
      return this.categoryMode() === "edit" ? "Salvando..." : "Criando...";
    }

    return this.categoryMode() === "edit" ? "Salvar categoria" : "Criar categoria";
  }

  isCustomCategoryColor(): boolean {
    return !this.categoryColorOptions.some((option) => option.value === this.categoryForm.controls.color.value);
  }

  hasCategoryFieldError(field: keyof typeof this.categoryForm.controls, error: string): boolean {
    const control = this.categoryForm.controls[field];
    return control.hasError(error) && (control.dirty || control.touched);
  }

  getCategoryIcon(category: Category): string {
    const icon = category.icon || "";
    const isKnownIcon = this.categoryIconOptions.some((option) => option.value === icon);
    return isKnownIcon ? icon : this.getTypeIcon(category.type);
  }

  getCategoryColor(category: Category): string {
    return category.color || this.getTypeColor(category.type);
  }

  getCategoryPreviewName(): string {
    const name = this.categoryForm.controls.name.value.trim();
    return name || "Minha Categoria";
  }

  getTypeLabel(type: TransactionType): string {
    const labels: Record<TransactionType, string> = {
      INCOME: "Receita",
      EXPENSE: "Despesa",
      TRANSFER: "Transferência",
    };

    return labels[this.normalizeCategoryType(type)];
  }

  getTypeIcon(type: TransactionType): string {
    const icons: Record<TransactionType, string> = {
      INCOME: "arrow_downward",
      EXPENSE: "arrow_upward",
      TRANSFER: "swap_horiz",
    };

    return icons[type];
  }

  getTypeColor(type: TransactionType): string {
    const colors: Record<TransactionType, string> = {
      INCOME: "#006E2F",
      EXPENSE: "#BA1A1A",
      TRANSFER: "#475569",
    };

    return colors[type];
  }

  private normalizeCategoryType(type: string): CategoryType {
    const normalizedType = type.toUpperCase();

    if (normalizedType === "INCOME" || normalizedType === "EXPENSE" || normalizedType === "TRANSFER") {
      return normalizedType;
    }

    return "EXPENSE";
  }
}
