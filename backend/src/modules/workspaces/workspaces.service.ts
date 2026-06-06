import { workspacesRepository } from "./workspaces.repository";

export class WorkspacesService {
  async findAllByUser(userId: string) {
    const memberships = await workspacesRepository.findByUserId(userId);

    return memberships.map((membership) => ({
      id: membership.workspace.id,
      name: membership.workspace.name,
      type: membership.workspace.type,
      role: membership.role,
      createdAt: membership.workspace.createdAt,
    }));
  }
}

export const workspacesService = new WorkspacesService();