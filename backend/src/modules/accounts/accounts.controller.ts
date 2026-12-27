import { Request, Response } from "express";

import { dueService } from "../due/due.service";
import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { accountsService } from "./accounts.service";
import { createAccountSchema, updateAccountSchema } from "./accounts.schemas";

export class AccountsController {
    async create(req: Request, res: Response) {
        const { workspaceId } = req as AuthenticatedRequest;
        const data = createAccountSchema.parse(req.body);

        const account = await accountsService.create(workspaceId, data);

        return res.status(201).json(account);
    }

    async findAll(req: Request, res: Response) {
        const { workspaceId } = req as AuthenticatedRequest;

        await dueService.run(workspaceId);
        const accounts = await accountsService.findAll(workspaceId);

        return res.status(200).json(accounts);
    }

    async findById(req: Request, res: Response) {
        const { workspaceId } = req as AuthenticatedRequest;

        const id = req.params.id as string;

        const account = await accountsService.findById(
            id,
            workspaceId
        );

        return res.status(200).json(account);
    }

    async update(req: Request, res: Response) {
        const { workspaceId } = req as AuthenticatedRequest;
        const id = req.params.id as string;
        const data = updateAccountSchema.parse(req.body);

        const account = await accountsService.update(id, workspaceId, data);

        return res.status(200).json(account);
    }

    async delete(req: Request, res: Response) {
        const { workspaceId } = req as AuthenticatedRequest;
        const id = req.params.id as string;

        const result = await accountsService.delete(id, workspaceId);

        return res.status(200).json(result);
    }
}

export const accountsController = new AccountsController();
