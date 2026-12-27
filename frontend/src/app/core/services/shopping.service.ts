import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";
import { CheckoutRequest, CreateShoppingItemRequest, ShoppingList, ShoppingListRequest, UpdateShoppingItemRequest } from "../models/shopping.model";

/** Toda mudança em item devolve a lista já atualizada. */
@Injectable({ providedIn: "root" })
export class ShoppingService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/shopping-lists`;

  getAll(): Observable<ShoppingList[]> {
    return this.http.get<ShoppingList[]>(this.url);
  }

  create(data: ShoppingListRequest): Observable<ShoppingList> {
    return this.http.post<ShoppingList>(this.url, data);
  }

  update(id: string, data: ShoppingListRequest): Observable<ShoppingList> {
    return this.http.put<ShoppingList>(`${this.url}/${id}`, data);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  addItem(listId: string, data: CreateShoppingItemRequest): Observable<ShoppingList> {
    return this.http.post<ShoppingList>(`${this.url}/${listId}/items`, data);
  }

  updateItem(listId: string, itemId: string, data: UpdateShoppingItemRequest): Observable<ShoppingList> {
    return this.http.patch<ShoppingList>(`${this.url}/${listId}/items/${itemId}`, data);
  }

  deleteItem(listId: string, itemId: string): Observable<ShoppingList> {
    return this.http.delete<ShoppingList>(`${this.url}/${listId}/items/${itemId}`);
  }

  checkout(listId: string, data: CheckoutRequest): Observable<{ transactionId: string; list: ShoppingList }> {
    return this.http.post<{ transactionId: string; list: ShoppingList }>(`${this.url}/${listId}/checkout`, data);
  }
}
