# EchoTask

A calm, minimal tool that turns meeting transcripts into tasks and follow-up emails for coaches, agency owners, and consultants.

## Overview

EchoTask helps busy coaches extract actionable tasks from meeting transcripts. Simply paste a transcript, and the AI extracts 3-5 tasks you promised to do, plus drafts a professional follow-up email.

## Features

- **One-click transcript processing**: Paste transcript, get tasks in seconds
- **AI-powered task extraction**: Uses GPT-4o to identify commitments and action items
- **Client name detection**: Auto-detects client names from transcript
- **Group call support**: Detects multiple participants, addresses emails to team/group
- **Resolved deadlines**: Relative dates like "tomorrow" become specific dates
- **Personalized follow-up emails**: Auto-generated with client greeting
- **Task management**: Check off completed tasks with satisfying animations
- **Calendar export**: Download .ics files for Google Calendar
- **Email actions**: Copy, Open in Gmail, Open in Outlook buttons
- **Reminders**: Email reminders and daily digest toggles
- **History**: View and manage past transcripts
- **Subscription**: $19/month via Stripe

## Tech Stack

- **Frontend**: React, Tailwind CSS, shadcn/ui components, Framer Motion
- **Backend**: Express.js, Node.js
- **Database**: PostgreSQL (Neon-backed)
- **AI**: OpenAI via Replit AI Integrations (no API key needed)
- **Auth**: Replit Auth with freemium model (10 free transcripts, then subscription)
- **Payments**: Stripe
- **PWA**: Works as installable mobile app

## Project Structure

```
client/
├── src/
│   ├── pages/
│   │   ├── landing.tsx      # Landing page for logged-out users
│   │   ├── home.tsx         # Main transcript input page
│   │   ├── result.tsx       # View tasks and email (redesigned)
│   │   ├── history.tsx      # Past transcripts
│   │   └── settings.tsx     # Subscription and preferences
│   ├── components/
│   │   ├── header.tsx       # App header with user menu
│   │   └── bottom-nav.tsx   # Mobile bottom navigation
│   └── hooks/
│       └── use-auth.ts      # Authentication hook
server/
├── routes.ts                # API endpoints
├── storage.ts               # Database operations
├── stripeClient.ts          # Stripe integration
└── replit_integrations/     # Auth and AI integrations
shared/
├── schema.ts                # Database schema (Drizzle)
├── routes.ts                # API contract types
└── models/
    ├── auth.ts              # User/session tables
    └── chat.ts              # Conversation tables (AI integration)
```

## API Endpoints

- `POST /api/transcripts/process` - Process transcript, extract tasks, generate email (auth required)
- `GET /api/transcripts` - List user's transcripts (auth required)
- `GET /api/transcripts/:id` - Get transcript with tasks and email (auth required)
- `DELETE /api/transcripts/:id` - Delete transcript (auth required)
- `PATCH /api/tasks/:id/toggle` - Toggle task completion (auth required)
- `GET /api/usage` - Get usage count and subscription status (auth required)
- `GET /api/subscription/status` - Get subscription status (auth required)
- `POST /api/subscription/checkout` - Create Stripe checkout session (auth required)
- `POST /api/subscription/portal` - Open Stripe customer portal (auth required)

## User Preferences

- Theme: Light/Dark mode toggle in settings
- Mobile-first design with bottom navigation
- PWA-ready for "Add to Home Screen"

## Recent Changes

- 2025-01-07: Implemented freemium model with user accounts
  - Added Replit Auth for user authentication
  - 10 free transcripts per user, then requires subscription
  - $19/month Pro plan via Stripe checkout
  - Usage tracking with visual counter in header
  - Upgrade prompts when approaching/reaching limit
  - Transcripts tied to user accounts for persistent history
  - Landing page updated with "10 free transcripts" messaging

- 2024-12-29: Removed authentication - fully anonymous access
  - Core features work without login (paste transcript, get tasks & email)
  - Session-based storage for current browser session
  - Subscriptions temporarily disabled (require account, coming soon)
  - Settings gear icon visible to all users

- 2024-12-29: Group call support & Settings redesign
  - AI now detects multiple participants in group calls
  - Email greeting adapts: "Hi team," or "Hi Lisa, Mark, and Tara,"
  - Subject line reflects group: "Follow-up from group sprint with Lisa, Mark, and Tara"
  - Tasks note which person they're for when person-specific
  - Redesigned Settings page with EchoTask Pro pricing layout
  - Added pricing links in footer ($19/mo and Pricing)
  - Added gear icon for logged-in users to access Settings
  - Designed distinctive logo with audio icon and styled wordmark

- 2024-12-29: Result page UX improvements
  - Added "Your Promises" section with task cards
  - Added "Draft Follow-Up Email" section with Copy/Gmail/Outlook buttons
  - Added "Set reminders" section with email reminder, calendar export, daily digest toggles
  - Added Framer Motion animations for smooth fade-in effects
  - Changed pricing from $39/mo to $19/mo
  - Enhanced AI to detect client names and resolve relative dates
  - Added personalized email greetings with client names

- 2024-12-29: Initial EchoTask implementation
  - Set up Replit Auth for user login
  - Integrated OpenAI for transcript processing
  - Added Stripe subscription
  - Created calm, minimal UI inspired by Frill.co
  - Built PWA manifest for mobile app experience
