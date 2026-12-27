import { Injectable, signal } from "@angular/core";

/** together: a esfera está apoiada no Atlas. apart: ela rolou para longe, enquanto a pessoa recupera a senha. */
export type AuthScene = "together" | "apart";

@Injectable({ providedIn: "root" })
export class AuthSceneService {
  readonly scene = signal<AuthScene>("together");
}
