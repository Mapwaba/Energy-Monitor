'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ADMIN_ROUTES, resolveStitchNavElement, type AdminRouteKey } from '@/lib/routes';

interface StitchScreenProps {
  routeKey: AdminRouteKey;
}

const LOCALE_STORAGE_KEY = 'enegry_admin_locale';
const SIDEBAR_COLLAPSED_KEY = 'enegry_admin_sidebar_collapsed';

const RESPONSIVE_SHELL_CSS = `
  html, body {
    width: 100%;
    min-height: 100dvh;
    margin: 0;
    padding: 0;
    overflow-x: hidden;
  }

  /* Full-viewport application shell: remove fixed 1280px max-width & 1024px min-height */
  body > div[data-stitch-vh] {
    width: 100% !important;
    min-height: 100dvh !important;
  }
  body > div[data-stitch-vh] > aside[data-stitch-vh] {
    min-height: auto !important;
  }
  body > div[data-stitch-vh] > main {
    max-width: none !important;
    width: 100% !important;
    min-width: 0 !important;
    flex: 1 1 0% !important;
    animation: emContentFadeIn 180ms ease-out both;
  }

  @keyframes emContentFadeIn {
    from { opacity: 0; transform: translateY(3px); }
    to { opacity: 1; transform: translateY(0); }
  }

  aside nav a, button, select {
    transition: background-color 150ms ease, color 150ms ease, border-color 150ms ease, opacity 150ms ease;
  }

  @media (prefers-reduced-motion: reduce) {
    body > div[data-stitch-vh] > main,
    body > div[data-stitch-vh] > aside[data-stitch-vh],
    aside nav a, button, select {
      animation: none !important;
      transition: none !important;
    }
  }

  /* Prevent grid/flex children from causing horizontal overflow */
  main, section, article, aside {
    min-width: 0;
  }

  /* Desktop collapsible sidebar (>= 1024px) */
  @media (min-width: 1024px) {
    body > div[data-stitch-vh] > aside[data-stitch-vh] {
      min-height: 100dvh !important;
      width: 240px !important;
      transition: width 160ms ease-out;
    }
    body.em-sidebar-collapsed > div[data-stitch-vh] > aside[data-stitch-vh] {
      width: 76px !important;
      padding-left: 12px !important;
      padding-right: 12px !important;
    }
    body.em-sidebar-collapsed aside .em-brand-text,
    body.em-sidebar-collapsed aside nav a span[data-i18n],
    body.em-sidebar-collapsed aside .em-user-footer {
      display: none !important;
    }
    body.em-sidebar-collapsed aside nav a {
      justify-content: center !important;
      padding-left: 8px !important;
      padding-right: 8px !important;
    }
    .em-mobile-menu-btn,
    .em-drawer-backdrop,
    .em-drawer-close-btn {
      display: none !important;
    }
  }

  /* Tablet & Mobile navigation drawer (< 1024px) */
  @media (max-width: 1023px) {
    .em-desktop-collapse-btn {
      display: none !important;
    }
    body > div[data-stitch-vh] > aside[data-stitch-vh] {
      position: sticky;
      top: 0;
      z-index: 40;
      padding: 12px 16px !important;
    }
    body.em-drawer-open > div[data-stitch-vh] > aside[data-stitch-vh] {
      z-index: 60;
    }
    body > div[data-stitch-vh] > aside[data-stitch-vh] nav {
      display: none !important;
    }
    body.em-drawer-open > div[data-stitch-vh] > aside[data-stitch-vh] nav {
      display: flex !important;
      flex-direction: column !important;
      position: fixed;
      top: 0;
      left: 0;
      bottom: 0;
      width: 272px;
      max-width: 82vw;
      background: #00142F;
      padding: 64px 16px 24px 16px;
      z-index: 60;
      overflow-y: auto;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35);
    }
    .em-drawer-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(0, 20, 47, 0.45);
      z-index: 50;
    }
    body.em-drawer-open .em-drawer-backdrop {
      display: block;
    }
    .em-drawer-close-btn {
      display: none;
      position: fixed;
      top: 14px;
      left: 224px;
      z-index: 65;
      width: 36px;
      height: 36px;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
      background: #0F294A;
      color: #FFFFFF;
      border: 0;
      cursor: pointer;
    }
    body.em-drawer-open .em-drawer-close-btn {
      display: inline-flex;
    }
  }
`;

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

    // 1. Inject full-viewport responsive shell & drawer CSS
    if (!doc.getElementById('em-responsive-shell-style')) {
      const styleEl = doc.createElement('style');
      styleEl.id = 'em-responsive-shell-style';
      styleEl.textContent = RESPONSIVE_SHELL_CSS;
      doc.head.appendChild(styleEl);
    }

    // 2. Wire desktop sidebar collapse + mobile/tablet drawer controls
    const aside = doc.querySelector<HTMLElement>('body > div[data-stitch-vh] > aside[data-stitch-vh]');
    if (aside && !doc.getElementById('em-drawer-backdrop')) {
      doc.title = doc.title.replace(/enegry\s*monitor|energy\s*monitor/gi, 'KingField-360');

      // Apply KingTech Energies logo & KingField-360 brand name in Stitch sidebar
      const brandIcon = aside.querySelector<HTMLElement>('div > div > div:first-child');
      if (brandIcon) {
        brandIcon.style.background = 'transparent';
        brandIcon.style.padding = '0';
        brandIcon.innerHTML =
          '<img src="/kingtech-logo.jpg" alt="KingTech Energies" style="width:32px;height:32px;border-radius:8px;object-fit:cover;display:block;" />';
      }

      // Tag brand text wrapper so collapsed mode hides only text, keeping hub icon visible
      const brandText = aside.querySelector<HTMLElement>('div > div > div:nth-child(2)');
      brandText?.classList.add('em-brand-text');
      if (brandText) {
        brandText.querySelectorAll<HTMLElement>('*').forEach((el) => {
          if (el.children.length === 0 && /enegry\s*monitor|energy\s*monitor/i.test(el.textContent ?? '')) {
            el.removeAttribute('data-i18n');
            el.textContent = (el.textContent ?? '').replace(/enegry\s*monitor|energy\s*monitor/gi, 'KingField-360');
          }
        });
      }
      const footer = aside.querySelector<HTMLElement>(':scope > div:last-child');
      if (footer && footer.querySelectorAll('span').length > 0 && !footer.querySelector('nav')) {
        footer.classList.add('em-user-footer');
      }

      const headerRow = aside.querySelector<HTMLElement>(':scope > div:first-child > div:first-child');
      if (headerRow) {
        headerRow.style.display = 'flex';
        headerRow.style.alignItems = 'center';
        headerRow.style.justifyContent = 'space-between';

        // Desktop collapse/expand button
        const collapseBtn = doc.createElement('button');
        collapseBtn.type = 'button';
        collapseBtn.className = 'em-desktop-collapse-btn';
        collapseBtn.setAttribute('aria-label', 'Toggle sidebar');
        collapseBtn.style.cssText =
          'display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:4px;background:#0F294A;color:#FFFFFF;border:0;cursor:pointer;flex-shrink:0;';
        collapseBtn.innerHTML =
          '<span class="material-symbols-outlined text-[18px]" aria-hidden="true">dock_to_left</span>';

        const isCollapsed = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
        if (isCollapsed) doc.body.classList.add('em-sidebar-collapsed');

        collapseBtn.addEventListener('click', () => {
          const next = doc.body.classList.toggle('em-sidebar-collapsed');
          window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
        });
        headerRow.appendChild(collapseBtn);

        // Mobile/tablet drawer toggle button
        const menuBtn = doc.createElement('button');
        menuBtn.type = 'button';
        menuBtn.className = 'em-mobile-menu-btn';
        menuBtn.setAttribute('aria-label', 'Open navigation menu');
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.style.cssText =
          'display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:4px;background:#0F294A;color:#FFFFFF;border:0;cursor:pointer;flex-shrink:0;';
        menuBtn.innerHTML =
          '<span class="material-symbols-outlined text-[22px]" aria-hidden="true">menu</span>';

        const backdrop = doc.createElement('div');
        backdrop.id = 'em-drawer-backdrop';
        backdrop.className = 'em-drawer-backdrop';

        const closeBtn = doc.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'em-drawer-close-btn';
        closeBtn.setAttribute('aria-label', 'Close navigation menu');
        closeBtn.innerHTML =
          '<span class="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>';

        const setDrawer = (open: boolean) => {
          doc.body.classList.toggle('em-drawer-open', open);
          menuBtn.setAttribute('aria-expanded', String(open));
        };

        menuBtn.addEventListener('click', () => setDrawer(!doc.body.classList.contains('em-drawer-open')));
        backdrop.addEventListener('click', () => setDrawer(false));
        closeBtn.addEventListener('click', () => setDrawer(false));
        doc.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') setDrawer(false);
        });

        headerRow.appendChild(menuBtn);
        doc.body.appendChild(backdrop);
        doc.body.appendChild(closeBtn);
      }
    }

    // 3. Restore persisted FR / EN preference on load & refresh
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

      const navLink = target.closest('nav a, aside a, [role="navigation"] a');
      if (!navLink) return;

      // Close mobile drawer after selecting a module
      doc.body.classList.remove('em-drawer-open');

      const { path: nextPath } = resolveStitchNavElement(navLink);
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
        height: '100dvh',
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
