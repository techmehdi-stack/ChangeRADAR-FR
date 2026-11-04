import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { MATERIAL_BY_ID } from "@/lib/prices/catalog";
import { matchMaterials, purchaseTermsOf } from "@/lib/prices/store";
import { loadPress, loadPressTab, type PressItem } from "@/lib/press/store";
import { SECTOR_CATEGORIES, sectorCategory, type SectorCategory } from "@/lib/press/sectors";
import { loadPatentList } from "@/lib/patents/store";
import { pageNumbers } from "@/lib/supplier-intel/story";
import { showsMaterials } from "@/lib/sector-profile";
import { setPressFeedback } from "@/app/actions/press";

export const metadata = { title: "Presse" };

/** Source et licence, affichées sous chaque élément (citation obligatoire). */
const SOURCE: Record<string, string> = {
  gdelt: "presse, via GDELT Project",
  newsapi_ai: "presse, via NewsAPI.ai",
  newsdata: "presse, via NewsData.io",
  commission_ue: "Commission européenne, CC BY 4.0",
  eia: "U.S. Energy Information Administration, domaine public",
  bodacc: "BODACC (officiel), Licence Ouverte",
  epo: "Office européen des brevets (Espacenet)",
};
const TABS = [["", "Pour vos matières"], ["secteur", "Votre secteur"], ["brevets", "Brevets"], ["geo", "Géopolitique et commerce"], ["officiel", "Communiqués officiels"], ["monde", "Presse mondiale"]] as const;
const PATENTS_PAGE = 30;
const date = (d: string) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });

function Item({ a, tags, mine, children }: { a: PressItem; tags?: string[]; mine?: boolean; children?: React.ReactNode }) {
  return (
    <li className="py-2.5">
      {mine && <span className="mr-2 rounded bg-vigilance-50 px-1.5 py-0.5 text-[11px] font-semibold text-vigilance-700">Vos matières</span>}
      <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-navy-900 underline decoration-slate-300 hover:text-brand-700">{a.title}</a>
      <p className="mt-0.5 text-xs text-ink-muted">
        {a.domain ?? ""} · {date(a.seen_at)} · {SOURCE[a.source] ?? a.source}
        {tags?.length ? <> · {tags.map((t) => MATERIAL_BY_ID[t]?.label.split(" (")[0] ?? t).join(", ")}</> : null}
      </p>
      {children}
    </li>
  );
}

