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

## 3. Architecture & Layering Rules

Each feature module under `src/modules/<context>/` follows **DDD + Clean Architecture** across four layers:

1. **`domain/`**:
   - No framework, DB, or React imports.
   - `travel-catalog` uses **rich OOP entities** (`Article`, `MagazineIssue`) with `private constructor`, static `.create(props)` enforcing invariants (e.g., `title.length >= 3`, `startPage >= 1`, `endPage >= startPage`, `synopsis.length >= 10`, `year` in `[1850, currentYear + 1]`), getters, domain formatting methods (`getPageCitation()`, `getCatalogReference()`, `getFullCitation()`), and `.toDTO()` / `.toJSON()`.
   - `admin-management` uses **Zod schemas** (`*InputSchema`), inferred input types (`*Input`), and serializable DTO interfaces (`*AdminDTO`).
   - `admin-auth` uses `AdminUserSchema`, `AUTHORIZED_ADMIN_EMAILS`, `isAuthorizedAdminEmail()`, and typed domain errors (`UnauthorizedAdminError`, `UnauthenticatedAdminError`).
2. **`application/`**:
   - Use case classes (`*UseCase`) receiving repository interfaces via constructor injection (`private readonly repository: I...Repository`).
   - Expose an `execute(...)` method (in `travel-catalog` and `admin-auth`) or CRUD methods (`list`, `getById`, `create`, `update`, `delete` in `admin-management`).
   - `admin-management` use cases accept `input: unknown` for mutations and validate with `*InputSchema.parse(input)` before calling the repository.
3. **`infrastructure/`**:
   - Interfaces (`IArticleRepository`, `IAdminAuthService`, `IAdminManagementRepository`) and concrete implementations (`PostgresArticleRepository`, `PostgresAdminManagementRepository`, `FirebaseAuthService`, `ArticleMapper`).
   - Only `infrastructure/` (and `src/db/`) imports Drizzle or Firebase SDKs directly.
4. **`presentation/`**:
   - `'use client'` React components and hooks.
   - Never import `src/db/*` or Drizzle directly. Communicate with the backend exclusively through Next.js Server Actions (`@/app/actions/search`, `@/app/actions/admin`) or API routes (`/api/upload`).
5. **Composition Roots (`app/actions/*.ts`)**:
   - Instantiate concrete repositories and use cases at module scope and export `'use server'` async functions.
   - `app/actions/admin.ts` wraps every action in `try/catch` and returns `ServerActionResponse<T>` (`{ success: boolean; data?: T; error?: string }`).
   - `app/actions/search.ts` catches errors and returns safe fallback payloads (`SearchArticlesResponse`, `CatalogOverviewResponse`, or `null`).

---

## 4. Coding, Naming & Import Conventions

### Naming & Language
- **Bilingual split**:
  - Code identifiers, filenames, types, DB tables/columns, and architectural terms are in **English** (`MagazineIssueAdminDTO`, `ManageArticlesUseCase`, `PostgresArticleRepository`).
  - User-facing UI copy, form labels, validation errors in `admin-management` Zod schemas, `PostgresArticleRepository` error messages, and `RootLayout` (`lang="es"`) are in **Spanish**. (`admin-auth` domain/use-case strings are in English; its UI is in Spanish.)
- **File names**:
  - `PascalCase` for classes, domain models, mappers, repositories, repository interfaces (`I*.ts`), and React components (`*.tsx`).
  - `camelCase` for hooks (`useAdminAuth.ts`), utility/DB/config files, and server actions (`search.ts`, `admin.ts`).
  - Co-located tests: `<Name>.test.ts` / `<Name>.test.tsx` alongside the file under test.
- **Test selectors**: Interactive elements in `admin-auth` and `admin-management` use kebab-case `data-testid` attributes (e.g., `admin-tab-magazines`, `magazine-create-btn`, `magazine-row-${mag.id}`, `article-form-modal`, `article-confirm-delete-btn`). Preserve existing `data-testid` attributes when modifying UI components.

### TypeScript, Imports & React Patterns
- **Strict TypeScript**: `"strict": true` in `tsconfig.json`. Avoid `any`—use `unknown` in `catch (error: unknown)` and use-case input parameters validated by Zod.
- **Path aliases & extensions**:
  - `@/*` maps to the repository root (`./*`) in both `tsconfig.json` and `vitest.config.ts`.
  - `tsconfig.json` enables `"allowImportingTsExtensions": true` with `"noEmit": true`. `travel-catalog`, `app/page.tsx`, `app/actions/search.ts`, and `src/db/index.ts` often include explicit `.ts`/`.tsx` extensions on imports, whereas `admin-auth`, `admin-management`, `app/actions/admin.ts`, and `components/ui/*` omit extensions. Match the convention of the module you are editing.
