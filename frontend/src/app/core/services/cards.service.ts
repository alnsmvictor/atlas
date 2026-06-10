import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { Card, CardInvoice, CreateCardRequest, UpdateCardRequest } from "../models/card.model";

@Injectable({
  providedIn: "root",
})
export class CardsService {
  private readonly apiUrl = "http://localhost:3000/api/v1";

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<Card[]> {
    return this.http.get<Card[]>(`${this.apiUrl}/cards`);
  }

  create(data: CreateCardRequest): Observable<Card> {
    return this.http.post<Card>(`${this.apiUrl}/cards`, data);
  }

  update(id: string, data: UpdateCardRequest): Observable<Card> {
    return this.http.put<Card>(`${this.apiUrl}/cards/${id}`, data);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/cards/${id}`);
  }

  getInvoices(cardId: string): Observable<CardInvoice[]> {
    return this.http.get<CardInvoice[]>(`${this.apiUrl}/cards/${cardId}/invoices`);
  }
}
