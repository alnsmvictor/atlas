import { HttpClient, HttpParams } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";
import {
  CategorySpendingDetails,
  CategorySpendingOverview,
  CategorySpendingRequest,
} from "../models/category-spending.model";

@Injectable({
  providedIn: "root",
})
export class CategorySpendingService {
  private readonly apiUrl = environment.apiUrl;

  constructor(private readonly http: HttpClient) {}

  getByPeriod(month: number, year: number): Observable<CategorySpendingOverview> {
    const params = new HttpParams()
      .set("month", month)
      .set("year", year);

    return this.http.get<CategorySpendingOverview>(`${this.apiUrl}/category-spending`, { params });
  }

  create(data: CategorySpendingRequest): Observable<CategorySpendingOverview> {
    return this.http.post<CategorySpendingOverview>(`${this.apiUrl}/category-spending`, data);
  }

  update(id: string, data: CategorySpendingRequest): Observable<CategorySpendingOverview> {
    return this.http.put<CategorySpendingOverview>(`${this.apiUrl}/category-spending/${id}`, data);
  }

  delete(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/category-spending/${id}`);
  }

  getCategoryDetails(planId: string, categoryId: string): Observable<CategorySpendingDetails> {
    return this.http.get<CategorySpendingDetails>(
      `${this.apiUrl}/category-spending/${planId}/categories/${categoryId}`
    );
  }
}