- **Client data loading & ESLint (React 19)**:
  - Admin section components fetch inside `useEffect` using a cancellation flag (`let ignore = false; ... return () => { ignore = true; };`) and a `refreshKey` state counter (`setRefreshKey((k) => k + 1)`) rather than calling async loaders synchronously in a way that triggers `react-hooks/set-state-in-effect`.
  - Wrap Server Action mutations and debounced searches in `useTransition()` (`isPending` / `isSearching`).
  - Keep `export const dynamic = 'force-dynamic';` on DB-backed App Router pages (`app/page.tsx`) and global error/not-found routes so `next build` does not fail when a live DB is unavailable at build time.
- **Input trimming & null normalization**:
  - Trim string fields in Zod schemas (`.trim()`) and/or repository `insert`/`update` payloads (`input.publisher?.trim() || null`).
  - Convert empty optional strings to `null` before inserting into PostgreSQL.

---

## 5. Database Schema, Migrations & Environment

### Schema (`src/db/schema.ts`)
- **`users`**: `id`, `uid` (unique), `email`, `createdAt`
- **`themes`**: `id`, `name` (unique, not null), `icon` (not null, Lucide icon name), `createdAt`
- **`magazines`**: `id`, `name` (unique, not null), `publisher`, `country`, `themeId` (not null, FK -> `themes.id`, `onDelete: 'restrict'`), `createdAt`
- **`magazine_issues`** (`magazineIssues`): `id`, `magazineId` (not null, FK -> `magazines.id`, `onDelete: 'cascade'`), `issueNumber` (not null), `year` (integer, not null), `month` (integer `1–12`, nullable), `title`, `coverImageUrl`, `createdAt`
- **`articles`**: `id`, `magazineId` (not null, FK -> `magazines.id`, `onDelete: 'cascade'`), `issueId` (not null, FK -> `magazineIssues.id`, `onDelete: 'cascade'`), `title` (not null), `subtitle`, `author`, `startPage` (integer, not null), `endPage` (integer, not null), `synopsis` (not null), `tags` (comma-separated text), `featured` (boolean, default `false`), `createdAt`
- **`tags`**: `id`, `name` (unique, not null), `createdAt`

### Domain Rules & Schema Invariants
- **Do not reintroduce removed columns**: `magazines` has no `coverImageUrl`; `magazineIssues` has no `volume`; `articles` has no `coverImageUrl`, `photographer`, `city`, `region`, `country`, or `locationSearchIndex`. Cover images belong exclusively to `magazineIssues.coverImageUrl`.
- **Mandatory `themeId` on `magazines`**: Every magazine requires an existing theme (`onDelete: 'restrict'`).
- **Tags synchronization**: `articles.tags` is stored as a comma-separated string, while `PostgresAdminManagementRepository.ensureTagsExist()` inserts each trimmed tag into the `tags` table with `.onConflictDoNothing()` on article create/update.
- **Default sorting & homepage grouping**:
  - Admin lists sort alphabetically by default (`themes.name`, `magazines.name`, `articles.title`, or `magazines.name` + `magazineIssues.issueNumber`). `ArticleManagementSection` also supports client-side toggling of "Solo Destacados" and header sorting by `title` or `magazineIssue`.
  - On the homepage with no active filters (`PostgresArticleRepository.searchArticles`), each `magazineIssue` is shown at most once (max 10 issues ordered by `year desc, id desc`), preferring a `featured` article or falling back to the latest added article (`id desc`).
- **Database connection & migrations**:
  - Both `src/db/index.ts` and `src/db/drizzle.config.ts` check multiple env var aliases (`EMEROTK_POSTGRES_URL`, `emerotk_POSTGRES_URL`, `*_NON_POOLING`, `POSTGRES_URL`, `EMEROTK_DATABASE_URL`, `DATABASE_URL`, or split `SQL_HOST`/`SQL_USER`/`SQL_PASSWORD`/`SQL_DB_NAME`) and automatically configure SSL (`rejectUnauthorized: false`) for remote URLs without `sslmode=`.
  - `npm run build` runs `node scripts/migrate.mjs && next build --webpack`. `scripts/migrate.mjs` exits `0` silently if no DB connection string is present, backfills `themes` + `magazines.theme_id` if needed, and runs `drizzle-kit push --force --config=src/db/drizzle.config.ts`.

