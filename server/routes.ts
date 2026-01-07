import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import OpenAI from "openai";
import { getUncachableStripeClient } from "./stripeClient";
import crypto from "crypto";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

// Extract tasks and generate email from transcript using AI
async function processTranscriptWithAI(content: string): Promise<{
  tasks: { title: string; description?: string; dueDate?: string }[];
  email: { subject: string; body: string; recipientName?: string };
  title: string;
}> {
  const today = new Date();
  const dateContext = `Today is ${today.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.`;

  const systemPrompt = `You are an expert assistant for coaches, consultants, and agency owners. Your job is to analyze meeting transcripts and extract actionable tasks that the coach/consultant promised to do, and draft a professional follow-up email.

${dateContext}

RULES FOR PARTICIPANT DETECTION:
1. Detect ALL participants/clients mentioned in the transcript
2. Look for names addressed directly (e.g., "Hi Sarah", "Thanks John", "Lisa, what do you think?")
3. Look for speaker labels (e.g., "Lisa:", "Mark:", "Tara says")
4. Distinguish the coach/host from clients - the coach is typically the one making commitments
5. If only one client detected, use their first name
6. If multiple clients detected (group call), list all their first names

RULES FOR TASK EXTRACTION:
1. CRITICAL: Read the FULL transcript MULTIPLE TIMES to catch ALL scattered commitments. Do NOT stop after finding a few tasks.
2. Capture ANY phrase where the speaker says "I'll [action]" — even if buried in a paragraph, mid-sentence, or after a tangent. Include ALL variations:
   - "I'll just...", "I'll draft...", "I'll map out...", "I'll ping them"
   - "I'll make the intros", "I'll review and give markup", "I'll turn that around"
   - "I'll send that over", "I'll follow up", "I'll get back to you on that"
   - "I'll put together", "Let me check on that", "I'll take care of it", "I'll handle that"
   - "I'll look into...", "I'll circle back on...", "I'll shoot you an email"
3. Aim to extract 3-6 commitments per call. Be flexible and go up to 8 or 9 if there are more urgent or explicit commitments.
4. FILTER OUT hedged or uncertain commitments — treat them as ZERO commitment. IGNORE any statement containing:
   - "might", "maybe", "perhaps", "possibly", "could potentially"
   - "if you want", "if you'd like", "let you know if", "if that works"
   - "if I get time", "if time permits", "when I have a chance"
   - "no promises", "I'll try to", "I might be able to"
   - "we'll see", "depending on", "if it works out"
   Only include commitments that are UNCONDITIONAL and EXPLICIT ("I'll send...", "I'll draft...", "I'll follow up...")
5. COMBINE related bundled items into ONE task (e.g., "Review ad performance + send report" = one task, not two)
6. Focus on follow-up actions, deliverables, and next steps
7. Each task should be clear and completable
8. For GROUP CALLS: Note who each task is for if specific to one person (e.g., "Send Lisa the proposal", "Follow up with Mark on timeline")
9. ALWAYS resolve relative dates to specific calendar dates:
   - "tomorrow" → resolve to actual date (e.g., "Tuesday, January 7, 2025")
   - "next Monday" → the FIRST Monday AFTER today. Do not confuse with nearest weekday.
   - "next week" → resolve to specific date in the following week
   - "Wednesday morning" → "Wednesday, January 8, 2025"
   - "end of week" → "Friday, January 10, 2025"
10. Ignore tasks for the clients - only extract what the coach needs to do

RULES FOR EMAIL:
1. Write a warm, professional follow-up email
2. FOR SINGLE CLIENT: Start with "Hi [Name],"
3. FOR GROUP CALLS (multiple clients): 
   - Start with "Hi team," OR "Hi Lisa, Mark, and Tara," (list all names)
   - In the body, organize commitments by person if tasks are person-specific
   - Include any group-wide items separately
4. Subject line should reflect reality:
   - Single client: "Follow-up from our call"
   - Group call: "Follow-up from group sprint with Lisa, Mark, and Tara"
5. Reference today's call/meeting naturally
6. Include a numbered list of exactly what you promised with specific deadlines
7. End with a warm, professional closing
8. Keep it concise but thorough

Respond in JSON format:
{
  "title": "Brief 3-5 word title for this transcript",
  "isGroupCall": true/false,
  "participants": ["Lisa", "Mark", "Tara"] or ["Sarah"] if single client,
  "tasks": [
    { "title": "Task title", "description": "Optional details", "dueDate": "Resolved date", "forPerson": "Lisa or null if for everyone" }
  ],
  "email": {
    "subject": "Email subject line reflecting participants",
    "body": "Full email body with appropriate greeting (Hi team, or Hi Sarah,)",
    "recipientName": "All participant names comma-separated, or single name"
  }
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: `Please analyze this meeting transcript:\n\n${content}` }
    ],
    response_format: { type: "json_object" },
    max_tokens: 2048,
  });

  const result = JSON.parse(response.choices[0]?.message?.content || "{}");
  
  return {
    title: result.title || "Meeting Notes",
    tasks: result.tasks || [],
    email: result.email || { subject: "Follow-up", body: "Thank you for the meeting." },
  };
}

// Helper to get or create anonymous session ID
function getSessionId(req: any): string {
  if (!req.session.anonId) {
    req.session.anonId = crypto.randomUUID();
  }
  return req.session.anonId;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Process transcript - main feature (no auth required)
  app.post(api.transcripts.process.path, async (req: any, res) => {
    try {
      const input = api.transcripts.process.input.parse(req.body);
      const sessionId = getSessionId(req);

      // Process with AI
      const aiResult = await processTranscriptWithAI(input.content);

      // Save transcript
      const transcript = await storage.createTranscript({
        userId: sessionId,
        content: input.content,
        title: aiResult.title,
      });

      // Save tasks
      const savedTasks = [];
      for (const task of aiResult.tasks) {
        const savedTask = await storage.createTask({
          transcriptId: transcript.id,
          userId: sessionId,
          title: task.title,
          description: task.description || null,
          dueDate: task.dueDate || null,
          completed: false,
          reminderSent: false,
        });
        savedTasks.push(savedTask);
      }

      // Save email
      const savedEmail = await storage.createEmail({
        transcriptId: transcript.id,
        userId: sessionId,
        subject: aiResult.email.subject,
        body: aiResult.email.body,
        recipientName: aiResult.email.recipientName || null,
        sent: false,
      });

      res.status(201).json({
        transcript,
        tasks: savedTasks,
        email: savedEmail,
      });
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error("Error processing transcript:", err);
      res.status(500).json({ message: "Failed to process transcript" });
    }
  });

  // List transcripts (session-based)
  app.get(api.transcripts.list.path, async (req: any, res) => {
    try {
      const sessionId = getSessionId(req);
      const transcripts = await storage.getTranscriptsByUser(sessionId);
      res.json(transcripts);
    } catch (err) {
      console.error("Error fetching transcripts:", err);
      res.status(500).json({ message: "Failed to fetch transcripts" });
    }
  });

  // Get single transcript (session-based)
  app.get(api.transcripts.get.path, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const sessionId = getSessionId(req);
      const transcript = await storage.getTranscriptWithDetails(id);
      
      if (!transcript) {
        return res.status(404).json({ message: "Transcript not found" });
      }

      // Check ownership via session
      if (transcript.userId !== sessionId) {
        return res.status(404).json({ message: "Transcript not found" });
      }

      res.json(transcript);
    } catch (err) {
      console.error("Error fetching transcript:", err);
      res.status(500).json({ message: "Failed to fetch transcript" });
    }
  });

  // Delete transcript (session-based)
  app.delete(api.transcripts.delete.path, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const sessionId = getSessionId(req);
      const transcript = await storage.getTranscript(id);
      
      if (!transcript) {
        return res.status(404).json({ message: "Transcript not found" });
      }

      if (transcript.userId !== sessionId) {
        return res.status(404).json({ message: "Transcript not found" });
      }

      await storage.deleteTranscript(id);
      res.status(204).send();
    } catch (err) {
      console.error("Error deleting transcript:", err);
      res.status(500).json({ message: "Failed to delete transcript" });
    }
  });

  // List tasks (session-based)
  app.get(api.tasks.list.path, async (req: any, res) => {
    try {
      const sessionId = getSessionId(req);
      const tasks = await storage.getTasksByUser(sessionId);
      res.json(tasks);
    } catch (err) {
      console.error("Error fetching tasks:", err);
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  // Toggle task (session-based)
  app.patch(api.tasks.toggle.path, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const sessionId = getSessionId(req);
      const input = api.tasks.toggle.input.parse(req.body);
      
      const task = await storage.getTask(id);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      if (task.userId !== sessionId) {
        return res.status(404).json({ message: "Task not found" });
      }

      const updated = await storage.updateTask(id, { completed: input.completed });
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      console.error("Error toggling task:", err);
      res.status(500).json({ message: "Failed to toggle task" });
    }
  });

  // Delete task (session-based)
  app.delete(api.tasks.delete.path, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const sessionId = getSessionId(req);
      const task = await storage.getTask(id);
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      if (task.userId !== sessionId) {
        return res.status(404).json({ message: "Task not found" });
      }

      await storage.deleteTask(id);
      res.status(204).send();
    } catch (err) {
      console.error("Error deleting task:", err);
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // Get email (session-based)
  app.get(api.emails.get.path, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const sessionId = getSessionId(req);
      const email = await storage.getEmail(id);
      
      if (!email) {
        return res.status(404).json({ message: "Email not found" });
      }

      if (email.userId !== sessionId) {
        return res.status(404).json({ message: "Email not found" });
      }

      res.json(email);
    } catch (err) {
      console.error("Error fetching email:", err);
      res.status(500).json({ message: "Failed to fetch email" });
    }
  });

  // Mark email as sent (session-based)
  app.patch(api.emails.markSent.path, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const sessionId = getSessionId(req);
      const email = await storage.getEmail(id);
      
      if (!email) {
        return res.status(404).json({ message: "Email not found" });
      }

      if (email.userId !== sessionId) {
        return res.status(404).json({ message: "Email not found" });
      }

      const updated = await storage.markEmailSent(id);
      res.json(updated);
    } catch (err) {
      console.error("Error marking email sent:", err);
      res.status(500).json({ message: "Failed to mark email sent" });
    }
  });

  // Subscription status - returns not subscribed for anonymous users (subscriptions coming later)
  app.get(api.subscription.status.path, async (req: any, res) => {
    // For now, all anonymous users are not subscribed
    res.json({ isSubscribed: false, subscription: null });
  });

  // Create checkout session - disabled for anonymous users
  app.post(api.subscription.checkout.path, async (req: any, res) => {
    // Subscriptions require account creation - coming soon
    res.status(400).json({ message: "Please sign up to subscribe. Account creation coming soon!" });
  });

  // Customer portal - disabled for anonymous users
  app.post(api.subscription.portal.path, async (req: any, res) => {
    res.status(400).json({ message: "No subscription found" });
  });

  return httpServer;
}
