---
name: nextjs-drizzle-vitest-testing
description: Testing conventions and mocking recipes for Vitest, Drizzle ORM repositories, Next.js Server Actions, and React Testing Library components in this repository.
---

# Vitest, Drizzle & Next.js Testing Patterns

Use this skill when writing or updating unit, repository, Server Action, or React component tests (`*.test.ts`, `*.test.tsx`).

## Core Setup
- Tests run via `npm run test` (`vitest run`) using `vitest.config.ts` (`environment: 'jsdom'`, `globals: true`, `@` -> `./`, `setupFiles: ['./test/setup.ts']`).
- Co-locate test files alongside the source file (`<Name>.test.ts` or `<Name>.test.tsx`).
- When adding a new folder or module that should count toward `npm run test:coverage`, ensure its glob is listed in `coverage.include` in `vitest.config.ts`.
- Typecheck separately with `npx tsc --noEmit` (there is no npm script for it).
- `test/setup.ts` already polyfills `matchMedia`, `scrollIntoView` and `worker_threads`; don't re-mock them per file.
- **Current gaps**: `ManageThemesUseCase` and `TagManagementSection` have no tests — add them when you touch those files.

### 6. Route Handler Tests (`app/api/**/route.test.ts`)
- Mark the file `// @vitest-environment node`; `test/setup.ts` skips its DOM polyfills when `window` is undefined. Under jsdom, undici's multipart parser rejects jsdom `File` objects, so `request.formData()` fails with a 500.
- Build the multipart body by hand (boundary + `Content-Disposition` / `Content-Type` parts) and set `content-type: multipart/form-data; boundary=…`; passing a `FormData` instance as `body` does not serialize reliably in that setup. Encode the parts and concatenate them as bytes (`TextEncoder` + a `concatBytes` helper), and cast the result to `BodyInit`: a text body corrupts signature bytes ≥ `0x80`, and this TS version does not accept `Uint8Array` as `BodyInit` directly.
- The upload route sniffs magic bytes, so fixtures must carry a real header for the declared type (PNG `89 50 4E 47 …`, JPEG `FF D8 FF`, `GIF89a`, `RIFF….WEBP`, `ftypavif`); `abc` labelled `image/png` is a 415 fixture, not a success one.
- Mock `@vercel/blob` and `@/src/modules/admin-auth/infrastructure/FirebaseTokenVerifier` rather than booting the real Firebase Admin SDK, and assert the sanitized object name passed to `put()`.

## Layer-Specific Testing Recipes

### 1. Domain & Zod Validation Tests (`domain/*.test.ts`)
- For rich OOP entities (`travel-catalog`), test both valid `.create(props)` / `.toDTO()` / citation helpers and every domain invariant error message.
- For Zod input schemas (`admin-management`), test `<Entity>InputSchema.safeParse(...)` for valid payloads, preprocessed optional/nullable fields, and Spanish error messages on invalid inputs.

### 2. Application Use Case Tests (`application/*.test.ts`)
- Construct a mocked repository object implementing `IAdminManagementRepository` or `IArticleRepository` with `vi.fn()` methods.
- Inject the mock repository into the use case (`new Manage*UseCase(mockRepo)`), verify repository calls with `vi.mocked(...)`, and assert Zod/ID validation failures reject without calling the repository.

### 3. Drizzle Repository Tests (`infrastructure/Postgres*.test.ts`)
- Mock the database module (`vi.mock('../../../db/index.ts', ...)` or `@/src/db/index`) with the Drizzle methods used (`select`, `selectDistinct`, etc.).
- Build chainable query mocks matching the exact Drizzle call chain (`from -> innerJoin -> where -> orderBy -> limit -> offset`), then stub `vi.mocked(db.select).mockReturnValueOnce(...)`:
  ```ts
  const mockLimit = vi.fn().mockResolvedValue([mockRow]);
  const mockWhere = vi.fn().mockReturnValue({ limit: mockLimit });
  const mockInnerJoin2 = vi.fn().mockReturnValue({ where: mockWhere });
  const mockInnerJoin1 = vi.fn().mockReturnValue({ innerJoin: mockInnerJoin2 });
  const mockFrom = vi.fn().mockReturnValue({ innerJoin: mockInnerJoin1 });

  vi.mocked(db.select).mockReturnValueOnce(
    { from: mockFrom } as unknown as ReturnType<typeof db.select>
  );
  ```
- Also test error paths by mocking `db.select` to throw and asserting the repository's wrapped domain error.

### 4. Server Action Tests (`app/actions/*.test.ts`)
- Spy on use-case prototype methods rather than hitting PostgreSQL:
  ```ts
  vi.spyOn(ManageMagazinesUseCase.prototype, 'list').mockResolvedValueOnce(mockData);
  ```
- Verify both success payloads and caught exceptions (asserting `ServerActionResponse` `{ success: false, error }` in `admin.test.ts` or safe empty fallback responses in `search.test.ts`).

### 5. React Component Tests (`presentation/*.test.tsx`)
- **Mock Server Actions** at the top of the test file:
  ```ts
  vi.mock('@/app/actions/admin', () => ({
    getAdminMagazinesAction: vi.fn(),
    // include every action imported by the component
  }));
  ```
- **Mock `next/image`** when rendering cards or cover previews:
  ```tsx
  vi.mock('next/image', () => ({
    __esModule: true,
    default: ({ src, alt, ...props }: React.ImgHTMLAttributes<HTMLImageElement>) => (
      <img src={src} alt={alt} {...props} data-testid="app-image" />
    ),
  }));
  ```
- **Debounced inputs** (such as the 250ms search debounce in `TravelCatalogApp.tsx`): wrap timer advances in `vi.useFakeTimers()` + `await act(async () => { vi.advanceTimersByTime(300); })`, and restore with `vi.useRealTimers()`.
- **Async initial `useEffect` loads**: await rendered table/rows with `await waitFor(...)` or `await screen.findByTestId(...)` before firing create/edit/delete clicks.
- **Admin sections need a Firebase token mock**: they call `requireAdminIdToken()`, so mock the service with `vi.hoisted` when a test has to change the result between cases:
  ```ts
  const { getIdTokenMock } = vi.hoisted(() => ({ getIdTokenMock: vi.fn() }));
  vi.mock('@/src/modules/admin-auth/infrastructure/FirebaseAuthService', () => ({
    firebaseAuthService: { getIdToken: getIdTokenMock },
  }));
  ```
  Assert mutations are called with the token first (`toHaveBeenCalledWith('test-token', ...)`), and cover `getIdToken` resolving `null`: the section must show `Sesión no válida…` and call no action.
- Prefer `screen.getByTestId(...)`, `screen.getByRole(...)`, and `screen.getByLabelText(...)` matching existing `data-testid` attributes.
