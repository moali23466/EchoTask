import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import OpenAI from "openai";
import { getUncachableStripeClient, getStripePublishableKey } from "./stripeClient";
import { isAuthenticated } from "./replit_integrations/auth";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const FREE_TRANSCRIPT_LIMIT = 10;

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

function getUserId(req: any): string | null {
  return req.user?.claims?.sub || null;
}

async function checkSubscription(userId: string): Promise<boolean> {
  const user = await storage.getUser(userId);
  if (!user?.stripeSubscriptionId) return false;
  
  const subscription = await storage.getSubscription(user.stripeSubscriptionId);
  return subscription?.status === 'active' || subscription?.status === 'trialing';
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Get usage status (for showing upgrade prompts)
  app.get("/api/usage", isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const usageCount = await storage.getUserUsageCount(userId);
      const isSubscribed = await checkSubscription(userId);
      
      res.json({
        usageCount,
        limit: FREE_TRANSCRIPT_LIMIT,
        remaining: Math.max(0, FREE_TRANSCRIPT_LIMIT - usageCount),
        isSubscribed,
        canProcess: isSubscribed || usageCount < FREE_TRANSCRIPT_LIMIT,
      });
    } catch (err) {
      console.error("Error fetching usage:", err);
      res.status(500).json({ message: "Failed to fetch usage" });
    }
  });

  // Process transcript - requires auth and respects usage limits
  app.post(api.transcripts.process.path, isAuthenticated, async (req: any, res) => {
    try {
      const input = api.transcripts.process.input.parse(req.body);
      const userId = getUserId(req);
      
      if (!userId) {
        return res.status(401).json({ message: "Please sign in to continue" });
      }

      // Check usage limits
      const usageCount = await storage.getUserUsageCount(userId);
      const isSubscribed = await checkSubscription(userId);
      
      if (!isSubscribed && usageCount >= FREE_TRANSCRIPT_LIMIT) {
        return res.status(403).json({ 
          message: "Free limit reached",
          code: "LIMIT_REACHED",
          usageCount,
          limit: FREE_TRANSCRIPT_LIMIT,
        });
      }

      // Process with AI
      const aiResult = await processTranscriptWithAI(input.content);

      // Save transcript
      const transcript = await storage.createTranscript({
        userId,
        content: input.content,
        title: aiResult.title,
      });

      // Save tasks
      const savedTasks = [];
      for (const task of aiResult.tasks) {
        const savedTask = await storage.createTask({
          transcriptId: transcript.id,
          userId,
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
        userId,
        subject: aiResult.email.subject,
        body: aiResult.email.body,
        recipientName: aiResult.email.recipientName || null,
        sent: false,
      });

      // Increment usage count for non-subscribed users
      if (!isSubscribed) {
        await storage.incrementUsageCount(userId);
      }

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

  // List transcripts (auth required)
  app.get(api.transcripts.list.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const transcripts = await storage.getTranscriptsByUser(userId);
      res.json(transcripts);
    } catch (err) {
      console.error("Error fetching transcripts:", err);
      res.status(500).json({ message: "Failed to fetch transcripts" });
    }
  });

  // Get single transcript (auth required)
  app.get(api.transcripts.get.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const transcript = await storage.getTranscriptWithDetails(id);
      
      if (!transcript || transcript.userId !== userId) {
        return res.status(404).json({ message: "Transcript not found" });
      }

      res.json(transcript);
    } catch (err) {
      console.error("Error fetching transcript:", err);
      res.status(500).json({ message: "Failed to fetch transcript" });
    }
  });

  // Delete transcript (auth required)
  app.delete(api.transcripts.delete.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const transcript = await storage.getTranscript(id);
      
      if (!transcript || transcript.userId !== userId) {
        return res.status(404).json({ message: "Transcript not found" });
      }

      await storage.deleteTranscript(id);
      res.status(204).send();
    } catch (err) {
      console.error("Error deleting transcript:", err);
      res.status(500).json({ message: "Failed to delete transcript" });
    }
  });

  // List tasks (auth required)
  app.get(api.tasks.list.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const tasks = await storage.getTasksByUser(userId);
      res.json(tasks);
    } catch (err) {
      console.error("Error fetching tasks:", err);
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  // Toggle task (auth required)
  app.patch(api.tasks.toggle.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const input = api.tasks.toggle.input.parse(req.body);
      
      const task = await storage.getTask(id);
      if (!task || task.userId !== userId) {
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

  // Delete task (auth required)
  app.delete(api.tasks.delete.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const task = await storage.getTask(id);
      
      if (!task || task.userId !== userId) {
        return res.status(404).json({ message: "Task not found" });
      }

      await storage.deleteTask(id);
      res.status(204).send();
    } catch (err) {
      console.error("Error deleting task:", err);
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // Get email (auth required)
  app.get(api.emails.get.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const email = await storage.getEmail(id);
      
      if (!email || email.userId !== userId) {
        return res.status(404).json({ message: "Email not found" });
      }

      res.json(email);
    } catch (err) {
      console.error("Error fetching email:", err);
      res.status(500).json({ message: "Failed to fetch email" });
    }
  });

  // Mark email as sent (auth required)
  app.patch(api.emails.markSent.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const email = await storage.getEmail(id);
      
      if (!email || email.userId !== userId) {
        return res.status(404).json({ message: "Email not found" });
      }

      const updated = await storage.markEmailSent(id);
      res.json(updated);
    } catch (err) {
      console.error("Error marking email sent:", err);
      res.status(500).json({ message: "Failed to mark email sent" });
    }
  });

  // Subscription status
  app.get(api.subscription.status.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const isSubscribed = await checkSubscription(userId);
      const user = await storage.getUser(userId);
      
      let subscription = null;
      if (user?.stripeSubscriptionId) {
        subscription = await storage.getSubscription(user.stripeSubscriptionId);
      }
      
      res.json({ isSubscribed, subscription });
    } catch (err) {
      console.error("Error fetching subscription:", err);
      res.status(500).json({ message: "Failed to fetch subscription status" });
    }
  });

  // Create checkout session
  app.post(api.subscription.checkout.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const user = await storage.getUser(userId);
      const stripe = await getUncachableStripeClient();
      
      // Get or create Stripe customer
      let customerId = user?.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user?.email || undefined,
          metadata: { userId },
        });
        customerId = customer.id;
        await storage.updateUserStripeInfo(userId, { stripeCustomerId: customerId });
      }
      
      // Get the EchoTask Pro price (assumes you've created a product in Stripe)
      const prices = await stripe.prices.list({
        active: true,
        type: 'recurring',
        limit: 10,
      });
      
      // Find the $19/month price or use the first available recurring price
      const price = prices.data.find(p => p.unit_amount === 1900 && p.recurring?.interval === 'month') 
                 || prices.data[0];
      
      if (!price) {
        return res.status(400).json({ message: "No subscription price configured. Please contact support." });
      }
      
      const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}`;
      
      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        mode: 'subscription',
        line_items: [{
          price: price.id,
          quantity: 1,
        }],
        success_url: `${baseUrl}/app?success=true`,
        cancel_url: `${baseUrl}/settings?canceled=true`,
        metadata: { userId },
      });
      
      res.json({ url: session.url });
    } catch (err) {
      console.error("Error creating checkout:", err);
      res.status(500).json({ message: "Failed to create checkout session" });
    }
  });

  // Customer portal
  app.post(api.subscription.portal.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = getUserId(req);
      if (!userId) return res.status(401).json({ message: "Not authenticated" });
      
      const user = await storage.getUser(userId);
      
      if (!user?.stripeCustomerId) {
        return res.status(400).json({ message: "No subscription found" });
      }
      
      const stripe = await getUncachableStripeClient();
      const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}`;
      
      const session = await stripe.billingPortal.sessions.create({
        customer: user.stripeCustomerId,
        return_url: `${baseUrl}/settings`,
      });
      
      res.json({ url: session.url });
    } catch (err) {
      console.error("Error creating portal session:", err);
      res.status(500).json({ message: "Failed to create portal session" });
    }
  });

  // Get Stripe publishable key (public)
  app.get("/api/stripe/config", async (req, res) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (err) {
      console.error("Error fetching Stripe config:", err);
      res.status(500).json({ message: "Failed to fetch Stripe config" });
    }
  });

  return httpServer;
}
