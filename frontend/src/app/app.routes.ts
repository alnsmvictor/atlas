import { Routes } from "@angular/router";
import { authGuard } from "./core/guards/auth.guard";
import { keepListing } from "./core/services/saved-listing";

export const routes: Routes = [
  {
    path: "",
    pathMatch: "full",
    redirectTo: "login",
  },
  {
    // Onde o botão Salvar no Atlas chega. O anúncio vem depois do #, que não sai do navegador.
    path: "salvar",
    redirectTo: ({ fragment }) => {
      keepListing(fragment);
      return "/app/shopping";
    },
  },
  {
    path: "app",
    canActivate: [authGuard],
    loadComponent: () =>
      import("./layout/components/app-layout/app-layout.component").then(
        (m) => m.AppLayoutComponent,
      ),
    children: [
      {
        path: "dashboard",
        data: { title: "Dashboard" },
        loadComponent: () =>
          import("./features/dashboard/pages/dashboard/dashboard.page").then(
            (m) => m.DashboardPage,
          ),
      },
      {
        path: "accounts",
        data: { title: "Contas" },
        loadComponent: () =>
          import("./features/accounts/pages/accounts/accounts.page").then(
            (m) => m.AccountsPage,
          ),
      },
      {
        path: "cards",
        data: { title: "Cartões" },
        loadComponent: () =>
          import("./features/cards/pages/cards/cards.page").then(
            (m) => m.CardsPage,
          ),
      },
      {
        path: "transactions",
        data: { title: "Transações" },
        loadComponent: () =>
          import("./features/transactions/pages/transactions/transactions.page").then(
            (m) => m.TransactionsPage,
          ),
      },
      {
        path: "goals",
        data: { title: "Metas" },
        loadComponent: () =>
          import("./features/goals/pages/goals/goals.page").then(
            (m) => m.GoalsPage,
          ),
      },
      {
        path: "category-spending",
        data: { title: "Gastos por categoria" },
        loadComponent: () =>
          import("./features/category-spending/pages/category-spending/category-spending.page").then(
            (m) => m.CategorySpendingPage,
          ),
      },
      {
        path: "shopping/lists",
        data: { title: "Lista de compras" },
        loadComponent: () =>
          import("./features/shopping/pages/shopping-lists/shopping-lists.page").then(
            (m) => m.ShoppingListsPage,
          ),
      },
      {
        path: "shopping",
        data: { title: "Lista de compras" },
        loadComponent: () =>
          import("./features/shopping/pages/shopping/shopping.page").then(
            (m) => m.ShoppingPage,
          ),
      },
      {
        path: "subscriptions",
        data: { title: "Assinaturas" },
        loadComponent: () =>
          import("./features/subscriptions/pages/subscriptions/subscriptions.page").then(
            (m) => m.SubscriptionsPage,
          ),
      },
      {
        path: "investments",
        data: { title: "Investimentos" },
        loadComponent: () =>
          import("./features/investments/pages/investments/investments.page").then(
            (m) => m.InvestmentsPage,
          ),
      },
      {
        path: "settings",
        data: { title: "Configurações" },
        loadComponent: () =>
          import("./features/settings/pages/profile-settings/profile-settings.page").then(
            (m) => m.ProfileSettingsPage,
          ),
      },
      {
        path: "",
        redirectTo: "dashboard",
        pathMatch: "full",
      },
    ],
  },
  {
    path: "",
    loadComponent: () => import("./features/auth/layout/auth-layout.component").then((m) => m.AuthLayoutComponent),
    children: [
      { path: "login", loadComponent: () => import("./features/auth/pages/login/login.page").then((m) => m.LoginPage) },
      { path: "register", loadComponent: () => import("./features/auth/pages/register/register.page").then((m) => m.RegisterPage) },
      { path: "forgot-password", data: { scene: "apart" }, loadComponent: () => import("./features/auth/pages/forgot-password/forgot-password.page").then((m) => m.ForgotPasswordPage) },
      { path: "reset-password", data: { scene: "apart" }, loadComponent: () => import("./features/auth/pages/reset-password/reset-password.page").then((m) => m.ResetPasswordPage) },
    ],
  },
];
