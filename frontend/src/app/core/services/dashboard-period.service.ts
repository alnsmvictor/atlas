import { Injectable } from "@angular/core";
import { BehaviorSubject } from "rxjs";

const STORAGE_KEY = "atlas_dashboard_period";

@Injectable({
  providedIn: "root",
})
export class DashboardPeriodService {
  private readonly selectedMonthSubject = new BehaviorSubject<string>(this.getInitialMonth());

  readonly selectedMonth$ = this.selectedMonthSubject.asObservable();

  getSelectedMonth(): string {
    return this.selectedMonthSubject.value;
  }

  setSelectedMonth(month: string): void {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return;
    }

    localStorage.setItem(STORAGE_KEY, month);
    this.selectedMonthSubject.next(month);
  }

  getSelectedMonthLabel(): string {
    const [year, month] = this.getSelectedMonth().split("-").map(Number);

    return new Intl.DateTimeFormat("pt-BR", {
      month: "long",
      year: "numeric",
    }).format(new Date(year, month - 1, 1));
  }

  private getInitialMonth(): string {
    const savedMonth = localStorage.getItem(STORAGE_KEY);

    if (savedMonth && /^\d{4}-\d{2}$/.test(savedMonth)) {
      return savedMonth;
    }

    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  }
}
