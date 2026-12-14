import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TagManagementSection } from './TagManagementSection';
import * as adminActions from '@/app/actions/admin';

vi.mock('@/app/actions/admin', () => ({
  getAdminTagCountsAction: vi.fn(),
}));

// The server returns tags sorted alphabetically; the section renders them in that sequence.
const TAG_COUNTS = [
  { tag: 'ciudad', count: 3 },
  { tag: 'montaña', count: 1 },
  { tag: 'playa', count: 11 },
];

describe('TagManagementSection Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(adminActions.getAdminTagCountsAction).mockResolvedValue({
      success: true,
      data: TAG_COUNTS,
    });
  });

  it('shows the tags in sequence as badges with the counter in parentheses and no #', async () => {
    const { container } = render(<TagManagementSection />);

    const badges = await Promise.all(
      TAG_COUNTS.map(({ tag, count }) => screen.findByText(`${tag} (${count})`)),
    );

    // Sequence is preserved in document order.
    for (let i = 0; i < badges.length - 1; i++) {
      expect(
        badges[i].compareDocumentPosition(badges[i + 1]) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }

    expect(screen.getByTestId('tags-list')).toBeInTheDocument();
    expect(screen.queryByText(/#ciudad/)).not.toBeInTheDocument();
    expect(screen.queryByText(/#playa/)).not.toBeInTheDocument();
    expect(screen.getByTestId('tags-list')).not.toHaveTextContent('artículos');
    expect(container.querySelector('table')).not.toBeInTheDocument();
  });

  it('filters the tag badges by the search input', async () => {
    render(<TagManagementSection />);
    await screen.findByText('playa (11)');

    fireEvent.change(screen.getByTestId('tag-search-input'), {
      target: { value: 'pla' },
    });

    expect(screen.getByText('playa (11)')).toBeInTheDocument();
    expect(screen.queryByText('ciudad (3)')).not.toBeInTheDocument();
    expect(screen.queryByText('montaña (1)')).not.toBeInTheDocument();
  });

  it('shows the empty state when no tags match', async () => {
    render(<TagManagementSection />);
    await screen.findByText('playa (11)');

    fireEvent.change(screen.getByTestId('tag-search-input'), {
      target: { value: 'zzz' },
    });

    expect(screen.getByText('No se encontraron etiquetas')).toBeInTheDocument();
    expect(screen.queryByTestId('tags-list')).not.toBeInTheDocument();
  });
});
