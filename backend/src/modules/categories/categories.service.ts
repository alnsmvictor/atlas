import { AppError } from "../../shared/errors/AppError";
import { categoriesRepository } from "./categories.repository";
import { CreateCategoryDTO } from "./categories.types";

export class CategoriesService {
  async create(workspaceId: string, data: CreateCategoryDTO) {
    const categoryAlreadyExists = await categoriesRepository.findByName(workspaceId, data.name);

    if (categoryAlreadyExists) {
      throw new AppError("Categoria já cadastrada neste workspace", 409);
    }

    return categoriesRepository.create({
      workspaceId,
      name: data.name,
      type: data.type,
      color: data.color,
      icon: data.icon,
    });
  }

  async findAll(workspaceId: string) {
    return categoriesRepository.findAllByWorkspace(workspaceId);
  }
}

export const categoriesService = new CategoriesService();