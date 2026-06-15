"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.categoriesController = exports.CategoriesController = void 0;
const categories_service_1 = require("./categories.service");
const categories_schemas_1 = require("./categories.schemas");
class CategoriesController {
    async create(req, res) {
        const { workspaceId } = req;
        const data = categories_schemas_1.createCategorySchema.parse(req.body);
        const category = await categories_service_1.categoriesService.create(workspaceId, data);
        return res.status(201).json(category);
    }
    async findAll(req, res) {
        const { workspaceId } = req;
        const categories = await categories_service_1.categoriesService.findAll(workspaceId);
        return res.status(200).json(categories);
    }
    async update(req, res) {
        const { workspaceId } = req;
        const id = req.params.id;
        const data = categories_schemas_1.updateCategorySchema.parse(req.body);
        const category = await categories_service_1.categoriesService.update(id, workspaceId, data);
        return res.status(200).json(category);
    }
}
exports.CategoriesController = CategoriesController;
exports.categoriesController = new CategoriesController();
//# sourceMappingURL=categories.controller.js.map