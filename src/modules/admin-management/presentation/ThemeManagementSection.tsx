'use client';

import React, { useState, useEffect, useTransition } from 'react';
import {
  Compass,
  Globe,
  Map,
  BookOpen,
  Sparkles,
  Mountain,
  Navigation,
  Anchor,
  Sun,
  Flame,
  Flag,
  Star,
  Plus,
  Search,
  Edit2,
  Trash2,
  Loader2,
  AlertTriangle,
  X,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  ThemeAdminDTO,
  ThemeInput,
  ThemeInputSchema,
} from '../domain/ThemeAdminEntity';
import {
  getAdminThemesAction,
  createAdminThemeAction,
  updateAdminThemeAction,
  deleteAdminThemeAction,
} from '@/app/actions/admin';
import { firebaseAuthService } from '@/src/modules/admin-auth/infrastructure/FirebaseAuthService';

const AVAILABLE_ICONS = [
  { name: 'Compass', icon: Compass },
  { name: 'Globe', icon: Globe },
  { name: 'Map', icon: Map },
  { name: 'BookOpen', icon: BookOpen },
  { name: 'Sparkles', icon: Sparkles },
  { name: 'Mountain', icon: Mountain },
  { name: 'Navigation', icon: Navigation },
  { name: 'Anchor', icon: Anchor },
  { name: 'Sun', icon: Sun },
  { name: 'Flame', icon: Flame },
  { name: 'Flag', icon: Flag },
  { name: 'Star', icon: Star },
];

