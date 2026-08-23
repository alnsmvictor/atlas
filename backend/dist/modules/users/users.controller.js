"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.usersController = exports.UsersController = void 0;
const users_schemas_1 = require("./users.schemas");
const users_service_1 = require("./users.service");
class UsersController {
    async me(req, res) {
        const { userId } = req;
        const user = await users_service_1.usersService.me(userId);
        return res.status(200).json(user);
    }
    async updateProfile(req, res) {
        const { userId } = req;
        const data = users_schemas_1.updateUserProfileSchema.parse(req.body);
        const user = await users_service_1.usersService.updateProfile(userId, data);
        return res.status(200).json(user);
    }
    async deleteAccount(req, res) {
        const { userId } = req;
        const result = await users_service_1.usersService.deleteAccount(userId);
        return res.status(200).json(result);
    }
}
exports.UsersController = UsersController;
exports.usersController = new UsersController();
//# sourceMappingURL=users.controller.js.map