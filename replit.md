# Workspace

## Overview

Full-stack Bulk Email Campaign System. pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Email sending**: nodemailer (Gmail + App Passwords)
- **Frontend**: React + Vite + Tailwind CSS + wouter

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/           # Express API server (email sending, tracking, CRUD)
│   └── campaign-workspace/   # React frontend (campaign UI, analytics, CRM)
├── lib/
│   ├── api-spec/             # OpenAPI spec + Orval codegen config
│   ├── api-client-react/     # Generated React Query hooks
│   ├── api-zod/              # Generated Zod schemas from OpenAPI
│   └── db/                   # Drizzle ORM schema + DB connection
├── scripts/                  # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Features

- **Sender account manager**: Add multiple Gmail accounts with App Passwords, daily limits (default 30/day), automatic rotation
- **Template editor**: HTML email templates with `{{variable}}` personalization
- **Lead management**: Import via CSV paste, individual add, filter by status/campaign/search
- **Campaign builder**: Create campaigns, attach templates, target leads
- **Email sending**: Background send loop with configurable delay, sender rotation, tracking injection
- **Open tracking**: 1x1 transparent GIF pixel injection (`/api/track/open/:id`)
- **Click tracking**: Link replacement with redirect (`/api/track/click/:id?url=...`)
- **Analytics dashboard**: Open rate, click rate, send log, activity feed
- **CRM**: Lead activity history, status updates (pending → sent → opened → clicked)

## Database Schema

- `senders` — Gmail sender accounts with app passwords and daily limits
- `templates` — HTML email templates with variable extraction
- `campaigns` — Campaign records with status and aggregate stats
- `leads` — Contact list with custom fields and status tracking
- `tracking_events` — Open/click/sent events with unique tracking IDs
- `send_logs` — Per-send log with sender, lead, status, error

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## API Routes

### Senders
- `GET /api/senders` — list all senders
- `POST /api/senders` — add sender (name, email, appPassword, dailyLimit)
- `DELETE /api/senders/:id` — remove sender
- `POST /api/senders/:id/test` — test SMTP connection

### Templates
- `GET /api/templates` — list templates
- `POST /api/templates` — create template
- `GET /api/templates/:id` — get template
- `PUT /api/templates/:id` — update template
- `DELETE /api/templates/:id` — delete template

### Leads
- `GET /api/leads` — list leads (query: campaignId, status, search)
- `POST /api/leads` — add lead
- `POST /api/leads/import` — bulk CSV import
- `GET /api/leads/:id` — get lead with activity
- `DELETE /api/leads/:id` — delete lead

### Campaigns
- `GET /api/campaigns` — list campaigns
- `POST /api/campaigns` — create campaign
- `GET /api/campaigns/:id` — get campaign with stats
- `POST /api/campaigns/:id/send` — send campaign (templateId, leadIds, delayMs)

### Tracking
- `GET /api/track/open/:trackingId` — open pixel (returns 1x1 GIF)
- `GET /api/track/click/:trackingId?url=...` — click redirect

### Analytics
- `GET /api/analytics/summary` — overall stats
- `GET /api/analytics/campaigns/:id` — per-campaign analytics
- `GET /api/analytics/recent-activity` — recent events feed

## Environment Variables

- `DATABASE_URL` — PostgreSQL connection string (auto-provisioned by Replit)
- `PORT` — Service port (auto-assigned per artifact)
- `PUBLIC_BASE_URL` — Base URL for tracking pixel/link injection (set for production)
- `SESSION_SECRET` — Available for future auth integration

## Email Sending Notes

Gmail App Passwords are required (not regular passwords). Enable 2FA → App Passwords → Mail.
Each sender has a `dailyLimit` (default 30). Senders rotate automatically when limit is reached.
Add a delay between sends (`delayMs`, default 2000ms) to avoid rate limiting.
