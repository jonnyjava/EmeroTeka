# AGENTS.md

Guidelines for coding agents working in this repository (**Catálogo de Revistas de Viajes / Emero.tk**).

---

## 1. Project Overview & Tech Stack

A Next.js App Router web application for indexing, searching, and administering a catalog of travel magazine issues and articles.

- **Framework**: Next.js `16.4.5` (App Router, `output: 'standalone'`, React `19.2.1`, TypeScript `5.9.3`)
- **Database & ORM**: PostgreSQL (`pg`) + Drizzle ORM (`drizzle-orm/node-postgres`, `drizzle-kit push`)
- **Validation**: Zod (`4.6.6`, pinned in `package.json` `overrides`)
- **Authentication**: Firebase Client Auth (Google Sign-In) with an email allowlist for `/admin` (`firebase` + `firebase-admin` configured via `firebase-applet-config.json`)
- **File Storage**: Vercel Blob (`@vercel/blob`) in `/app/api/upload/route.ts` with base64 Data URL fallback when `BLOB_READ_WRITE_TOKEN` is unset
- **Styling & UI**: Tailwind CSS v4 (`@import "tailwindcss";` + `@theme` in `app/globals.css`), `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`
- **Testing & Quality**: Vitest (`^2.1.8`) + `jsdom` + `@testing-library/react` + `@vitest/coverage-v8`; ESLint `9.39.1` (`eslint-config-next 16.0.8`)
- **Node.js**: `engines.node >=22.0.0`, `app/.nvmrc` = `22`, CI runs Node `22`. `.npmrc` sets `legacy-peer-deps=true`.
- **Dead weight from the AI Studio template — do not build on it**: `@google/genai` is installed and never imported; `motion` is installed and listed in `next.config.ts` `transpilePackages` but imported nowhere; the `users` table is unused; `src/assets/images/*` is unreferenced; `LocationSearchBar.tsx` and `AdminBlankCanvas.tsx` are superseded and imported by nothing.

---

## 2. Local Setup & Environment

- **Install**: Node 22 (`app/.nvmrc`) + `npm ci`. npm is the source of truth: `package-lock.json` is the only committed lockfile — don't add a second one or resolve dependencies with another package manager.
- **Database**: export a connection string (`EMEROTK_POSTGRES_URL` is first in precedence) or the split `SQL_HOST` / `SQL_USER` / `SQL_PASSWORD` / `SQL_DB_NAME` set. The full alias order, the conditional SSL rule and the split-credential divergence live in `.agents/skills/drizzle-postgres-resilience/SKILL.md`. `src/db/index.ts` relies on Next's env loading; `src/db/drizzle.config.ts` calls `dotenv.config()` because it runs outside Next.
- **Firebase**: `firebase-applet-config.json` is committed and is both the client SDK config and the Admin SDK `projectId` source (a Firebase web config is public by design). Admin membership is code, not config: `AUTHORIZED_ADMIN_EMAILS` in `src/modules/admin-auth/domain/AdminUser.ts`.
- **Blob uploads**: `BLOB_READ_WRITE_TOKEN` is optional — without it `/api/upload` returns a base64 `data:` URL, which is fine for local dev and not for production.
- **`.env.example` documents the supported variables**: the PostgreSQL connection string (or split credentials) and `BLOB_READ_WRITE_TOKEN`. Firebase needs no env vars. `.env*` is gitignored except that file; never commit real secrets.

---

## 3. Repository Structure

