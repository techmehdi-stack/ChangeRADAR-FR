"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export type NavItem = { href: string; label: string; badge?: number; icon?: ReactNode; tabs?: { href: string; label: string }[] };
export type NavSection = { title: string; items: NavItem[] };

const matches = (path: string, href: string) => path === href || path.startsWith(href + "/");

/** Longueur de la correspondance la plus précise entre la page et une entrée ou l'un de ses onglets (-1 si aucune). */
function matchLength(path: string, item: NavItem) {
  return Math.max(-1, ...[item.href, ...(item.tabs ?? []).map((t) => t.href)].filter((h) => matches(path, h)).map((h) => h.length));
}

/** Espace actif : celui dont l'entrée ou un onglet correspond le plus précisément (« /fournisseurs/veille » → Fournisseurs). */
export function activeItem(path: string, sections: NavSection[]): NavItem | undefined {
  let best: NavItem | undefined;
  let len = -1;
  for (const item of sections.flatMap((s) => s.items)) {
    const l = matchLength(path, item);
    if (l > len) [best, len] = [item, l];
  }
  return best;
}

/** Onglet actif d'un espace : le plus précis qui correspond. */
export function activeTab(path: string, tabs: { href: string }[]) {
  return tabs.map((t) => t.href).filter((h) => matches(path, h)).sort((a, b) => b.length - a.length)[0];
}

/** Navigation latérale sombre (grand écran) : un lien par espace. */
export function SideNav({ sections }: { sections: NavSection[] }) {
  const path = usePathname();
  const current = activeItem(path, sections);
  return (
    <nav aria-label="Navigation principale" className="space-y-6">
      {sections.map((s) => (
        <div key={s.title}>
          <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">{s.title}</p>
          <ul className="space-y-0.5">
            {s.items.map((l) => {
              const active = l === current;
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${active ? "bg-brand-600 font-medium text-white shadow-sm shadow-brand-900/40" : "text-white/70 hover:bg-white/5 hover:text-white"}`}
                  >
                    <span className={active ? "text-white" : "text-white/50"}>{l.icon}</span>
                    <span className="flex-1">{l.label}</span>
                    {!!l.badge && <span className="rounded-full bg-red-500 px-1.5 py-px text-[11px] font-semibold text-white">{l.badge}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Navigation compacte défilante (mobile et tablette), sur fond sombre. */
export function TopNav({ sections }: { sections: NavSection[] }) {
  const path = usePathname();
  const current = activeItem(path, sections);
  return (
    <nav aria-label="Navigation principale" className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-2 text-sm">
      {sections.flatMap((s) => s.items).map((l) => {
        const active = l === current;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 ${active ? "bg-brand-600 font-medium text-white" : "text-white/75 hover:bg-white/10"}`}
          >
            {l.label}{!!l.badge && <span className="rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white">{l.badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

/** Onglets de l'espace courant, au-dessus du contenu (rien si l'espace n'a qu'une page). */
export function SpaceTabs({ sections }: { sections: NavSection[] }) {
  const path = usePathname();
  const space = activeItem(path, sections);
  if (!space?.tabs || space.tabs.length < 2) return null;
  const current = activeTab(path, space.tabs);
  return (
    <nav aria-label={space.label} className="-mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-zinc-200 px-4 sm:mx-0 sm:px-0 print:hidden">
      {space.tabs.map((t) => {
        const active = t.href === current;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm ${active ? "border-brand-600 font-medium text-brand-700" : "border-transparent text-zinc-600 hover:border-zinc-300 hover:text-zinc-900"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
