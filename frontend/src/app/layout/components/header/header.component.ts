import { CommonModule } from "@angular/common";
import { Component, EventEmitter, HostListener, OnInit, Output } from "@angular/core";
import { Workspace } from "../../../core/models/workspace.model";
import { WorkspaceService } from "../../../core/services/workspace.service";

@Component({
  selector: "app-header",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./header.component.html",
  styleUrl: "./header.component.scss",
})
export class HeaderComponent implements OnInit {
  @Output() menuClick = new EventEmitter<void>();

  workspaces: Workspace[] = [];
  selectedWorkspace: Workspace | null = null;
  isWorkspaceMenuOpen = false;

  constructor(private readonly workspaceService: WorkspaceService) {}

  ngOnInit(): void {
    this.loadWorkspaces();
  }

  @HostListener("document:click")
  closeWorkspaceMenu(): void {
    this.isWorkspaceMenuOpen = false;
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
