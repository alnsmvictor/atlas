import { Component, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { Router, RouterOutlet } from "@angular/router";
import { AuthService } from "./core/services/auth.service";
import { ThemeService } from "./core/services/theme.service";
import { IconComponent } from "./shared/components/icon/icon.component";

@Component({
  selector: "app-root",
  imports: [RouterOutlet, IconComponent],
  templateUrl: "./app.html",
  styleUrl: "./app.scss"
})
export class App {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  // Só de existir, já aplica o tema.
  protected readonly theme = inject(ThemeService);

  readonly sessionExpired = toSignal(this.authService.sessionExpired$, { initialValue: false });

  goToLogin(): void {
    this.authService.clearSessionExpiredNotice();
    this.router.navigate(["/login"]);
  }
}
