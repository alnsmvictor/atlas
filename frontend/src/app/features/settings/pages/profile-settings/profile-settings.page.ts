import { CommonModule } from "@angular/common";
import { Component, OnInit, inject, signal } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router } from "@angular/router";
import { finalize } from "rxjs";
import { User } from "../../../../core/models/user.model";
import { AuthService } from "../../../../core/services/auth.service";
import { UsersService } from "../../../../core/services/users.service";

@Component({
  selector: "app-profile-settings-page",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./profile-settings.page.html",
  styleUrl: "./profile-settings.page.scss",
})
export class ProfileSettingsPage implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly usersService = inject(UsersService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly user = signal<User | null>(null);
  readonly isLoading = signal(false);
  readonly isSaving = signal(false);
  readonly isDeleting = signal(false);
  readonly isDeleteModalOpen = signal(false);
  readonly errorMessage = signal("");
  readonly successMessage = signal("");
  readonly deleteErrorMessage = signal("");

  readonly profileForm = this.formBuilder.nonNullable.group({
    name: ["", [Validators.required, Validators.minLength(2)]],
    email: ["", [Validators.required, Validators.email]],
  });

  readonly deleteForm = this.formBuilder.nonNullable.group({
    confirmationEmail: ["", [Validators.required]],
  });

  canDelete(): boolean {
    const email = this.user()?.email ?? "";
    return this.deleteForm.controls.confirmationEmail.value.trim().toLowerCase() === email.toLowerCase();
  }

  ngOnInit(): void {
    this.loadProfile();
  }

  loadProfile(): void {
    this.isLoading.set(true);
    this.errorMessage.set("");
    this.successMessage.set("");

    this.usersService.me().pipe(
      finalize(() => {
        this.isLoading.set(false);
      })
    ).subscribe({
      next: (user) => {
        this.user.set(user);
        this.profileForm.reset({
          name: user.name,
          email: user.email,
        });
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel carregar seu perfil.");
      },
    });
  }

  submitProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      this.errorMessage.set("Preencha nome e email corretamente.");
      return;
    }

    const formValue = this.profileForm.getRawValue();

    this.isSaving.set(true);
    this.errorMessage.set("");
    this.successMessage.set("");

    this.usersService.updateProfile({
      name: formValue.name.trim(),
      email: formValue.email.trim(),
    }).pipe(
      finalize(() => {
        this.isSaving.set(false);
      })
    ).subscribe({
      next: (user) => {
        this.user.set(user);
        this.profileForm.reset({
          name: user.name,
          email: user.email,
        });
        this.successMessage.set("Perfil atualizado com sucesso.");
      },
      error: () => {
        this.errorMessage.set("Nao foi possivel salvar seu perfil.");
      },
    });
  }

  openDeleteModal(): void {
    this.deleteErrorMessage.set("");
    this.deleteForm.reset({ confirmationEmail: "" });
    this.isDeleteModalOpen.set(true);
  }

  closeDeleteModal(): void {
    if (this.isDeleting()) {
      return;
    }

    this.isDeleteModalOpen.set(false);
    this.deleteErrorMessage.set("");
    this.deleteForm.reset({ confirmationEmail: "" });
  }

  deleteAccount(): void {
    if (!this.canDelete()) {
      this.deleteForm.markAllAsTouched();
      this.deleteErrorMessage.set("Digite seu email para confirmar a exclusao.");
      return;
    }

    this.isDeleting.set(true);
    this.deleteErrorMessage.set("");

    this.usersService.deleteAccount().pipe(
      finalize(() => {
        this.isDeleting.set(false);
      })
    ).subscribe({
      next: () => {
        this.authService.logout();
        this.router.navigateByUrl("/login");
      },
      error: () => {
        this.deleteErrorMessage.set("Nao foi possivel excluir sua conta.");
      },
    });
  }

  hasProfileError(field: keyof typeof this.profileForm.controls, error: string): boolean {
    const control = this.profileForm.controls[field];
    return control.hasError(error) && (control.dirty || control.touched);
  }

  formatDate(value: string | null | undefined): string {
    if (!value) {
      return "--";
    }

    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(new Date(value));
  }
}
