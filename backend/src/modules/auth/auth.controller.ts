import { Request, Response } from "express";
import {
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
} from "./auth.schemas";
import { authService } from "./auth.service";

export class AuthController {
  async register(req: Request, res: Response) {
    const data = registerSchema.parse(req.body);
    const user = await authService.register(data);

    return res.status(201).json(user);
  }

  async login(req: Request, res: Response) {
    const data = loginSchema.parse(req.body);
    const result = await authService.login(data);

    return res.status(200).json(result);
  }

  async refresh(req: Request, res: Response) {
    const data = refreshTokenSchema.parse(req.body);
    const result = await authService.refresh(data);

    return res.status(200).json(result);
  }

  async logout(req: Request, res: Response) {
    const data = refreshTokenSchema.parse(req.body);
    await authService.logout(data);

    return res.status(204).end();
  }

  async forgotPassword(req: Request, res: Response) {
    const data = forgotPasswordSchema.parse(req.body);
    await authService.forgotPassword(data);

    // A mesma resposta para qualquer e-mail: a tela não revela quem tem conta.
    return res.status(200).json({
      message: "Se o e-mail tiver uma conta, o link foi enviado",
    });
  }

  async resetPassword(req: Request, res: Response) {
    const data = resetPasswordSchema.parse(req.body);
    await authService.resetPassword(data);

    return res.status(200).json({
      message: "Senha alterada com sucesso",
    });
  }
}

export const authController = new AuthController();
