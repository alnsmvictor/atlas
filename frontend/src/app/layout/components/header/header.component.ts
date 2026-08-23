import { CommonModule } from "@angular/common";
import { Component, EventEmitter, HostListener, OnInit, Output } from "@angular/core";
import { RouterLink } from "@angular/router";
import { User } from "../../../core/models/user.model";
import { Workspace } from "../../../core/models/workspace.model";
import { DashboardPeriodService } from "../../../core/services/dashboard-period.service";
import { UsersService } from "../../../core/services/users.service";
import { WorkspaceService } from "../../../core/services/workspace.service";

@Component({
  selector: "app-header",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./header.component.html",
  styleUrl: "./header.component.scss",
})
export class HeaderComponent implements OnInit {
  @Output() menuClick = new EventEmitter<void>();

  workspaces: Workspace[] = [];
  selectedWorkspace: Workspace | null = null;
  currentUser: User | null = null;
  isWorkspaceMenuOpen = false;
  isPeriodMenuOpen = false;
  selectedMonth = "";

  constructor(
    private readonly workspaceService: WorkspaceService,
    private readonly usersService: UsersService,
    private readonly dashboardPeriodService: DashboardPeriodService
  ) {}

  ngOnInit(): void {
    this.loadWorkspaces();
    this.loadCurrentUser();
    this.selectedMonth = this.dashboardPeriodService.getSelectedMonth();
  }

  @HostListener("document:click")
  closeMenus(): void {
    this.isWorkspaceMenuOpen = false;
    this.isPeriodMenuOpen = false;
  }

  loadWorkspaces(): void {
    this.workspaceService.getAll().subscribe({
      next: (workspaces) => {
        this.workspaces = workspaces;
        this.syncSelectedWorkspace(workspaces);
      },
      error: () => {
        this.workspaces = [];
        this.selectedWorkspace = null;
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
    this.selectedMonth = input.value;
    this.dashboardPeriodService.setSelectedMonth(input.value);
    this.isPeriodMenuOpen = false;
  }

  selectCurrentMonth(event: MouseEvent): void {
    event.stopPropagation();
    this.dashboardPeriodService.setCurrentMonth();
    this.selectedMonth = this.dashboardPeriodService.getSelectedMonth();
    this.isPeriodMenuOpen = false;
  }

  selectPreviousMonth(event: MouseEvent): void {
    event.stopPropagation();
    this.dashboardPeriodService.moveMonth(-1);
    this.selectedMonth = this.dashboardPeriodService.getSelectedMonth();
  }

  selectNextMonth(event: MouseEvent): void {
    event.stopPropagation();
    this.dashboardPeriodService.moveMonth(1);
    this.selectedMonth = this.dashboardPeriodService.getSelectedMonth();
  }

  closePeriodMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.isPeriodMenuOpen = false;
  }

  selectWorkspace(workspace: Workspace, event: MouseEvent): void {
    event.stopPropagation();

    if (workspace.id === this.selectedWorkspace?.id) {
      this.isWorkspaceMenuOpen = false;
      return;
    }

    this.workspaceService.saveWorkspace(workspace.id);
    this.selectedWorkspace = workspace;
    this.isWorkspaceMenuOpen = false;
    window.location.reload();
  }

  getSelectedWorkspaceName(): string {
    return this.selectedWorkspace?.name || "Nenhum workspace";
  }

  getFirstName(): string {
    const [firstName] = (this.currentUser?.name || "Usuario").trim().split(/\s+/);
    return firstName || "Usuario";
  }

  getUserName(): string {
    return this.currentUser?.name || "Usuario";
  }

  getUserInitial(): string {
    return this.getFirstName().charAt(0).toUpperCase();
  }

  getSelectedMonthLabel(): string {
    return this.dashboardPeriodService.getSelectedMonthLabel();
  }

  private loadCurrentUser(): void {
    this.usersService.me().subscribe({
      next: (user) => {
        this.currentUser = user;
      },
      error: () => {
        this.currentUser = null;
      },
    });
  }

  private syncSelectedWorkspace(workspaces: Workspace[]): void {
    if (workspaces.length === 0) {
      this.selectedWorkspace = null;
      return;
    }

    const savedWorkspaceId = this.workspaceService.getWorkspace();
    const savedWorkspace = workspaces.find((workspace) => workspace.id === savedWorkspaceId);
    const workspace = savedWorkspace ?? workspaces[0];

    this.selectedWorkspace = workspace;

    if (!savedWorkspaceId || !savedWorkspace) {
      this.workspaceService.saveWorkspace(workspace.id);
    }
  }
}
