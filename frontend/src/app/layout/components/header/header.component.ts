import { Component, HostListener, OnInit, inject, signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from "@angular/router";
import { filter, map, startWith } from "rxjs";
import { Workspace } from "../../../core/models/workspace.model";
import { DashboardPeriodService } from "../../../core/services/dashboard-period.service";
import { ThemeService } from "../../../core/services/theme.service";
import { UsersService } from "../../../core/services/users.service";
import { WorkspaceService } from "../../../core/services/workspace.service";
import { IconComponent } from "../../../shared/components/icon/icon.component";
import { LogoMarkComponent } from "../../../shared/components/logo-mark.component";
import { WorkspaceSwitcherComponent } from "../workspace-switcher/workspace-switcher.component";

@Component({
  selector: "app-header",
  standalone: true,
  imports: [RouterLink, IconComponent, LogoMarkComponent, WorkspaceSwitcherComponent],
  templateUrl: "./header.component.html",
  styleUrl: "./header.component.scss",
})
export class HeaderComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly theme = inject(ThemeService);

  /** Só as telas já convertidas para a nova identidade definem título na rota. */
  readonly pageTitle = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      startWith(null),
      map(() => (this.route.snapshot.firstChild?.data["title"] as string | undefined) ?? ""),
    ),
    { initialValue: "" },
  );

  readonly workspaces = signal<Workspace[]>([]);
  readonly selectedWorkspace = signal<Workspace | null>(null);
  /** Aberto quando preenchido: a gaveta de espaços nasce em cima do botão. */
  readonly workspaceAnchor = signal<DOMRect | null>(null);
  isPeriodMenuOpen = false;
  readonly selectedMonth = signal<string>("");

  constructor(
    private readonly workspaceService: WorkspaceService,
    private readonly usersService: UsersService,
    private readonly dashboardPeriodService: DashboardPeriodService
  ) {}

  ngOnInit(): void {
    this.loadWorkspaces();
    this.loadCurrentUser();
    this.selectedMonth.set(this.dashboardPeriodService.getSelectedMonth());
  }

  @HostListener("document:click")
  @HostListener("document:keydown.escape")
  closeMenus(): void {
    this.isPeriodMenuOpen = false;
  }

  loadWorkspaces(): void {
    this.workspaceService.getAll().subscribe({
      next: (workspaces) => {
        this.workspaces.set(workspaces);
        this.syncSelectedWorkspace(workspaces);
      },
      error: () => {
        this.workspaces.set([]);
        this.selectedWorkspace.set(null);
      },
    });
  }

  openWorkspaces(event: MouseEvent): void {
    event.stopPropagation();
    this.isPeriodMenuOpen = false;
    this.workspaceAnchor.set((event.currentTarget as HTMLElement).getBoundingClientRect());
  }

  togglePeriodMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.isPeriodMenuOpen = !this.isPeriodMenuOpen;
  }

  changeSelectedMonth(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedMonth.set(input.value);
    this.dashboardPeriodService.setSelectedMonth(input.value);
    this.isPeriodMenuOpen = false;
  }

  selectCurrentMonth(event: MouseEvent): void {
    event.stopPropagation();
    this.dashboardPeriodService.setCurrentMonth();
    this.selectedMonth.set(this.dashboardPeriodService.getSelectedMonth());
    this.isPeriodMenuOpen = false;
  }

  selectPreviousMonth(event: MouseEvent): void {
    event.stopPropagation();
    this.dashboardPeriodService.moveMonth(-1);
    this.selectedMonth.set(this.dashboardPeriodService.getSelectedMonth());
  }

  selectNextMonth(event: MouseEvent): void {
    event.stopPropagation();
    this.dashboardPeriodService.moveMonth(1);
    this.selectedMonth.set(this.dashboardPeriodService.getSelectedMonth());
  }

  closePeriodMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.isPeriodMenuOpen = false;
  }

  getSelectedWorkspaceName(): string {
    return this.selectedWorkspace()?.name || "Nenhum espaço";
  }

  getFirstName(): string {
    const [firstName] = (this.usersService.current()?.name || "Usuário").trim().split(/\s+/);
    return firstName || "Usuário";
  }

  getUserName(): string {
    return this.usersService.current()?.name || "Usuário";
  }

  getUserInitial(): string {
    return this.getFirstName().charAt(0).toUpperCase();
  }

  getSelectedMonthLabel(): string {
    const label = this.dashboardPeriodService.getSelectedMonthLabel();
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  private loadCurrentUser(): void {
    this.usersService.me().subscribe({ error: () => this.usersService.current.set(null) });
  }

  private syncSelectedWorkspace(workspaces: Workspace[]): void {
    if (workspaces.length === 0) {
      this.selectedWorkspace.set(null);
      return;
    }

    const savedWorkspaceId = this.workspaceService.getWorkspace();
    const savedWorkspace = workspaces.find((workspace) => workspace.id === savedWorkspaceId);
    const workspace = savedWorkspace ?? workspaces[0];

    this.selectedWorkspace.set(workspace);

    if (!savedWorkspaceId || !savedWorkspace) {
      this.workspaceService.saveWorkspace(workspace.id);
    }
  }
}
