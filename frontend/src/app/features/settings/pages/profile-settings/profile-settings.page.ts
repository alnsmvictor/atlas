import { HttpErrorResponse } from "@angular/common/http";
import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed, toSignal } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { finalize, map } from "rxjs";
import { UsersService } from "../../../../core/services/users.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { apiErrorMessage } from "../../../../shared/utils/finance";
import { ProfileDeleteComponent } from "../../components/profile-delete/profile-delete.component";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const TEETH = 52;

/** A rotuladora: o disco gira até a inicial do nome e as fitas são cortadas quando o perfil é salvo. */
@Component({
  selector: "app-profile-settings-page",
  standalone: true,
  imports: [ReactiveFormsModule, IconComponent, ProfileDeleteComponent],
  templateUrl: "./profile-settings.page.html",
  styleUrl: "./profile-settings.page.scss",
})
export class ProfileSettingsPage implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly usersService = inject(UsersService);

  readonly user = this.usersService.current;
  readonly hasLoaded = signal(false);
  readonly isSaving = signal(false);
  readonly wasSubmitted = signal(false);
  readonly isCut = signal(false);
  readonly isDeleteOpen = signal(false);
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

    this.isSaving.set(true);
    this.usersService
      .updateProfile({ name: this.value().name.trim(), email: this.value().email.trim() })
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: ({ name, email }) => {
          this.form.reset({ name, email });
          this.wasSubmitted.set(false);
          this.isCut.set(true);
        },
        error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar seu perfil. Tente de novo.")),
      });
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
