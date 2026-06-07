import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { Category, CreateCategoryRequest } from "../models/category.model";

@Injectable({
  providedIn: "root",
})
export class CategoriesService {
  private readonly apiUrl = "http://localhost:3000/api/v1";

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<Category[]> {
    return this.http.get<Category[]>(`${this.apiUrl}/categories`);
  }

  create(data: CreateCategoryRequest): Observable<Category> {
    return this.http.post<Category>(`${this.apiUrl}/categories`, data);
  }
}
