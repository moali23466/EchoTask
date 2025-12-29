import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import OpenAI from "openai";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { getUncachableStripeClient } from "./stripeClient";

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
1. Aim to extract ALL commitments — typically 3–6 in a coaching call. Do not stop early.
2. Scan the ENTIRE transcript carefully, including the ending and closing remarks, for any final promises or action items.
3. Focus on follow-up actions, deliverables, and next steps
4. Each task should be clear and completable
5. For GROUP CALLS: Note who each task is for if specific to one person (e.g., "Send Lisa the proposal", "Follow up with Mark on timeline")
6. Recognize commitments even when phrased casually:
   - "I'll ping them", "I'll make the intros", "I'll review and give markup"
   - "I'll turn that around", "I'll send that over", "I'll follow up"
   - "I'll get back to you on that", "I'll put together", "I'll draft"
   - "Let me check on that", "I'll take care of it", "I'll handle that"
7. ALWAYS resolve relative dates to specific calendar dates:
   - "tomorrow" → resolve to actual date (e.g., "Tuesday, January 7, 2025")
   - "next Monday" → the FIRST Monday AFTER today (December 29, 2025 → January 5, 2026). Do not confuse with nearest weekday.
   - "next week" → resolve to specific date in the following week
   - "Wednesday morning" → "Wednesday, January 8, 2025"
   - "end of week" → "Friday, January 10, 2025"
8. Ignore tasks for the clients - only extract what the coach needs to do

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

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup Replit Auth
  await setupAuth(app);
  registerAuthRoutes(app);

  // Process transcript - main feature
  app.post(api.transcripts.process.path, isAuthenticated, async (req: any, res) => {
    try {
      const input = api.transcripts.process.input.parse(req.body);
      const userId = req.user.claims.sub;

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

  // List transcripts
  app.get(api.transcripts.list.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const transcripts = await storage.getTranscriptsByUser(userId);
      res.json(transcripts);
    } catch (err) {
      console.error("Error fetching transcripts:", err);
      res.status(500).json({ message: "Failed to fetch transcripts" });
    }
  });

  // Get single transcript
  app.get(api.transcripts.get.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const transcript = await storage.getTranscriptWithDetails(id);
      
      if (!transcript) {
        return res.status(404).json({ message: "Transcript not found" });
      }

      // Check ownership
      if (transcript.userId !== req.user.claims.sub) {
        return res.status(404).json({ message: "Transcript not found" });
      }

      res.json(transcript);
    } catch (err) {
      console.error("Error fetching transcript:", err);
      res.status(500).json({ message: "Failed to fetch transcript" });
    }
  });

  // Delete transcript
  app.delete(api.transcripts.delete.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const transcript = await storage.getTranscript(id);
      
      if (!transcript) {
        return res.status(404).json({ message: "Transcript not found" });
      }

      if (transcript.userId !== req.user.claims.sub) {
        return res.status(404).json({ message: "Transcript not found" });
      }

      await storage.deleteTranscript(id);
      res.status(204).send();
    } catch (err) {
      console.error("Error deleting transcript:", err);
      res.status(500).json({ message: "Failed to delete transcript" });
    }
  });

  // List tasks
  app.get(api.tasks.list.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const tasks = await storage.getTasksByUser(userId);
      res.json(tasks);
    } catch (err) {
      console.error("Error fetching tasks:", err);
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  // Toggle task
  app.patch(api.tasks.toggle.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const input = api.tasks.toggle.input.parse(req.body);
      
      const task = await storage.getTask(id);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      if (task.userId !== req.user.claims.sub) {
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

  // Delete task
  app.delete(api.tasks.delete.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const task = await storage.getTask(id);
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      if (task.userId !== req.user.claims.sub) {
        return res.status(404).json({ message: "Task not found" });
      }

      await storage.deleteTask(id);
      res.status(204).send();
    } catch (err) {
      console.error("Error deleting task:", err);
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // Get email
  app.get(api.emails.get.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const email = await storage.getEmail(id);
      
      if (!email) {
        return res.status(404).json({ message: "Email not found" });
      }

      if (email.userId !== req.user.claims.sub) {
        return res.status(404).json({ message: "Email not found" });
      }

      res.json(email);
    } catch (err) {
      console.error("Error fetching email:", err);
      res.status(500).json({ message: "Failed to fetch email" });
    }
  });

  // Mark email as sent
  app.patch(api.emails.markSent.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const email = await storage.getEmail(id);
      
      if (!email) {
        return res.status(404).json({ message: "Email not found" });
      }

      if (email.userId !== req.user.claims.sub) {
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
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user?.stripeSubscriptionId) {
        return res.json({ isSubscribed: false, subscription: null });
      }

      const subscription = await storage.getSubscription(user.stripeSubscriptionId);
      const isSubscribed = subscription?.status === 'active' || subscription?.status === 'trialing';
      
      res.json({ isSubscribed, subscription });
    } catch (err) {
      console.error("Error fetching subscription:", err);
      res.json({ isSubscribed: false, subscription: null });
    }
  });

  // Create checkout session
  app.post(api.subscription.checkout.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const stripe = await getUncachableStripeClient();

      // Create or get customer
      let customerId = user?.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user?.email || undefined,
          metadata: { userId },
        });
        await storage.updateUserStripeInfo(userId, { stripeCustomerId: customer.id });
        customerId = customer.id;
      }

      // Get the $19/mo price - we'll create if not exists
      const prices = await stripe.prices.list({ 
        active: true, 
        type: 'recurring',
        limit: 10,
      });
      
      let priceId = prices.data.find(p => p.unit_amount === 1900 && p.recurring?.interval === 'month')?.id;
      
      if (!priceId) {
        // Create product and price
        const product = await stripe.products.create({
          name: 'EchoTask Pro',
          description: 'Unlimited transcript processing and task extraction',
        });
        const price = await stripe.prices.create({
          product: product.id,
          unit_amount: 1900,
          currency: 'usd',
          recurring: { interval: 'month' },
        });
        priceId = price.id;
      }

      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        payment_method_types: ['card'],
        line_items: [{ price: priceId, quantity: 1 }],
        mode: 'subscription',
        success_url: `${req.protocol}://${req.get('host')}/?success=true`,
        cancel_url: `${req.protocol}://${req.get('host')}/settings`,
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
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user?.stripeCustomerId) {
        return res.status(400).json({ message: "No subscription found" });
      }

      const stripe = await getUncachableStripeClient();
      const session = await stripe.billingPortal.sessions.create({
        customer: user.stripeCustomerId,
        return_url: `${req.protocol}://${req.get('host')}/settings`,
      });

      res.json({ url: session.url });
    } catch (err) {
      console.error("Error creating portal:", err);
      res.status(500).json({ message: "Failed to create portal session" });
    }
  });

  return httpServer;
}
