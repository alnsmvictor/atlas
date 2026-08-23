"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.investmentContributionsService = exports.InvestmentContributionsService = void 0;
const investment_contributions_repository_1 = require("./investment-contributions.repository");
class InvestmentContributionsService {
    async findAllByInvestment(investmentId, workspaceId) {
        return investment_contributions_repository_1.investmentContributionsRepository.findAllByInvestment(investmentId, workspaceId);
    }
}
exports.InvestmentContributionsService = InvestmentContributionsService;
exports.investmentContributionsService = new InvestmentContributionsService();
//# sourceMappingURL=investment-contributions.service.js.map