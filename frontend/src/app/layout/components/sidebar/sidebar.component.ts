import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface SidebarItem {
  icon: string;
  label: string;
  route: string;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent {
  @Input() isOpen = false;
  @Output() closeSidebar = new EventEmitter<void>();

  readonly items: SidebarItem[] = [
    { icon: 'dashboard', label: 'Dashboard', route: '/app/dashboard' },
    { icon: 'account_balance', label: 'Contas', route: '/app/accounts' },
    { icon: 'credit_card', label: 'Cartões', route: '/app/cards' },
    { icon: 'receipt_long', label: 'Transações', route: '/app/transactions' },
    { icon: 'event_repeat', label: 'Assinaturas', route: '/app/subscriptions' },
    { icon: 'track_changes', label: 'Metas', route: '/app/goals' },
    { icon: 'donut_large', label: 'Gastos por Categoria', route: '/app/category-spending' },
    { icon: 'monitoring', label: 'Investimentos', route: '/app/investments' },
    // { icon: 'account_balance_wallet', label: 'Dívidas', route: '/app/debts' },
    // { icon: 'bar_chart', label: 'Relatórios', route: '/app/reports' },
    { icon: 'settings', label: 'Configurações', route: '/app/settings' },
  ];
}
