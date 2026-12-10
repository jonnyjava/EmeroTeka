'use client';

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Route-level boundary for /admin.
 *
 * Without it, a render error anywhere in the dashboard (a bad cover URL, a
 * failed section) bubbles to `app/global-error.tsx`, which replaces the whole
 * document and makes every tab look broken. This keeps the failure inside the
 * admin route, in the admin visual register, and surfaces `digest` so a
 * minified/omitted server-side message stays traceable in the server logs.
 */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      data-testid="admin-error-boundary"
      className="min-h-screen bg-[#F7F9FC] text-[#1B275E] flex items-center justify-center p-6 font-sans"
    >
      <div className="w-full max-w-lg bg-white border border-[#DCE2EE] shadow-sm">
        <div className="bg-[#0E152E] text-white px-6 py-4 flex items-center gap-3 border-b border-[#23356E]">
          <AlertTriangle className="w-5 h-5 text-[#D2A446]" />
          <h1 className="font-serif font-bold text-base tracking-tight">
            El panel encontró un error
          </h1>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-[#334155]">
            Una sección falló al renderizar. Pulsa «Reintentar» para volver a montar el
            panel; si el error persiste, revisa los datos de esa sección.
          </p>

          <p
            data-testid="admin-error-message"
            className="text-xs font-mono text-[#475569] break-words bg-[#F1F5F9] border border-[#CBD5E1] p-3"
          >
            {error.message || 'Error inesperado'}
          </p>

          {error.digest && (
            <p className="text-[11px] font-mono text-[#64748B]">
              digest:{' '}
              <span data-testid="admin-error-digest" className="text-[#1B275E]">
                {error.digest}
              </span>
            </p>
          )}

          <Button
            data-testid="admin-error-reset-btn"
            type="button"
            onClick={reset}
            className="bg-[#1B275E] hover:bg-[#2A3E92] text-white font-mono uppercase tracking-wider text-xs h-9 px-4 rounded-none cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#D2A446]" />
            <span>Reintentar</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
