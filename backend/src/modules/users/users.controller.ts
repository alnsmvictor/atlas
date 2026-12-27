import { Request, Response } from "express";

import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { authService } from "../auth/auth.service";
import { changePasswordSchema, deleteAccountSchema, updateUserProfileSchema } from "./users.schemas";
import { usersService } from "./users.service";

export class UsersController {
  async me(req: Request, res: Response) {
    const { userId } = req as AuthenticatedRequest;

    const user = await usersService.me(userId);

    return res.status(200).json(user);
  }

  async updateProfile(req: Request, res: Response) {
    const { userId } = req as AuthenticatedRequest;
    const data = updateUserProfileSchema.parse(req.body);

    const user = await usersService.updateProfile(userId, data);

    return res.status(200).json(user);
  }

  async changePassword(req: Request, res: Response) {
    const { userId, sessionId } = req as AuthenticatedRequest;
    const data = changePasswordSchema.parse(req.body);

    await authService.changePassword(userId, sessionId, data);

    return res.status(200).json({
      message: "Senha alterada com sucesso",
    });
  }

  async deleteAccount(req: Request, res: Response) {
    const { userId } = req as AuthenticatedRequest;
    const { currentPassword } = deleteAccountSchema.parse(req.body ?? {});

    await authService.checkPassword(userId, currentPassword);
    const result = await usersService.deleteAccount(userId);

    return res.status(200).json(result);
  }
}

export const usersController = new UsersController();
