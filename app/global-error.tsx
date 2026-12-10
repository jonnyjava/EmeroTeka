'use client';

import React from 'react';

export const dynamic = 'force-dynamic';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es">
      <body>
        <div style={{ padding: '2rem', textAlign: 'center', fontFamily: 'sans-serif' }}>
          <h2>Algo salió mal</h2>
          <p>{error?.message || 'Error inesperado'}</p>
          {error?.digest && (
            <p style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: '#555' }}>
              digest: {error.digest}
            </p>
          )}
          <button onClick={() => reset()}>Intentar de nuevo</button>
        </div>
      </body>
    </html>
  );
}
