import { HttpInterceptorFn } from "@angular/common/http";

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem("atlas_token");
  const workspaceId = localStorage.getItem("atlas_workspace");

  let clonedRequest = req;

  if (token) {
    clonedRequest = clonedRequest.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  if (workspaceId) {
    clonedRequest = clonedRequest.clone({
      setHeaders: {
        "x-workspace-id": workspaceId,
      },
    });
  }

  return next(clonedRequest);
};