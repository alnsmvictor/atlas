import { Request, Response } from "express";

import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { updateUserProfileSchema } from "./users.schemas";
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

  async deleteAccount(req: Request, res: Response) {
    const { userId } = req as AuthenticatedRequest;

    const result = await usersService.deleteAccount(userId);

    return res.status(200).json(result);
  }
}

export const usersController = new UsersController();
