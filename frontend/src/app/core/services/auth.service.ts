// src/app/core/services/auth.service.ts

import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";

import { BehaviorSubject, Observable } from "rxjs";
import { environment } from "../../../environments/environment";

import {
  LoginRequest,
  LoginResponse,
  RefreshTokenResponse,
  RegisterRequest,
  RegisterResponse,
} from "../models/auth.model";

const TEMPORARY_KEY = "atlas_temporary";
/** Cookie sem validade: some quando o navegador fecha, e vale para todas as abas. */
const OPEN_BROWSER = "atlas_open=1";

@Injectable({
  providedIn: "root",
})
export class AuthService {
  private readonly apiUrl = environment.apiUrl;
  private readonly sessionExpiredSubject = new BehaviorSubject(false);
  readonly sessionExpired$ = this.sessionExpiredSubject.asObservable();

  constructor(private http: HttpClient) {
    // Quem não pediu para continuar conectado sai quando o navegador é fechado.
    if (localStorage.getItem(TEMPORARY_KEY) && !document.cookie.includes(OPEN_BROWSER)) this.clearSession();
  }

  login(data: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(
      `${this.apiUrl}/auth/login`,
      data
    );
  }

  register(data: RegisterRequest): Observable<RegisterResponse> {
    return this.http.post<RegisterResponse>(
      `${this.apiUrl}/auth/register`,
      data
    );
  }

  requestPasswordReset(email: string): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/auth/forgot-password`, { email });
  }

  resetPassword(token: string, password: string): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/auth/reset-password`, { token, password });
  }

  keepConnected(keep: boolean): void {
    if (keep) {
      localStorage.removeItem(TEMPORARY_KEY);
      return;
    }
    localStorage.setItem(TEMPORARY_KEY, "1");
    document.cookie = `${OPEN_BROWSER}; path=/; SameSite=Lax`;
  }

  saveToken(token: string): void {
    localStorage.setItem("atlas_token", token);
    this.sessionExpiredSubject.next(false);
  }

  saveRefreshToken(token: string): void {
    localStorage.setItem("atlas_refresh_token", token);
  }

  getToken(): string | null {
    return localStorage.getItem("atlas_token");
  }

  getRefreshToken(): string | null {
    return localStorage.getItem("atlas_refresh_token");
  }

  refreshToken(): Observable<RefreshTokenResponse> {
    return this.http.post<RefreshTokenResponse>(
      `${this.apiUrl}/auth/refresh`,
      { refreshToken: this.getRefreshToken() ?? "" }
    );
  }

  saveSession(accessToken: string, refreshToken: string): void {
    this.saveToken(accessToken);
    this.saveRefreshToken(refreshToken);
  }

  notifySessionExpired(): void {
    this.clearSession();
    this.sessionExpiredSubject.next(true);
  }

  clearSessionExpiredNotice(): void {
    this.sessionExpiredSubject.next(false);
  }

  /** Encerra a sessão no servidor também. Sem conexão, ela só sai deste navegador. */
  logout(): void {
    const refreshToken = this.getRefreshToken();
    this.clearSession();
    if (refreshToken) this.http.post(`${this.apiUrl}/auth/logout`, { refreshToken }).subscribe({ error: () => undefined });
  }

  clearSession(): void {
    localStorage.removeItem("atlas_token");
    localStorage.removeItem("atlas_refresh_token");
    localStorage.removeItem("atlas_workspace");
    localStorage.removeItem(TEMPORARY_KEY);
  }
}
