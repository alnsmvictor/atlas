"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dashboardController = exports.DashboardController = void 0;
const dashboard_service_1 = require("./dashboard.service");
class DashboardController {
    async summary(req, res) {
        const { workspaceId } = req;
        const summary = await dashboard_service_1.dashboardService.summary(workspaceId);
        return res.status(200).json(summary);
    }
    async overview(req, res) {
        const { workspaceId } = req;
        const month = typeof req.query.month === "string" ? req.query.month : undefined;
        const startDate = typeof req.query.startDate === "string" ? req.query.startDate : undefined;
        const endDate = typeof req.query.endDate === "string" ? req.query.endDate : undefined;
        const overview = await dashboard_service_1.dashboardService.overview(workspaceId, {
            month,
            startDate,
            endDate,
        });
        return res.status(200).json(overview);
    }
}
exports.DashboardController = DashboardController;
exports.dashboardController = new DashboardController();
//# sourceMappingURL=dashboard.controller.js.map