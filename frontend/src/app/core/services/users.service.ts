import { HttpClient } from "@angular/common/http";
import { Injectable, signal } from "@angular/core";
import { Observable, tap } from "rxjs";
import { environment } from "../../../environments/environment";
import { User } from "../models/user.model";

@Injectable({
  providedIn: "root",
})
export class UsersService {
  private readonly apiUrl = environment.apiUrl;

  /** Quem está usando o Atlas agora. O cabeçalho acompanha as mudanças do perfil. */
  readonly current = signal<User | null>(null);

  constructor(private readonly http: HttpClient) {}

  me(): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/users/me`).pipe(tap((user) => this.current.set(user)));
  }

  updateProfile(data: { name: string; email: string; currentPassword?: string }): Observable<User> {
    return this.http.put<User>(`${this.apiUrl}/users/me`, data).pipe(tap((user) => this.current.set(user)));
  }

  changePassword(data: { currentPassword: string; newPassword: string }): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.apiUrl}/users/me/password`, data);
  }

  deleteAccount(currentPassword: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/users/me`, { body: { currentPassword } });
  }
}
