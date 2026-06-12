"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cardsController = exports.CardsController = void 0;
const cards_schemas_1 = require("./cards.schemas");
const cards_service_1 = require("./cards.service");
class CardsController {
    async create(req, res) {
        const { workspaceId } = req;
        const data = cards_schemas_1.createCardSchema.parse(req.body);
        const card = await cards_service_1.cardsService.create(workspaceId, data);
        return res.status(201).json(card);
    }
    async findAll(req, res) {
        const { workspaceId } = req;
        const cards = await cards_service_1.cardsService.findAll(workspaceId);
        return res.status(200).json(cards);
    }
    async update(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const data = cards_schemas_1.updateCardSchema.parse(req.body);
        const card = await cards_service_1.cardsService.update(id, workspaceId, data);
        return res.status(200).json(card);
    }
    async delete(req, res) {
        const { workspaceId } = req;
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const result = await cards_service_1.cardsService.delete(id, workspaceId);
        return res.status(200).json(result);
    }
}
exports.CardsController = CardsController;
exports.cardsController = new CardsController();
//# sourceMappingURL=cards.controller.js.map