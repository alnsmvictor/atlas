import { HttpErrorResponse } from "@angular/common/http";
import { Component, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { finalize, map } from "rxjs";
import { AuthService } from "../../../../core/services/auth.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { connectionMessage, isEmail } from "../../auth-errors";

const MINIMUM = 8;

@Component({
  selector: "app-register-page",
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  templateUrl: "./register.page.html",
  styleUrl: "./register.page.scss",
})
export class RegisterPage {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly showsPassword = signal(false);
  readonly isSaving = signal(false);
  readonly wasSubmitted = signal(false);
  readonly takenEmail = signal(false);
  readonly errorMessage = signal("");

  readonly form = inject(FormBuilder).nonNullable.group({ name: [""], email: [""], password: [""], terms: [false] });
  readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), { initialValue: this.form.getRawValue() });

  readonly nameError = computed(() => (this.value().name.trim().length < 3 ? "Informe seu nome completo" : ""));
  readonly emailError = computed(() => (!isEmail(this.value().email) ? "Informe um e-mail válido" : this.takenEmail() ? "Já existe uma conta com este e-mail" : ""));
  readonly missing = computed(() => Math.max(0, MINIMUM - this.value().password.length));
  readonly hint = computed(() => {
    const missing = this.missing();
    if (!missing) return "";
    if (missing === MINIMUM) return "Pelo menos 8 caracteres";
    return `${missing === 1 ? "Falta" : "Faltam"} ${missing} para o mínimo de 8 caracteres`;
  });
  readonly isReady = computed(() => !this.nameError() && !this.emailError() && !this.missing() && this.value().terms);

  constructor() {
    this.form.controls.email.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.takenEmail.set(false));
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.isSaving() || !this.isReady()) return;

    const { name, email, password } = this.value();
    this.isSaving.set(true);
    this.authService
      .register({ name: name.trim(), email: email.trim(), password })
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: () => this.router.navigateByUrl("/login", { state: { email: email.trim() } }),
        error: (error: HttpErrorResponse) => {
          if (error.status === 409) this.takenEmail.set(true);
          else this.errorMessage.set(connectionMessage(error) || "Não foi possível criar sua conta. Confira os dados e tente de novo.");
        },
      });
  }
}
