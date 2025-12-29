import { pgTable, text, serial, integer, boolean, timestamp, varchar } from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Re-export auth models
export * from "./models/auth";
export * from "./models/chat";

// === TRANSCRIPTS TABLE ===
export const transcripts = pgTable("transcripts", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  content: text("content").notNull(),
  title: text("title"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// === TASKS TABLE ===
export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  transcriptId: integer("transcript_id").notNull().references(() => transcripts.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  dueDate: text("due_date"),
  completed: boolean("completed").default(false),
  reminderSent: boolean("reminder_sent").default(false),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// === FOLLOW-UP EMAILS TABLE ===
export const followUpEmails = pgTable("follow_up_emails", {
  id: serial("id").primaryKey(),
  transcriptId: integer("transcript_id").notNull().references(() => transcripts.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  recipientName: text("recipient_name"),
  sent: boolean("sent").default(false),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// === RELATIONS ===
export const transcriptsRelations = relations(transcripts, ({ many }) => ({
  tasks: many(tasks),
  emails: many(followUpEmails),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  transcript: one(transcripts, {
    fields: [tasks.transcriptId],
    references: [transcripts.id],
  }),
}));

export const followUpEmailsRelations = relations(followUpEmails, ({ one }) => ({
  transcript: one(transcripts, {
    fields: [followUpEmails.transcriptId],
    references: [transcripts.id],
  }),
}));

// === BASE SCHEMAS ===
export const insertTranscriptSchema = createInsertSchema(transcripts).omit({ id: true, createdAt: true });
export const insertTaskSchema = createInsertSchema(tasks).omit({ id: true, createdAt: true });
export const insertFollowUpEmailSchema = createInsertSchema(followUpEmails).omit({ id: true, createdAt: true });

// === EXPLICIT API CONTRACT TYPES ===
export type Transcript = typeof transcripts.$inferSelect;
export type InsertTranscript = z.infer<typeof insertTranscriptSchema>;
export type Task = typeof tasks.$inferSelect;
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type FollowUpEmail = typeof followUpEmails.$inferSelect;
export type InsertFollowUpEmail = z.infer<typeof insertFollowUpEmailSchema>;

// Request types
export type ProcessTranscriptRequest = { content: string };
export type UpdateTaskRequest = Partial<InsertTask>;
export type ToggleTaskRequest = { completed: boolean };

// Response types
export interface ProcessTranscriptResponse {
  transcript: Transcript;
  tasks: Task[];
  email: FollowUpEmail;
}

export type TranscriptWithDetails = Transcript & {
  tasks: Task[];
  emails: FollowUpEmail[];
};
