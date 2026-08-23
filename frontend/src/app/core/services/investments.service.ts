import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";
import {
  AddContributionRequest,
  CreateInvestmentRequest,
  Investment,
  InvestmentContribution,
  InvestmentDistributionItem,
  InvestmentSummary,
  UpdateInvestmentRequest,
  UpdateInvestmentValueRequest,
  WithdrawInvestmentRequest,
} from "../models/investment.model";

@Injectable({
  providedIn: "root",
})
export class InvestmentsService {
  private readonly apiUrl = environment.apiUrl;

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<Investment[]> {
    return this.http.get<Investment[]>(`${this.apiUrl}/investments`);
  }

  getSummary(): Observable<InvestmentSummary> {
    return this.http.get<InvestmentSummary>(`${this.apiUrl}/investments/summary`);
  }

  getDistribution(): Observable<InvestmentDistributionItem[]> {
    return this.http.get<InvestmentDistributionItem[]>(`${this.apiUrl}/investments/distribution`);
  }

  getById(id: string): Observable<Investment> {
    return this.http.get<Investment>(`${this.apiUrl}/investments/${id}`);
  }

  create(payload: CreateInvestmentRequest): Observable<Investment> {
    return this.http.post<Investment>(`${this.apiUrl}/investments`, payload);
  }

  update(id: string, payload: UpdateInvestmentRequest): Observable<Investment> {
    return this.http.put<Investment>(`${this.apiUrl}/investments/${id}`, payload);
  }

  delete(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/investments/${id}`);
  }

  getContributions(id: string): Observable<InvestmentContribution[]> {
    return this.http.get<InvestmentContribution[]>(`${this.apiUrl}/investments/${id}/contributions`);
  }

  addContribution(id: string, payload: AddContributionRequest): Observable<Investment> {
    return this.http.post<Investment>(`${this.apiUrl}/investments/${id}/contributions`, payload);
  }

  withdraw(id: string, payload: WithdrawInvestmentRequest): Observable<Investment> {
    return this.http.post<Investment>(`${this.apiUrl}/investments/${id}/withdrawals`, payload);
  }

  updateCurrentValue(id: string, payload: UpdateInvestmentValueRequest): Observable<Investment> {
    return this.http.patch<Investment>(`${this.apiUrl}/investments/${id}/value`, payload);
  }
}
