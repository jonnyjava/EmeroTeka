'use client';

import React from 'react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#1B275E] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border-2 border-[#DCE2EE] rounded-2xl shadow-lg p-8 text-center space-y-4">
        <h2 className="text-3xl font-serif font-bold text-[#1B275E]">404</h2>
        <p className="text-sm text-slate-600">Página no encontrada</p>
        <Link
          href="/"
          className="inline-block px-6 py-3 bg-[#2A3E92] hover:bg-[#1E2D69] text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-colors shadow-xs"
        >
          Volver al Inicio
        </Link>
      </div>
    </div>
  );
}
