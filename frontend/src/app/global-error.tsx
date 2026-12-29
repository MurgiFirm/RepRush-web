'use client';
/**
 * The last resort: the root layout itself threw.
 *
 * Load-bearing: it imports only React and styles itself inline, because the
 * layout, the stylesheet and the kit may be the thing that broke. The picture
 * is in the precache (next.config.js).
 */
import { useEffect, type CSSProperties } from 'react';

const BUTTON: CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  width: '100%', height: 56, border: 0, borderRadius: 16,
  background: '#FF3B5C', color: '#17151C',
  font: 'inherit', fontWeight: 900, cursor: 'pointer',
};

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error('[reprush] root error', error.digest ?? '', error);
  }, [error]);

  return (
    <html lang="en" data-skin="ink">
      <body style={{ margin: 0, background: '#17151C', color: '#F7F3EA', fontFamily: 'system-ui, sans-serif' }}>
        <main
          style={{
            boxSizing: 'border-box', minHeight: '100dvh', maxWidth: 480, margin: '0 auto',
            padding: 20, display: 'flex', flexDirection: 'column', textAlign: 'center', gap: 16,
          }}
        >
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/rep/face-shock.webp" alt="" style={{ height: 220, maxWidth: '100%', objectFit: 'contain' }} />
            <h1 style={{ margin: 0, fontSize: 32, fontWeight: 900 }}>That wasn’t me.</h1>
            <p style={{ margin: 0, opacity: 0.75 }}>Something broke on our side. Your sets are safe.</p>
          </div>
          <button type="button" style={BUTTON} onClick={() => window.location.reload()}>Try again</button>
          <a href="/home" style={{ color: '#F7F3EA', padding: 12 }}>Take me home</a>
        </main>
      </body>
    </html>
  );
}
