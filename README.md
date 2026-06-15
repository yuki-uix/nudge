# Nudge

An AI accountability agent that sends weekly check-in emails, reads your responses, and surfaces the patterns in your excuses.

**Live:** https://nudge-ti6o-three.vercel.app

---

## Tech Stack

### Full-Stack Framework
- **Next.js 15 (App Router)** — single repo for frontend + backend; file-system routing for both pages and API routes

### Database
- **PostgreSQL** (hosted on Supabase) — relational database
- **Prisma ORM** — type-safe database client; schema-first with migrations

### Authentication
- **Clerk** — hosted auth with pre-built UI; user sync via webhook into local DB

### Background Jobs
- **Inngest** — reliable cron and event-triggered background functions with step-level retries and observability

### Email
- **Resend** — transactional email delivery
- **React Email** — email templates written as React components

### AI
- **DeepSeek** (OpenAI-compatible API) — structured output via function calling; analyzes check-in responses for blockers, commitment score, and recurring patterns

### Deployment
- **Vercel** — CI/CD via GitHub integration; auto-deploys on push to `main`

---

## Architecture

```
Browser
  ↓ HTTPS
Vercel (Next.js)
  ├── /app/page.tsx              Landing page (Server Component)
  ├── /app/(pages)/dashboard     Goals list, reads DB directly
  ├── /app/(pages)/goals/new     Goal creation form (Client Component)
  ├── /app/(pages)/checkins/[id] Check-in response form (Client Component)
  ├── /app/api/goals             POST (create goal) / GET (list goals)
  ├── /app/api/checkins/[id]/respond  POST (submit response)
  ├── /app/api/webhooks/clerk    Receives user.created from Clerk → writes to DB
  └── /app/api/inngest           Inngest function endpoint (serve)

Inngest (background jobs)
  ├── send-checkin    cron "0 * * * *" — scans due goals, sends email via Resend
  └── analyze-response  event "nudge/checkin.responded" — calls DeepSeek, writes aiAnalysis to DB

Supabase (PostgreSQL)
  └── Tables: User, Goal, Schedule, CheckIn, Response, Pattern
```

---

## Data Flow

**User registration:**
```
Sign up → Clerk → webhook → POST /api/webhooks/clerk → prisma.user.create()
```

**Goal creation:**
```
Form submit → POST /api/goals → Zod validate → prisma.goal.create() → Inngest event (fire-and-forget)
```

**Check-in cycle:**
```
Inngest cron (hourly)
  → query goals where checkInHour == current UTC hour
  → prisma.checkIn.create()
  → Resend sends email with reply link

User clicks link → /checkins/[id]
  → POST /api/checkins/[id]/respond
  → prisma.response.create() + checkIn status → RESPONDED
  → inngest.send("nudge/checkin.responded")

Inngest analyze-response function
  → DeepSeek function calling → structured analysis
  → prisma.response.update({ aiAnalysis })
  → prisma.checkIn.update({ status: ANALYZED })
```

---

## Third-Party Integrations

| Service | Purpose | Docs |
|---------|---------|------|
| Supabase | Hosted PostgreSQL | supabase.com |
| Clerk | Auth + user management | clerk.com |
| Inngest | Background job scheduler | inngest.com |
| Resend | Transactional email | resend.com |
| DeepSeek | LLM inference (OpenAI-compatible) | platform.deepseek.com |
| Vercel | Hosting + CI/CD | vercel.com |

---

## Environment Variables

```bash
# Database (Supabase connection pooler — Session mode for IPv4 support)
DATABASE_URL=postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:5432/postgres
DIRECT_URL=postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:5432/postgres

# Auth (Clerk)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
CLERK_WEBHOOK_SECRET=whsec_...

# Background jobs (Inngest)
INNGEST_EVENT_KEY=...
INNGEST_SIGNING_KEY=...
INNGEST_DEV=1   # local development only — omit in production

# Email (Resend)
RESEND_API_KEY=re_...

# AI
DEEPSEEK_API_KEY=sk-...

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000  # or https://your-domain.vercel.app
```

> **Note:** Special characters in database passwords (`&`, `*`, `$`) must be URL-encoded (`%26`, `%2A`, `%24`) in connection strings.

---

## Local Development

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local  # then fill in your values

# Run database migrations
npx prisma migrate dev

# Start Next.js
npm run dev

# Start Inngest dev server (separate terminal)
npx inngest-cli@latest dev
```

Then open `http://localhost:8288` to monitor background job runs.

---

## Key Design Decisions

**Why Prisma over raw SQL?**
Type-safe queries, auto-generated client from schema, migration history as code.

**Why Inngest over simple cron?**
Step-level retries — if the email send fails, it retries only that step without re-running the DB write. Full run history visible in the dashboard.

**Why DeepSeek over Anthropic?**
Same OpenAI-compatible API surface, significantly lower cost. Swap back by changing `lib/ai.ts` — the rest of the codebase is unchanged.

**Why Clerk over custom auth?**
Auth is a solved problem. Clerk handles sessions, OAuth, email verification, and MFA. The webhook syncs only the data we need into our own DB, keeping Clerk optional to replace later.
