import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { Account, CreateAccountRequest } from "../models/account.model";

@Injectable({
  providedIn: "root",
})
export class AccountsService {
  private readonly apiUrl = "http://localhost:3000/api/v1";

  constructor(private http: HttpClient) {}

  getAll(): Observable<Account[]> {
    return this.http.get<Account[]>(`${this.apiUrl}/accounts`);
  }

  create(data: CreateAccountRequest): Observable<Account> {
    return this.http.post<Account>(`${this.apiUrl}/accounts`, data);
  }
}