```text
app/                              # Next.js App Router entry points & Server Actions
  actions/
    admin.ts                      # 'use server' CRUD actions & composition root for admin-management
    admin.test.ts
    search.ts                     # 'use server' search/catalog actions & composition root for travel-catalog
    search.test.ts
  admin/page.tsx                  # Admin route (/admin), robots noindex/nofollow, mounts AdminRouteGuard
  admin/error.tsx                 # Route-level error boundary for /admin (admin styling, prints error.digest)
  api/upload/route.ts             # POST multipart image upload; requires an admin Bearer token (Vercel Blob or base64 fallback)
  globals.css                     # Tailwind v4 import, @theme typography & color tokens
  global-error.tsx                # Global error boundary (force-dynamic)
  layout.tsx                      # RootLayout (lang="es", Google Fonts, metadata)
  not-found.tsx                   # 404 page (force-dynamic)
  page.tsx                        # Public catalog SSR entry (force-dynamic)

src/
  app/actions/search.ts           # 1-line legacy compatibility re-export of '@/app/actions/search.ts' (do not add actions here)
  db/
    drizzle.config.ts             # Drizzle Kit config (dialect: postgresql, schema: ./src/db/schema.ts)
    index.ts                      # Singleton pg Pool + drizzle(pool, { schema })
    schema.ts                     # Tables & Drizzle relations
  lib/
    firebase.ts                   # Client Firebase app/auth/GoogleAuthProvider (SSR-guarded)
    firebase-admin.ts             # Server Firebase Admin SDK initialization (used for ID token verification)
  modules/                        # Modular DDD / Clean Architecture bounded contexts
    travel-catalog/
      domain/                     # Rich entities (Article, MagazineIssue), repository interface (IArticleRepository)
      application/                # Use cases (SearchArticlesUseCase, GetCatalogOverviewUseCase)
      infrastructure/             # ArticleMapper, PostgresArticleRepository, seed.ts (no-op stub)
      presentation/               # TravelCatalogApp, CatalogHeader, PredictiveLocationSearchBar,
                                  # ResponsiveArticleGrid, ArticleCard, MagazineShowcase, ArticleDetailModal
                                  # (+ legacy LocationSearchBar.tsx)
    admin-auth/
      domain/                     # AUTHORIZED_ADMIN_EMAILS, AdminUserSchema, custom error classes
      application/                # VerifyAdminAuthorizationUseCase (client), VerifyAdminTokenUseCase (server)
      infrastructure/             # IAdminAuthService, FirebaseAuthService, IAdminTokenVerifier, FirebaseTokenVerifier
      presentation/               # useAdminAuth hook, AdminRouteGuard, AdminLoginPage (+ legacy AdminBlankCanvas.tsx)
    admin-management/
      domain/                     # Zod InputSchemas & AdminDTOs (Theme, Magazine, MagazineIssue, Article)
      application/                # ManageThemesUseCase, ManageMagazinesUseCase, ManageMagazineIssuesUseCase, ManageArticlesUseCase
      infrastructure/             # IAdminManagementRepository, PostgresAdminManagementRepository
      presentation/               # AdminDashboard (5 tabs) & *ManagementSection components

components/ui/                    # Shared UI primitives (Badge, Button, Card, Input) + tests
hooks/                            # use-mobile.ts + test
lib/utils.ts                      # cn() helper (clsx + tailwind-merge) + test
scripts/
  dev.mjs                         # Next dev wrapper (defaults to port 3000, translates --host)
  migrate.mjs                     # Pre-migration SQL backfill + drizzle-kit push --force
test/setup.ts                     # Vitest global setup (jest-dom, matchMedia/scrollIntoView/worker_threads polyfills)
features.md                       # Requirement checklist: read it for current intent, append '- [done] …' when you finish work
```

---

## 4. Local Skills (`.agents/skills/`)

Task-specific procedural playbooks live in `.agents/skills/`:
- **`.agents/skills/ddd-admin-entity-scaffolding/SKILL.md`** — End-to-end 6-layer workflow for adding or extending entities, repositories, Server Actions, and admin tabs.
- **`.agents/skills/nextjs-drizzle-vitest-testing/SKILL.md`** — Vitest, Drizzle query chain mocking, Server Action spying, and React Testing Library recipes.
- **`.agents/skills/drizzle-postgres-resilience/SKILL.md`** — Multi-alias PostgreSQL connection resolution, conditional SSL, idempotent `scripts/migrate.mjs` backfills, `force-dynamic` routes, and `/api/upload` fallback.
- **Precedence**: this file holds rules and invariants; skills hold procedure. If they disagree, this file wins and the skill is wrong — fix the skill in the same commit.
- **Maintenance**: changing architecture, schema rules or a convention means updating this file and the matching skill in the same commit, and appending the finished requirement to `features.md`.

---

## 5. Architecture & Layering Rules

Each feature module under `src/modules/<context>/` follows **DDD + Clean Architecture** across four layers:

1. **`domain/`**: No framework, DB, or React imports.
   - `travel-catalog` uses **rich OOP entities** (`Article`, `MagazineIssue`) with `private constructor`, static `.create(props)` invariants (`title.length >= 3`, `startPage >= 1`, `endPage >= startPage`, `synopsis.length >= 10`, `year` in `[1850, currentYear + 1]`), citation helpers, and `.toDTO()` / `.toJSON()`.
   - `admin-management` uses **Zod schemas** (`*InputSchema`), inferred `*Input` types, and `*AdminDTO` interfaces. Files are named `*AdminEntity.ts` but contain no class — this module is Zod-first, unlike `travel-catalog`.
   - `admin-auth` uses `AdminUserSchema`, `AUTHORIZED_ADMIN_EMAILS`, `isAuthorizedAdminEmail()`, and typed error classes (`UnauthorizedAdminError`, `UnauthenticatedAdminError`).
