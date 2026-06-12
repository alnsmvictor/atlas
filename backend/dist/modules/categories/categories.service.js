"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.categoriesService = exports.CategoriesService = void 0;
const AppError_1 = require("../../shared/errors/AppError");
const categories_repository_1 = require("./categories.repository");
class CategoriesService {
    async create(workspaceId, data) {
        const categoryAlreadyExists = await categories_repository_1.categoriesRepository.findByName(workspaceId, data.name);
        if (categoryAlreadyExists) {
            throw new AppError_1.AppError("Categoria já cadastrada neste workspace", 409);
        }
        return categories_repository_1.categoriesRepository.create({
            workspaceId,
            name: data.name,
            type: data.type,
            color: data.color,
            icon: data.icon,
        });
    }
    async findAll(workspaceId) {
        return categories_repository_1.categoriesRepository.findAllByWorkspace(workspaceId);
    }
}
exports.CategoriesService = CategoriesService;
exports.categoriesService = new CategoriesService();
//# sourceMappingURL=categories.service.js.map