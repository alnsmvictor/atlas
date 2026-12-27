import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { catchError, of, switchMap } from "rxjs";
import { AuthService } from "../../../../core/services/auth.service";
import { savedListing } from "../../../../core/services/saved-listing";
import { WorkspaceService } from "../../../../core/services/workspace.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { connectionMessage, isEmail } from "../../auth-errors";

@Component({
  selector: "app-login-page",
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  templateUrl: "./login.page.html",
  styleUrl: "./login.page.scss",
})
export class LoginPage {
  private readonly authService = inject(AuthService);
  private readonly workspaceService = inject(WorkspaceService);
  private readonly router = inject(Router);

  readonly showsPassword = signal(false);
  readonly isSaving = signal(false);
  readonly emailError = signal("");
  readonly passwordError = signal("");
  /** Senha errada marca os dois campos, porque a API não diz qual deles está errado. */
  readonly isRefused = signal(false);

  readonly form = inject(FormBuilder).nonNullable.group({
    email: [(this.router.getCurrentNavigation()?.extras.state?.["email"] as string | undefined) ?? ""],
    password: [""],
    remember: [true],
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.clear());
  }

  submit(): void {
    if (this.isSaving()) return;
    this.clear();
    const { email, password, remember } = this.form.getRawValue();
    this.emailError.set(isEmail(email) ? "" : "Informe um e-mail válido");
    this.passwordError.set(password ? "" : "Informe sua senha");
    if (this.emailError() || this.passwordError()) return;

    this.isSaving.set(true);
    this.authService
      .login({ email: email.trim(), password, remember })
      .pipe(
        switchMap(({ accessToken, refreshToken }) => {
          this.authService.keepConnected(remember);
          this.authService.saveSession(accessToken, refreshToken);
          // Sem a lista de espaços ainda dá para entrar: o cabeçalho tenta de novo.
          return this.workspaceService.getAll().pipe(catchError(() => of([])));
        }),
      )
      .subscribe({
        next: ([workspace]) => {
          if (workspace) this.workspaceService.saveWorkspace(workspace.id);
          this.router.navigateByUrl(savedListing() ? "/app/shopping" : "/app/dashboard");
        },
        error: (error: HttpErrorResponse) => {
          this.isSaving.set(false);
          const connection = connectionMessage(error);
          this.isRefused.set(!connection);
          this.passwordError.set(connection || "E-mail ou senha inválidos.");
        },
      });
  }

  private clear(): void {
    this.emailError.set("");
    this.passwordError.set("");
    this.isRefused.set(false);
  }
}
