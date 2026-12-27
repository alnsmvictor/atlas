import { HttpErrorResponse } from "@angular/common/http";

export const isEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

const OFFLINE = "Não foi possível falar com o Atlas. Confira sua conexão e tente de novo.";
export const connectionMessage = (error: HttpErrorResponse): string => (error.status === 0 || error.status >= 500 ? OFFLINE : "");
/** A API ainda não tem a recuperação de senha. Melhor dizer do que fingir que o link foi enviado. */
export const recoveryMessage = (error: HttpErrorResponse): string => (error.status === 404 ? "A recuperação de senha ainda não está disponível." : connectionMessage(error) || "Não foi possível continuar. Tente de novo.");
