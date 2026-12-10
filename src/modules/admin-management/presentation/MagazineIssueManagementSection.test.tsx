import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MagazineIssueManagementSection } from './MagazineIssueManagementSection';

vi.mock('@/src/modules/admin-auth/infrastructure/FirebaseAuthService', () => ({
  firebaseAuthService: {
    getIdToken: vi.fn().mockResolvedValue('test-token'),
  },
}));

vi.mock('@/app/actions/admin', () => ({
  getAdminMagazineIssuesAction: vi.fn().mockResolvedValue({
    success: true,
    data: [
      {
        id: 1,
        magazineId: 1,
        magazineName: 'National Geographic',
        issueNumber: '542',
        year: 2026,
        month: 'Octubre',
        title: 'Especial Ártico',
        coverImageUrl: '/images/mag_nat_geo_1791410371610.jpg',
        articlesCount: 4,
      },
    ],
  }),
  getAdminMagazinesAction: vi.fn().mockResolvedValue({
    success: true,
    data: [
      { id: 1, name: 'National Geographic', publisher: 'NG Society' },
    ],
  }),
}));

// Mock next/image so the rendered <img> can emit the error the real loader raises.
vi.mock('next/image', () => ({
  __esModule: true,
  // `fill` is a next/image-only prop, so drop it before spreading onto <img>.
  default: ({ src, alt, onError, className, fill: _fill, ...props }: any) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={onError}
      className={className}
      {...props}
      data-testid="issue-cover-image"
    />
  ),
}));

import * as adminActions from '@/app/actions/admin';
import { MagazineIssueAdminDTO } from '../domain/MagazineIssueAdminEntity';

describe('MagazineIssueManagementSection', () => {
  it('renders issue management section header and table items', async () => {
    render(<MagazineIssueManagementSection />);

    expect(screen.getByTestId('magazine-issue-management-section')).toBeDefined();
    expect(screen.getByTestId('magazine-issue-create-btn')).toBeDefined();

    // Wait for async load
    const issueRow = await screen.findByTestId('magazine-issue-row-1');
    expect(issueRow).toBeDefined();
    expect(screen.getByText('Nº 542')).toBeDefined();
    expect(screen.getAllByText('National Geographic').length).toBeGreaterThan(0);
  });
});

describe('MagazineIssueManagementSection cover thumbnails', () => {
  const BLOB_COVER = 'https://x7k2m9q1abc.public.blob.vercel-storage.com/covers/portada.jpg';

  const mockIssue = (overrides: Partial<MagazineIssueAdminDTO> = {}) =>
    vi.mocked(adminActions.getAdminMagazineIssuesAction).mockResolvedValue({
      success: true,
      data: [
        {
          id: 7,
          magazineId: 1,
          magazineName: 'Rutas Salvajes',
          issueNumber: '12',
          year: 2025,
          month: 5,
          title: 'Patagonia extrema',
          coverImageUrl: BLOB_COVER,
          articlesCount: 1,
          ...overrides,
        },
      ],
    });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(adminActions.getAdminMagazinesAction).mockResolvedValue({
      success: true,
      data: [{ id: 1, name: 'Rutas Salvajes', publisher: 'Norte', country: 'Chile', themeId: 1 }],
    });
  });

  it('renders an uploaded Blob cover through next/image', async () => {
    mockIssue();

    render(<MagazineIssueManagementSection />);

    const row = await waitFor(() => screen.getByTestId('magazine-issue-row-7'));
    expect(within(row).getByTestId('issue-cover-image')).toHaveAttribute('src', BLOB_COVER);
  });

  it('swaps a failed cover for the placeholder icon instead of a broken image', async () => {
    mockIssue();

    render(<MagazineIssueManagementSection />);

    const row = await waitFor(() => screen.getByTestId('magazine-issue-row-7'));
    fireEvent.error(within(row).getByTestId('issue-cover-image'));

    const fallback = await waitFor(() => within(row).getByTestId('magazine-issue-cover-fallback'));
    expect(fallback).toBeInTheDocument();
    expect(within(row).queryByTestId('issue-cover-image')).not.toBeInTheDocument();
  });

  it('still renders the placeholder directly when the issue has no cover', async () => {
    mockIssue({ coverImageUrl: null });

    render(<MagazineIssueManagementSection />);

    const row = await waitFor(() => screen.getByTestId('magazine-issue-row-7'));
    expect(within(row).queryByTestId('issue-cover-image')).not.toBeInTheDocument();
  });
});
