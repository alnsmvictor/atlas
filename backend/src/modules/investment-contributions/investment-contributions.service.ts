import { investmentContributionsRepository } from "./investment-contributions.repository";

export class InvestmentContributionsService {
  async findAllByInvestment(investmentId: string, workspaceId: string) {
    return investmentContributionsRepository.findAllByInvestment(investmentId, workspaceId);
  }
}

export const investmentContributionsService = new InvestmentContributionsService();
