import { z } from 'zod';

export const ThemeInputSchema = z.object({
  name: z.string().min(1, 'El nombre del tema es obligatorio.'),
  icon: z.string().min(1, 'El icono es obligatorio.'),
});

export type ThemeInput = z.infer<typeof ThemeInputSchema>;

export interface ThemeAdminDTO {
  id: number;
  name: string;
  icon: string;
  createdAt: string | null;
  magazinesCount?: number;
}
