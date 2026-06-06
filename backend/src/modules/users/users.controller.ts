import { Request, Response } from "express";

import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { usersService } from "./users.service";

export class UsersController {
  async me(req: Request, res: Response) {
    const { userId } = req as AuthenticatedRequest;

    const user = await usersService.me(userId);

    return res.status(200).json(user);
  }
}

export const usersController = new UsersController();