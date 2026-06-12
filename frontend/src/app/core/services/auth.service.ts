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

@Injectable({
  providedIn: "root",
})
export class AuthService {
  private readonly apiUrl = environment.apiUrl;
  private readonly sessionExpiredSubject = new BehaviorSubject(false);
  readonly sessionExpired$ = this.sessionExpiredSubject.asObservable();

  constructor(private http: HttpClient) {}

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
    this.logout();
    this.sessionExpiredSubject.next(true);
  }

  clearSessionExpiredNotice(): void {
    this.sessionExpiredSubject.next(false);
  }

  logout(): void {
    localStorage.removeItem("atlas_token");
    localStorage.removeItem("atlas_refresh_token");
    localStorage.removeItem("atlas_workspace");
  }
}
