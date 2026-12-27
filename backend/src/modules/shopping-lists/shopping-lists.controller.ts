import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import { linkPreviewService } from "./link-preview.service";
import { checkoutSchema, createShoppingItemSchema, linkPreviewSchema, shoppingListSchema, updateShoppingItemSchema } from "./shopping-lists.schemas";
import { shoppingListsService } from "./shopping-lists.service";

const param = (req: Request, name: string) => {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
};

export class ShoppingListsController {
  async findAll(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    return res.status(200).json(await shoppingListsService.findAll(workspaceId));
  }

  async create(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = shoppingListSchema.parse(req.body);

    return res.status(201).json(await shoppingListsService.create(workspaceId, data));
  }

  async update(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = shoppingListSchema.parse(req.body);

    return res.status(200).json(await shoppingListsService.update(param(req, "id"), workspaceId, data));
  }

  async delete(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    return res.status(200).json(await shoppingListsService.delete(param(req, "id"), workspaceId));
  }

  async previewLink(req: Request, res: Response) {
    const { link, page } = linkPreviewSchema.parse(req.body);

    return res.status(200).json(await linkPreviewService.read(link, page));
  }

  async photo(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = await shoppingListsService.findPhoto(param(req, "id"), param(req, "itemId"), workspaceId);

    // O endereço muda quando a foto muda, então a cópia do navegador vale para sempre.
    return res.status(200).set({ "Content-Type": "image/webp", "Cache-Control": "private, max-age=31536000, immutable" }).send(Buffer.from(data));
  }

  async addItem(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = createShoppingItemSchema.parse(req.body);

    return res.status(201).json(await shoppingListsService.addItem(param(req, "id"), workspaceId, data));
  }

  async updateItem(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = updateShoppingItemSchema.parse(req.body);

    return res.status(200).json(await shoppingListsService.updateItem(param(req, "id"), param(req, "itemId"), workspaceId, data));
  }

  async deleteItem(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    return res.status(200).json(await shoppingListsService.deleteItem(param(req, "id"), param(req, "itemId"), workspaceId));
  }

  async checkout(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = checkoutSchema.parse(req.body);

    return res.status(201).json(await shoppingListsService.checkout(param(req, "id"), workspaceId, data));
  }
}

export const shoppingListsController = new ShoppingListsController();
