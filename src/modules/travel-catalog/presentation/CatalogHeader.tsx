'use client';

import React from 'react';
import Link from 'next/link';
import { Compass, Search, BookOpen } from 'lucide-react';

interface CatalogHeaderProps {
  onSearchFocus: () => void;
  totalArticles: number;
}

export const CatalogHeader: React.FC<CatalogHeaderProps> = ({
  onSearchFocus,
  totalArticles,
}) => {
  const scrollToRevistas = (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById('revistas');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b-2 border-[#DCE2EE] shadow-2xs">
      {/* Lonely Planet Spine Brand Stripe (St Tropaz #2A3E92 & Sunflower Gold #FFC72C) */}
      <div className="h-1.5 w-full bg-[#2A3E92] flex">
        <div className="w-24 bg-[#FFC72C]" />
        <div className="w-16 bg-[#0098B8]" />
        <div className="flex-1 bg-[#2A3E92]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
        {/* Zone 1: Identity & Editorial Badge */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="group flex items-center gap-3 text-[#1B275E] tracking-tight transition-opacity hover:opacity-95"
          >
            {/* Lonely Planet Guidebook Spine Box Tag */}
            <div className="flex items-center gap-2 bg-[#2A3E92] text-white px-3.5 py-1.5 rounded-lg shadow-sm border border-[#1B275E]/40">
              <Compass className="w-4 h-4 text-[#FFC72C]" />
              <span className="font-display text-lg sm:text-xl font-bold tracking-widest text-white uppercase">
                Emero.tk
              </span>
            </div>
            <span className="hidden sm:inline font-serif text-sm font-semibold text-[#475569] tracking-wide">
              Viaggi
            </span>
          </Link>
        </div>

        {/* Zone 2: Navigation Links & Counter */}
        <div className="flex items-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={onSearchFocus}
            className="hidden md:flex items-center gap-1.5 text-xs font-mono font-bold text-[#1B275E] hover:text-[#2A3E92] transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-[#0098B8]" />
            <span>Explorar Destinos</span>
          </button>

          <a
            href="#revistas"
            onClick={scrollToRevistas}
            className="hidden lg:flex items-center gap-1.5 text-xs font-mono font-bold text-[#1B275E] hover:text-[#2A3E92] transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#FFC72C]" />
            <span>Hemeroteca de Revistas</span>
          </a>

          {/* Article Total Badge */}
          <div className="flex items-center gap-2 bg-[#F8F9FC] border border-[#CCD5EE] px-3 py-1 rounded-lg text-xs font-mono text-[#1B275E]">
            <span className="w-2 h-2 rounded-full bg-[#0098B8] animate-pulse" />
            <span className="font-bold">{totalArticles}</span>
          </div>

          {/* Primary Action Button */}
          <button
            type="button"
            onClick={onSearchFocus}
            className="bg-[#2A3E92] hover:bg-[#1E2D69] text-white text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-[#FFC72C]" />
            <span>Explorar Archivo</span>
          </button>
        </div>
      </div>
    </header>
  );
};
