# AGENTS.md

Guidelines for coding agents working in this repository (**Catálogo de Revistas de Viajes / Emero.tk**).

---

## 1. Project Overview & Tech Stack

A Next.js App Router web application for indexing, searching, and administering a catalog of travel magazine issues and articles.

- **Framework**: Next.js `16.4.1` (App Router, `output: 'standalone'`, React `19.2.1`, TypeScript `5.9.3`)
- **Database & ORM**: PostgreSQL (`pg`) + Drizzle ORM (`drizzle-orm/node-postgres`, `drizzle-kit push`)
- **Validation**: Zod (`4.6.6`, pinned in `package.json` `overrides`)
- **Authentication**: Firebase Client Auth (Google Sign-In) with an email allowlist for `/admin` (`firebase` + `firebase-admin` configured via `firebase-applet-config.json`)
- **File Storage**: Vercel Blob (`@vercel/blob`) in `/app/api/upload/route.ts` with base64 Data URL fallback when `BLOB_READ_WRITE_TOKEN` is unset
- **Styling & UI**: Tailwind CSS v4 (`@import "tailwindcss";` + `@theme` in `app/globals.css`), `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `motion`
- **Testing & Quality**: Vitest (`^2.1.8`) + `jsdom` + `@testing-library/react` + `@vitest/coverage-v8`; ESLint `9.39.1` (`eslint-config-next 16.0.8`)
- **Node.js**: `engines.node >=22.0.0`, `app/.nvmrc` = `22`, CI runs Node `22`. `.npmrc` sets `legacy-peer-deps=true`.

---

## 2. Repository Structure

```text
app/                              # Next.js App Router entry points & Server Actions
  actions/
    admin.ts                      # 'use server' CRUD actions & composition root for admin-management
    admin.test.ts
    search.ts                     # 'use server' search/catalog actions & composition root for travel-catalog
    search.test.ts
  admin/page.tsx                  # Admin route (/admin), robots noindex/nofollow, mounts AdminRouteGuard
  api/upload/route.ts             # POST multipart image upload (Vercel Blob or base64 fallback)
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
    firebase-admin.ts             # Server Firebase Admin SDK initialization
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
      application/                # VerifyAdminAuthorizationUseCase
      infrastructure/             # IAdminAuthService, FirebaseAuthService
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
features.md                       # Feature checklist tracking completed requirements
```

---

## 3. Local Skills (`.agents/skills/`)

Task-specific procedural playbooks live in `.agents/skills/`:
- **`.agents/skills/ddd-admin-entity-scaffolding/SKILL.md`** — End-to-end 6-layer workflow for adding or extending entities, repositories, Server Actions, and admin tabs.
- **`.agents/skills/nextjs-drizzle-vitest-testing/SKILL.md`** — Vitest, Drizzle query chain mocking, Server Action spying, and React Testing Library recipes.
- **`.agents/skills/drizzle-postgres-resilience/SKILL.md`** — Multi-alias PostgreSQL connection resolution, conditional SSL, idempotent `scripts/migrate.mjs` backfills, `force-dynamic` routes, and `/api/upload` fallback.

---

## 4. Architecture & Layering Rules

Each feature module under `src/modules/<context>/` follows **DDD + Clean Architecture** across four layers:

1. **`domain/`**: No framework, DB, or React imports.
   - `travel-catalog` uses **rich OOP entities** (`Article`, `MagazineIssue`) with `private constructor`, static `.create(props)` invariants (`title.length >= 3`, `startPage >= 1`, `endPage >= startPage`, `synopsis.length >= 10`, `year` in `[1850, currentYear + 1]`), citation helpers, and `.toDTO()` / `.toJSON()`.
   - `admin-management` uses **Zod schemas** (`*InputSchema`), inferred `*Input` types, and `*AdminDTO` interfaces.
   - `admin-auth` uses `AdminUserSchema`, `AUTHORIZED_ADMIN_EMAILS`, `isAuthorizedAdminEmail()`, and typed error classes (`UnauthorizedAdminError`, `UnauthenticatedAdminError`).
2. **`application/`**: Use case classes (`*UseCase`) receiving repository interfaces via constructor injection; `admin-management` mutations accept `input: unknown` and validate with `*InputSchema.parse(input)`.
3. **`infrastructure/`**: Repository/service interfaces (`I*Repository`, `IAdminAuthService`) and concrete Drizzle/Firebase implementations (`PostgresArticleRepository`, `PostgresAdminManagementRepository`, `FirebaseAuthService`, `ArticleMapper`). Only `infrastructure/` and `src/db/` import Drizzle or Firebase SDKs directly.
4. **`presentation/`**: `'use client'` React components and hooks communicating exclusively via Server Actions (`@/app/actions/search`, `@/app/actions/admin`) or `/api/upload`.
5. **Composition Roots (`app/actions/*.ts`)**: Instantiate repositories and use cases at module scope; `admin.ts` returns `ServerActionResponse<T>` (`{ success, data?, error? }`), while `search.ts` catches errors and returns safe empty fallbacks.

---

## 5. Coding, Naming & Import Conventions

- **Bilingual split**: Code identifiers, filenames, types, DB tables/columns, and architectural terms are in **English** (`MagazineIssueAdminDTO`, `ManageArticlesUseCase`); user-facing UI copy, `admin-management` Zod validation messages, `PostgresArticleRepository` thrown errors, and `RootLayout` (`lang="es"`) are in **Spanish** (`admin-auth` domain/use-case messages are in English; its UI is in Spanish).
- **File names**: `PascalCase` for classes, entities, mappers, repositories, interfaces (`I*.ts`), and components (`*.tsx`); `camelCase` for hooks (`useAdminAuth.ts`), utilities/DB/config modules, and actions (`search.ts`, `admin.ts`); co-located `<Name>.test.{ts,tsx}`.
- **Test selectors**: Preserve kebab-case `data-testid` attributes across `admin-auth` and `admin-management` (`admin-tab-magazines`, `magazine-create-btn`, `magazine-row-${mag.id}`, `article-form-modal`, etc.).
- **Strict TypeScript**: `"strict": true` in `tsconfig.json`. Avoid `any`—use `unknown` in `catch` blocks and Zod-parsed inputs.
- **Path aliases & extensions**: `@/*` maps to `./*` in `tsconfig.json` and `vitest.config.ts`. `tsconfig.json` enables `"allowImportingTsExtensions": true` (`"noEmit": true`). `travel-catalog`, `app/page.tsx`, `app/actions/search.ts`, and `src/db/index.ts` use explicit `.ts`/`.tsx` import extensions; `admin-auth`, `admin-management`, `app/actions/admin.ts`, and `components/ui/*` omit them—match the surrounding module.
- **React 19 & SSR**: Client `useEffect` loaders use an `ignore` cleanup flag + `refreshKey` counter; mutations/searches use `useTransition()`; DB-backed pages and error/not-found routes export `dynamic = 'force-dynamic'`.

---

## 6. Database Schema & Domain Invariants (`src/db/schema.ts`)

- **`users`**: `id`, `uid` (unique), `email`, `createdAt`
- **`themes`**: `id`, `name` (unique, not null), `icon` (not null, Lucide icon name), `createdAt`
- **`magazines`**: `id`, `name` (unique, not null), `publisher`, `country`, `themeId` (not null, FK -> `themes.id`, `onDelete: 'restrict'`), `createdAt`
- **`magazine_issues`** (`magazineIssues`): `id`, `magazineId` (not null, FK -> `magazines.id`, `onDelete: 'cascade'`), `issueNumber` (not null), `year` (integer, not null), `month` (integer `1–12`, nullable), `title`, `coverImageUrl`, `createdAt`
- **`articles`**: `id`, `magazineId` (not null, FK -> `magazines.id`, `onDelete: 'cascade'`), `issueId` (not null, FK -> `magazineIssues.id`, `onDelete: 'cascade'`), `title` (not null), `subtitle`, `author`, `startPage` (integer, not null), `endPage` (integer, not null), `synopsis` (not null), `tags` (comma-separated text), `featured` (boolean, default `false`), `createdAt`
- **`tags`**: `id`, `name` (unique, not null), `createdAt`

Key invariants:
- **Do not reintroduce removed columns**: `magazines` has no `coverImageUrl`; `magazineIssues` has no `volume`; `articles` has no `coverImageUrl`, `photographer`, `city`, `region`, `country`, or `locationSearchIndex`. Cover images belong exclusively to `magazineIssues.coverImageUrl`.
- **Mandatory `themeId` on `magazines`**: Every magazine requires an existing theme (`onDelete: 'restrict'`).
- **Tags synchronization**: `articles.tags` stores comma-separated tags, and `ensureTagsExist()` inserts each trimmed tag into `tags` via `.onConflictDoNothing()`.
- **Sorting & homepage grouping**: Admin lists sort alphabetically by default (`ArticleManagementSection` adds client-side "Solo Destacados" filtering and header sorting by `title` or `magazineIssue`). On the unfiltered homepage (`PostgresArticleRepository.searchArticles`), each `magazineIssue` appears at most once (max 10 issues ordered by `year desc, id desc`), preferring a `featured` article or falling back to the latest added article (`id desc`).

---

## 7. Authentication & Security Boundaries

- **Admin Guard (`/admin`)**: `app/admin/page.tsx` sets `robots: { index: false, follow: false }` and mounts `AdminRouteGuard`. Keep `/admin` unlinked from public navigation (`CatalogHeader.tsx`, `TravelCatalogApp.tsx`).
- **Allowlist & SSR guard**: `VerifyAdminAuthorizationUseCase` restricts access to `AUTHORIZED_ADMIN_EMAILS` (`src/modules/admin-auth/domain/AdminUser.ts`). `src/lib/firebase.ts` guards `getAuth` and `GoogleAuthProvider` behind `typeof window !== 'undefined'`.
- **Image host allowlist**: `next.config.ts` restricts `images.remotePatterns` to `https://picsum.photos/**` (with `referrerPolicy="no-referrer"` on `<Image>` tags rendering uploaded/external URLs).
- **Server Actions note**: `app/actions/admin.ts` relies on client-side route gating today (`src/lib/firebase-admin.ts` exports `adminAuth` if server-side ID token verification is added later).

---

## 8. UI & Styling Conventions

- **Design Tokens (`app/globals.css`)**: Fonts `--font-sans` (`Plus Jakarta Sans`), `--font-serif` (`Libre Caslon Text`), `--font-display` (`Cinzel`), `--font-slab` (`Bitter`). Palette: Paper `#F7F9FC`, Border `#DCE2EE` / `#CCD5EE`, St Tropaz `#2A3E92` (hover `#1E2D69`), Deep Navy `#1B275E` / `#141E46` / `#0E152E`, LP Sunflower Gold `#FFC72C`, Muted Admin Gold `#D2A446`, Cyan `#0098B8`.
- **Two visual registers**: Public catalog (`travel-catalog`) uses rounded containers (`rounded-xl`, `rounded-2xl`) and the multi-segment Lonely Planet top stripe; Admin panel (`admin-auth`, `admin-management`) uses dark navy `#0E152E` headers, `#D2A446` accents, and sharp corners (`rounded-none`).
- **Shared UI primitives**: Use `Button`, `Input`, `Badge`, and `Card` from `@/components/ui/*` and `cn()` from `@/lib/utils`.

---

## 9. Commands & CI Workflow

- `npm run dev` — Starts Next.js dev server via `scripts/dev.mjs` on port `3000` (HMR watching disabled when `DISABLE_HMR=true`).
- `npm run lint` — Runs `eslint .` using `eslint.config.mjs` (ignores `coverage/**` and `.next/**`).
- `npm run test` — Runs `vitest run` (`jsdom`, globals, `@/*` alias, `test/setup.ts`).
- `npm run test:coverage` — Runs `vitest run --coverage` via `@vitest/coverage-v8` over `coverage.include` in `vitest.config.ts`.
- `npm run build` — Runs `node scripts/migrate.mjs && next build --webpack`.
- **CI (`.github/workflows/ci.yml`)**: On push/PR to `main`/`master`, runs `npm install`, Snyk (`--severity-threshold=high`), `npm run lint`, `npm run test -- --run`, and `npm run build`. Keep `package.json` and `package-lock.json` in sync when updating dependencies.

