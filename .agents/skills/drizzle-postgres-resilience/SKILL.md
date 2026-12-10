---
name: drizzle-postgres-resilience
description: Patterns for multi-environment PostgreSQL connection resolution, conditional SSL, idempotent pre-migration backfills, force-dynamic App Router pages, and Vercel Blob upload fallbacks.
---

# PostgreSQL, Drizzle Migration & Storage Resilience

Use this skill when modifying database connections (`src/db/index.ts`, `src/db/drizzle.config.ts`), schema migration scripts (`scripts/migrate.mjs`), SSR route caching (`dynamic`), or `/api/upload`.

## 1. Multi-Alias Environment Resolution
- Keep the **connection string** lookup order identical across `src/db/index.ts`, `src/db/drizzle.config.ts`, and `scripts/migrate.mjs`:
  - `EMEROTK_POSTGRES_URL`, `emerotk_POSTGRES_URL`, `EMEROTK_POSTGRES_URL_NON_POOLING`, `emerotk_POSTGRES_URL_NON_POOLING`, `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`, `EMEROTK_DATABASE_URL`, `emerotk_DATABASE_URL`, `DATABASE_URL`. (In `scripts/migrate.mjs`, prefer `*_NON_POOLING` URLs first for DDL operations.)
  - Split credential fallbacks: `EMEROTK_SQL_*` / `emerotk_SQL_*` / `SQL_*` (`HOST`, `USER`/`ADMIN_USER`, `PASSWORD`/`ADMIN_PASSWORD`, `DB_NAME`).
- **Known divergence in the split-credential order — don't "harmonize" one file in isolation**:
  - `src/db/index.ts` prefers `SQL_USER` / `SQL_PASSWORD`, falling back to `SQL_ADMIN_USER` / `SQL_ADMIN_PASSWORD`.
  - `src/db/drizzle.config.ts` prefers `SQL_ADMIN_USER` / `SQL_ADMIN_PASSWORD`, falling back to `SQL_USER` / `SQL_PASSWORD`.
  - A deployment that sets both therefore runs the app pool as `USER` and DDL as `ADMIN_USER`. Change both files deliberately (or align the code entirely) and say so in the commit.
- `src/db/drizzle.config.ts` throws when neither a URL nor the split credentials are present; `src/db/index.ts` does not. Only code running outside Next (drizzle-kit config, node scripts) needs `dotenv.config()` — Next loads `.env*` for server code itself.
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
- **Push failures are silent**: `drizzle-kit push` is spawned with `spawnSync`, and on a non-zero status the script only `console.warn`s and still exits 0. A green `npm run build` does not prove the schema pushed — read the log.
- **No migration files exist**: `push --force` applies the schema diff on every build, so keep changes additive. Renames and drops need an explicit backfill-and-remove plan in `scripts/migrate.mjs`.

## 4. Build-Safe DB Routes
- Export `export const dynamic = 'force-dynamic';` on DB-backed App Router pages (`app/page.tsx`) as well as `app/global-error.tsx` and `app/not-found.tsx` so Next.js does not attempt static prerendering against a missing database during build.

## 5. Image Upload Fallback (`app/api/upload/route.ts`)
- Upload multipart `file` entries to `@vercel/blob` (`put(file.name, file, { access: 'public' })`) when `process.env.BLOB_READ_WRITE_TOKEN` is configured.
- When `BLOB_READ_WRITE_TOKEN` is absent (local dev/testing), convert the `File` buffer into a `data:${file.type};base64,...` URL and return `{ success: true, url }`.
- **Rendering constraint**: uploaded URLs use `*.public.blob.vercel-storage.com`, which `next.config.ts` allows through `images.remotePatterns` (the Blob store id is runtime-only, so the pattern is the wildcard subdomain; `next.config.test.ts` asserts it with Next's own `hasRemoteMatch`). Render those URLs through `<Image>` with `referrerPolicy="no-referrer"` and an `onError` fallback. A host outside the allowlist throws `Invalid src prop … hostname not configured` **only in dev** — `image-loader.js` gates that throw on `NODE_ENV !== 'production'` — while in production the optimizer returns `400` and `onError` takes over. `data:` URLs from the upload fallback bypass the optimizer.
- **Authorization and limits**: the route requires `Authorization: Bearer <Firebase ID token>` verified through `VerifyAdminTokenUseCase` (401 otherwise), allows JPEG/PNG/WebP/GIF/AVIF up to 5 MB (413/415), sniffs the leading bytes so a file whose content contradicts its declared MIME type is rejected with 415, and stores `<timestamp>-<sanitized name>` so a client-supplied filename cannot escape the prefix or collide.
