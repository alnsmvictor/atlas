import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { finalize } from "rxjs";
import { AuthService } from "../../../../core/services/auth.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { recoveryMessage } from "../../auth-errors";
import { AuthSceneService } from "../../layout/auth-scene.service";

/** Aberta pelo link do e-mail: /reset-password?token=… */
@Component({
  selector: "app-reset-password-page",
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    @switch (step()) {
      @case ("done") {
        <h1>Senha alterada</h1>
        <p class="lead lead--long">Entre no Atlas com a nova senha.</p>
        <div class="stack stack--done"><a class="submit" routerLink="/login" [state]="{ email }">Entrar</a></div>
      }
      @case ("expired") {
        <h1>Este link expirou</h1>
        <p class="lead lead--long">Peça um novo link para criar sua senha. Sua senha atual continua valendo.</p>
        <div class="stack"><a class="submit" routerLink="/forgot-password">Enviar novo link</a><a class="back" routerLink="/login"><app-icon name="arrow-left" [size]="17" />Voltar para o login</a></div>
      }
      @default {
        <h1>Criar nova senha</h1>
        @if (email) { <p class="lead lead--long">Para a conta {{ email }}.</p> }
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="field" [class.is-invalid]="passwordError()">
            <div><label for="password">Nova senha</label></div>
            <div class="control"><input id="password" [type]="showsPassword() ? 'text' : 'password'" formControlName="password" maxlength="72" autocomplete="new-password" placeholder="Crie uma senha" /><button type="button" [attr.aria-label]="showsPassword() ? 'Ocultar senha' : 'Mostrar senha'" (click)="showsPassword.set(!showsPassword())"><app-icon [name]="showsPassword() ? 'eye-slash' : 'eye'" /></button></div>
            <small [class.error]="passwordError()">Pelo menos 8 caracteres</small>
          </div>
          <div class="field" [class.is-invalid]="error()">
            <div><label for="confirmation">Confirmar nova senha</label></div>
            <div class="control"><input id="confirmation" [type]="showsConfirmation() ? 'text' : 'password'" formControlName="confirmation" maxlength="72" autocomplete="new-password" placeholder="Repita a senha" /><button type="button" [attr.aria-label]="showsConfirmation() ? 'Ocultar senha' : 'Mostrar senha'" (click)="showsConfirmation.set(!showsConfirmation())"><app-icon [name]="showsConfirmation() ? 'eye-slash' : 'eye'" /></button></div>
            @if (error(); as message) { <small class="error" role="alert" animate.enter="error-enter">{{ message }}</small> }
          </div>
          <button class="submit" type="submit" [disabled]="isSaving()">{{ isSaving() ? "Salvando…" : "Salvar nova senha" }}</button>
        </form>
      }
    }
  `,
  styleUrl: "./reset-password.page.scss",
})
export class ResetPasswordPage {
  private readonly authService = inject(AuthService);
  private readonly scenes = inject(AuthSceneService);
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  private readonly token = this.query.get("token") ?? "";

  readonly email = this.query.get("email") ?? "";
  readonly step = signal<"form" | "expired" | "done">(this.token ? "form" : "expired");
  readonly showsPassword = signal(false);
  readonly showsConfirmation = signal(false);
  readonly isSaving = signal(false);
  readonly passwordError = signal(false);
  readonly error = signal("");
  readonly form = inject(FormBuilder).nonNullable.group({ password: [""], confirmation: [""] });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.passwordError.set(false);
      this.error.set("");
    });
  }

  submit(): void {
    if (this.isSaving()) return;
    const { password, confirmation } = this.form.getRawValue();
    this.passwordError.set(password.length < 8);
    this.error.set(password === confirmation ? "" : "As senhas não são iguais.");
    if (this.passwordError() || this.error()) return;

    this.isSaving.set(true);
    this.authService
      .resetPassword(this.token, password)
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: () => {
          this.step.set("done");
          this.scenes.scene.set("together");
        },
        error: (error: HttpErrorResponse) => {
          if ([401, 410].includes(error.status)) this.step.set("expired");
          else this.error.set(recoveryMessage(error));
        },
      });
  }
}
