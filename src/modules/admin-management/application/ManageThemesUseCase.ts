import {
  ThemeAdminDTO,
  ThemeInputSchema,
} from '../domain/ThemeAdminEntity';
import { IAdminManagementRepository } from '../infrastructure/IAdminManagementRepository';

export class ManageThemesUseCase {
  constructor(private readonly repository: IAdminManagementRepository) {}

  async list(search?: string): Promise<ThemeAdminDTO[]> {
    if (!this.repository.listThemes) return [];
    return await this.repository.listThemes(search);
  }

  async getById(id: number): Promise<ThemeAdminDTO | null> {
    if (!this.repository.getThemeById) return null;
    return await this.repository.getThemeById(id);
  }

  async create(input: unknown): Promise<ThemeAdminDTO> {
    const validated = ThemeInputSchema.parse(input);
    if (!this.repository.createTheme) throw new Error('Not implemented');
    return await this.repository.createTheme(validated);
  }

  async update(id: number, input: unknown): Promise<ThemeAdminDTO> {
    if (!id || id <= 0) {
      throw new Error('ID de tema inválido.');
    }
    const validated = ThemeInputSchema.parse(input);
    if (!this.repository.updateTheme) throw new Error('Not implemented');
    return await this.repository.updateTheme(id, validated);
  }

  async delete(id: number): Promise<boolean> {
    if (!id || id <= 0) {
      throw new Error('ID de tema inválido.');
    }
    if (!this.repository.deleteTheme) throw new Error('Not implemented');
    return await this.repository.deleteTheme(id);
  }
}
