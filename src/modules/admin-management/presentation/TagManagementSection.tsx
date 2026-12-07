'use client';

import React, { useState, useEffect } from 'react';
import { Tag, Loader2, Search, AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { getAdminTagCountsAction } from '@/app/actions/admin';

export function TagManagementSection() {
  const [tagCounts, setTagCounts] = useState<{ tag: string; count: number }[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    async function loadTagCounts() {
      try {
        const res = await getAdminTagCountsAction();
        if (!ignore) {
          if (res.success && res.data) {
            setTagCounts(res.data);
          } else {
            setErrorMessage(res.error || 'Error al cargar etiquetas.');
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
    loadTagCounts();
    return () => {
      ignore = true;
    };
  }, []);

  const filteredTags = tagCounts.filter((item) =>
    item.tag.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div data-testid="tag-management-section" className="space-y-6">
      <div className="pb-4 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2">
          <Tag className="w-5 h-5 text-[#D2A446]" />
          <h2 className="text-xl font-serif font-bold text-[#1B275E]">
            Listado de Etiquetas (Tags) y Recuento
          </h2>
        </div>
        <p className="text-xs text-[#64748B] mt-1 font-sans">
          Listado alfabético de todas las etiquetas asociadas a los artículos junto al recuento de uso.
        </p>
      </div>

      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
        <Input
          data-testid="tag-search-input"
          type="text"
          placeholder="Buscar etiqueta..."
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
            <span className="text-xs font-mono">Cargando recuento de etiquetas...</span>
          </div>
        ) : filteredTags.length === 0 ? (
          <div className="p-12 text-center text-[#64748B]">
            <p className="text-sm font-serif font-bold text-[#1B275E]">No se encontraron etiquetas</p>
            <p className="text-xs mt-1">Las etiquetas se generan automáticamente al crear o editar artículos.</p>
          </div>
        ) : (
          <table data-testid="tags-table" className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0E152E] text-white font-mono uppercase tracking-wider text-[10px] border-b border-[#23356E]">
                <th className="py-3 px-4">Etiqueta (Tag)</th>
                <th className="py-3 px-4 text-right">Artículos Asociados</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredTags.map((item) => (
                <tr key={item.tag} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-3 px-4">
                    <span className="font-mono font-medium text-[#1B275E] text-sm">
                      #{item.tag}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono">
                    <Badge className="bg-[#1B275E]/10 text-[#1B275E] border border-[#1B275E]/20 text-xs px-2.5 py-0.5 rounded-none">
                      {item.count} {item.count === 1 ? 'artículo' : 'artículos'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
