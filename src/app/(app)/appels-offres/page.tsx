import Link from "next/link";
import { Badge, Button, Card, Field, Input, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { formatDate } from "@/lib/labels";
import { pageNumbers } from "@/lib/supplier-intel/story";
import { defaultTenderKeywords, departmentOf, fetchTenders, parseKeywords, type Tender } from "@/lib/tenders";

export const metadata = { title: "Appels d'offres" };

const PAGE = 25;
const daysLeft = (d: string | null) => (d ? Math.ceil((new Date(d).getTime() - Date.now()) / 86_400_000) : null);

/** Appels d'offres publics ouverts, selon le secteur et le département de l'entreprise (modifiables). */
export default async function TendersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const { supabase } = await requireProfile();
  const { data: org } = await supabase.from("organizations").select("industry, public_profile").single();
  const profile = org?.public_profile as { siege?: { adresse?: string | null } } | null;
  const home = departmentOf(profile?.siege?.adresse);

  const mots = (one("mots") ?? defaultTenderKeywords(org?.industry).join(", ")).slice(0, 300);
  const dep = (one("dep") ?? home ?? "").trim().toUpperCase().slice(0, 3);
  const page = Math.max(1, Number(one("p") ?? 1) || 1);
  const keywords = parseKeywords(mots);

  let tenders: Tender[] = [];
  let total = 0;
  let failed = false;
  if (keywords.length) {
    try {
      const r = await fetchTenders(keywords, /^[0-9AB]{2,3}$/.test(dep) ? dep : null, (page - 1) * PAGE, PAGE);
      tenders = r.results;
      total = r.total;
    } catch {
      failed = true;
    }
  }
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (p: number) => `/appels-offres?${new URLSearchParams({ mots, dep, ...(p > 1 ? { p: String(p) } : {}) })}`;

  return (
    <>
      <PageHeader title="Appels d'offres" description="Les marchés publics ouverts qui correspondent à votre activité : des opportunités commerciales à saisir avant leur date limite." />

      <Card className="mb-6">
        <form method="get" className="grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
          <Field label="Mots-clés" hint="Séparés par des virgules : ce que vous vendez, avec les mots d'un acheteur public."><Input name="mots" defaultValue={mots} maxLength={300} /></Field>
          <Field label="Département" hint="Vide : toute la France."><Input name="dep" defaultValue={dep} maxLength={3} placeholder="37" /></Field>
          <Button type="submit">Rechercher</Button>
        </form>
      </Card>

      <Card>
        {failed ? <p className="text-sm text-risk-700">Le BOAMP ne répond pas pour le moment : réessayez dans quelques minutes.</p>
          : !keywords.length ? <p className="text-sm text-ink-muted">Indiquez ce que vous vendez dans « Mots-clés » pour voir les marchés qui vous correspondent.</p>
          : !tenders.length ? <p className="text-sm text-ink-muted">Aucun appel d&apos;offres ouvert pour ces critères. Élargissez en vidant le département.</p>
          : (
            <>
              <p className="text-xs text-ink-muted">{total} appel{total > 1 ? "s" : ""} d&apos;offres ouvert{total > 1 ? "s" : ""}, les dates limites les plus proches d&apos;abord.</p>
              <ul className="mt-2 divide-y divide-slate-100">
                {tenders.map((t) => {
                  const left = daysLeft(t.datelimitereponse);
                  return (
                    <li key={t.idweb} className="py-3 text-sm">
                      <a href={t.url_avis ?? `https://www.boamp.fr/pages/avis/?q=idweb:${t.idweb}`} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-navy-900 underline decoration-slate-300 hover:text-brand-700">{t.objet ?? "Avis de marché"}</a>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                        {left != null && <Badge color={left <= 7 ? "amber" : "blue"}>{left <= 0 ? "Dernier jour" : `${left} j restant${left > 1 ? "s" : ""}`}</Badge>}
                        <span>{t.nomacheteur ?? "Acheteur public"}</span>
                        {t.datelimitereponse && <span>· réponse avant le {formatDate(t.datelimitereponse, false)}</span>}
                        {!!t.code_departement?.length && <span>· dép. {t.code_departement.slice(0, 4).join(", ")}</span>}
                        {t.famille_libelle && <span>· {t.famille_libelle}</span>}
                      </p>
                    </li>
                  );
                })}
              </ul>
              {pages > 1 && (
                <nav className="mt-3 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3 text-sm" aria-label="Pages des appels d'offres">
                  {page > 1 && <Link href={href(page - 1)} className="rounded-lg px-2 py-1 text-brand-700 hover:bg-brand-50">← Précédente</Link>}
                  {pageNumbers(Math.min(page, pages), pages).map((n, i) => n === "…"
                    ? <span key={`g${i}`} className="px-1 text-ink-muted">…</span>
                    : <Link key={n} href={href(n)} aria-current={n === page ? "page" : undefined} className={`min-w-8 rounded-lg px-2 py-1 text-center ${n === page ? "bg-brand-600 font-medium text-white" : "text-slate-700 hover:bg-slate-100"}`}>{n}</Link>)}
                  {page < pages && <Link href={href(page + 1)} className="rounded-lg px-2 py-1 text-brand-700 hover:bg-brand-50">Suivante →</Link>}
                </nav>
              )}
            </>
          )}
        <p className="mt-4 text-xs text-ink-muted">Source : BOAMP (DILA), Licence Ouverte. Vérifiez toujours l&apos;avis officiel avant de répondre.</p>
      </Card>
    </>
  );
}
