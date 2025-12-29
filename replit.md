# EchoTask

A calm, minimal tool that turns meeting transcripts into tasks and follow-up emails for coaches, agency owners, and consultants.

## Overview

EchoTask helps busy coaches extract actionable tasks from meeting transcripts. Simply paste a transcript, and the AI extracts 3-5 tasks you promised to do, plus drafts a professional follow-up email.

## Features

- **One-click transcript processing**: Paste transcript, get tasks in seconds
- **AI-powered task extraction**: Uses GPT-4o to identify commitments and action items
- **Draft follow-up emails**: Auto-generated professional emails ready to send
- **Task management**: Check off completed tasks
- **History**: View and manage past transcripts
- **Subscription**: $39/month via Stripe

## Tech Stack

- **Frontend**: React, Tailwind CSS, shadcn/ui components
- **Backend**: Express.js, Node.js
- **Database**: PostgreSQL (Neon-backed)
- **AI**: OpenAI via Replit AI Integrations (no API key needed)
- **Auth**: Replit Auth (Google, GitHub, Apple, email)
- **Payments**: Stripe
- **PWA**: Works as installable mobile app

## Project Structure

```
client/
├── src/
│   ├── pages/
│   │   ├── landing.tsx      # Landing page for logged-out users
│   │   ├── home.tsx         # Main transcript input page
│   │   ├── result.tsx       # View tasks and email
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

- `POST /api/transcripts/process` - Process transcript, extract tasks, generate email
- `GET /api/transcripts` - List user's transcripts
- `GET /api/transcripts/:id` - Get transcript with tasks and email
- `DELETE /api/transcripts/:id` - Delete transcript
- `PATCH /api/tasks/:id/toggle` - Toggle task completion
- `GET /api/subscription/status` - Get subscription status
- `POST /api/subscription/checkout` - Create Stripe checkout session
- `POST /api/subscription/portal` - Open Stripe customer portal

## User Preferences

- Theme: Light/Dark mode toggle in settings
- Mobile-first design with bottom navigation
- PWA-ready for "Add to Home Screen"

## Recent Changes

- 2024-12-29: Initial EchoTask implementation
  - Set up Replit Auth for user login
  - Integrated OpenAI for transcript processing
  - Added Stripe subscription ($39/mo)
  - Created calm, minimal UI inspired by Frill.co
  - Built PWA manifest for mobile app experience