export function ThemeManagementSection() {
  const [themes, setThemes] = useState<ThemeAdminDTO[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTheme, setEditingTheme] = useState<ThemeAdminDTO | null>(null);
  const [deletingTheme, setDeletingTheme] = useState<ThemeAdminDTO | null>(null);

  const [formData, setFormData] = useState<ThemeInput>({
    name: '',
    icon: 'Compass',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    async function loadThemes() {
      try {
        const res = await getAdminThemesAction(search || undefined);
        if (!ignore) {
          if (res.success && res.data) {
            setThemes(res.data);
          } else {
            setErrorMessage(res.error || 'Error al cargar temas.');
          }
          setIsLoading(false);
        }
      } catch (err: unknown) {
        if (!ignore) {
          setErrorMessage(err instanceof Error ? err.message : 'Error inesperado.');
          setIsLoading(false);
        }
      }
    }
    loadThemes();
    return () => {
      ignore = true;
    };
  }, [search, refreshKey]);

  const handleOpenCreate = () => {
    setEditingTheme(null);
    setFormData({ name: '', icon: 'Compass' });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleOpenEdit = (th: ThemeAdminDTO) => {
    setEditingTheme(th);
    setFormData({ name: th.name, icon: th.icon });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});
    setErrorMessage(null);

    const validation = ThemeInputSchema.safeParse(formData);
    if (!validation.success) {
      const errors: Record<string, string> = {};
      for (const issue of validation.error.issues) {
        if (issue.path[0]) {
          errors[String(issue.path[0])] = issue.message;
        }
      }
      setFormErrors(errors);
      return;
    }

    startTransition(async () => {
      try {
        const idToken = (await firebaseAuthService.getIdToken()) ?? '';
        if (editingTheme) {
          const res = await updateAdminThemeAction(idToken, editingTheme.id, validation.data);
          if (res.success) {
            setSuccessMessage(`Tema "${validation.data.name}" actualizado con éxito.`);
            setIsModalOpen(false);
            setRefreshKey((k) => k + 1);
          } else {
            setErrorMessage(res.error || 'Error al actualizar tema.');
          }
        } else {
          const res = await createAdminThemeAction(idToken, validation.data);
          if (res.success) {
            setSuccessMessage(`Tema "${validation.data.name}" creado con éxito.`);
            setIsModalOpen(false);
            setRefreshKey((k) => k + 1);
          } else {
            setErrorMessage(res.error || 'Error al crear tema.');
          }
        }
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Error inesperado.');
      }
    });
  };

  const handleConfirmDelete = () => {
    if (!deletingTheme) return;
    startTransition(async () => {
      try {
        const idToken = (await firebaseAuthService.getIdToken()) ?? '';
        const res = await deleteAdminThemeAction(idToken, deletingTheme.id);
        if (res.success) {
          setSuccessMessage(`Tema "${deletingTheme.name}" eliminado.`);
          setDeletingTheme(null);
          setRefreshKey((k) => k + 1);
        } else {
          setErrorMessage(res.error || 'Error al eliminar tema (asegúrate de que no esté en uso por ninguna revista).');
        }
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Error al eliminar tema.');
      }
    });
  };

  const renderIconComponent = (iconName: string) => {
    const found = AVAILABLE_ICONS.find((i) => i.name === iconName);
    const IconComp = found ? found.icon : Compass;
    return <IconComp className="w-5 h-5 text-[#D2A446]" />;
  };

  return (
    <div data-testid="theme-management-section" className="space-y-6">
      {/* Header & Create Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#D2A446]" />
            <h2 className="text-xl font-serif font-bold text-[#1B275E]">
              Gestión de Temas (Themes)
            </h2>
          </div>
          <p className="text-xs text-[#64748B] mt-1 font-sans">
            Crea y administra los temas editoriales obligatorios para clasificar las revistas.
          </p>
        </div>

        <Button
          data-testid="theme-create-btn"
          onClick={handleOpenCreate}
          className="bg-[#1B275E] hover:bg-[#2A3E92] text-white text-xs font-mono uppercase tracking-wider h-9 px-4 rounded-none flex items-center gap-2 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#D2A446]" />
          Nuevo Tema
        </Button>
      </div>

      {/* Notifications */}
      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
        <Input
          data-testid="theme-search-input"
          type="text"
          placeholder="Buscar temas por nombre..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 text-xs bg-white border-[#CBD5E1] rounded-none h-9 text-[#1B275E]"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-[#CBD5E1] shadow-xs overflow-x-auto">
        {isLoading ? (
          <div className="p-12 flex flex-col items-center justify-center text-center text-[#64748B]">
            <Loader2 className="w-6 h-6 animate-spin text-[#D2A446] mb-2" />
            <span className="text-xs font-mono">Cargando temas editoriales...</span>
          </div>
        ) : themes.length === 0 ? (
          <div className="p-12 text-center text-[#64748B]">
            <p className="text-sm font-serif font-bold text-[#1B275E]">No se encontraron temas</p>
            <p className="text-xs mt-1">Crea el primer tema pulsando &quot;Nuevo Tema&quot;.</p>
          </div>
        ) : (
          <table data-testid="themes-table" className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0E152E] text-white font-mono uppercase tracking-wider text-[10px] border-b border-[#23356E]">
                <th className="py-3 px-4">Icono & Nombre</th>
                <th className="py-3 px-4">Revistas Asociadas</th>
                <th className="py-3 px-4">Fecha Creación</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {themes.map((th) => (
                <tr key={th.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-3 px-4 flex items-center gap-3">
                    <div className="w-9 h-9 bg-[#1B275E]/5 border border-[#1B275E]/10 flex items-center justify-center shrink-0">
                      {renderIconComponent(th.icon)}
                    </div>
                    <div>
                      <span className="font-serif font-bold text-[#1B275E] text-sm block">
                        {th.name}
                      </span>
                      <span className="text-[10px] font-mono text-[#64748B]">
                        Icono: {th.icon}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#334155]">
                    <Badge className="bg-[#2A3E92]/10 text-[#2A3E92] border border-[#2A3E92]/30 text-[10px] font-mono rounded-none">
                      {th.magazinesCount || 0} revistas
                    </Badge>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#64748B]">
                    {th.createdAt ? new Date(th.createdAt).toLocaleDateString() : 'N/D'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenEdit(th)}
                        className="h-8 w-8 p-0 text-[#1B275E] hover:bg-[#E2E8F0] cursor-pointer rounded-none"
                        title="Editar tema"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeletingTheme(th)}
                        className="h-8 w-8 p-0 text-rose-600 hover:bg-rose-50 cursor-pointer rounded-none"
                        title="Eliminar tema"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Dialog: Create / Edit Theme */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#23356E] w-full max-w-lg shadow-2xl p-6 relative">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0] mb-4">
              <h3 className="font-serif font-bold text-base text-[#1B275E]">
                {editingTheme ? 'Editar Tema' : 'Nuevo Tema'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-[#64748B] hover:text-[#1B275E] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-4">
              <div>
                <label className="block text-xs font-mono uppercase text-[#334155] mb-1 font-semibold">
                  Nombre del Tema *
                </label>
                <Input
                  data-testid="theme-form-name"
                  type="text"
                  required
                  placeholder="ej. Exploración & Aventura"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="text-xs rounded-none"
                />
                {formErrors.name && (
                  <p className="text-[11px] text-rose-600 mt-1">{formErrors.name}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-[#334155] mb-2 font-semibold">
                  Selector Visual de Icono *
                </label>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {AVAILABLE_ICONS.map(({ name, icon: IconComponent }) => {
                    const isSelected = formData.icon === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setFormData({ ...formData, icon: name })}
                        className={`p-3 flex flex-col items-center justify-center gap-1.5 border transition-all cursor-pointer rounded-none ${
                          isSelected
                            ? 'bg-[#1B275E] text-white border-[#1B275E] shadow-sm'
                            : 'bg-white text-[#1B275E] border-[#CBD5E1] hover:border-[#1B275E]'
                        }`}
                      >
                        <IconComponent className={`w-5 h-5 ${isSelected ? 'text-[#D2A446]' : 'text-[#2A3E92]'}`} />
                        <span className="text-[10px] font-mono truncate w-full text-center">
                          {name}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {formErrors.icon && (
                  <p className="text-[11px] text-rose-600 mt-1">{formErrors.icon}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-[#E2E8F0]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isPending}
                  className="text-xs font-mono uppercase rounded-none h-9 px-4 cursor-pointer"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isPending}
                  className="bg-[#1B275E] hover:bg-[#2A3E92] text-white text-xs font-mono uppercase rounded-none h-9 px-4 flex items-center gap-2 cursor-pointer"
                >
                  {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingTheme ? 'Guardar Cambios' : 'Crear Tema'}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deletingTheme && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-rose-300 w-full max-w-md shadow-2xl p-6">
            <div className="flex items-start gap-3 mb-4">
              <div className="w-9 h-9 bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-base text-[#1B275E]">Eliminar Tema</h3>
                <p className="text-xs text-[#64748B] mt-1">
                  ¿Estás seguro de que deseas eliminar el tema{' '}
                  <span className="font-semibold text-[#1B275E]">&quot;{deletingTheme.name}&quot;</span>?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeletingTheme(null)}
                disabled={isPending}
                className="text-xs font-mono uppercase rounded-none h-8 px-3 cursor-pointer"
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleConfirmDelete}
                disabled={isPending}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-mono uppercase rounded-none h-8 px-3 flex items-center gap-1.5 cursor-pointer"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirmar Eliminación</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
