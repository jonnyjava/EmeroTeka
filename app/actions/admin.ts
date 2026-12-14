'use server';

import { PostgresAdminManagementRepository } from '@/src/modules/admin-management/infrastructure/PostgresAdminManagementRepository';
import { ManageMagazinesUseCase } from '@/src/modules/admin-management/application/ManageMagazinesUseCase';
import { ManageMagazineIssuesUseCase } from '@/src/modules/admin-management/application/ManageMagazineIssuesUseCase';
import { ManageArticlesUseCase } from '@/src/modules/admin-management/application/ManageArticlesUseCase';
import { ManageThemesUseCase } from '@/src/modules/admin-management/application/ManageThemesUseCase';
import { MagazineAdminDTO } from '@/src/modules/admin-management/domain/MagazineAdminEntity';
import { MagazineIssueAdminDTO } from '@/src/modules/admin-management/domain/MagazineIssueAdminEntity';
import {
  ArticleAdminDTO,
  MagazineIssueOptionDTO,
} from '@/src/modules/admin-management/domain/ArticleAdminEntity';
import { ThemeAdminDTO } from '@/src/modules/admin-management/domain/ThemeAdminEntity';

// Composition root for Admin Management Server Actions
const adminRepository = new PostgresAdminManagementRepository();
const manageMagazinesUseCase = new ManageMagazinesUseCase(adminRepository);
const manageMagazineIssuesUseCase = new ManageMagazineIssuesUseCase(adminRepository);
const manageArticlesUseCase = new ManageArticlesUseCase(adminRepository);
const manageThemesUseCase = new ManageThemesUseCase(adminRepository);

// Lazily load the Firebase Admin token verifier only when a mutation needs it.
// Read actions never need auth, so they must not trigger the
// `firebase-admin` → `jwks-rsa` → `jose` chain at module load time. (`jose` is
// pinned to 5.x CJS under `jwks-rsa` via package.json overrides — see
// src/lib/firebase-admin.test.ts — because jwks-rsa 4.x otherwise resolves
// ESM-only jose 6 and throws ERR_REQUIRE_ESM on the Vercel Lambda runtime.)
let verifyAdminTokenUseCase:
  | InstanceType<
      NonNullable<
        typeof import('@/src/modules/admin-auth/application/VerifyAdminTokenUseCase')[
          'VerifyAdminTokenUseCase'
        ]
      >
    >
  | null = null;

async function getVerifyAdminTokenUseCase() {
  if (!verifyAdminTokenUseCase) {
    const { VerifyAdminTokenUseCase } = await import(
      '@/src/modules/admin-auth/application/VerifyAdminTokenUseCase'
    );
    const { FirebaseTokenVerifier } = await import(
      '@/src/modules/admin-auth/infrastructure/FirebaseTokenVerifier'
    );
    verifyAdminTokenUseCase = new VerifyAdminTokenUseCase(new FirebaseTokenVerifier());
  }
  return verifyAdminTokenUseCase;
}

async function assertAdminSession(idToken: string): Promise<void> {
  const useCase = await getVerifyAdminTokenUseCase();
  await useCase.execute(idToken);
}

export interface ServerActionResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// ===================== THEMES ACTIONS =====================

export async function getAdminThemesAction(
  search?: string
): Promise<ServerActionResponse<ThemeAdminDTO[]>> {
  try {
    const data = await manageThemesUseCase.list(search);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al obtener temas.';
    console.error('getAdminThemesAction error:', error);
    return { success: false, error: message };
  }
}

export async function createAdminThemeAction(
  idToken: string,
  input: unknown
): Promise<ServerActionResponse<ThemeAdminDTO>> {
  try {
    await assertAdminSession(idToken);
    const data = await manageThemesUseCase.create(input);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al crear el tema.';
    console.error('createAdminThemeAction error:', error);
    return { success: false, error: message };
  }
}

export async function updateAdminThemeAction(
  idToken: string,
  id: number,
  input: unknown
): Promise<ServerActionResponse<ThemeAdminDTO>> {
  try {
    await assertAdminSession(idToken);
    const data = await manageThemesUseCase.update(id, input);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al actualizar el tema.';
    console.error('updateAdminThemeAction error:', error);
    return { success: false, error: message };
  }
}

export async function deleteAdminThemeAction(
  idToken: string,
  id: number
): Promise<ServerActionResponse<boolean>> {
  try {
    await assertAdminSession(idToken);
    const success = await manageThemesUseCase.delete(id);
    return { success: true, data: success };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al eliminar el tema.';
    console.error('deleteAdminThemeAction error:', error);
    return { success: false, error: message };
  }
}

export async function getAdminTagCountsAction(): Promise<
  ServerActionResponse<{ tag: string; count: number }[]>
> {
  try {
    const data = await adminRepository.listTagCounts();
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al obtener conteo de etiquetas.';
    console.error('getAdminTagCountsAction error:', error);
    return { success: false, error: message };
  }
}

// ===================== MAGAZINES ACTIONS =====================

export async function getAdminMagazinesAction(
  search?: string
): Promise<ServerActionResponse<MagazineAdminDTO[]>> {
  try {
    const data = await manageMagazinesUseCase.list(search);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al obtener revistas.';
    console.error('getAdminMagazinesAction error:', error);
    return { success: false, error: message };
  }
}

