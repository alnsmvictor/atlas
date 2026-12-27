import { Component, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { MotionService } from '../../../shared/motion/motion';
import { SlidingPillDirective } from '../../../shared/motion/sliding-pill.directive';
import { HeaderComponent } from '../header/header.component';
import { SidebarComponent } from '../sidebar/sidebar.component';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, IconComponent, HeaderComponent, SidebarComponent, SlidingPillDirective],
  templateUrl: './app-layout.component.html',
  styleUrl: './app-layout.component.scss',
})
export class AppLayoutComponent {
  private readonly motion = inject(MotionService);
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');

  private readonly router = inject(Router);

  isSidebarOpen = false;
  /** A tela aberta não tem atalho próprio na barra do celular: ela mora em "Mais". */
  readonly isUnderMore = signal(false);

  /** O conteúdo troca de tela com um esmaecer curto. */
  showScreen(): void {
    this.isUnderMore.set(!/^\/app\/(dashboard|transactions|cards)/.test(this.router.url));
    this.motion.play(this.content().nativeElement, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  }

  toggleSidebar(): void {
    this.isSidebarOpen = !this.isSidebarOpen;
  }

  @HostListener('document:keydown.escape')
  closeSidebar(): void {
    this.isSidebarOpen = false;
  }
}
