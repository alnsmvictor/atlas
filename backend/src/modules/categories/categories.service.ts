import { AppError } from "../../shared/errors/AppError";
import { categoriesRepository } from "./categories.repository";
import { CreateCategoryDTO, UpdateCategoryDTO } from "./categories.types";

export class CategoriesService {
  async create(workspaceId: string, data: CreateCategoryDTO) {
    const categoryAlreadyExists = await categoriesRepository.findByName(workspaceId, data.name);

    if (categoryAlreadyExists) {
      throw new AppError("Categoria já cadastrada neste espaço", 409);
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

  async update(id: string, workspaceId: string, data: UpdateCategoryDTO) {
    const category = await categoriesRepository.findById(id, workspaceId);

    if (!category) {
      throw new AppError("Categoria não encontrada", 404);
    }

    const categoryAlreadyExists = await categoriesRepository.findByName(workspaceId, data.name);

    if (categoryAlreadyExists && categoryAlreadyExists.id !== id) {
      throw new AppError("Categoria já cadastrada neste espaço", 409);
    }

    if (category.type !== data.type && (await categoriesRepository.isInUse(id))) {
      throw new AppError("Esta categoria já está em uso, então o tipo dela não pode mudar. Crie outra categoria.", 409);
    }

    return categoriesRepository.update(id, {
      name: data.name,
      type: data.type,
      color: data.color,
      icon: data.icon,
    });
  }
}

export const categoriesService = new CategoriesService();
