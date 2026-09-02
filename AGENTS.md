# Repository Guidelines

## Project Structure & Module Organization

Novi is a Next.js App Router application written in TypeScript. Route handlers and pages live in `src/app/`; reusable UI is in `src/components/`, with shared invitation rendering in `src/invitations/`. Business logic belongs under `src/lib/` (actions, validation, auth, storage, and Supabase clients), while client state lives in `src/stores/`. Invitation templates are self-contained under `src/templates/<template-id>/`.

Keep unit tests beside their source as `*.test.ts` or `*.test.tsx`. Repository-wide helpers are in `tests/helpers/`; database-backed integration suites are in `tests/integration/`; browser journeys are in `e2e/`. Database changes are append-only SQL migrations in `supabase/migrations/`. Record feature requirements and decisions in `openspec/` and `docs/adr/`.

## Build, Test, and Development Commands

- `pnpm dev` — run the local app at port 3000.
- `pnpm lint` — run Next.js ESLint rules.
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
