import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import {
    CreateTransactionRequest,
    Transaction,
    UpdateTransactionRequest,
} from "../models/transaction.model";

@Injectable({
    providedIn: "root",
})
export class TransactionsService {
    private readonly apiUrl = "http://localhost:3000/api/v1";

    constructor(private http: HttpClient) { }

    getAll(): Observable<Transaction[]> {
        return this.http.get<Transaction[]>(`${this.apiUrl}/transactions`);
    }

    create(data: CreateTransactionRequest): Observable<Transaction> {
        return this.http.post<Transaction>(`${this.apiUrl}/transactions`, data);
    }

    update(id: string, data: UpdateTransactionRequest): Observable<Transaction> {
        return this.http.patch<Transaction>(`${this.apiUrl}/transactions/${id}`, data);
    }

    delete(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/transactions/${id}`);
    }
}
