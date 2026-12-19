<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Project: Collaborative Travel Planner & Expense Tracker (No-Signup)

## Tech Stack

- Framework: Next.js (App Router), TypeScript (strict mode)
- Styling: Tailwind CSS, shadcn/ui, Lucide Icons
- Database: Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- i18n: Cookie-based locale switching (`ko`, `en`, `ja`) without URL path prefixes
- Validation & Testing: Zod, Vitest

## Architecture & Security Rules

- **No-Signup Principal**: Access is controlled via Capability URLs (`adminKey`, `inviteKey` hashed in DB) and per-device `memberToken` stored in `HttpOnly` cookies. Never expose raw `admin_key_hash` or `token_hash` to client components.
- **Server-Side DB Access**: Perform all Supabase mutations through Next.js Server Actions or Route Handlers validated with Zod after verifying `inviteKey`/`adminKey` and `memberToken`.
- **Pure Domain Logic**: Keep currency conversion and minimum-transaction expense settlement algorithms in pure functions under `src/lib/domain/` with full Vitest unit tests. Use integer minor units (cents) or strict decimal rounding to prevent floating-point errors.
- **On-Demand Translation**: User-authored text (`description`, `memo`, `notes`) uses `<TranslatableText />` calling `/api/translate` with `(source_hash, target_locale)` caching in Supabase.
- **Secrets**: Never hardcode API keys; use `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`).

## Verification Commands

- Typecheck & Lint: `pnpm lint && pnpm tsc --noEmit`
- Unit Tests: `pnpm test`
- Build: `pnpm build`

## Phase 1
- Apply supabase/migrations/001_trips.sql in the Supabase SQL Editor. Add migrations only when their feature ships.
- Use a single base currency per trip. No exchange rates.
- Recheck the capability and device on every member action. Only unbound profiles can be claimed. Never log capability URLs or device tokens.
