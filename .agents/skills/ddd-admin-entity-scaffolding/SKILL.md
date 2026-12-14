---
name: ddd-admin-entity-scaffolding
description: Step-by-step workflow for adding or extending a domain entity, repository method, Server Action, and admin management tab/section in this Next.js + Drizzle + DDD codebase.
---

# DDD Entity & Admin CRUD Scaffolding

Use this skill when adding a new entity, adding fields to an existing entity, or creating a new admin management tab under `src/modules/admin-management/`.

## Workflow Checklist

Follow the 6-layer pipeline in order so types, validation, persistence, and UI remain aligned:

### 1. Database Schema & Pre-Migration (`src/db/schema.ts`, `scripts/migrate.mjs`)
- Define the PostgreSQL table in `src/db/schema.ts` using `drizzle-orm/pg-core` (`serial('id').primaryKey()`, `snake_case` SQL columns, `camelCase` JS keys, `createdAt: timestamp('created_at').defaultNow()`).
- Add foreign key constraints explicitly (`{ onDelete: 'cascade' }` for child records like issues/articles; `{ onDelete: 'restrict' }` for required lookups like `magazines.themeId -> themes.id`).
- Add Drizzle `relations(...)` definitions alongside the table.
- If adding a **non-null** column or FK to an existing populated table, add idempotent SQL backfill statements in `scripts/migrate.mjs` *before* `drizzle-kit push --force`.

### 2. Domain Layer (`src/modules/admin-management/domain/<Entity>AdminEntity.ts`)
- Define a Zod validation schema `<Entity>InputSchema` with `.trim()` and **Spanish** validation messages:
  ```ts
  import { z } from 'zod';

  export const ExampleInputSchema = z.object({
    name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres'),
    notes: z.string().trim().nullable().optional(),
  });

  export type ExampleInput = z.infer<typeof ExampleInputSchema>;

  export interface ExampleAdminDTO {
    id: number;
    name: string;
    notes?: string | null;
    createdAt?: string | null;
  }
  ```
- For optional numeric selects (e.g. `month`), normalize `'' | null | undefined | NaN` with `z.preprocess(...)`.
- For public-catalog domain models (`src/modules/travel-catalog/domain/`), use a `private constructor`, static `create(props)` enforcing domain invariants, getter methods, and `.toDTO()` instead of raw DTOs.

### 3. Application Layer (`src/modules/admin-management/application/Manage<Entities>UseCase.ts`)
- Inject `IAdminManagementRepository` in the constructor.
- Expose `list`, `getById`, `create(input: unknown)`, `update(id: number, input: unknown)`, and `delete(id: number)`.
- Validate `id > 0` before `update`/`delete` and parse raw inputs via `<Entity>InputSchema.parse(input)` so Server Actions can safely accept `input: unknown`.

### 4. Infrastructure Layer (`IAdminManagementRepository.ts`, `PostgresAdminManagementRepository.ts`)
- Add method signatures to `IAdminManagementRepository`.
- Implement queries in `PostgresAdminManagementRepository` using `drizzle-orm` (`eq`, `and`, `or`, `ilike`, `count`, `desc`).
- **Default ordering**: Order admin `list*` queries alphabetically by primary name/title (e.g., `.orderBy(table.name)`).
- **Normalization**: Trim required strings (`input.name.trim()`) and coerce blank optional strings to `null` (`input.notes?.trim() || null`).
- Convert `Date` fields to ISO strings (`row.createdAt ? row.createdAt.toISOString() : null`) so DTOs are serializable across Server Actions.

### 5. Server Actions Composition Root (`app/actions/admin.ts`)
- Instantiate the use case at module scope with `adminRepository`.
- Export `'use server'` functions (`getAdmin*Action`, `createAdmin*Action`, `updateAdmin*Action`, `deleteAdmin*Action`) wrapped in `try/catch` returning `ServerActionResponse<T>`:
  ```ts
  export async function createAdminExampleAction(
    input: unknown
  ): Promise<ServerActionResponse<ExampleAdminDTO>> {
    try {
      const data = await manageExamplesUseCase.create(input);
      return { success: true, data };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Error al crear el registro.';
      console.error('createAdminExampleAction error:', error);
      return { success: false, error: message };
    }
  }
  ```

- **Every mutation must verify the caller**: take `idToken: string` as the first parameter and call `await verifyAdminTokenUseCase.execute(idToken)` (the composition root wires `VerifyAdminTokenUseCase` + `FirebaseTokenVerifier`, which verifies with `checkRevoked: true` and — because the Admin app has no service-account/ADC credential, so the revocation lookup throws `app/invalid-credential` — falls back to signature-only verification on that code only; see `AGENTS.md` §8) before invoking the use case. Keep it inside the existing `try/catch` so a failed verification returns `{ success: false, error }` instead of throwing. Read/`get*` actions stay open because the catalog data is public. Client sections call `await requireAdminIdToken()` (`src/modules/admin-auth/presentation/`) and pass the result first; it throws a user-facing error when no admin is signed in, so no action runs with an empty token.

### 6. Presentation Layer (`<Entity>ManagementSection.tsx`, `AdminDashboard.tsx`)
- Mark component `'use client';` and use shared UI primitives from `@/components/ui/{button,input,badge}`.
- **React 19 `useEffect` pattern**: Load data inside `useEffect` with an `ignore` cleanup flag and a `refreshKey` state counter to re-fetch after mutations:
  ```ts
  useEffect(() => {
    let ignore = false;
    async function loadData() {
      try {
        const res = await getAdminExamplesAction(search || undefined);
        if (!ignore) {
          if (res.success && res.data) setItems(res.data);
          else setErrorMessage(res.error || 'Error al cargar registros.');
          setIsLoading(false);
        }
      } catch (err: unknown) {
        if (!ignore) {
          setErrorMessage(err instanceof Error ? err.message : 'Error inesperado.');
          setIsLoading(false);
        }
      }
    }
    loadData();
    return () => { ignore = true; };
  }, [search, refreshKey]);
  ```
- Run create/update/delete Server Actions inside `startTransition(async () => { ... })` (`useTransition`) and validate client forms with `<Entity>InputSchema.safeParse(formData)` before calling actions.
- **Visual & selector conventions**:
  - Keep all admin UI copy in Spanish.
  - Use the sharp admin visual register (`rounded-none`, `#0E152E` table/top headers, `#1B275E` primary buttons, `#D2A446` gold icons/badges).
  - Add kebab-case `data-testid` attributes on section containers, create buttons, search inputs, tables, rows (`<entity>-row-${id}`), edit/delete buttons, form modals, submit buttons, and delete confirmation dialogs.
  - If adding an image upload field, POST `FormData` (`file`) to `/api/upload` and store the returned `json.url`. Uploaded URLs point at `*.public.blob.vercel-storage.com`, which `next.config.ts` already allows through `images.remotePatterns` — render the URL through `<Image>` with `referrerPolicy="no-referrer"` and an `onError` fallback. A host outside the allowlist throws `Invalid src prop … hostname not configured` **only in dev** (the throw is gated on `NODE_ENV !== 'production'`); in production the optimizer answers `400` and `onError` handles it. The `data:` URL returned by the local upload fallback bypasses the optimizer entirely.
- Register the new tab in `AdminTab` and the tab bar/panel switch inside `src/modules/admin-management/presentation/AdminDashboard.tsx`.
