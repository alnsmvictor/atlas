import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";
import { Card, CardInvoice, CreateCardRequest, PayCardInvoiceRequest, UpdateCardRequest } from "../models/card.model";

@Injectable({
  providedIn: "root",
})
export class CardsService {
  private readonly apiUrl = environment.apiUrl;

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

  payInvoice(invoiceId: string, data: PayCardInvoiceRequest): Observable<CardInvoice> {
    return this.http.post<CardInvoice>(`${this.apiUrl}/card-invoices/${invoiceId}/pay`, data);
  }
}
