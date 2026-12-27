import { Component, inject } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from "@angular/router";
import { filter, startWith } from "rxjs";
import { LogoMarkComponent } from "../../../shared/components/logo-mark.component";
import { MotionService } from "../../../shared/motion/motion";
import { AuthScene, AuthSceneService } from "./auth-scene.service";

/** Moldura de entrar, criar conta e recuperar senha: a escultura fica parada enquanto o formulário troca. */
@Component({
  selector: "app-auth-layout",
  standalone: true,
  imports: [RouterOutlet, LogoMarkComponent],
  template: `
    <div class="sculpture" [class.is-entering]="isFirstVisit" aria-hidden="true">
      @if (scene() === "together") { <i class="together" animate.enter="scene-enter" animate.leave="scene-leave"></i> } @else { <i class="apart" animate.enter="scene-enter" animate.leave="scene-leave"></i> }
    </div>
    <main>
      <div class="brand"><app-logo-mark /><strong>atlas</strong></div>
      <div class="form"><router-outlet /></div>
      <footer><span>© {{ year }} Atlas</span><p><span>Privacidade</span><span>Termos</span><span>Contato</span></p></footer>
    </main>
  `,
  styleUrl: "./auth-layout.component.scss",
})
export class AuthLayoutComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly scenes = inject(AuthSceneService);

  readonly scene = this.scenes.scene;
  readonly isFirstVisit = inject(MotionService).firstVisit("entrar");
  readonly year = new Date().getFullYear();

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        startWith(null),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.scenes.scene.set((this.route.snapshot.firstChild?.data["scene"] as AuthScene | undefined) ?? "together"));
  }
}
