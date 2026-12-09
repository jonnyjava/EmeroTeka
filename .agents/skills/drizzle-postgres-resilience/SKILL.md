---
name: drizzle-postgres-resilience
description: Patterns for multi-environment PostgreSQL connection resolution, conditional SSL, idempotent pre-migration backfills, force-dynamic App Router pages, and Vercel Blob upload fallbacks.
---

# PostgreSQL, Drizzle Migration & Storage Resilience

Use this skill when modifying database connections (`src/db/index.ts`, `src/db/drizzle.config.ts`), schema migration scripts (`scripts/migrate.mjs`), SSR route caching (`dynamic`), or `/api/upload`.

## 1. Multi-Alias Environment Resolution
- Keep environment variable lookup order consistent across `src/db/index.ts`, `src/db/drizzle.config.ts`, and `scripts/migrate.mjs`:
  - Connection string precedence (`src/db/index.ts`): `EMEROTK_POSTGRES_URL`, `emerotk_POSTGRES_URL`, `EMEROTK_POSTGRES_URL_NON_POOLING`, `emerotk_POSTGRES_URL_NON_POOLING`, `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`, `EMEROTK_DATABASE_URL`, `emerotk_DATABASE_URL`, `DATABASE_URL`. (In `scripts/migrate.mjs`, prefer `*_NON_POOLING` URLs first for DDL operations.)
  - Split credential fallbacks: `EMEROTK_SQL_*` / `emerotk_SQL_*` / `SQL_*` (`HOST`, `USER`/`ADMIN_USER`, `PASSWORD`/`ADMIN_PASSWORD`, `DB_NAME`).
- Preserve the `global._postgresPool` singleton in `src/db/index.ts` to avoid exhausting connections in Next.js dev/server reloads.

## 2. Conditional SSL for Remote Hosts
- Enable SSL `{ rejectUnauthorized: false }` automatically when a `connectionString` is present and does **not** include `sslmode=`, `localhost`, or `127.0.0.1`:
  ```ts
  const needsDefaultSsl =
    Boolean(connectionString) &&
    !connectionString!.includes('sslmode=') &&
    !connectionString!.includes('localhost') &&
    !connectionString!.includes('127.0.0.1');
  ```

## 3. Idempotent Pre-Migrations (`scripts/migrate.mjs`)
- `npm run build` executes `node scripts/migrate.mjs && next build --webpack`.
- If no DB `connectionString` is configured (e.g., CI build or static checks), `scripts/migrate.mjs` must exit `0` cleanly without failing the build.
- Whenever introducing breaking schema constraints (such as adding a `NOT NULL` column or foreign key to an existing table), add idempotent `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS` / backfill `UPDATE` / `DO $$ IF NOT EXISTS (...)` constraint blocks in `scripts/migrate.mjs` *before* spawning `drizzle-kit push --force --config=src/db/drizzle.config.ts`.

## 4. Build-Safe DB Routes
- Export `export const dynamic = 'force-dynamic';` on DB-backed App Router pages (`app/page.tsx`) as well as `app/global-error.tsx` and `app/not-found.tsx` so Next.js does not attempt static prerendering against a missing database during build.

## 5. Image Upload Fallback (`app/api/upload/route.ts`)
- Upload multipart `file` entries to `@vercel/blob` (`put(file.name, file, { access: 'public' })`) when `process.env.BLOB_READ_WRITE_TOKEN` is configured.
- When `BLOB_READ_WRITE_TOKEN` is absent (local dev/testing), convert the `File` buffer into a `data:${file.type};base64,...` URL and return `{ success: true, url }`.
