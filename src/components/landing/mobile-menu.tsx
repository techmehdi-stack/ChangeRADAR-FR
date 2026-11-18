"use client";

import Link from "next/link";
import { useRef } from "react";

type Item = { href: string; label: string };

/**
 * Menu de l'accueil sous 1024 px (18/11/2026) : la barre de navigation est masquée sur téléphone et tablette.
 * Élément <details> natif (fonctionne sans script) ; un clic sur un lien referme le menu.
 */
export function MobileMenu({ anchors, pages }: { anchors: Item[]; pages: Item[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute("open");
  const cls = "block rounded-lg px-3 py-2 text-sm text-white/85 hover:bg-white/10 hover:text-white";
  return (
    <details ref={ref} className="group relative lg:hidden">
      <summary
        aria-label="Ouvrir le menu"
        className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-lg border border-white/25 text-white hover:bg-white/10 [&::-webkit-details-marker]:hidden"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path className="group-open:hidden" d="M4 7h16M4 12h16M4 17h16" />
          <path className="hidden group-open:block" d="M6 6l12 12M18 6L6 18" />
        </svg>
      </summary>
      <nav aria-label="Menu" className="absolute right-0 top-11 z-40 w-64 rounded-xl border border-white/10 bg-navy-900 p-2 shadow-xl">
        {anchors.map((i) => <a key={i.href} href={i.href} onClick={close} className={cls}>{i.label}</a>)}
        <div className="my-1 border-t border-white/10" />
        {pages.map((i) => <Link key={i.href} href={i.href} onClick={close} className={cls}>{i.label}</Link>)}
      </nav>
    </details>
  );
}