export async function createAdminMagazineAction(
  idToken: string,
  input: unknown
): Promise<ServerActionResponse<MagazineAdminDTO>> {
  try {
    await assertAdminSession(idToken);
    const data = await manageMagazinesUseCase.create(input);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al crear la revista.';
    console.error('createAdminMagazineAction error:', error);
    return { success: false, error: message };
  }
}

export async function updateAdminMagazineAction(
  idToken: string,
  id: number,
  input: unknown
): Promise<ServerActionResponse<MagazineAdminDTO>> {
  try {
    await assertAdminSession(idToken);
    const data = await manageMagazinesUseCase.update(id, input);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al actualizar la revista.';
    console.error('updateAdminMagazineAction error:', error);
    return { success: false, error: message };
  }
}

export async function deleteAdminMagazineAction(
  idToken: string,
  id: number
): Promise<ServerActionResponse<boolean>> {
  try {
    await assertAdminSession(idToken);
    const success = await manageMagazinesUseCase.delete(id);
    return { success: true, data: success };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al eliminar la revista.';
    console.error('deleteAdminMagazineAction error:', error);
    return { success: false, error: message };
  }
}

// ===================== MAGAZINE ISSUES ACTIONS =====================

export async function getAdminMagazineIssuesAction(filter?: {
  search?: string;
  magazineId?: number;
}): Promise<ServerActionResponse<MagazineIssueAdminDTO[]>> {
  try {
    const data = await manageMagazineIssuesUseCase.list(filter);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al obtener ediciones de revistas.';
    console.error('getAdminMagazineIssuesAction error:', error);
    return { success: false, error: message };
  }
}

export async function createAdminMagazineIssueAction(
  idToken: string,
  input: unknown
): Promise<ServerActionResponse<MagazineIssueAdminDTO>> {
  try {
    await assertAdminSession(idToken);
    const data = await manageMagazineIssuesUseCase.create(input);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al crear la edición.';
    console.error('createAdminMagazineIssueAction error:', error);
    return { success: false, error: message };
  }
}

export async function updateAdminMagazineIssueAction(
  idToken: string,
  id: number,
  input: unknown
): Promise<ServerActionResponse<MagazineIssueAdminDTO>> {
  try {
    await assertAdminSession(idToken);
    const data = await manageMagazineIssuesUseCase.update(id, input);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al actualizar la edición.';
    console.error('updateAdminMagazineIssueAction error:', error);
    return { success: false, error: message };
  }
}

export async function deleteAdminMagazineIssueAction(
  idToken: string,
  id: number
): Promise<ServerActionResponse<boolean>> {
  try {
    await assertAdminSession(idToken);
    const success = await manageMagazineIssuesUseCase.delete(id);
    return { success: true, data: success };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al eliminar la edición.';
    console.error('deleteAdminMagazineIssueAction error:', error);
    return { success: false, error: message };
  }
}

// ===================== ARTICLES ACTIONS =====================

export async function getAdminArticlesAction(filter?: {
  search?: string;
  magazineId?: number;
}): Promise<ServerActionResponse<ArticleAdminDTO[]>> {
  try {
    const data = await manageArticlesUseCase.list(filter);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al obtener artículos.';
    console.error('getAdminArticlesAction error:', error);
    return { success: false, error: message };
  }
}

export async function getAdminIssueOptionsAction(): Promise<
  ServerActionResponse<MagazineIssueOptionDTO[]>
> {
  try {
    const data = await manageArticlesUseCase.getIssueOptions();
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al obtener ediciones.';
    console.error('getAdminIssueOptionsAction error:', error);
    return { success: false, error: message };
  }
}

export async function createAdminArticleAction(
  idToken: string,
  input: unknown
): Promise<ServerActionResponse<ArticleAdminDTO>> {
  try {
    await assertAdminSession(idToken);
    const data = await manageArticlesUseCase.create(input);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al crear el artículo.';
    console.error('createAdminArticleAction error:', error);
    return { success: false, error: message };
  }
}

export async function updateAdminArticleAction(
  idToken: string,
  id: number,
  input: unknown
): Promise<ServerActionResponse<ArticleAdminDTO>> {
  try {
    await assertAdminSession(idToken);
    const data = await manageArticlesUseCase.update(id, input);
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al actualizar el artículo.';
    console.error('updateAdminArticleAction error:', error);
    return { success: false, error: message };
  }
}

export async function deleteAdminArticleAction(
  idToken: string,
  id: number
): Promise<ServerActionResponse<boolean>> {
  try {
    await assertAdminSession(idToken);
    const success = await manageArticlesUseCase.delete(id);
    return { success: true, data: success };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al eliminar el artículo.';
    console.error('deleteAdminArticleAction error:', error);
    return { success: false, error: message };
  }
}

export async function getAdminTagsAction(): Promise<ServerActionResponse<string[]>> {
  try {
    const data = await manageArticlesUseCase.getTags();
    return { success: true, data };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al obtener etiquetas.';
    console.error('getAdminTagsAction error:', error);
    return { success: false, error: message };
  }
}
