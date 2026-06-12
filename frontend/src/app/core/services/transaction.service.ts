import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";
import {
    CreateTransactionRequest,
    Transaction,
    UpdateTransactionRequest,
} from "../models/transaction.model";

@Injectable({
    providedIn: "root",
})
export class TransactionsService {
    private readonly apiUrl = environment.apiUrl;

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
