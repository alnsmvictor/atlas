import { Request, Response } from "express";
import { loginSchema, refreshTokenSchema, registerSchema } from "./auth.schemas";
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
}

export const authController = new AuthController();
