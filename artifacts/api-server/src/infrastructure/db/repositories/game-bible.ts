import type {
  GameBible, GameBibleSection, GameBibleSectionType, GameBibleRepository,
} from "@workspace/game-dev-core";
import { eq, and } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@workspace/db/schema";
import { gameBibleSectionsTable } from "@workspace/db/schema";

type DB = NodePgDatabase<typeof schema>;

function rowToSection(row: typeof gameBibleSectionsTable.$inferSelect): GameBibleSection {
  return {
    projectId: row.projectId,
    type: row.type as GameBibleSectionType,
    title: row.title,
    content: row.content,
    sourceEntityIds: (row.sourceEntityIds as string[]) ?? [],
    generatedAt: row.generatedAt,
    generatedBy: row.generatedBy,
    stale: row.stale,
  };
}

export class DrizzleGameBibleRepository implements GameBibleRepository {
  constructor(private db: DB) {}

  async findByProject(projectId: string): Promise<GameBible | null> {
    const rows = await this.db
      .select()
      .from(gameBibleSectionsTable)
      .where(eq(gameBibleSectionsTable.projectId, projectId));

    if (rows.length === 0) return null;

    const sectionMap: Partial<Record<GameBibleSectionType, GameBibleSection>> = {};
    for (const row of rows) {
      sectionMap[row.type as GameBibleSectionType] = rowToSection(row);
    }

    return {
      projectId,
      projectName: projectId,
      sections: sectionMap as Record<GameBibleSectionType, GameBibleSection | undefined>,
      generatedAt: rows[0]!.generatedAt,
      hasStaleSection: rows.some((r) => r.stale),
    };
  }

  async findSection(projectId: string, type: GameBibleSectionType): Promise<GameBibleSection | null> {
    const [row] = await this.db
      .select()
      .from(gameBibleSectionsTable)
      .where(
        and(
          eq(gameBibleSectionsTable.projectId, projectId),
          eq(gameBibleSectionsTable.type, type),
        ),
      );
    return row ? rowToSection(row) : null;
  }

  async upsertSection(section: GameBibleSection): Promise<GameBibleSection> {
    await this.db
      .insert(gameBibleSectionsTable)
      .values({
        projectId: section.projectId,
        type: section.type,
        title: section.title,
        content: section.content,
        sourceEntityIds: section.sourceEntityIds,
        generatedAt: section.generatedAt,
        generatedBy: section.generatedBy,
        stale: section.stale,
      })
      .onConflictDoUpdate({
        target: [gameBibleSectionsTable.projectId, gameBibleSectionsTable.type],
        set: {
          title: section.title,
          content: section.content,
          sourceEntityIds: section.sourceEntityIds,
          generatedAt: section.generatedAt,
          generatedBy: section.generatedBy,
          stale: section.stale,
        },
      });
    return { ...section };
  }

  async markStale(projectId: string, types: GameBibleSectionType[]): Promise<void> {
    await Promise.all(
      types.map((type) =>
        this.db
          .update(gameBibleSectionsTable)
          .set({ stale: true })
          .where(
            and(
              eq(gameBibleSectionsTable.projectId, projectId),
              eq(gameBibleSectionsTable.type, type),
            ),
          ),
      ),
    );
  }
}
