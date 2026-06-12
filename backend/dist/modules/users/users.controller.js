"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.usersController = exports.UsersController = void 0;
const users_service_1 = require("./users.service");
class UsersController {
    async me(req, res) {
        const { userId } = req;
        const user = await users_service_1.usersService.me(userId);
        return res.status(200).json(user);
    }
}
exports.UsersController = UsersController;
exports.usersController = new UsersController();
//# sourceMappingURL=users.controller.js.map