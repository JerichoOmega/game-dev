CREATE TABLE "genesis_answers" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"question_id" text NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"skipped" boolean DEFAULT false NOT NULL,
	"answered_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "genesis_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"classification" jsonb,
	"understanding" jsonb,
	"project_id" text,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"title" text NOT NULL,
	"agent_role" text NOT NULL,
	"objective" text NOT NULL,
	"work_order_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"touched_entities" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"promoted_entity_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"token_count" integer DEFAULT 0 NOT NULL,
	"token_threshold" integer DEFAULT 100000 NOT NULL,
	"warning_threshold" real DEFAULT 0.8 NOT NULL,
	"compaction_threshold" real DEFAULT 0.9 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"parent_conversation_id" text,
	"handoff_id" text,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_handoffs" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"source_conversation_id" text NOT NULL,
	"current_objective" text NOT NULL,
	"work_completed" text NOT NULL,
	"work_remaining" text NOT NULL,
	"important_context" text NOT NULL,
	"recommended_next_action" text NOT NULL,
	"requirement_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"decision_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"task_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"work_order_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"change_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"touched_files" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"test_results" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"errors" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"open_questions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"constraints" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"preserved_entity_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pending_promotions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"compaction_summary" text DEFAULT '' NOT NULL,
	"auto_compacted" boolean DEFAULT false NOT NULL,
	"target_agent_role" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp NOT NULL,
	"expires_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "work_orders" ADD COLUMN "conversation_id" text;--> statement-breakpoint
ALTER TABLE "agent_runs" ADD COLUMN "conversation_id" text;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD COLUMN "conversation_id" text;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD COLUMN "handoff_id" text;--> statement-breakpoint
ALTER TABLE "genesis_answers" ADD CONSTRAINT "genesis_answers_session_id_genesis_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."genesis_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "genesis_sessions" ADD CONSTRAINT "genesis_sessions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_handoffs" ADD CONSTRAINT "work_handoffs_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;