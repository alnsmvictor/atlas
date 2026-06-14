import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";
import { Account, CreateAccountRequest, UpdateAccountRequest } from "../models/account.model";

@Injectable({
  providedIn: "root",
})
export class AccountsService {
  private readonly apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Account[]> {
    return this.http.get<Account[]>(`${this.apiUrl}/accounts`);
  }

  create(data: CreateAccountRequest): Observable<Account> {
    return this.http.post<Account>(`${this.apiUrl}/accounts`, data);
  }

  update(id: string, data: UpdateAccountRequest): Observable<Account> {
    return this.http.put<Account>(`${this.apiUrl}/accounts/${id}`, data);
  }

  delete(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/accounts/${id}`);
  }
}
