import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';

interface SummaryCard {
  icon: string;
  label: string;
  value: string;
  trend: string;
  tone: 'primary' | 'tertiary' | 'error' | 'secondary' | 'neutral';
}

interface CategoryItem {
  label: string;
  value: string;
  tone: 'primary' | 'tertiary' | 'secondary' | 'surface';
}

interface FinancialEvent {
  icon: string;
  title: string;
  description: string;
  value: string;
  actionIcon: string;
  tone: 'primary' | 'tertiary' | 'error' | 'secondary';
}

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage {
  readonly summaryCards: SummaryCard[] = [
    { icon: 'account_balance', label: 'Patrimonio Liquido', value: 'R$ 1.240k', trend: '+4.2%', tone: 'primary' },
    { icon: 'wallet', label: 'Saldo Disponivel', value: 'R$ 42.500', trend: '+1.8%', tone: 'tertiary' },
    { icon: 'trending_up', label: 'Renda Mensal', value: 'R$ 15.200', trend: '+12%', tone: 'primary' },
    { icon: 'trending_down', label: 'Gastos Mensais', value: 'R$ 8.400', trend: '-5%', tone: 'error' },
    { icon: 'monitoring', label: 'Investimentos', value: 'R$ 845k', trend: '+0.5%', tone: 'secondary' },
    { icon: 'account_balance_wallet', label: 'Dividas Totais', value: 'R$ 12.000', trend: 'Estavel', tone: 'neutral' },
  ];

  readonly categories: CategoryItem[] = [
    { label: 'Moradia', value: 'R$ 3.360', tone: 'primary' },
    { label: 'Alimentacao', value: 'R$ 2.520', tone: 'tertiary' },
    { label: 'Lazer', value: 'R$ 1.680', tone: 'secondary' },
    { label: 'Outros', value: 'R$ 840', tone: 'surface' },
  ];

  readonly months = [
    { label: 'Jan', income: 80, expense: 40, active: false },
    { label: 'Fev', income: 85, expense: 45, active: false },
    { label: 'Mar', income: 90, expense: 35, active: false },
    { label: 'Abr', income: 100, expense: 55, active: true },
  ];

  readonly events: FinancialEvent[] = [
    { icon: 'description', title: 'Fatura Nubank', description: 'Vence em 2 dias', value: 'R$ 4.820,00', actionIcon: 'payments', tone: 'error' },
    { icon: 'event_repeat', title: 'Netflix & Spotify', description: 'Assinatura Mensal', value: 'R$ 89,90', actionIcon: 'task_alt', tone: 'primary' },
    { icon: 'flag', title: 'Meta: Viagem Japao', description: 'Aporte programado', value: 'R$ 1.500,00', actionIcon: 'savings', tone: 'tertiary' },
    { icon: 'account_balance_wallet', title: 'Parcela Imovel', description: 'Divida de Longo Prazo', value: 'R$ 2.450,00', actionIcon: 'schedule', tone: 'secondary' },
  ];
}