2. **`application/`**: Use case classes (`*UseCase`) receiving repository interfaces via constructor injection; `admin-management` mutations accept `input: unknown` and validate with `*InputSchema.parse(input)`.
3. **`infrastructure/`**: Repository/service interfaces (`I*Repository`, `IAdminAuthService`) and concrete Drizzle/Firebase implementations (`PostgresArticleRepository`, `PostgresAdminManagementRepository`, `FirebaseAuthService`, `ArticleMapper`). Only `infrastructure/` and `src/db/` import Drizzle or Firebase SDKs directly.
4. **`presentation/`**: `'use client'` React components and hooks communicating exclusively via Server Actions (`@/app/actions/search`, `@/app/actions/admin`) or `/api/upload`.
5. **Composition Roots (`app/actions/*.ts`)**: Instantiate repositories and use cases at module scope; `admin.ts` returns `ServerActionResponse<T>` (`{ success, data?, error? }`), while `search.ts` catches errors and returns safe empty fallbacks.

---

## 6. Coding, Naming & Import Conventions

- **Bilingual split**: Code identifiers, filenames, types, DB tables/columns, and architectural terms are in **English** (`MagazineIssueAdminDTO`, `ManageArticlesUseCase`); user-facing UI copy, `admin-management` Zod validation messages, `PostgresArticleRepository` thrown errors, and `RootLayout` (`lang="es"`) are in **Spanish** (`admin-auth` domain/use-case messages are in English; its UI is in Spanish).
- **File names**: `PascalCase` for classes, entities, mappers, repositories, interfaces (`I*.ts`), and components (`*.tsx`); `camelCase` for hooks (`useAdminAuth.ts`), utilities/DB/config modules, and actions (`search.ts`, `admin.ts`); co-located `<Name>.test.{ts,tsx}`.
- **Test selectors**: Preserve kebab-case `data-testid` attributes across `admin-auth` and `admin-management` (`admin-tab-magazines`, `magazine-create-btn`, `magazine-row-${mag.id}`, `article-form-modal`, etc.).
- **Strict TypeScript**: `"strict": true` in `tsconfig.json`. Avoid `any`—use `unknown` in `catch` blocks and Zod-parsed inputs.
- **Path aliases & extensions**: `@/*` maps to `./*` in `tsconfig.json` and `vitest.config.ts`. `tsconfig.json` enables `"allowImportingTsExtensions": true` (`"noEmit": true`). `travel-catalog`, `app/page.tsx`, `app/actions/search.ts`, and `src/db/index.ts` use explicit `.ts`/`.tsx` import extensions; `admin-auth`, `admin-management`, `app/actions/admin.ts`, and `components/ui/*` omit them—match the surrounding module.
- **React 19 & SSR**: Client `useEffect` loaders use an `ignore` cleanup flag + `refreshKey` counter; mutations/searches use `useTransition()`; DB-backed pages and error/not-found routes export `dynamic = 'force-dynamic'`.

---

## 7. Database Schema & Domain Invariants (`src/db/schema.ts`)

- **`users`**: `id`, `uid` (unique), `email`, `createdAt`
- **`themes`**: `id`, `name` (unique, not null), `icon` (not null, Lucide icon name), `createdAt`
- **`magazines`**: `id`, `name` (unique, not null), `publisher`, `country`, `themeId` (not null, FK -> `themes.id`, `onDelete: 'restrict'`), `createdAt`
- **`magazine_issues`** (`magazineIssues`): `id`, `magazineId` (not null, FK -> `magazines.id`, `onDelete: 'cascade'`), `issueNumber` (`text`, not null — sorts lexicographically), `year` (integer, not null), `month` (integer `1–12`, nullable), `title`, `coverImageUrl`, `createdAt`
- **`articles`**: `id`, `magazineId` (not null, FK -> `magazines.id`, `onDelete: 'cascade'`), `issueId` (not null, FK -> `magazineIssues.id`, `onDelete: 'cascade'`), `title` (not null), `subtitle`, `author`, `startPage` (integer, not null), `endPage` (integer, not null), `synopsis` (not null), `tags` (comma-separated text), `featured` (boolean, default `false`), `createdAt`
- **`tags`**: `id`, `name` (unique, not null), `createdAt`

