import type {
  GameBible, GameBibleSection, GameBibleSectionType, GameBibleRepository,
} from "@workspace/game-dev-core";

export class InMemoryGameBibleRepository implements GameBibleRepository {
  // Map of `${projectId}:${type}` → section
  private sections = new Map<string, GameBibleSection>();

  private key(projectId: string, type: GameBibleSectionType): string {
    return `${projectId}:${type}`;
  }

  async findByProject(projectId: string): Promise<GameBible | null> {
    const projectSections = [...this.sections.values()].filter(
      (s) => s.projectId === projectId,
    );
    if (projectSections.length === 0) return null;

    const sectionMap: Partial<Record<GameBibleSectionType, GameBibleSection>> = {};
    for (const s of projectSections) {
      sectionMap[s.type] = s;
    }

    return {
      projectId,
      projectName: projectId,
      sections: sectionMap as Record<GameBibleSectionType, GameBibleSection | undefined>,
      generatedAt: projectSections[0]?.generatedAt ?? new Date().toISOString(),
      hasStaleSection: projectSections.some((s) => s.stale),
    };
  }

  async findSection(projectId: string, type: GameBibleSectionType): Promise<GameBibleSection | null> {
    return this.sections.get(this.key(projectId, type)) ?? null;
  }

  async upsertSection(section: GameBibleSection): Promise<GameBibleSection> {
    this.sections.set(this.key(section.projectId, section.type), { ...section });
    return { ...section };
  }

  async markStale(projectId: string, types: GameBibleSectionType[]): Promise<void> {
    for (const type of types) {
      const k = this.key(projectId, type);
      const existing = this.sections.get(k);
      if (existing) {
        this.sections.set(k, { ...existing, stale: true });
      }
    }
  }
}
