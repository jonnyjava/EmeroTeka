'use client';

import React, { useState, useEffect, useTransition, useRef } from 'react';
import { CatalogHeader } from './CatalogHeader.tsx';
import { PredictiveLocationSearchBar } from './PredictiveLocationSearchBar.tsx';
import { ResponsiveArticleGrid } from './ResponsiveArticleGrid.tsx';
import { MagazineShowcase } from './MagazineShowcase.tsx';
import { ArticleDetailModal } from './ArticleDetailModal.tsx';
import { ArticleDTO } from '../domain/Article.ts';
import { MagazineSummary } from '../domain/IArticleRepository.ts';
import { searchArticlesAction } from '@/app/actions/search.ts';
import { Compass } from 'lucide-react';

interface TravelCatalogAppProps {
  initialMagazines: MagazineSummary[];
  initialArticles: ArticleDTO[];
  initialDestinations?: string[];
  initialTags?: string[];
}

export const TravelCatalogApp: React.FC<TravelCatalogAppProps> = ({
  initialMagazines,
  initialArticles,
  initialDestinations,
  initialTags = [],
}) => {
  const [query, setQuery] = useState('');
  const [selectedMagazineId, setSelectedMagazineId] = useState<number | undefined>(undefined);
  const [selectedYear, setSelectedYear] = useState<number | undefined>(undefined);
  const [selectedTag, setSelectedTag] = useState<string | undefined>(undefined);
  const [articles, setArticles] = useState<ArticleDTO[]>(initialArticles);
  const [selectedArticle, setSelectedArticle] = useState<ArticleDTO | null>(null);
  const [isSearching, startTransition] = useTransition();

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      startTransition(async () => {
        const response = await searchArticlesAction({
          query,
          magazineId: selectedMagazineId,
          year: selectedYear,
          tag: selectedTag,
        });

        if (response.success) {
          setArticles(response.articles);
        }
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [query, selectedMagazineId, selectedYear, selectedTag]);

  const handleResetFilters = () => {
    setQuery('');
    setSelectedMagazineId(undefined);
    setSelectedYear(undefined);
    setSelectedTag(undefined);
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  };

  const handleFocusSearch = () => {
    const element = document.getElementById('buscador');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  };

  const handleTagClick = (tag: string) => {
    setSelectedTag(tag);
    handleFocusSearch();
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#1B275E] flex flex-col font-sans selection:bg-[#2A3E92] selection:text-white">
      <CatalogHeader
        onSearchFocus={handleFocusSearch}
        totalArticles={articles.length}
      />

      <section className="relative border-b-2 border-[#DCE2EE] bg-white overflow-hidden pt-12 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="hidden lg:block absolute left-0 top-0 bottom-0 w-3 bg-[#2A3E92]" />
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(#2A3E92_1px,transparent_1px)] [background-size:16px_16px]" />

        <div className="max-w-5xl mx-auto text-center space-y-4 relative z-10">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold tracking-tight text-[#1B275E] leading-[1.12]">
            Catálogo Histórico Revistas y Artículos
          </h1>

          <p className="text-base sm:text-lg text-[#475569] leading-relaxed">
            Busca todos los artículos de los argumentos que te interesan en tus revistas favoritas
          </p>
        </div>
      </section>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        <PredictiveLocationSearchBar
          query={query}
          onQueryChange={setQuery}
          selectedMagazineId={selectedMagazineId}
          onMagazineChange={setSelectedMagazineId}
          selectedYear={selectedYear}
          onYearChange={setSelectedYear}
          selectedTag={selectedTag}
          onTagChange={setSelectedTag}
          magazines={initialMagazines}
          popularDestinations={initialDestinations}
          allTags={initialTags}
          totalResults={articles.length}
          isLoading={isSearching}
          onReset={handleResetFilters}
          inputRef={searchInputRef}
        />

        <section aria-labelledby="resultados-titulo" className="space-y-6">
          <div className="flex items-center justify-between pb-3.5 border-b-2 border-[#DCE2EE]">
            <div className="flex items-center gap-2.5">
              <div className="w-1.5 h-6 bg-[#2A3E92] rounded-full hidden sm:block" />
              <h3 id="resultados-titulo" className="font-serif text-xl sm:text-2xl font-bold text-[#1B275E]">
                {query || selectedTag ? `Resultados de Búsqueda` : 'Artículos Indexados en la Colección'}
              </h3>
              <span className="font-mono text-xs text-[#2A3E92] font-bold bg-[#EEF2FF] border border-[#CCD5EE] px-2.5 py-0.5 rounded-md tabular-nums">
                {articles.length} {articles.length === 1 ? 'resultado' : 'resultados'}
              </span>
            </div>

            {(query || selectedMagazineId || selectedYear || selectedTag) && (
              <span className="text-xs text-[#475569] hidden sm:inline font-medium">
                Filtros activos:{' '}
                {[
                  query && `"${query}"`,
                  selectedMagazineId && initialMagazines.find((m) => m.id === selectedMagazineId)?.name,
                  selectedYear && `Año ${selectedYear}`,
                  selectedTag && `Tag #${selectedTag}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            )}
          </div>

          <ResponsiveArticleGrid
            articles={articles}
            onSelectArticle={setSelectedArticle}
            onClearFilters={handleResetFilters}
            onTagClick={handleTagClick}
          />
        </section>

        <MagazineShowcase
          magazines={initialMagazines}
          selectedMagazineId={selectedMagazineId}
          onSelectMagazine={(id) => {
            setSelectedMagazineId(id);
            handleFocusSearch();
          }}
        />
      </main>

      <ArticleDetailModal
        article={selectedArticle}
        onClose={() => setSelectedArticle(null)}
      />

      <footer className="bg-[#141E46] text-white border-t-4 border-[#FFC72C] py-12 px-4 sm:px-6 lg:px-8 mt-16">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#2A3E92] rounded-lg border border-white/20">
              <Compass className="w-5 h-5 text-[#FFC72C]" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-wider uppercase block text-white">
                Emero.tk
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Catálogo Histórico Bibliográfico de Revistas
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
