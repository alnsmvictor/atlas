import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";

export const authGuard: CanActivateFn = () => {
  const router = inject(Router);
  const token = localStorage.getItem("atlas_token");
  const refreshToken = localStorage.getItem("atlas_refresh_token");

  if (token || refreshToken) {
    return true;
  }

  return router.createUrlTree(["/login"]);
};
