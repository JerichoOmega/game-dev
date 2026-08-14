import type { Agent, AgentRun, Review, AgentRepository } from "@workspace/game-dev-core";
import { generateId, now } from "@workspace/game-dev-core";
import { MemStore } from "./mem-store.js";

export class InMemoryAgentRepository implements AgentRepository {
  private agents = new MemStore<Agent>();
  private runs = new MemStore<AgentRun>();
  private reviews: Review[] = [];

  async createAgent(data: Omit<Agent, "id" | "createdAt" | "updatedAt">): Promise<Agent> {
    const agent: Agent = { ...data, id: generateId("agent"), createdAt: now(), updatedAt: now() };
    return this.agents.add(agent);
  }

  async findAgent(id: string): Promise<Agent | null> {
    return this.agents.get(id);
  }

  async agentsForProject(projectId: string): Promise<Agent[]> {
    return this.agents.filter((a) => a.projectId === projectId);
  }

  async updateAgent(id: string, patch: Partial<Omit<Agent, "id" | "projectId" | "createdAt">>): Promise<Agent> {
    const existing = this.agents.get(id);
    if (!existing) throw new Error(`Agent not found: ${id}`);
    return this.agents.set(id, { ...existing, ...patch, updatedAt: now() });
  }

  async createRun(data: Omit<AgentRun, "id" | "createdAt" | "updatedAt">): Promise<AgentRun> {
    const run: AgentRun = { ...data, id: generateId("run"), createdAt: now(), updatedAt: now() };
    return this.runs.add(run);
  }

  async findRun(id: string): Promise<AgentRun | null> {
    return this.runs.get(id);
  }

  async runsForWorkOrder(workOrderId: string): Promise<AgentRun[]> {
    return this.runs.filter((r) => r.workOrderId === workOrderId);
  }

  async updateRun(id: string, patch: Partial<Omit<AgentRun, "id" | "projectId" | "createdAt">>): Promise<AgentRun> {
    const existing = this.runs.get(id);
    if (!existing) throw new Error(`AgentRun not found: ${id}`);
    return this.runs.set(id, { ...existing, ...patch, updatedAt: now() });
  }

  async addReview(data: Omit<Review, "id" | "reviewedAt">): Promise<Review> {
    const review: Review = { ...data, id: generateId("rev"), reviewedAt: now() };
    this.reviews.push(review);
    return review;
  }

  async reviewsForRun(runId: string): Promise<Review[]> {
    return this.reviews.filter((r) => r.runId === runId);
  }
}
