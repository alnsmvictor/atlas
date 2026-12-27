import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from "@angular/common/http";
import { inject } from "@angular/core";
import { Router } from "@angular/router";
import { catchError, switchMap, throwError } from "rxjs";
import { AuthService } from "../services/auth.service";

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const isAuthRequest = req.url.includes("/auth/");

  const authenticatedRequest = addAuthHeaders(req, authService.getToken());

  return next(authenticatedRequest).pipe(
    catchError((error: unknown) => {
      if (
        isAuthRequest
        || !(error instanceof HttpErrorResponse)
        || error.status !== 401
      ) {
        return throwError(() => error);
      }

      if (!authService.getRefreshToken()) {
        authService.notifySessionExpired();
        router.navigate(["/login"]);
        return throwError(() => error);
      }

      return authService.refreshToken().pipe(
        // Antes do pedido original: um erro dele não quer dizer que a sessão acabou.
        catchError((refreshError: unknown) => {
          // Sem conexão a sessão continua valendo; só a recusa da API encerra.
          if (refreshError instanceof HttpErrorResponse && refreshError.status === 401) {
            authService.notifySessionExpired();
            router.navigate(["/login"]);
          }
          return throwError(() => refreshError);
        }),
        switchMap((response) => {
          authService.saveSession(response.accessToken, response.refreshToken);
          return next(addAuthHeaders(req, response.accessToken));
        })
      );
    })
  );
};

function addAuthHeaders(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  const workspaceId = localStorage.getItem("atlas_workspace");
  const headers: Record<string, string> = {};

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  if (workspaceId) {
    headers["x-workspace-id"] = workspaceId;
  }

  return Object.keys(headers).length > 0 ? req.clone({ setHeaders: headers }) : req;
}
