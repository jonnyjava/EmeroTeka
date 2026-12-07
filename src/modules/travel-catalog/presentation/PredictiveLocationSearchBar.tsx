'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Compass,
  X,
  RotateCcw,
  BookOpen,
  Calendar,
  Sparkles,
  ArrowRight,
  MapPin,
  Tag,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MagazineSummary } from '../domain/IArticleRepository';

export interface PredictiveLocationSearchBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  selectedMagazineId?: number;
  onMagazineChange: (magazineId?: number) => void;
  selectedYear?: number;
  onYearChange: (year?: number) => void;
  selectedTag?: string;
  onTagChange?: (tag: string) => void;
  magazines: MagazineSummary[];
  popularDestinations?: string[];
  allTags?: string[];
  totalResults: number;
  isLoading: boolean;
  onReset: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export const PredictiveLocationSearchBar: React.FC<PredictiveLocationSearchBarProps> = ({
  query,
  onQueryChange,
  selectedMagazineId,
  onMagazineChange,
  selectedYear,
  onYearChange,
  selectedTag,
  onTagChange,
  magazines,
  popularDestinations,
  allTags = [],
  totalResults,
  isLoading,
  onReset,
  inputRef,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const localInputRef = useRef<HTMLInputElement>(null);
  const activeInputRef = inputRef || localInputRef;

  const [isTagFocused, setIsTagFocused] = useState(false);
  const tagDropdownRef = useRef<HTMLDivElement>(null);

  const destinationsList = popularDestinations || [];

  const suggestions = destinationsList.filter((destination) =>
    destination.toLowerCase().includes(query.trim().toLowerCase())
  );

  const showDropdown = isFocused && query.trim().length > 0 && suggestions.length > 0;

  const tagInput = selectedTag || '';
  const tagSuggestions = allTags.filter((t) =>
    t.toLowerCase().includes(tagInput.trim().toLowerCase())
  );
  const showTagDropdown = isTagFocused && tagSuggestions.length > 0;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter') {
      if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
        e.preventDefault();
        onQueryChange(suggestions[selectedIndex]);
        setIsFocused(false);
      }
    } else if (e.key === 'Escape') {
      setIsFocused(false);
    }
  };

  const handleSelectDestination = (destination: string) => {
    onQueryChange(destination);
    setIsFocused(false);
    if (activeInputRef.current) {
      activeInputRef.current.focus();
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        activeInputRef.current &&
        !activeInputRef.current.contains(event.target as Node)
      ) {
        setIsFocused(false);
      }
      if (
        tagDropdownRef.current &&
        !tagDropdownRef.current.contains(event.target as Node)
      ) {
        setIsTagFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [activeInputRef]);

  const hasActiveFilters = Boolean(query || selectedMagazineId || selectedYear || selectedTag);

  return (
    <div
      id="buscador"
      className="relative w-full bg-white border-2 border-[#DCE2EE] rounded-2xl shadow-sm p-6 sm:p-8 transition-all duration-300 overflow-hidden"
    >
      <div className="absolute top-0 left-0 right-0 h-2 bg-[#2A3E92] flex">
        <div className="w-20 bg-[#FFC72C]" />
        <div className="w-12 bg-[#0098B8]" />
        <div className="flex-1 bg-[#2A3E92]" />
      </div>

      <div className="mb-6 pb-5 border-b-2 border-[#DCE2EE] pt-2">
        <div className="flex items-center gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-mono tracking-wider uppercase text-[#2A3E92] font-bold bg-[#EEF2FF] px-2.5 py-1 rounded-md border border-[#CCD5EE]">
            <Compass className="w-3.5 h-3.5 text-[#2A3E92]" />
            Guía de Búsqueda · Lonely Planet Index
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#1B275E] tracking-tight">
          Localizador por argumentos
        </h2>

        <p className="text-sm text-[#475569] mt-1.5 max-w-full leading-relaxed">
          Escribe el nombre de cualquier destino o filtra por etiqueta temática.
        </p>

        {hasActiveFilters && (
          <div className="mt-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="text-[#2A3E92] hover:text-[#1E2D69] hover:bg-[#EEF2FF] border border-[#CCD5EE] font-bold text-xs gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restablecer búsqueda</span>
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-4">
        {/* Predictive Search Input */}
        <div className="relative">
          <div className="relative flex items-center">
            <div className="absolute left-4.5 pointer-events-none text-[#2A3E92]">
              <Search className="w-5 h-5 text-[#2A3E92]" />
            </div>

            <input
              ref={activeInputRef}
              type="text"
              value={query}
              onChange={(e) => {
                onQueryChange(e.target.value);
                setSelectedIndex(-1);
              }}
              onFocus={() => setIsFocused(true)}
              onKeyDown={handleKeyDown}
              placeholder="Buscar destino, ciudad o país..."
              className="w-full pl-13 pr-32 py-4 bg-[#F8FAFC] hover:bg-white focus:bg-white border-2 border-[#CCD5EE] focus:border-[#2A3E92] rounded-xl text-base text-[#1B275E] placeholder:text-slate-400 font-medium transition-all shadow-xs focus:outline-hidden focus:ring-4 focus:ring-[#2A3E92]/15"
            />

            <div className="absolute right-3.5 flex items-center gap-1.5">
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    onQueryChange('');
                    if (activeInputRef.current) activeInputRef.current.focus();
                  }}
                  className="p-1 rounded-full text-slate-400 hover:text-[#2A3E92] hover:bg-[#EEF2FF] transition-colors"
                  aria-label="Limpiar campo"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              <Badge className="hidden sm:inline-flex text-[11px] font-mono py-0.5 px-2 bg-[#EEF2FF] text-[#2A3E92] border border-[#CCD5EE] font-bold rounded-md">
                {isLoading
                  ? 'Consultando...'
                  : `${totalResults} ${totalResults === 1 ? 'artículo' : 'artículos'}`}
              </Badge>
            </div>
          </div>

          {showDropdown && (
            <div
              ref={dropdownRef}
              className="absolute left-0 right-0 top-full mt-2 z-50 bg-white border-2 border-[#DCE2EE] rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150"
            >
              <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#DCE2EE] flex items-center justify-between text-xs text-[#2A3E92] font-mono">
                <span className="flex items-center gap-1.5 font-bold">
                  <Sparkles className="w-3.5 h-3.5 text-[#FFC72C]" />
                  Destinos coincidentes
                </span>
              </div>

              <div className="max-h-60 overflow-y-auto divide-y divide-[#EEF2FF]">
                {suggestions.map((destination, idx) => {
                  const isHighlighted = idx === selectedIndex;
                  return (
                    <button
                      key={destination}
                      type="button"
                      onClick={() => handleSelectDestination(destination)}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between transition-colors ${
                        isHighlighted
                          ? 'bg-[#2A3E92] text-white'
                          : 'hover:bg-[#EEF2FF] text-[#1B275E]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <MapPin className="w-4 h-4" />
                        <span className="font-semibold text-sm">{destination}</span>
                      </div>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Filter Controls Row (Magazine, Year, and Tag Autocomplete Input - Item 10) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
          {/* Magazine Filter */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="filter-magazine"
              className="text-xs font-bold text-[#1B275E] flex items-center gap-1.5 font-mono uppercase tracking-wider"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#2A3E92]" />
              Revista Publicada
            </label>
            <select
              id="filter-magazine"
              value={selectedMagazineId || ''}
              onChange={(e) =>
                onMagazineChange(e.target.value ? Number(e.target.value) : undefined)
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border-2 border-[#DCE2EE] focus:border-[#2A3E92] rounded-lg text-[#1B275E] font-medium focus:outline-hidden transition-all shadow-2xs cursor-pointer"
            >
              <option value="">Todas las Revistas ({magazines.length})</option>
              {magazines.map((mag) => (
                <option key={mag.id} value={mag.id}>
                  {mag.name} ({mag.articlesCount} artículos)
                </option>
              ))}
            </select>
          </div>

          {/* Year Filter */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="filter-year"
              className="text-xs font-bold text-[#1B275E] flex items-center gap-1.5 font-mono uppercase tracking-wider"
            >
              <Calendar className="w-3.5 h-3.5 text-[#2A3E92]" />
              Año de Edición
            </label>
            <select
              id="filter-year"
              value={selectedYear || ''}
              onChange={(e) =>
                onYearChange(e.target.value ? Number(e.target.value) : undefined)
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border-2 border-[#DCE2EE] focus:border-[#2A3E92] rounded-lg text-[#1B275E] font-medium focus:outline-hidden transition-all shadow-2xs cursor-pointer"
            >
              <option value="">Cualquier Época</option>
              {[2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015, 2014, 2011, 2008, 2006, 2005, 2003, 1999, 1997, 1994].map(
                (yr) => (
                  <option key={yr} value={yr}>
                    Año {yr}
                  </option>
                )
              )}
            </select>
          </div>

          {/* Tag Filter Input with Autocomplete (Item 10) */}
          <div className="flex flex-col gap-1.5 relative">
            <label
              htmlFor="filter-tag"
              className="text-xs font-bold text-[#1B275E] flex items-center gap-1.5 font-mono uppercase tracking-wider"
            >
              <Tag className="w-3.5 h-3.5 text-[#2A3E92]" />
              Filtrar por Etiqueta (Tag)
            </label>
            <div className="relative">
              <input
                id="filter-tag"
                type="text"
                value={selectedTag || ''}
                onChange={(e) => {
                  onTagChange?.(e.target.value);
                  setIsTagFocused(true);
                }}
                onFocus={() => setIsTagFocused(true)}
                placeholder="Escribe o autocompleta tag..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border-2 border-[#DCE2EE] focus:border-[#2A3E92] rounded-lg text-[#1B275E] font-medium focus:outline-hidden transition-all shadow-2xs"
              />
              {selectedTag && (
                <button
                  type="button"
                  onClick={() => onTagChange?.('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {showTagDropdown && (
              <div
                ref={tagDropdownRef}
                className="absolute left-0 right-0 top-full mt-1 z-50 bg-white border-2 border-[#DCE2EE] rounded-xl shadow-2xl max-h-48 overflow-y-auto"
              >
                <div className="p-2 bg-[#F8FAFC] border-b text-[10px] font-mono text-[#2A3E92] font-bold">
                  Etiquetas coincidentes:
                </div>
                {tagSuggestions.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      onTagChange?.(t);
                      setIsTagFocused(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-mono text-[#1B275E] hover:bg-[#EEF2FF] flex items-center justify-between"
                  >
                    <span>#{t}</span>
                    <Sparkles className="w-3 h-3 text-[#D2A446]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Destination Chips */}
        <div className="pt-3.5 border-t-2 border-[#DCE2EE] flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono uppercase tracking-wider text-[#2A3E92] font-bold flex items-center gap-1.5 mr-1 shrink-0">
            <MapPin className="w-3.5 h-3.5 text-[#FFC72C]" />
            Destinos clave:
          </span>

          {destinationsList.slice(0, 10).map((destination) => {
            const isSelected = query.toLowerCase() === destination.toLowerCase();
            return (
              <button
                key={destination}
                type="button"
                onClick={() => handleSelectDestination(destination)}
                className={`text-xs px-3.5 py-1.5 rounded-md transition-all duration-150 whitespace-nowrap cursor-pointer font-medium ${
                  isSelected
                    ? 'bg-[#2A3E92] text-white shadow-sm ring-2 ring-[#2A3E92]/30 font-bold'
                    : 'bg-[#F8FAFC] hover:bg-[#EEF2FF] text-[#1B275E] border border-[#CCD5EE] hover:border-[#2A3E92] hover:text-[#2A3E92]'
                }`}
              >
                {destination}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
