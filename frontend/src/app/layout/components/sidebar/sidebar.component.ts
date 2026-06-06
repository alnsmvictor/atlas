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
    { icon: 'account_balance', label: 'Accounts', route: '/app/accounts' },
    { icon: 'credit_card', label: 'Cards', route: '/app/cards' },
    { icon: 'receipt_long', label: 'Transactions', route: '/app/transactions' },
    { icon: 'track_changes', label: 'Goals', route: '/app/goals' },
    { icon: 'monitoring', label: 'Investments', route: '/app/investments' },
    { icon: 'event_repeat', label: 'Subscriptions', route: '/app/subscriptions' },
    { icon: 'account_balance_wallet', label: 'Debts', route: '/app/debts' },
    { icon: 'bar_chart', label: 'Reports', route: '/app/reports' },
    { icon: 'settings', label: 'Settings', route: '/app/settings' },
  ];
}
