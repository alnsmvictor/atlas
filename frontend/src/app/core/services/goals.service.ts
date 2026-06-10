import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { CreateGoalRequest, Goal, UpdateGoalRequest } from "../models/goal.model";

@Injectable({
  providedIn: "root",
})
export class GoalsService {
  private readonly apiUrl = "http://localhost:3000/api/v1";

  constructor(private readonly http: HttpClient) {}

  getAll(): Observable<Goal[]> {
    return this.http.get<Goal[]>(`${this.apiUrl}/goals`);
  }

  create(data: CreateGoalRequest): Observable<Goal> {
    return this.http.post<Goal>(`${this.apiUrl}/goals`, data);
  }

  update(id: string, data: UpdateGoalRequest): Observable<Goal> {
    return this.http.put<Goal>(`${this.apiUrl}/goals/${id}`, data);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/goals/${id}`);
  }
}
