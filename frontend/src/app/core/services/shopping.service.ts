import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";
import { CheckoutRequest, CreateShoppingItemRequest, LinkPreview, SeenListing, ShoppingList, ShoppingListRequest, UpdateShoppingItemRequest } from "../models/shopping.model";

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

  /** A API abre o anúncio e devolve foto, nome e preço para conferir. */
  previewLink(link: string, seen?: SeenListing): Observable<LinkPreview> {
    return this.http.post<LinkPreview>(`${this.url}/link-preview`, { link, ...(seen && { page: { title: seen.title, price: seen.price, photos: seen.photos } }) });
  }

  photo(listId: string, itemId: string, version: string): Observable<Blob> {
    return this.http.get(`${this.url}/${listId}/items/${itemId}/photo`, { params: { v: version }, responseType: "blob" });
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