Key invariants:
- **Do not reintroduce removed columns**: `magazines` has no `coverImageUrl`; `magazineIssues` has no `volume`; `articles` has no `coverImageUrl`, `photographer`, `city`, `region`, `country`, or `locationSearchIndex`. Cover images belong exclusively to `magazineIssues.coverImageUrl`.
- **Mandatory `themeId` on `magazines`**: Every magazine requires an existing theme (`onDelete: 'restrict'`).
- **Tags synchronization**: `articles.tags` stores comma-separated tags, and `ensureTagsExist()` inserts each trimmed tag into `tags` via `.onConflictDoNothing()`.
- **Sorting & homepage grouping**: Admin lists sort alphabetically by default (`ArticleManagementSection` adds client-side "Solo Destacados" filtering, header sorting by `title` or `magazineIssue`, and client-side pagination at 10 articles per page with numbered page buttons — bar rendered only when there is more than one page, reset to page 1 on search/filter/sort changes, clamped when the list shrinks). On the unfiltered homepage (`PostgresArticleRepository.searchArticles`), each `magazineIssue` appears at most once (max 10 issues ordered by `year desc, id desc`), preferring a `featured` article or falling back to the latest added article (`id desc`).
- **Schema changes ship through the build**: `npm run build` runs `scripts/migrate.mjs`, which backfills and then executes `drizzle-kit push --force`. There are no migration files, so every schema edit is applied as a diff on deploy: keep changes additive, and never rename or drop a column/table without an explicit backfill plan in `scripts/migrate.mjs` (idempotent `ADD COLUMN IF NOT EXISTS` / `UPDATE` / `DO $$ …` blocks placed before the push). See `.agents/skills/drizzle-postgres-resilience/SKILL.md`.

---

## 8. Authentication & Security Boundaries

- **Admin Guard (`/admin`)**: `app/admin/page.tsx` sets `robots: { index: false, follow: false }` and mounts `AdminRouteGuard`. Keep `/admin` unlinked from public navigation (`CatalogHeader.tsx`, `TravelCatalogApp.tsx`).
- **Allowlist & SSR guard**: `VerifyAdminAuthorizationUseCase` restricts access to `AUTHORIZED_ADMIN_EMAILS` (`src/modules/admin-auth/domain/AdminUser.ts`). `src/lib/firebase.ts` guards `getAuth` and `GoogleAuthProvider` behind `typeof window !== 'undefined'`.
- **Server-side authorization**: mutations in `app/actions/admin.ts` take `idToken` as their first argument and call `VerifyAdminTokenUseCase` (`FirebaseTokenVerifier` → `adminAuth.verifyIdToken(token, true)` → `AUTHORIZED_ADMIN_EMAILS`) before touching data; `POST /api/upload` does the same with `Authorization: Bearer <token>`. `checkRevoked: true` means a revoked session stops authorizing immediately where a credential is configured, at the cost of an Identity Toolkit account lookup per call — but the Admin app is initialized with only a projectId (no service-account/ADC credential), so that lookup always throws `app/invalid-credential` and would reject every valid token; `FirebaseTokenVerifier` therefore falls back to signature-only verification (`verifyIdToken(token, false)`) on `app/invalid-credential` only — the code thrown when the projectId-only Admin init cannot fetch an OAuth2 token. Token rejections (`auth/id-token-revoked`, `auth/user-disabled`, `auth/argument-error`, `auth/internal-error`) never retry, so revoked/disabled/invalid tokens are still rejected. In this credential-less deployment a revoked token is accepted until its 1h expiry. Do not remove the fallback unless a credential is wired into `src/lib/firebase-admin.ts`. Client components mint a fresh token per call with `requireAdminIdToken()`, which wraps `firebaseAuthService.getIdToken()` and throws a Spanish session error when nobody is signed in. Read actions stay open because the catalog data they return is public — do not describe them as protected. `firebase-admin` (via `jwks-rsa` 4.x) declares ESM-only `jose` 6, which throws `ERR_REQUIRE_ESM` when CJS `require()`d on the Vercel Lambda Node; `package.json` `overrides` therefore pins `jose@5.10.0` (dual CJS) scoped under `jwks-rsa` only — do not remove it or widen it to a flat override, and keep `src/lib/firebase-admin.test.ts` (spawns Node with `--no-experimental-require-module`) green.
- **Image host allowlist**: `next.config.ts` allows exactly two remote patterns — `https://picsum.photos/**` (placeholder) and `https://*.public.blob.vercel-storage.com/**` (what `/api/upload` returns; the Blob store id only exists at runtime, so the pattern is the wildcard subdomain). `<Image>` tags rendering uploaded/external URLs set `referrerPolicy="no-referrer"`. The failure mode is **environment-dependent, and the throw is dev-only**: `node_modules/next/dist/shared/lib/image-loader.js` gates `Invalid src prop … hostname not configured` behind `process.env.NODE_ENV !== 'production'`, so in dev a non-allowlisted URL throws during render (before `onError` can fire) and replaces the dashboard, while in production the URL reaches `/_next/image`, which answers `400`, and the component's `onError` fallback takes over. Adding a host is a `next.config.ts` change; base64 `data:` URLs bypass the optimizer, which is why the dev fallback appears to work. `next.config.test.ts` asserts the allowlist through Next's own `hasRemoteMatch` (`next/dist/shared/lib/match-remote-pattern`) — that is Next-internal API, so revisit it on a major Next upgrade.
- **Upload limits**: the route accepts JPEG, PNG, WebP, GIF and AVIF up to 5 MB, sniffs the magic bytes and rejects files whose content does not match the declared type, then prefixes the client-supplied filename with a timestamp after stripping path separators. Extend `ALLOWED_MIME_TYPES` / `MAX_FILE_SIZE_BYTES` and `detectImageType` in `app/api/upload/route.ts` rather than validating only in the UI.

