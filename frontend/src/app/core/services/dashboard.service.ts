import { HttpClient, HttpParams } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";
import { DashboardSummary } from "../models/dashboard.model";
import { DashboardOverview } from "../models/dashboard-overview.model";

@Injectable({
  providedIn: "root",
})
export class DashboardService {
  private readonly apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) { }

  getSummary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(
      `${this.apiUrl}/dashboard/summary`
    );
  }

  getOverview(month?: string): Observable<DashboardOverview> {
    const params = month ? new HttpParams().set("month", month) : undefined;

    return this.http.get<DashboardOverview>(
      `${this.apiUrl}/dashboard/overview`,
      { params }
    );
  }
}
