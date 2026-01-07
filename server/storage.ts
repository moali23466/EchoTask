import { db } from "./db";
import {
  transcripts,
  tasks,
  followUpEmails,
  type Transcript,
  type InsertTranscript,
  type Task,
  type InsertTask,
  type FollowUpEmail,
  type InsertFollowUpEmail,
  type TranscriptWithDetails,
} from "@shared/schema";
import { users } from "@shared/models/auth";
import { eq, desc, sql } from "drizzle-orm";

export interface IStorage {
  // Transcripts
  getTranscript(id: number): Promise<Transcript | undefined>;
  getTranscriptWithDetails(id: number): Promise<TranscriptWithDetails | undefined>;
  getTranscriptsByUser(userId: string): Promise<TranscriptWithDetails[]>;
  createTranscript(data: InsertTranscript): Promise<Transcript>;
  deleteTranscript(id: number): Promise<void>;

  // Tasks
  getTask(id: number): Promise<Task | undefined>;
  getTasksByUser(userId: string): Promise<Task[]>;
  getTasksByTranscript(transcriptId: number): Promise<Task[]>;
  createTask(data: InsertTask): Promise<Task>;
  updateTask(id: number, data: Partial<InsertTask>): Promise<Task | undefined>;
  deleteTask(id: number): Promise<void>;

  // Follow-up Emails
  getEmail(id: number): Promise<FollowUpEmail | undefined>;
  getEmailsByTranscript(transcriptId: number): Promise<FollowUpEmail[]>;
  createEmail(data: InsertFollowUpEmail): Promise<FollowUpEmail>;
  markEmailSent(id: number): Promise<FollowUpEmail | undefined>;

  // Users
  getUser(id: string): Promise<any>;
  updateUserStripeInfo(userId: string, stripeInfo: { stripeCustomerId?: string; stripeSubscriptionId?: string }): Promise<any>;
  incrementUsageCount(userId: string): Promise<number>;
  getUserUsageCount(userId: string): Promise<number>;

  // Stripe queries
  getProduct(productId: string): Promise<any>;
  getSubscription(subscriptionId: string): Promise<any>;
  listProducts(active?: boolean): Promise<any[]>;
  getPricesForProduct(productId: string): Promise<any[]>;
}

export class DatabaseStorage implements IStorage {
  // Transcripts
  async getTranscript(id: number): Promise<Transcript | undefined> {
    const [result] = await db.select().from(transcripts).where(eq(transcripts.id, id));
    return result;
  }

  async getTranscriptWithDetails(id: number): Promise<TranscriptWithDetails | undefined> {
    const transcript = await this.getTranscript(id);
    if (!transcript) return undefined;

    const taskList = await this.getTasksByTranscript(id);
    const emailList = await this.getEmailsByTranscript(id);

    return {
      ...transcript,
      tasks: taskList,
      emails: emailList,
    };
  }

  async getTranscriptsByUser(userId: string): Promise<TranscriptWithDetails[]> {
    const transcriptList = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.userId, userId))
      .orderBy(desc(transcripts.createdAt));

    const results: TranscriptWithDetails[] = [];
    for (const t of transcriptList) {
      const taskList = await this.getTasksByTranscript(t.id);
      const emailList = await this.getEmailsByTranscript(t.id);
      results.push({ ...t, tasks: taskList, emails: emailList });
    }
    return results;
  }

  async createTranscript(data: InsertTranscript): Promise<Transcript> {
    const [result] = await db.insert(transcripts).values(data).returning();
    return result;
  }

  async deleteTranscript(id: number): Promise<void> {
    await db.delete(transcripts).where(eq(transcripts.id, id));
  }

  // Tasks
  async getTask(id: number): Promise<Task | undefined> {
    const [result] = await db.select().from(tasks).where(eq(tasks.id, id));
    return result;
  }

  async getTasksByUser(userId: string): Promise<Task[]> {
    return db.select().from(tasks).where(eq(tasks.userId, userId)).orderBy(desc(tasks.createdAt));
  }

  async getTasksByTranscript(transcriptId: number): Promise<Task[]> {
    return db.select().from(tasks).where(eq(tasks.transcriptId, transcriptId));
  }

  async createTask(data: InsertTask): Promise<Task> {
    const [result] = await db.insert(tasks).values(data).returning();
    return result;
  }

  async updateTask(id: number, data: Partial<InsertTask>): Promise<Task | undefined> {
    const [result] = await db.update(tasks).set(data).where(eq(tasks.id, id)).returning();
    return result;
  }

  async deleteTask(id: number): Promise<void> {
    await db.delete(tasks).where(eq(tasks.id, id));
  }

  // Follow-up Emails
  async getEmail(id: number): Promise<FollowUpEmail | undefined> {
    const [result] = await db.select().from(followUpEmails).where(eq(followUpEmails.id, id));
    return result;
  }

  async getEmailsByTranscript(transcriptId: number): Promise<FollowUpEmail[]> {
    return db.select().from(followUpEmails).where(eq(followUpEmails.transcriptId, transcriptId));
  }

  async createEmail(data: InsertFollowUpEmail): Promise<FollowUpEmail> {
    const [result] = await db.insert(followUpEmails).values(data).returning();
    return result;
  }

  async markEmailSent(id: number): Promise<FollowUpEmail | undefined> {
    const [result] = await db
      .update(followUpEmails)
      .set({ sent: true })
      .where(eq(followUpEmails.id, id))
      .returning();
    return result;
  }

  // Users
  async getUser(id: string) {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async updateUserStripeInfo(userId: string, stripeInfo: { stripeCustomerId?: string; stripeSubscriptionId?: string }) {
    const [user] = await db.update(users).set(stripeInfo).where(eq(users.id, userId)).returning();
    return user;
  }

  async incrementUsageCount(userId: string): Promise<number> {
    const [user] = await db
      .update(users)
      .set({ usageCount: sql`${users.usageCount} + 1` })
      .where(eq(users.id, userId))
      .returning();
    return user?.usageCount || 0;
  }

  async getUserUsageCount(userId: string): Promise<number> {
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    return user?.usageCount || 0;
  }

  // Stripe queries
  async getProduct(productId: string) {
    const result = await db.execute(
      sql`SELECT * FROM stripe.products WHERE id = ${productId}`
    );
    return result.rows[0] || null;
  }

  async getSubscription(subscriptionId: string) {
    const result = await db.execute(
      sql`SELECT * FROM stripe.subscriptions WHERE id = ${subscriptionId}`
    );
    return result.rows[0] || null;
  }

  async listProducts(active = true) {
    const result = await db.execute(
      sql`SELECT * FROM stripe.products WHERE active = ${active}`
    );
    return result.rows;
  }

  async getPricesForProduct(productId: string) {
    const result = await db.execute(
      sql`SELECT * FROM stripe.prices WHERE product = ${productId} AND active = true`
    );
    return result.rows;
  }
}

export const storage = new DatabaseStorage();