---

## 9. UI & Styling Conventions

- **Design Tokens (`app/globals.css`)**: Fonts `--font-sans` (`Plus Jakarta Sans`), `--font-serif` (`Libre Caslon Text`), `--font-display` (`Cinzel`), `--font-slab` (`Bitter`). Palette: Paper `#F7F9FC`, Border `#DCE2EE` / `#CCD5EE`, St Tropaz `#2A3E92` (hover `#1E2D69`), Deep Navy `#1B275E` / `#141E46` / `#0E152E`, LP Sunflower Gold `#FFC72C`, Muted Admin Gold `#D2A446`, Cyan `#0098B8`.
- **Two visual registers**: Public catalog (`travel-catalog`) uses rounded containers (`rounded-xl`, `rounded-2xl`) and the multi-segment Lonely Planet top stripe; Admin panel (`admin-auth`, `admin-management`) uses dark navy `#0E152E` headers, `#D2A446` accents, and sharp corners (`rounded-none`).
- **Shared UI primitives**: Use `Button`, `Input`, `Badge`, and `Card` from `@/components/ui/*` and `cn()` from `@/lib/utils`.
- **Error boundaries**: `app/admin/error.tsx` is the route-level boundary for `/admin` — a render error in a dashboard tab stays inside the route, in the admin register (navy header, `#D2A446` accent, `rounded-none`), and prints `error.digest` so a message React minifies away stays traceable in the server logs. Without it the failure bubbles to `app/global-error.tsx`, which replaces the whole document and makes every tab look broken. Any `<Image>` rendering a user-supplied URL also needs an `onError` fallback (see `IssueCoverThumbnail` in `MagazineIssueManagementSection.tsx`); a throw during render unmounts the section.

---

## 10. Commands & CI Workflow

- `npm run dev` — Starts Next.js dev server via `scripts/dev.mjs` on port `3000` (HMR watching disabled when `DISABLE_HMR=true`).
- `npm run lint` — Runs `eslint .` using `eslint.config.mjs` (ignores `coverage/**` and `.next/**`).
- `npx tsc --noEmit` — Typecheck. There is no npm script for it; `ignoreBuildErrors: false` means the build fails on type errors too.
- `npm run test` — Runs `vitest run` (`jsdom`, globals, `@/*` alias, `test/setup.ts`).
- `npm run test:coverage` — Runs `vitest run --coverage` via `@vitest/coverage-v8` over `coverage.include` in `vitest.config.ts`.
- `npm run build` — Runs `node scripts/migrate.mjs && next build --webpack`.
- **Definition of done**: `npm run lint`, `npx tsc --noEmit` and `npm run test` green, new logic covered by a co-located test, the finished requirement appended to `features.md`, and this file plus the matching skill updated if architecture, schema rules or conventions changed.
- **CI (`.github/workflows/ci.yml`)**: On push/PR to `main`/`master`, runs `npm install`, Snyk (`--severity-threshold=high`, needs the `SNYK_TOKEN` secret), `npm run lint`, `npm run test -- --run` (the extra `--run` is redundant but harmless), and `npm run build`. CI sets no database URL, so `scripts/migrate.mjs` exits 0 and migrations are never exercised there; it only passes `GEMINI_API_KEY`. Keep `package.json` and `package-lock.json` in sync when updating dependencies.
