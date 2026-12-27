import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormControl, ReactiveFormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { finalize } from "rxjs";
import { AuthService } from "../../../../core/services/auth.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { isEmail, recoveryMessage } from "../../auth-errors";

@Component({
  selector: "app-forgot-password-page",
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    @if (sentTo(); as address) {
      <h1>Confira seu e-mail</h1>
      <p class="lead lead--long">Se {{ address }} tiver uma conta no Atlas, o link chega em alguns minutos. Veja também a caixa de spam.</p>
      <div class="stack">
        <button class="submit submit--quiet" type="button" [disabled]="isSaving()" (click)="send(address)">{{ isSaving() ? "Enviando…" : wasResent() ? "Link reenviado" : "Reenviar link" }}</button>
        @if (error(); as message) { <small class="error" role="alert">{{ message }}</small> }
        <p>E-mail errado?<button class="link" type="button" (click)="sentTo.set('')">Usar outro</button></p>
        <a class="back" routerLink="/login"><app-icon name="arrow-left" [size]="17" />Voltar para o login</a>
      </div>
    } @else {
      <h1>Esqueceu a senha?</h1>
      <p class="lead lead--long">Informe o e-mail da sua conta. Enviaremos um link para criar uma nova senha.</p>
      <form (submit)="$event.preventDefault(); submit()" novalidate>
        <div class="field" [class.is-invalid]="error()">
          <div><label for="email">E-mail</label></div>
          <div class="control"><input id="email" type="email" [formControl]="email" autocomplete="email" placeholder="voce@email.com" /></div>
          @if (error(); as message) { <small class="error" role="alert" animate.enter="error-enter">{{ message }}</small> }
        </div>
        <button class="submit" type="submit" [disabled]="isSaving()">{{ isSaving() ? "Enviando…" : "Enviar link" }}</button>
        <a class="back" routerLink="/login"><app-icon name="arrow-left" [size]="17" />Voltar para o login</a>
      </form>
    }
  `,
  styleUrl: "./forgot-password.page.scss",
})
export class ForgotPasswordPage {
  private readonly authService = inject(AuthService);

  readonly email = new FormControl("", { nonNullable: true });
  readonly sentTo = signal("");
  readonly wasResent = signal(false);
  readonly isSaving = signal(false);
  readonly error = signal("");

  constructor() {
    this.email.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.error.set(""));
  }

  submit(): void {
    if (this.isSaving()) return;
    if (isEmail(this.email.value)) this.send(this.email.value.trim());
    else this.error.set("Informe um e-mail válido");
  }

  send(address: string): void {
    this.error.set("");
    this.isSaving.set(true);
    this.authService
      .requestPasswordReset(address)
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: () => {
          this.wasResent.set(this.sentTo() === address);
          this.sentTo.set(address);
        },
        error: (error: HttpErrorResponse) => this.error.set(recoveryMessage(error)),
      });
  }
}
