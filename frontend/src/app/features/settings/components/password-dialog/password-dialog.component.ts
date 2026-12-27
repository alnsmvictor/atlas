import { NgTemplateOutlet } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { Observable, finalize, map } from "rxjs";
import { UsersService } from "../../../../core/services/users.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { apiErrorMessage } from "../../../../shared/utils/finance";

const MINIMUM = 8;

/** Trocar a senha ou, quando recebe um perfil, confirmar com ela a troca de e-mail. */
@Component({
  selector: "app-password-dialog",
  standalone: true,
  imports: [NgTemplateOutlet, ReactiveFormsModule, IconComponent],
  template: `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="password-dialog-title">
      <button class="dialog__backdrop" type="button" tabindex="-1" aria-label="Fechar" data-still (click)="close()"></button>
      <form class="window" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <header class="mobile-top">
          <button class="square" type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button>
          <strong>{{ title() }}</strong>
        </header>
        <section class="sheet">
          <header class="sheet__top">
            <h2 id="password-dialog-title">{{ title() }}</h2>
            <button class="square" type="button" aria-label="Fechar" (click)="close()"><app-icon name="x-bold" [size]="17" /></button>
          </header>
          <p class="sheet__question">{{ profile() ? "Para usar " + profile()!.email + ", confirme com sua senha." : "Os outros aparelhos conectados à sua conta vão precisar entrar de novo." }}</p>
          @if (errorMessage()) { <p class="alert" role="alert" animate.enter="error-enter">{{ errorMessage() }}</p> }
          @for (field of fields(); track field.name) {
            <label class="field" [class.field--invalid]="wasSubmitted() && field.error">
              <span>{{ field.label }}</span>
              <span class="control">
                <input #entry [type]="shown() === field.name ? 'text' : 'password'" [formControlName]="field.name" [autocomplete]="field.autocomplete" maxlength="72" />
                <button type="button" [attr.aria-label]="shown() === field.name ? 'Ocultar senha' : 'Mostrar senha'" (click)="shown.set(shown() === field.name ? '' : field.name)"><app-icon [name]="shown() === field.name ? 'eye-slash' : 'eye'" [size]="20" /></button>
              </span>
              @if (wasSubmitted() && field.error) { <small animate.enter="error-enter">{{ field.error }}</small> } @else if (field.hint) { <small class="hint">{{ field.hint }}</small> }
            </label>
          }
          <ng-container [ngTemplateOutlet]="actions" />
        </section>
        <div class="mobile-actions"><ng-container [ngTemplateOutlet]="actions" /></div>
      </form>
    </div>
    <ng-template #actions>
      <div class="actions">
        <button class="button" type="button" [disabled]="isSaving()" (click)="close()">Cancelar</button>
        <button class="button button--primary" type="submit" [disabled]="isSaving()">{{ isSaving() ? "Salvando…" : profile() ? "Trocar e-mail" : "Trocar senha" }}</button>
      </div>
    </ng-template>
  `,
  styleUrl: "./password-dialog.component.scss",
})
export class PasswordDialogComponent implements AfterViewInit {
  private readonly usersService = inject(UsersService);
  private readonly entry = viewChild.required<ElementRef<HTMLInputElement>>("entry");

  /** Preenchido quando a senha é só a confirmação de um e-mail novo. */
  readonly profile = input<{ name: string; email: string } | null>(null);
  readonly closed = output<void>();
  readonly done = output<void>();

  readonly shown = signal("");
  readonly isSaving = signal(false);
  readonly wasSubmitted = signal(false);
  readonly errorMessage = signal("");

  readonly form = inject(FormBuilder).nonNullable.group({ current: [""], next: [""], confirmation: [""] });
  private readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), { initialValue: this.form.getRawValue() });

  readonly title = computed(() => (this.profile() ? "Trocar e-mail" : "Trocar senha"));
  readonly fields = computed(() => {
    const { current, next, confirmation } = this.value();
    const first = { name: "current", label: this.profile() ? "Sua senha" : "Senha atual", autocomplete: "current-password" as const, hint: "", error: current ? "" : "Informe sua senha." };
    if (this.profile()) return [first];
    return [
      first,
      { name: "next", label: "Nova senha", autocomplete: "new-password" as const, hint: "Pelo menos 8 caracteres", error: next.length < MINIMUM ? "Use pelo menos 8 caracteres." : next === current ? "Escolha uma senha diferente da atual." : "" },
      { name: "confirmation", label: "Confirmar nova senha", autocomplete: "new-password" as const, hint: "", error: confirmation === next ? "" : "As senhas não são iguais." },
    ];
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.errorMessage.set(""));
  }

  ngAfterViewInit(): void {
    this.entry().nativeElement.focus({ preventScroll: true });
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.isSaving() || this.fields().some((field) => field.error)) return;

    const { current, next } = this.value();
    const profile = this.profile();
    const request: Observable<unknown> = profile
      ? this.usersService.updateProfile({ ...profile, currentPassword: current })
      : this.usersService.changePassword({ currentPassword: current, newPassword: next });

    this.isSaving.set(true);
    request.pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: () => this.done.emit(),
      error: (error: HttpErrorResponse) =>
        this.errorMessage.set(apiErrorMessage(error, `Não foi possível trocar ${profile ? "o e-mail" : "a senha"}. Tente de novo.`)),
    });
  }
}
