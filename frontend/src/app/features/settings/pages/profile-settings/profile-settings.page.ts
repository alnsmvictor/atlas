import { HttpErrorResponse } from "@angular/common/http";
import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { finalize, map } from "rxjs";
import { AuthService } from "../../../../core/services/auth.service";
import { ThemeChoice, ThemeService } from "../../../../core/services/theme.service";
import { UsersService } from "../../../../core/services/users.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { IconName } from "../../../../shared/components/icon/icons";
import { SlidingPillDirective } from "../../../../shared/motion/sliding-pill.directive";
import { apiErrorMessage } from "../../../../shared/utils/finance";
import { PasswordDialogComponent } from "../../components/password-dialog/password-dialog.component";
import { ProfileDeleteComponent } from "../../components/profile-delete/profile-delete.component";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const TEETH = 52;

/** A rotuladora: o disco gira até a inicial do nome e as fitas são cortadas quando o perfil é salvo. */
@Component({
  selector: "app-profile-settings-page",
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent, SlidingPillDirective, PasswordDialogComponent, ProfileDeleteComponent],
  templateUrl: "./profile-settings.page.html",
  styleUrl: "./profile-settings.page.scss",
})
export class ProfileSettingsPage implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly usersService = inject(UsersService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly theme = inject(ThemeService);
  readonly themes: { value: ThemeChoice; label: string; icon: IconName }[] = [
    { value: "light", label: "Claro", icon: "sun-fill" },
    { value: "dark", label: "Escuro", icon: "moon-fill" },
    { value: "system", label: "Igual ao aparelho", icon: "monitor-fill" },
  ];

  readonly user = this.usersService.current;
  readonly hasLoaded = signal(false);
  readonly isSaving = signal(false);
  readonly wasSubmitted = signal(false);
  readonly isCut = signal(false);
  readonly isDeleteOpen = signal(false);
  readonly isPasswordOpen = signal(false);
  readonly hasNewPassword = signal(false);
  /** Trocar o e-mail pede a senha antes de salvar. */
  readonly profileToConfirm = signal<{ name: string; email: string } | null>(null);
  readonly loadError = signal(false);
  readonly errorMessage = signal("");

  readonly form = this.formBuilder.nonNullable.group({ name: [""], email: [""] });
  readonly value = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), { initialValue: this.form.getRawValue() });

  readonly letters = LETTERS.map((letter, index) => ({ letter, angle: (index * 360) / LETTERS.length }));
  readonly teeth = Array.from({ length: TEETH }, (_, index) => (index * 360) / TEETH);

  /** Sem nome, a rotuladora continua na última letra que mostrou. */
  readonly initial = signal("A");
  /** Ângulo acumulado, para o disco girar sempre pelo caminho mais curto. */
  readonly turn = signal(0);

  readonly nameError = computed(() => {
    const { length } = this.value().name.trim();
    return length === 0 ? "Informe seu nome." : length < 2 ? "Use pelo menos 2 caracteres." : "";
  });
  readonly emailError = computed(() => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(this.value().email.trim()) ? "" : "Informe um e-mail válido."));
  readonly createdAt = computed(() => {
    const date = this.user()?.createdAt;
    return date ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" }).format(new Date(date)) : "–";
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(({ name }) => {
      this.isCut.set(false);
      this.dial(name ?? "");
    });
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loadError.set(false);
    this.usersService
      .me()
      .pipe(finalize(() => this.hasLoaded.set(true)))
      .subscribe({
        next: ({ name, email }) => this.form.reset({ name, email }),
        error: () => this.loadError.set(true),
      });
  }

  submit(): void {
    this.wasSubmitted.set(true);
    this.errorMessage.set("");
    if (this.isSaving() || this.nameError() || this.emailError()) return;

    const profile = { name: this.value().name.trim(), email: this.value().email.trim() };
    if (profile.email.toLowerCase() !== this.user()?.email.toLowerCase()) {
      this.profileToConfirm.set(profile);
      return;
    }

    this.isSaving.set(true);
    this.usersService
      .updateProfile(profile)
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: () => this.onSaved(),
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar seu perfil. Tente de novo.")),
      });
  }

  onSaved(): void {
    const { name, email } = this.user()!;
    this.profileToConfirm.set(null);
    this.form.reset({ name, email });
    this.wasSubmitted.set(false);
    this.isCut.set(true);
  }

  onPasswordChanged(): void {
    this.isPasswordOpen.set(false);
    this.hasNewPassword.set(true);
  }

  logout(): void {
    this.authService.logout();
    this.usersService.current.set(null);
    this.router.navigateByUrl("/login");
  }

  private dial(name: string): void {
    const letter = name.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").charAt(0).toUpperCase();
    const index = LETTERS.indexOf(letter);
    if (index < 0) {
      if (letter) this.initial.set(letter);
      return;
    }
    const target = (-index * 360) / LETTERS.length;
    const difference = ((((target - this.turn()) % 360) + 540) % 360) - 180;
    this.turn.set(this.turn() + difference);
    this.initial.set(letter);
  }
}
