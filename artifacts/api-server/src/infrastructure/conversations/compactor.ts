/**
 * ConversationCompactor implementations.
 *
 * NullCompactor — the fallback when no AI provider is configured.
 * It throws a descriptive error so ContextContinuityService can handle it
 * gracefully (set status to handoff_pending, surface compactionError to caller).
 *
 * Real implementations (OpenAI, Anthropic, Gemini) are added in Phase 3 by
 * injecting a class that implements ConversationCompactor from game-dev-core.
 * No provider-specific code ever enters game-dev-core or this file.
 */

import type {
  ConversationCompactor,
  CompactionInput,
  CompactionOutput,
} from "@workspace/game-dev-core";

/**
 * Fallback compactor used when no AI provider is available.
 *
 * Throws a structured error so the ContextContinuityService can:
 *   1. Set conversation.status = "handoff_pending"
 *   2. Return a UsageResult with compactionError populated
 *   3. Keep the conversation usable (not abandoned)
 *
 * The caller (AI integration layer) can then either:
 *   - Retry with a real compactor
 *   - Fall back to createHandoffManual() with a human-written summary
 */
export class NullCompactor implements ConversationCompactor {
  async compact(_input: CompactionInput): Promise<CompactionOutput> {
    throw new Error(
      "NullCompactor: no ConversationCompactor is configured. " +
      "Provide a real implementation (Phase 3) or use createHandoffManual() " +
      "to supply a human-written CompactionOutput.",
    );
  }
}
