import { Component, HostListener, OnInit, inject, signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from "@angular/router";
import { filter, map, startWith } from "rxjs";
import { User } from "../../../core/models/user.model";
import { Workspace } from "../../../core/models/workspace.model";
import { DashboardPeriodService } from "../../../core/services/dashboard-period.service";
import { UsersService } from "../../../core/services/users.service";
import { WorkspaceService } from "../../../core/services/workspace.service";
import { IconComponent } from "../../../shared/components/icon/icon.component";
import { LogoMarkComponent } from "../../../shared/components/logo-mark.component";

@Component({
  selector: "app-header",
  standalone: true,
  imports: [RouterLink, IconComponent, LogoMarkComponent],
  templateUrl: "./header.component.html",
  styleUrl: "./header.component.scss",
})
export class HeaderComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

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
  readonly currentUser = signal<User | null>(null);
  isWorkspaceMenuOpen = false;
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
    this.isWorkspaceMenuOpen = false;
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

  toggleWorkspaceMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.isWorkspaceMenuOpen = !this.isWorkspaceMenuOpen;
    this.isPeriodMenuOpen = false;
  }

  togglePeriodMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.isPeriodMenuOpen = !this.isPeriodMenuOpen;
    this.isWorkspaceMenuOpen = false;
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

  selectWorkspace(workspace: Workspace, event: MouseEvent): void {
    event.stopPropagation();

    if (workspace.id === this.selectedWorkspace()?.id) {
      this.isWorkspaceMenuOpen = false;
      return;
    }

    this.workspaceService.saveWorkspace(workspace.id);
    this.selectedWorkspace.set(workspace);
    this.isWorkspaceMenuOpen = false;
    window.location.reload();
  }

  getSelectedWorkspaceName(): string {
    return this.selectedWorkspace()?.name || "Nenhum workspace";
  }

  getFirstName(): string {
    const [firstName] = (this.currentUser()?.name || "Usuário").trim().split(/\s+/);
    return firstName || "Usuário";
  }

  getUserName(): string {
    return this.currentUser()?.name || "Usuário";
  }

  getUserInitial(): string {
    return this.getFirstName().charAt(0).toUpperCase();
  }

  getSelectedMonthLabel(): string {
    const label = this.dashboardPeriodService.getSelectedMonthLabel();
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  private loadCurrentUser(): void {
    this.usersService.me().subscribe({
      next: (user) => {
        this.currentUser.set(user);
      },
      error: () => {
        this.currentUser.set(null);
      },
    });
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