export default async function PressPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { supabase } = await requireProfile();
  const { data: org } = await supabase.from("organizations").select("industry").single();
  const terms = await purchaseTermsOf(supabase);
  const matches = matchMaterials(terms, org?.industry ?? null);
  // Activités de service sans données d'achats : pas d'onglets matières, l'onglet du secteur s'ouvre d'abord.
  const materialsOn = showsMaterials(org?.industry, terms.length > 0);
  const tabs = TABS.filter(([k]) => materialsOn || (k !== "" && k !== "brevets"));
  const tab = typeof sp.vue === "string" ? sp.vue : materialsOn ? "" : "secteur";
  const ids = matches.map((m) => m.material.id);
  const [mine, all] = await Promise.all([loadPress(supabase, ids), loadPressTab(supabase, { materials: ids, sector: org?.industry ?? null })]);
  const geoMine = all.geo.filter((a) => a.yours.length).length;
  const mineList = matches.filter((m) => mine[m.material.id]?.length);
  // Onglet secteur : rubriques (innovation, projets, marchés, difficultés), avec leur nombre d'articles.
  const { data: feedback } = tab === "secteur" ? await supabase.from("press_feedback").select("url, verdict") : { data: [] };
  const verdicts = new Map((feedback ?? []).map((f) => [f.url as string, f.verdict as string]));
  const sectorItems = all.sector.filter((a) => verdicts.get(a.url) !== "non_pertinent").map((a) => ({ a, cat: sectorCategory(a) }));
  const cat = typeof sp.rubrique === "string" && sp.rubrique in SECTOR_CATEGORIES ? (sp.rubrique as SectorCategory) : null;
  const shown = cat ? sectorItems.filter((x) => x.cat === cat) : sectorItems;
  // Onglet Brevets : publications de 12 mois sur vos matières, filtre par matière et pagination.
  const patents = tab === "brevets" ? await loadPatentList(supabase, ids) : [];
  const patentMaterials = [...new Set(patents.flatMap((p) => p.materials))];
  const matiere = typeof sp.matiere === "string" && patentMaterials.includes(sp.matiere) ? sp.matiere : null;
  const patentsShown = matiere ? patents.filter((p) => p.materials.includes(matiere)) : patents;
  const patentPages = Math.max(1, Math.ceil(patentsShown.length / PATENTS_PAGE));
  const patentPage = Math.min(patentPages, Math.max(1, Number(typeof sp.p === "string" ? sp.p : 1) || 1));
  const patentHref = (o: { matiere?: string | null; p?: number }) => `/presse?${new URLSearchParams({ vue: "brevets", ...(o.matiere ? { matiere: o.matiere } : {}), ...(o.p && o.p > 1 ? { p: String(o.p) } : {}) })}`;
  const materialName = (id: string) => MATERIAL_BY_ID[id]?.label.split(" (")[0] ?? id;

  return (
    <>
      <PageHeader title="Presse" description="Actualité des matières et des marchés, à partir de sources gratuites dont la réutilisation est autorisée." />
      <p className="mb-4 rounded-lg bg-vigilance-50 px-4 py-3 text-sm text-vigilance-700">
        <strong>Information non vérifiée par ChangeRadar.</strong> Titres et liens seulement : lisez l&apos;article d&apos;origine. La presse ne déclenche aucune alerte et ne modifie aucun score.
        Les textes officiels qui s&apos;appliquent à vous restent dans le <Link href="/radar" className="underline">Radar</Link>.
        {" "}Actualité fournie notamment par <a href="https://newsdata.io" target="_blank" rel="noopener noreferrer" className="underline">NewsData.io</a>.
      </p>
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Vues de la presse">
        {tabs.map(([k, label]) => (
          <Link key={k} href={k ? `/presse?vue=${k}` : "/presse"} aria-current={tab === k ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm ${tab === k ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>{label}</Link>
        ))}
      </nav>

      {tab === "" && (
        mineList.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {mineList.map((m) => (
              <Card key={m.material.id}>
                <h2 className="font-semibold text-navy-900"><Link href="/matieres" className="hover:underline">{m.material.label}</Link></h2>
                <p className="text-xs text-ink-muted">{m.reason}</p>
                <ul className="divide-y divide-slate-100">{mine[m.material.id].map((a) => <Item key={a.url} a={a} />)}</ul>
              </Card>
            ))}
          </div>
        ) : (
          <Card><p className="text-sm text-ink-muted">Aucun article récent pour vos matières. La presse mondiale est collectée chaque jour, mais son service gratuit limite fortement les requêtes : certains jours restent vides. Voir la <Link href="/presse?vue=monde" className="text-brand-600 underline">presse mondiale</Link> ou les <Link href="/presse?vue=officiel" className="text-brand-600 underline">communiqués officiels</Link>.</p></Card>
        )
      )}

      {tab === "geo" && (
        <Card>
          <h2 className="font-semibold text-navy-900">Géopolitique et commerce</h2>
          <p className="text-xs text-ink-muted">Droits de douane, sanctions, embargos, restrictions à l&apos;exportation, mer Noire, mer Rouge, OPEP… 14 derniers jours.
            {geoMine ? ` En tête, les ${geoMine} article(s) qui peuvent toucher vos matières.` : ""} Les décisions officielles correspondantes sont dans le <Link href="/radar?categorie=geopolitical" className="underline">Radar</Link>.</p>
          {all.geo.length ? <ul className="divide-y divide-slate-100">{all.geo.map((a) => <Item key={a.url} a={a} tags={a.yours.length ? a.yours : a.materials} mine={a.yours.length > 0} />)}</ul>
            : <p className="mt-3 text-sm text-ink-muted">Aucun article collecté sur les 14 derniers jours.</p>}
        </Card>
      )}

      {tab === "secteur" && (
        <Card>
          <h2 className="font-semibold text-navy-900">Actualité de votre secteur{org?.industry ? ` : ${org.industry}` : ""}</h2>
          <p className="text-xs text-ink-muted">Tout ce qui touche à votre métier : innovations et brevets, projets et investissements, marchés et matières, difficultés et fermetures (presse des 30 derniers jours, BODACC, Office européen des brevets). Le secteur se modifie dans les <Link href="/parametres" className="underline">Paramètres</Link>.</p>
          {!org?.industry ? <p className="mt-3 text-sm text-ink-muted">Renseignez votre secteur d&apos;activité dans les Paramètres pour recevoir son actualité.</p>
            : sectorItems.length ? (
              <>
                <nav className="mt-3 flex flex-wrap gap-1.5 text-xs" aria-label="Rubriques du secteur">
                  <Link href="/presse?vue=secteur" aria-current={!cat ? "true" : undefined} className={`rounded-full border px-2.5 py-1 ${!cat ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-slate-200 text-slate-600 hover:border-brand-300"}`}>Tout ({sectorItems.length})</Link>
                  {(Object.keys(SECTOR_CATEGORIES) as SectorCategory[]).map((c) => (
                    <Link key={c} href={`/presse?vue=secteur&rubrique=${c}`} aria-current={cat === c ? "true" : undefined} className={`rounded-full border px-2.5 py-1 ${cat === c ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-slate-200 text-slate-600 hover:border-brand-300"}`}>{SECTOR_CATEGORIES[c]} ({sectorItems.filter((x) => x.cat === c).length})</Link>
                  ))}
                </nav>
                {shown.length
                  ? <ul className="mt-2 max-h-[720px] divide-y divide-slate-100 overflow-y-auto pr-1">{shown.map(({ a }) => (
                      <Item key={a.url} a={a}>
                        <form action={setPressFeedback} className="mt-1 flex items-center gap-1 text-xs">
                          <input type="hidden" name="url" value={a.url} />
                          <input type="hidden" name="rubrique" value={cat ?? ""} />
                          {verdicts.get(a.url) === "pertinent"
                            ? <span className="text-positive-700">Marqué pertinent</span>
                            : <button type="submit" name="verdict" value="pertinent" className="rounded border border-slate-200 px-1.5 py-0.5 text-slate-600 hover:border-positive-500">👍 Pertinent</button>}
                          <button type="submit" name="verdict" value="non_pertinent" className="rounded border border-slate-200 px-1.5 py-0.5 text-slate-600 hover:border-risk-500">👎 Pas pertinent</button>
                        </form>
                      </Item>
                    ))}</ul>
                  : <p className="mt-3 text-sm text-ink-muted">Rien dans cette rubrique pour le moment.</p>}
              </>
            )
            : <p className="mt-3 text-sm text-ink-muted">Pas encore d&apos;article collecté pour ce secteur : la collecte a lieu chaque jour.</p>}
        </Card>
      )}

      {tab === "brevets" && (
        <Card>
          <h2 className="font-semibold text-navy-900">Brevets récents sur vos matières</h2>
          <p className="text-xs text-ink-muted">{patentsShown.length} brevet{patentsShown.length > 1 ? "s" : ""} publié{patentsShown.length > 1 ? "s" : ""} ces 12 derniers mois : pour repérer les innovations, les déposants actifs et les concurrents. Source : Office européen des brevets (Espacenet), mise à jour chaque nuit.</p>
          {!!patentMaterials.length && (
            <nav className="mt-3 flex flex-wrap gap-1.5 text-xs" aria-label="Filtrer par matière">
              <Link href={patentHref({})} aria-current={!matiere ? "true" : undefined} className={`rounded-full border px-2.5 py-1 ${!matiere ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-slate-200 text-slate-600 hover:border-brand-300"}`}>Toutes ({patents.length})</Link>
              {patentMaterials.map((m) => (
                <Link key={m} href={patentHref({ matiere: m })} aria-current={matiere === m ? "true" : undefined} className={`rounded-full border px-2.5 py-1 ${matiere === m ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-slate-200 text-slate-600 hover:border-brand-300"}`}>{materialName(m)} ({patents.filter((p) => p.materials.includes(m)).length})</Link>
              ))}
            </nav>
          )}
          {patentsShown.length ? (
            <ul className="mt-2 divide-y divide-slate-100">
              {patentsShown.slice((patentPage - 1) * PATENTS_PAGE, patentPage * PATENTS_PAGE).map((p) => (
                <li key={p.pub_number} className="py-2.5">
                  <a href={p.url} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-navy-900 underline decoration-slate-300 hover:text-brand-700">{p.title}</a>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {p.applicants.length ? `${p.applicants.slice(0, 3).join(", ")} · ` : ""}{date(`${p.pub_date}T12:00:00Z`)} · {p.pub_number} · {p.materials.map(materialName).join(", ")}
                  </p>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-ink-muted">Pas encore de brevet collecté pour vos matières : la collecte a lieu chaque nuit.</p>}
          {patentPages > 1 && (
            <nav className="mt-3 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3 text-sm" aria-label="Pages des brevets">
              {patentPage > 1 && <Link href={patentHref({ matiere, p: patentPage - 1 })} className="rounded-lg px-2 py-1 text-brand-700 hover:bg-brand-50">← Précédente</Link>}
              {pageNumbers(patentPage, patentPages).map((n, i) => n === "…"
                ? <span key={`g${i}`} className="px-1 text-ink-muted">…</span>
                : <Link key={n} href={patentHref({ matiere, p: n })} aria-current={n === patentPage ? "page" : undefined} className={`min-w-8 rounded-lg px-2 py-1 text-center ${n === patentPage ? "bg-brand-600 font-medium text-white" : "text-slate-700 hover:bg-slate-100"}`}>{n}</Link>)}
              {patentPage < patentPages && <Link href={patentHref({ matiere, p: patentPage + 1 })} className="rounded-lg px-2 py-1 text-brand-700 hover:bg-brand-50">Suivante →</Link>}
            </nav>
          )}
        </Card>
      )}

      {tab === "officiel" && (
        <Card>
          <h2 className="font-semibold text-navy-900">Communiqués officiels</h2>
          <p className="text-xs text-ink-muted">Commission européenne et agence américaine de l&apos;énergie, 30 derniers jours.</p>
          {all.official.length ? <ul className="divide-y divide-slate-100">{all.official.map((a) => <Item key={a.url} a={a} />)}</ul> : <p className="mt-3 text-sm text-ink-muted">Pas encore de communiqué collecté.</p>}
        </Card>
      )}

      {tab === "monde" && (
        <Card>
          <h2 className="font-semibold text-navy-900">Presse mondiale</h2>
          <p className="text-xs text-ink-muted">Articles en français et en anglais citant une matière suivie, 14 derniers jours ; médias d&apos;Europe, d&apos;Amérique du Nord et des grands pays producteurs.</p>
          {all.press.length ? <ul className="divide-y divide-slate-100">{all.press.map((a) => <Item key={a.url} a={a} tags={a.materials} />)}</ul> : <p className="mt-3 text-sm text-ink-muted">Aucun article collecté sur les 14 derniers jours (service gratuit limité).</p>}
        </Card>
      )}
    </>
  );
}
