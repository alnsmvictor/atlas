import { HttpErrorResponse } from "@angular/common/http";
import { AfterViewInit, Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { Router } from "@angular/router";
import { finalize } from "rxjs";
import { AuthService } from "../../../../core/services/auth.service";
import { UsersService } from "../../../../core/services/users.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { apiErrorMessage } from "../../../../shared/utils/finance";

interface Cell {
  letter: string;
  typed: string;
  isRight: boolean;
  isNext: boolean;
}

/** Excluir a conta: cada letra certa do e-mail preenche uma casa, e o botão só acende na última. */
@Component({
  selector: "app-profile-delete",
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="profile-delete-title">
      <button class="dialog__backdrop" type="button" tabindex="-1" aria-label="Fechar" data-still (click)="close()"></button>
      <form class="leaf" (submit)="$event.preventDefault(); confirm()">
        <h2 id="profile-delete-title">Excluir conta permanentemente</h2>
        <p>Esta ação remove seu usuário e todos os dados financeiros vinculados aos seus espaços.</p>
        <label for="profile-delete-email">Digite seu e-mail para confirmar</label>
        <div class="boxes" [class.is-done]="isDone()">
          @for (row of rows(); track $index) {
            <div class="row" aria-hidden="true" [style.--n]="perRow()">
              <div class="tape">
                <p><b>@for (cell of row.slice(0, half(row)); track $index) { <span>{{ cell.letter }}</span> }</b></p>
                <p><b>@for (cell of row.slice(half(row)); track $index) { <span>{{ cell.letter }}</span> }</b></p>
              </div>
              <div class="cells">@for (cell of row; track $index) { <span [class.is-right]="cell.isRight" [class.is-next]="cell.isNext">{{ cell.typed }}</span> }</div>
            </div>
          }
          <input #field id="profile-delete-email" type="email" autocomplete="off" autocapitalize="none" spellcheck="false" [attr.aria-label]="'Digite ' + email() + ' para confirmar'" [maxLength]="email().length" [disabled]="isDeleting()" (input)="typed.set(field.value); errorMessage.set('')" />
        </div>
        <p class="status" aria-live="polite" [class.is-error]="isDone() || isWrong() || errorMessage()">{{ status() }}</p>
        <div class="secret">
          <label for="profile-delete-password">Sua senha</label>
          <input #secret id="profile-delete-password" type="password" autocomplete="current-password" maxlength="72" [disabled]="isDeleting()" (input)="password.set(secret.value); errorMessage.set('')" />
        </div>
        <div class="choices">
          <button class="cancel" type="button" [disabled]="isDeleting()" (click)="close()">Cancelar</button>
          <button class="confirm" type="submit" [disabled]="!isDone() || !password() || isDeleting()"><app-icon name="trash-fill" [size]="17" />{{ isDeleting() ? "Excluindo…" : "Excluir definitivamente" }}</button>
        </div>
      </form>
    </div>
  `,
  styleUrl: "./profile-delete.component.scss",
})
export class ProfileDeleteComponent implements AfterViewInit {
  private readonly usersService = inject(UsersService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>("field");

  readonly email = input.required<string>();
  readonly closed = output<void>();

  readonly typed = signal("");
  readonly password = signal("");
  readonly isDeleting = signal(false);
  readonly errorMessage = signal("");
  private readonly isNarrow = signal(window.innerWidth < 840);

  /** Quantas letras seguidas estão certas, a partir da primeira. */
  private readonly matched = computed(() => {
    const [typed, email] = [this.typed().toLowerCase(), this.email().toLowerCase()];
    let count = 0;
    while (count < typed.length && typed[count] === email[count]) count++;
    return count;
  });
  readonly isDone = computed(() => this.typed().length === this.email().length && this.matched() === this.email().length);
  readonly isWrong = computed(() => this.typed().length > this.matched());
  readonly status = computed(() => {
    if (this.errorMessage()) return this.errorMessage();
    if (this.isDone()) return this.password() ? "Tudo certo. A conta pode ser excluída." : "O e-mail confere. Agora confirme com sua senha.";
    if (this.isWrong()) return "Este não é o e-mail da conta. Confira a letra que ficou sem cor.";
    const left = this.email().length - this.matched();
    return left === 1 ? "Falta 1 caractere para liberar a exclusão." : `Faltam ${left} caracteres para liberar a exclusão.`;
  });
  /** E-mails longos quebram em mais de uma fita, para as letras não encolherem demais. */
  readonly perRow = computed(() => (this.lines() > 1 ? Math.ceil(this.email().length / this.lines()) : Math.max(16, this.email().length)));
  private readonly lines = computed(() => Math.ceil(this.email().length / (this.isNarrow() ? 20 : 32)));
  readonly rows = computed<Cell[][]>(() => {
    const typed = this.typed();
    const matched = this.matched();
    const cells = this.email().split("").map((letter, index) => ({ letter, typed: typed[index] ?? "", isRight: index < matched, isNext: index === typed.length }));
    const size = Math.ceil(cells.length / this.lines());
    return Array.from({ length: this.lines() }, (_, index) => cells.slice(index * size, (index + 1) * size));
  });
  readonly half = (row: Cell[]): number => Math.ceil(row.length / 2);

  ngAfterViewInit(): void {
    this.field().nativeElement.focus({ preventScroll: true });
  }

  @HostListener("window:resize")
  measure(): void {
    this.isNarrow.set(window.innerWidth < 840);
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isDeleting()) this.closed.emit();
  }

  confirm(): void {
    if (!this.isDone() || !this.password() || this.isDeleting()) return;
    this.isDeleting.set(true);
    this.errorMessage.set("");
    this.usersService
      .deleteAccount(this.password())
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => {
          this.authService.clearSession();
          this.usersService.current.set(null);
          this.router.navigateByUrl("/login");
        },
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível excluir sua conta. Tente de novo.")),
      });
  }
}
