import { Request, Response } from "express";
import { AuthenticatedRequest } from "../../shared/types/authenticated-request";
import {
  contributionSchema,
  createInvestmentSchema,
  updateInvestmentSchema,
  updateInvestmentValueSchema,
} from "./investments.schemas";
import { investmentsService } from "./investments.service";

export class InvestmentsController {
  async create(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const data = createInvestmentSchema.parse(req.body);

    const investment = await investmentsService.create(workspaceId, data);

    return res.status(201).json(investment);
  }

  async findAll(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    const investments = await investmentsService.findAll(workspaceId);

    return res.status(200).json(investments);
  }

  async getSummary(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    const summary = await investmentsService.getSummary(workspaceId);

    return res.status(200).json(summary);
  }

  async getDistribution(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;

    const distribution = await investmentsService.getDistribution(workspaceId);

    return res.status(200).json(distribution);
  }

  async findById(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const investment = await investmentsService.findById(id, workspaceId);

    return res.status(200).json(investment);
  }

  async update(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const data = updateInvestmentSchema.parse(req.body);

    const investment = await investmentsService.update(id, workspaceId, data);

    return res.status(200).json(investment);
  }

  async delete(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const result = await investmentsService.delete(id, workspaceId);

    return res.status(200).json(result);
  }

  async addContribution(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const data = contributionSchema.parse(req.body);

    const investment = await investmentsService.addContribution(id, workspaceId, data);

    return res.status(201).json(investment);
  }

  async withdraw(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const data = contributionSchema.parse(req.body);

    const investment = await investmentsService.withdraw(id, workspaceId, data);

    return res.status(201).json(investment);
  }

  async getContributions(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    const contributions = await investmentsService.getContributions(id, workspaceId);

    return res.status(200).json(contributions);
  }

  async updateValue(req: Request, res: Response) {
    const { workspaceId } = req as AuthenticatedRequest;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const data = updateInvestmentValueSchema.parse(req.body);

    const investment = await investmentsService.updateValue(id, workspaceId, data);

    return res.status(200).json(investment);
  }
}

export const investmentsController = new InvestmentsController();
