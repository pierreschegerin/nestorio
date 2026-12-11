# ReviewPulse — Rules & Tech Stack

## Tech Stack
- Framework: Next.js 14+ (App Router, React Server Components, TypeScript)
- Styling: Tailwind CSS + shadcn/ui
- Database & Auth: Supabase (PostgreSQL + RLS)
- Async Jobs: Inngest
- AI Integration: Vercel AI SDK (`ai` package) with OpenAI / Anthropic
- Schema Validation: Zod

## Code Guidelines
1. Always use TypeScript strict mode. Define explicit interfaces in `src/types/`.
2. Write small, modular Server Components by default. Use `"use client"` only when interactive state is required.
3. Follow Next.js App Router conventions (`app/[route]/page.tsx`, `app/api/[route]/route.tsx`).
4. Always handle API errors gracefully and return structured JSON responses.
5. Use Lucide React icons (`lucide-react`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
