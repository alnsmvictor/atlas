"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.categoriesRepository = exports.CategoriesRepository = void 0;
const prisma_1 = require("../../shared/database/prisma");
class CategoriesRepository {
    async create(data, tx = prisma_1.prisma) {
        return tx.category.create({
            data,
        });
    }
    async findAllByWorkspace(workspaceId) {
        return prisma_1.prisma.category.findMany({
            where: {
                workspaceId,
            },
            orderBy: {
                name: "asc",
            },
        });
    }
    async findById(id, workspaceId) {
        return prisma_1.prisma.category.findFirst({
            where: {
                id,
                workspaceId,
            },
        });
    }
    async findByName(workspaceId, name) {
        return prisma_1.prisma.category.findFirst({
            where: {
                workspaceId,
                name,
            },
        });
    }
    async update(id, data, tx = prisma_1.prisma) {
        return tx.category.update({
            where: {
                id,
            },
            data,
        });
    }
}
exports.CategoriesRepository = CategoriesRepository;
exports.categoriesRepository = new CategoriesRepository();
//# sourceMappingURL=categories.repository.js.map