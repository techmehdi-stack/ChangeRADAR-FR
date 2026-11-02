"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export type NavItem = { href: string; label: string; badge?: number; icon?: ReactNode };
export type NavSection = { title: string; items: NavItem[] };

const matches = (path: string, href: string) => path === href || path.startsWith(href + "/");

/** Entrée active : la plus précise qui correspond (« /fournisseurs/veille » plutôt que « /fournisseurs »). */
function activeHref(path: string, sections: NavSection[]) {
  return sections.flatMap((s) => s.items.map((i) => i.href)).filter((h) => matches(path, h)).sort((a, b) => b.length - a.length)[0];
}

/** Navigation latérale sombre (grand écran). */
export function SideNav({ sections }: { sections: NavSection[] }) {
  const path = usePathname();
  const current = activeHref(path, sections);
  return (
    <nav aria-label="Navigation principale" className="space-y-6">
      {sections.map((s) => (
        <div key={s.title}>
          <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">{s.title}</p>
          <ul className="space-y-0.5">
            {s.items.map((l) => {
              const active = l.href === current;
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
  const current = activeHref(path, sections);
  return (
    <nav aria-label="Navigation principale" className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-2 text-sm">
      {sections.flatMap((s) => s.items).map((l) => {
        const active = l.href === current;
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
