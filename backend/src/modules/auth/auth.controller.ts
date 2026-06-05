import { Request, Response } from "express";

import { authService } from "./auth.service";

export class AuthController {
  async register(req: Request, res: Response) {
    const user = await authService.register(req.body);

    return res.status(201).json(user);
  }
}

export const authController = new AuthController();