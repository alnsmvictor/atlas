import { Component, EventEmitter, Input, Output } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { IconComponent } from "../../../shared/components/icon/icon.component";
import { IconName } from "../../../shared/components/icon/icons";
import { SlidingPillDirective } from "../../../shared/motion/sliding-pill.directive";
import { LogoMarkComponent } from "../../../shared/components/logo-mark.component";

interface SidebarItem {
  icon: IconName;
  label: string;
  route: string;
}

interface SidebarGroup {
  label: string;
  items: SidebarItem[];
}

@Component({
  selector: "app-sidebar",
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent, LogoMarkComponent, SlidingPillDirective],
  templateUrl: "./sidebar.component.html",
  styleUrl: "./sidebar.component.scss",
})
export class SidebarComponent {
  @Input() isOpen = false;
  @Output() closeSidebar = new EventEmitter<void>();

  readonly groups: SidebarGroup[] = [
    {
      label: "Visão geral",
      items: [{ icon: "squares-four-fill", label: "Dashboard", route: "/app/dashboard" }],
    },
    {
      label: "Movimentações",
      items: [
        { icon: "receipt-fill", label: "Transações", route: "/app/transactions" },
        { icon: "bank-fill", label: "Contas", route: "/app/accounts" },
        { icon: "credit-card-fill", label: "Cartões", route: "/app/cards" },
        { icon: "repeat-fill", label: "Assinaturas", route: "/app/subscriptions" },
      ],
    },
    {
      label: "Planejamento",
      items: [
        { icon: "chart-pie-slice-fill", label: "Gastos por categoria", route: "/app/category-spending" },
        { icon: "list-checks-fill", label: "Lista de compras", route: "/app/shopping" },
        { icon: "target-fill", label: "Metas", route: "/app/goals" },
      ],
    },
    {
      label: "Patrimônio",
      items: [{ icon: "chart-line-up-fill", label: "Investimentos", route: "/app/investments" }],
    },
  ];
}
