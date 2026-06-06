// src/app/core/services/auth.service.ts

import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";

import { Observable } from "rxjs";

import { LoginRequest, LoginResponse, RegisterRequest, RegisterResponse } from "../models/auth.model";

@Injectable({
  providedIn: "root",
})
export class AuthService {
  private readonly apiUrl = "http://localhost:3000/api/v1";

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
  }

  getToken(): string | null {
    return localStorage.getItem("atlas_token");
  }

  logout(): void {
    localStorage.removeItem("atlas_token");
    localStorage.removeItem("atlas_workspace");
  }
}
