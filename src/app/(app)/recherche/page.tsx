import Link from "next/link";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { formatDate } from "@/lib/labels";
import { MATERIALS } from "@/lib/prices/catalog";
import { fold, hasTerm } from "@/lib/impact/text";
import { materialSlug } from "@/lib/public-pages";

export const metadata = { title: "Recherche" };

const MAX = 8;
type Hit = { href: string; title: string; detail?: string | null; external?: boolean };

function Group({ title, hits }: { title: string; hits: Hit[] }) {
  if (!hits.length) return null;
  return (
    <Card className="mb-4">
      <h2 className="mb-1 font-semibold text-navy-900">{title} <Badge>{hits.length}</Badge></h2>
      <ul className="divide-y divide-slate-100">
        {hits.map((h) => (
          <li key={h.href + h.title} className="py-2 text-sm">
            {h.external
              ? <a href={h.href} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-navy-900 hover:text-brand-700 hover:underline">{h.title}</a>
              : <Link href={h.href} className="font-medium text-navy-900 hover:text-brand-700 hover:underline">{h.title}</Link>}
            {h.detail && <span className="block text-xs text-ink-muted">{h.detail}</span>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Recherche globale : fournisseurs, concurrents et clients, textes officiels, actualités, actions, pages suivies, matières. */
export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);
  const { supabase } = await requireProfile();
  // Caractères réservés des filtres retirés.
  const like = `%${q.replace(/[%_,()*."\\]/g, " ")}%`;
  const on = q.length >= 2;

  const [suppliers, companies, texts, news, actions, alerts] = on ? await Promise.all([
    supabase.from("suppliers").select("id, name, purchase_category, news_monitored").ilike("name", like).order("name").limit(MAX),
    supabase.from("watched_companies").select("id, name, role").ilike("name", like).order("name").limit(MAX),
    supabase.from("external_events").select("id, title, published_at").ilike("title", like).order("published_at", { ascending: false }).limit(MAX),
    supabase.from("supplier_news").select("id, supplier_id, suppliers(name), news_articles!inner(title, published_at)").ilike("news_articles.title", like).neq("user_status", "ecarte").order("created_at", { ascending: false }).limit(MAX),
    supabase.from("action_plans").select("id, title, status, due_date").ilike("title", like).order("created_at", { ascending: false }).limit(MAX),
    supabase.from("alerts").select("id, title, created_at").ilike("title", like).order("created_at", { ascending: false }).limit(MAX),
  ]) : [];
  const f = ` ${fold(q)} `.trim();
  const materials = on ? MATERIALS.filter((m) => fold(m.label).includes(f) || m.keywords.some((k) => hasTerm(` ${fold(q)} `, k))).slice(0, MAX) : [];

  const groups: Array<[string, Hit[]]> = on ? [
    ["Fournisseurs", (suppliers?.data ?? []).map((s) => ({ href: s.news_monitored ? `/fournisseurs/veille/${s.id}` : `/fournisseurs/${s.id}`, title: s.name, detail: s.purchase_category }))],
    ["Concurrents et clients", (companies?.data ?? []).map((c) => ({ href: "/concurrents", title: c.name, detail: c.role }))],
    ["Textes officiels", (texts?.data ?? []).map((t) => ({ href: `/radar/${t.id}`, title: t.title, detail: t.published_at ? formatDate(t.published_at, false) : null }))],
    ["Actualités de vos fournisseurs", (news?.data ?? []).map((n) => {
      const a = n.news_articles as unknown as { title: string; published_at: string | null };
      const s = n.suppliers as unknown as { name: string } | null;
      return { href: `/fournisseurs/veille/${n.supplier_id}`, title: a.title, detail: [s?.name, a.published_at ? formatDate(a.published_at, false) : null].filter(Boolean).join(" · ") };
    })],
    ["Prix des matières", materials.map((m) => ({ href: `/prix/${materialSlug(m)}`, title: m.label, detail: m.group }))],
    ["Actions", (actions?.data ?? []).map((a) => ({ href: `/actions/${a.id}`, title: a.title, detail: a.due_date ? `Échéance : ${formatDate(a.due_date, false)}` : null }))],
    ["Pages suivies", (alerts?.data ?? []).map((a) => ({ href: `/alertes/${a.id}`, title: a.title, detail: formatDate(a.created_at, false) }))],
  ] : [];
  const total = groups.reduce((n, [, h]) => n + h.length, 0);

  return (
    <>
      <PageHeader title="Recherche" description="Un fournisseur, un texte, une matière, une action : tout votre espace en une recherche." />
      {!on ? (
        <EmptyState title="Tapez au moins 2 caractères">Utilisez la barre de recherche en haut de la page.</EmptyState>
      ) : total ? (
        <>
          <p className="mb-4 text-sm text-ink-muted">Résultats pour « {q} » ({MAX} au plus par rubrique).</p>
          {groups.map(([t, h]) => <Group key={t} title={t} hits={h} />)}
        </>
      ) : (
        <EmptyState title={`Rien trouvé pour « ${q} »`}>Essayez un autre mot, ou un nom plus court.</EmptyState>
      )}
    </>
  );
}
