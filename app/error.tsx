'use client';

import React from 'react';

export const dynamic = 'force-dynamic';

export default function ErrorBoundary({
  error: _error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div style={{ padding: '2rem', textAlign: 'center', fontFamily: 'sans-serif' }}>
      <h2>Ha ocurrido un error</h2>
      <button onClick={() => reset()}>Reintentar</button>
    </div>
  );
}
