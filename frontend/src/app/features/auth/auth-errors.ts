import { HttpErrorResponse } from "@angular/common/http";
import { apiErrorMessage } from "../../shared/utils/finance";

export const isEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

const OFFLINE = "Não foi possível falar com o Atlas. Confira sua conexão e tente de novo.";
/** O que não depende dos dados digitados: sem conexão ou tentativas demais. */
export function connectionMessage(error: HttpErrorResponse): string {
  if (error.status === 429) return apiErrorMessage(error, "Muitas tentativas. Tente de novo em alguns minutos.");
  return error.status === 0 || error.status >= 500 ? OFFLINE : "";
}

export function recoveryMessage(error: HttpErrorResponse): string {
  // 503 é a API sem o envio de e-mails configurado. Melhor dizer do que fingir que o link foi enviado.
  if (error.status === 404 || error.status === 503) return "A recuperação de senha ainda não está disponível.";
  return connectionMessage(error) || "Não foi possível continuar. Tente de novo.";
}
