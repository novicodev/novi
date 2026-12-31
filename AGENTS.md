# Repository Guidelines

## Project Structure & Module Organization

Novi is a Next.js App Router application written in TypeScript. Route handlers and pages live in `src/app/`; reusable UI is in `src/components/`, with shared invitation rendering in `src/invitations/`. Business logic belongs under `src/lib/` (actions, validation, auth, storage, and Supabase clients), while client state lives in `src/stores/`. Versioned React templates live under `src/invitations/templates/<template-id>/vN/`; reusable behavior lives in `src/invitations/kit/`, and production boundaries in `src/invitations/runtime/`. Existing legacy consumers are isolated in `src/invitations/legacy/`; do not add new designs there. See `docs/invitation-architecture.md`.

Keep unit tests beside their source as `*.test.ts` or `*.test.tsx`. Repository-wide helpers are in `tests/helpers/`; database-backed integration suites are in `tests/integration/`; browser journeys are in `e2e/`. Database changes are append-only SQL migrations in `supabase/migrations/`. Record feature requirements and decisions in `openspec/` and `docs/adr/`.

To revise or audit an invitation, or to design for an event other than XV, read `.agents/skills/invitation-design/SKILL.md` before making design or implementation decisions, and follow its `adapters/novi.md` before writing to Novi. It holds the design judgment the other two skills rely on.

New XV invitations follow two skills in order, and start in the first one: `.agents/skills/crear-invitacion/SKILL.md` takes an idea to a moving prototype that Emilio picks, and `.agents/skills/llevar-a-novi/SKILL.md` turns the picked design into a template and a pull request. Do not write template code before that choice. Claude Code finds the skills through the links in `.claude/skills/`; edit only the files under `.agents/skills/`.

## Build, Test, and Development Commands

- `pnpm dev` — run the local app at port 3000.
- `pnpm lint` — run Next.js ESLint rules.
- `pnpm typecheck` — run TypeScript without emitting files.
- `pnpm test` — run hermetic Vitest unit tests; it excludes integration tests.
- `pnpm test:watch` — keep Vitest running while developing.
- `pnpm build` — create a production build and catch type/build regressions.
- `pnpm test:integration` — test against the local Supabase stack.
- `pnpm test:e2e` — run Playwright against a fresh production build on port 3100.

Use pnpm (the repository pins `pnpm@11.22.0`). Integration and E2E tests require `supabase start`, `.env.test.local` copied from its example, and `pnpm seed:admin`. Those tests must use the local `127.0.0.1:553xx` stack—never hosted credentials from `.env.local`.

## Coding Style & Naming Conventions

Follow the existing TypeScript, React, and Tailwind patterns. Use two-space indentation, double quotes, and semicolons. Name React components and types in PascalCase; functions, variables, and filenames in camelCase; and route folders according to Next.js conventions. Prefer the `@/` alias for imports from `src/`. Keep Zod schemas as the shared validation source rather than duplicating client/server rules. Run `pnpm lint` before submitting changes.

## Testing Guidelines

Name tests after the behavior they protect, for example `themeVars.test.ts` or `create-project-with-brief-rpc.test.ts`. Add focused unit tests for pure logic, integration coverage for RLS/RPC/storage behavior, and Playwright coverage for critical user flows. New production logic follows the configured RED–GREEN–REFACTOR practice; finish with `pnpm test` and `pnpm build`.

## Commit & Pull Request Guidelines

Use Conventional Commit-style subjects seen in history, such as `feat(onboarding): refine client request experience` or `fix(onboarding): handle empty contact fields`. Keep commits narrow. Pull requests should explain the user-facing or schema impact, link the relevant issue or OpenSpec change, list validation performed, and include screenshots for visual changes. Call out migrations, RLS, storage, or environment changes explicitly.

## Issue-Driven Work

Treat artifacts as separate contracts: OpenSpec and ADRs record decided behavior and architecture; a GitHub Issue defines one concrete unit of work; this file defines how to work in the repository; and the pull request records what was implemented. Read the linked Issue, relevant OpenSpec material, and nearby code before editing. Do not reinterpret product or architecture decisions in an Issue implementation.

Work on one primary Issue per isolated branch. Use `feat/<short-name>`, `fix/<short-name>`, `refactor/<short-name>`, or `docs/<short-name>` for human-created branches; automation-created branches use `codex/<issue-number>-<short-name>`. Never commit directly to `main`, merge your own pull request, or expand scope without recording the reason and obtaining human direction. If requirements conflict, a dependency is unresolved, acceptance criteria are not verifiable, or an important product/architecture choice is missing, stop and report the decision needed.

Avoid unrelated cleanup and new dependencies. Never run destructive operations or production migrations. Database migrations are append-only: inspect existing migrations and affected RLS/grants first, include rollback and local verification notes, and require human review. Use only local Supabase credentials for database-backed tests.

Run the validations appropriate to the changed surface and report exact commands and results in the pull request. The baseline gate is `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`. Run `pnpm test:integration` for database, RLS, RPC, or Storage changes and `pnpm test:e2e` for affected critical browser journeys after preparing the local test stack described above. Do not bypass failing CI; explain unrelated or environment-dependent failures explicitly.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
