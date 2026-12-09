import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ThemeManagementSection } from './ThemeManagementSection';
import * as adminActions from '@/app/actions/admin';
import { ThemeAdminDTO } from '../domain/ThemeAdminEntity';

const { getIdTokenMock } = vi.hoisted(() => ({ getIdTokenMock: vi.fn() }));

vi.mock('@/src/modules/admin-auth/infrastructure/FirebaseAuthService', () => ({
  firebaseAuthService: { getIdToken: getIdTokenMock },
}));

vi.mock('@/app/actions/admin', () => ({
  getAdminThemesAction: vi.fn(),
  createAdminThemeAction: vi.fn(),
  updateAdminThemeAction: vi.fn(),
  deleteAdminThemeAction: vi.fn(),
}));

const THEME: ThemeAdminDTO = {
  id: 1,
  name: 'Exploración',
  icon: 'Compass',
  createdAt: null,
  magazinesCount: 0,
};

describe('ThemeManagementSection Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getIdTokenMock.mockResolvedValue('test-token');
    vi.mocked(adminActions.getAdminThemesAction).mockResolvedValue({
      success: true,
      data: [THEME],
    });
    vi.mocked(adminActions.createAdminThemeAction).mockResolvedValue({
      success: true,
      data: THEME,
    });
    vi.mocked(adminActions.updateAdminThemeAction).mockResolvedValue({
      success: true,
      data: THEME,
    });
    vi.mocked(adminActions.deleteAdminThemeAction).mockResolvedValue({
      success: true,
      data: true,
    });
  });

  it('creates a theme passing the ID token first', async () => {
    render(<ThemeManagementSection />);
    await screen.findByText('Exploración');

    fireEvent.click(screen.getByTestId('theme-create-btn'));
    fireEvent.change(screen.getByTestId('theme-form-name'), {
      target: { value: 'Aventura' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Crear Tema/i }));

    await waitFor(() => {
      expect(adminActions.createAdminThemeAction).toHaveBeenCalledWith('test-token', {
        name: 'Aventura',
        icon: 'Compass',
      });
    });
  });

  it('updates a theme passing the ID token first', async () => {
    render(<ThemeManagementSection />);
    await screen.findByText('Exploración');

    fireEvent.click(screen.getByTitle('Editar tema'));
    fireEvent.change(screen.getByTestId('theme-form-name'), {
      target: { value: 'Exploración & Aventura' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Guardar Cambios/i }));

    await waitFor(() => {
      expect(adminActions.updateAdminThemeAction).toHaveBeenCalledWith('test-token', 1, {
        name: 'Exploración & Aventura',
        icon: 'Compass',
      });
    });
  });

  it('deletes a theme passing the ID token first', async () => {
    render(<ThemeManagementSection />);
    await screen.findByText('Exploración');

    fireEvent.click(screen.getByTitle('Eliminar tema'));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar Eliminación/i }));

    await waitFor(() => {
      expect(adminActions.deleteAdminThemeAction).toHaveBeenCalledWith('test-token', 1);
    });
  });

  it('shows an error and skips the mutation when the session token is missing', async () => {
    getIdTokenMock.mockResolvedValueOnce(null);

    render(<ThemeManagementSection />);
    await screen.findByText('Exploración');

    fireEvent.click(screen.getByTestId('theme-create-btn'));
    fireEvent.change(screen.getByTestId('theme-form-name'), {
      target: { value: 'Aventura' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Crear Tema/i }));

    expect(await screen.findByText(/Sesión no válida/)).toBeInTheDocument();
    expect(adminActions.createAdminThemeAction).not.toHaveBeenCalled();
    // The form stays open so the admin can sign in again and retry.
    expect(screen.getByTestId('theme-form-name')).toBeInTheDocument();
  });
});
