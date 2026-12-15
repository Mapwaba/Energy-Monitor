'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ADMIN_ROUTES, resolveStitchNavElement, type AdminRouteKey } from '@/lib/routes';

interface StitchScreenProps {
  routeKey: AdminRouteKey;
}

const LOCALE_STORAGE_KEY = 'enegry_admin_locale';

export function StitchScreen({ routeKey }: StitchScreenProps) {
  const router = useRouter();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [locale, setLocale] = useState<'en' | 'fr'>('en');

  const route = ADMIN_ROUTES.find((r) => r.key === routeKey) ?? ADMIN_ROUTES[0];
  const src = `/stitch/${route.sourceFolder}/code.html`;

  useEffect(() => {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'fr' || saved === 'en') {
      setLocale(saved);
    }
  }, []);

  const handleLoad = () => {
    const frame = iframeRef.current;
    const doc = frame?.contentDocument;
    if (!doc) return;

    // Restore persisted FR / EN preference on load & refresh by triggering the Stitch export's native [data-lang] button
    const savedRaw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    const activeLocale: 'en' | 'fr' = savedRaw === 'fr' ? 'fr' : 'en';
    doc.documentElement.lang = activeLocale;
    if (activeLocale === 'fr') {
      const frBtn = doc.querySelector<HTMLButtonElement>('button[data-lang="fr"]');
      frBtn?.click();
    }

    doc.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      // 1. Persist FR / EN language switcher clicks across routes and refreshes
      const langBtn = target.closest<HTMLButtonElement>('button[data-lang]');
      if (langBtn) {
        const nextLang = langBtn.getAttribute('data-lang');
        if (nextLang === 'fr' || nextLang === 'en') {
          setLocale(nextLang);
          window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLang);
          doc.documentElement.lang = nextLang;
        }
        return;
      }

      // 2. Intercept navigation rail links and route via Next.js App Router
      const navLink = target.closest('nav a, aside a, [role="navigation"] a');
      if (!navLink) return;

      const { path: nextPath, isWorkOrders } = resolveStitchNavElement(navLink);
      if (isWorkOrders) {
        // Preserve Work Orders navigation item without inventing an undocumented screen
        event.preventDefault();
        return;
      }
      if (nextPath) {
        event.preventDefault();
        if (nextPath !== route.path) {
          router.push(nextPath);
        }
      }
    });
  };

  return (
    <main
      style={{
        width: '100vw',
        height: '100vh',
        margin: 0,
        padding: 0,
        overflow: 'hidden',
        backgroundColor: '#F7F9FB',
      }}
    >
      <iframe
        ref={iframeRef}
        src={src}
        title={locale === 'fr' ? route.labelFr : route.labelEn}
        onLoad={handleLoad}
        style={{
          width: '100%',
          height: '100%',
          border: 0,
          display: 'block',
        }}
      />
    </main>
  );
}