---

## 6. Authentication & Security Boundaries

- **Admin Guard (`/admin`)**:
  - `app/admin/page.tsx` sets `robots: { index: false, follow: false }` and renders `AdminRouteGuard`.
  - Keep `/admin` unlinked from public navigation (`CatalogHeader.tsx` and `TravelCatalogApp.tsx`).
  - `AdminRouteGuard` uses `useAdminAuth` -> `FirebaseAuthService` + `VerifyAdminAuthorizationUseCase`.
  - Access is restricted to `AUTHORIZED_ADMIN_EMAILS` in `src/modules/admin-auth/domain/AdminUser.ts`.
  - Client Firebase initialization (`src/lib/firebase.ts`) guards `getAuth` and `GoogleAuthProvider` behind `typeof window !== 'undefined'` to prevent SSR crashes.
- **Image host allowlist**: `next.config.ts` restricts `images.remotePatterns` to `https://picsum.photos/**` (with `referrerPolicy="no-referrer"` on `<Image>` tags rendering uploaded/external URLs).
- **Note on Server Actions**: `app/actions/admin.ts` relies on client-side route gating today (`src/lib/firebase-admin.ts` exports `adminAuth` if server-side ID token verification is added in the future).

---

## 7. UI & Styling Conventions

- **Design Tokens (`app/globals.css`)**:
  - Typography variables: `--font-sans` (`Plus Jakarta Sans`), `--font-serif` (`Libre Caslon Text`), `--font-display` (`Cinzel`), `--font-slab` (`Bitter`).
  - Palette: Paper `#F7F9FC`, Border `#DCE2EE` / `#CCD5EE`, St Tropaz `#2A3E92` (hover `#1E2D69`), Deep Navy `#1B275E` / `#141E46` / `#0E152E`, LP Sunflower Gold `#FFC72C`, Muted Admin Gold `#D2A446`, Cyan `#0098B8`.
- **Two visual registers**:
  - **Public catalog (`travel-catalog`)**: Rounded containers (`rounded-xl`, `rounded-2xl`), multi-segment Lonely Planet top accent stripe (`#FFC72C` / `#0098B8` / `#2A3E92`), soft borders (`border-2 border-[#DCE2EE]`).
  - **Admin panel (`admin-auth`, `admin-management`)**: Dark navy `#0E152E` top bar and table headers with `#D2A446` accents and sharp corners (`rounded-none`) across buttons, inputs, badges, tables, and modals.
- **Shared UI primitives**: Use `Button`, `Input`, `Badge`, and `Card` from `@/components/ui/*` and `cn()` from `@/lib/utils`.

---

## 8. Testing, Build & CI Workflow

### Commands
- `npm run dev` — Starts Next.js dev server via `scripts/dev.mjs` on port `3000` (HMR file watching disabled when `DISABLE_HMR=true`).
- `npm run lint` — Runs `eslint .` using `eslint.config.mjs` (ignores `coverage/**` and `.next/**`).
- `npm run test` — Runs `vitest run` (with `jsdom`, globals enabled, `@/*` alias, setup in `test/setup.ts`).
- `npm run test:coverage` — Runs `vitest run --coverage` using `@vitest/coverage-v8` over the files listed in `vitest.config.ts`.
- `npm run build` — Runs `node scripts/migrate.mjs && next build --webpack`.

### Testing Patterns
- **Unit & Use Case tests**: Mock repository interfaces with `vi.fn()` and validate both success paths and domain/Zod error rejections.
- **Repository tests**: `vi.mock('../../../db/index.ts', ...)` and chain Drizzle query builder mocks (`select().from().innerJoin()...`) using `vi.mocked(db.select).mockReturnValueOnce(...)`.
- **Server Action tests**: `vi.spyOn(UseCase.prototype, 'execute' | 'list' | ...)` to verify action delegation and error handling.
- **Component tests**: Mock Server Actions (`vi.mock('@/app/actions/admin', ...)` / `vi.mock('@/app/actions/search.ts', ...)`), mock `next/image` as a standard `<img>`, use `vi.useFakeTimers()` + `act()` for the 250ms search debounce in `TravelCatalogApp.test.tsx`, and query via Testing Library roles/labels/`data-testid`.
- **CI (`.github/workflows/ci.yml`)**: On push/PR to `main`/`master`, runs `npm install`, Snyk (`--severity-threshold=high`), `npm run lint`, `npm run test -- --run`, and `npm run build`. Keep `package.json` and `package-lock.json` in sync whenever modifying dependencies.
