import { AfterViewInit, Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { Workspace } from "../../../core/models/workspace.model";
import { WorkspaceService } from "../../../core/services/workspace.service";
import { IconComponent } from "../../../shared/components/icon/icon.component";
import { IconName } from "../../../shared/components/icon/icons";
import { MotionService } from "../../../shared/motion/motion";

const KINDS: { pattern: RegExp; label: string; icon: IconName; color: string }[] = [
  { pattern: /PERSONAL|PESSOAL/i, label: "Pessoal", icon: "user-fill", color: "#08814b" },
  { pattern: /FAMILY|COUPLE|FAMILIA|SHARED/i, label: "Família", icon: "users-three-fill", color: "#2f62d0" },
  { pattern: /BUSINESS|COMPANY|EMPRESA|PROFESSIONAL/i, label: "Empresa", icon: "storefront-fill", color: "#b45f06" },
];
const TRAY = 688;
const PITCH = 220;
/** Tempo do cartucho entrar no encaixe antes de as telas recarregarem. */
const INSERT = 750;

/** Trocar de espaço: cada espaço é um cartucho, e o aberto fica no encaixe. */
@Component({
  selector: "app-workspace-switcher",
  standalone: true,
  imports: [IconComponent],
  templateUrl: "./workspace-switcher.component.html",
  styleUrl: "./workspace-switcher.component.scss",
})
export class WorkspaceSwitcherComponent implements AfterViewInit {
  private readonly workspaceService = inject(WorkspaceService);
  private readonly motion = inject(MotionService);
  private readonly selector = viewChild.required<ElementRef<HTMLButtonElement>>("selector");

  readonly anchor = input.required<DOMRect>();
  readonly workspaces = input<Workspace[]>([]);
  readonly currentId = input<string | null>(null);
  readonly closed = output<void>();

  /** O espaço que está entrando no encaixe. */
  readonly nextId = signal<string | null>(null);
  readonly insertedId = computed(() => this.nextId() ?? this.currentId());
  readonly left = computed(() => Math.max(16, Math.min(window.innerWidth - TRAY - 16, this.anchor().left + this.anchor().width / 2 - TRAY / 2)));

  readonly cartridges = computed(() => {
    let place = 0;
    const others = new Map(this.workspaces().filter((workspace) => workspace.id !== this.currentId()).map((workspace) => [workspace.id, place++]));
    const chosen = this.nextId();
    return this.workspaces().map((workspace) => {
      const kind = KINDS.find(({ pattern }) => pattern.test(workspace.type)) ?? KINDS[0];
      const isInserted = workspace.id === this.insertedId();
      // Quem sai do encaixe vai para o lugar de quem entrou.
      const index = others.get(workspace.id) ?? (chosen ? others.get(chosen)! : 0);
      const row = Math.floor((index + 1) / 3);
      const column = index < 2 ? [0, 2][index] : (index + 1) % 3;
      return { workspace, kind, isInserted, role: /OWNER/i.test(workspace.role) ? "Responsável" : "Participante", x: isInserted ? 246 : 26 + column * PITCH, y: isInserted ? 38 : 106 + row * 268 };
    });
  });
  readonly inserted = computed(() => this.cartridges().find((cartridge) => cartridge.isInserted) ?? null);
  readonly height = computed(() => 416 + Math.max(0, Math.ceil(this.workspaces().length / 3) - 1) * 268);
  readonly message = computed(() => {
    const next = this.nextId() && this.inserted();
    if (next) return `As telas recarregam com os dados de ${next.workspace.name}.`;
    return this.workspaces().length === 1 ? "Você participa só deste espaço." : "Cada espaço tem contas, cartões e metas próprios.";
  });

  ngAfterViewInit(): void {
    this.selector().nativeElement.focus({ preventScroll: true });
  }

  open(workspace: Workspace): void {
    if (this.nextId() || workspace.id === this.currentId()) return;
    this.nextId.set(workspace.id);
    this.workspaceService.saveWorkspace(workspace.id);
    setTimeout(() => window.location.reload(), this.motion.reduced ? 0 : INSERT);
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.nextId()) this.closed.emit();
  }
}
