'use client';

import React from 'react';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ArticleDTO } from '../domain/Article';
import { ArticleCard } from './ArticleCard';

export interface ResponsiveArticleGridProps {
  articles: ArticleDTO[];
  onSelectArticle: (article: ArticleDTO) => void;
  onClearFilters?: () => void;
  onTagClick?: (tag: string) => void;
}

export const ResponsiveArticleGrid: React.FC<ResponsiveArticleGridProps> = ({
  articles,
  onSelectArticle,
  onClearFilters,
  onTagClick,
}) => {
  return (
    <div className="w-full space-y-6">
      {articles.length === 0 ? (
        <div className="py-20 px-6 text-center bg-white border-2 border-dashed border-[#CCD5EE] rounded-2xl max-w-xl mx-auto space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-[#EEF2FF] text-[#2A3E92] flex items-center justify-center mx-auto shadow-inner border border-[#CCD5EE]">
            <Compass className="w-7 h-7 text-[#2A3E92]" />
          </div>

          <h3 className="font-serif text-2xl font-bold text-[#1B275E]">
            No hay artículos indexados para esta búsqueda
          </h3>

          <p className="text-sm text-[#475569] leading-relaxed">
            No se han encontrado registros con esos criterios en la base de datos de revistas.
          </p>

          {onClearFilters && (
            <Button
              variant="default"
              size="sm"
              onClick={onClearFilters}
              className="mt-2 bg-[#2A3E92] hover:bg-[#1E2D69] text-white font-bold cursor-pointer rounded-none"
            >
              Restablecer filtros
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {articles.map((article) => (
            <ArticleCard
              key={article.id}
              article={article}
              onSelect={onSelectArticle}
              onTagClick={onTagClick}
            />
          ))}
        </div>
      )}
    </div>
  );
};
