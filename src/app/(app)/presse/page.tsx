import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { MATERIAL_BY_ID } from "@/lib/prices/catalog";
import { matchMaterials, purchaseTermsOf } from "@/lib/prices/store";
import { loadPress, loadPressTab, type PressItem } from "@/lib/press/store";
import { SECTOR_CATEGORIES, sectorCategory, type SectorCategory } from "@/lib/press/sectors";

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
const TABS = [["", "Pour vos matières"], ["secteur", "Votre secteur"], ["geo", "Géopolitique et commerce"], ["officiel", "Communiqués officiels"], ["monde", "Presse mondiale"]] as const;
const date = (d: string) => new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });

function Item({ a, tags, mine }: { a: PressItem; tags?: string[]; mine?: boolean }) {
  return (
    <li className="py-2.5">
      {mine && <span className="mr-2 rounded bg-vigilance-50 px-1.5 py-0.5 text-[11px] font-semibold text-vigilance-700">Vos matières</span>}
      <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-navy-900 underline decoration-slate-300 hover:text-brand-700">{a.title}</a>
      <p className="mt-0.5 text-xs text-ink-muted">
        {a.domain ?? ""} · {date(a.seen_at)} · {SOURCE[a.source] ?? a.source}
        {tags?.length ? <> · {tags.map((t) => MATERIAL_BY_ID[t]?.label.split(" (")[0] ?? t).join(", ")}</> : null}
      </p>
    </li>
  );
}

export default async function PressPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const tab = typeof sp.vue === "string" ? sp.vue : "";
  const { supabase } = await requireProfile();
  const { data: org } = await supabase.from("organizations").select("industry").single();
  const matches = matchMaterials(await purchaseTermsOf(supabase), org?.industry ?? null);
  const ids = matches.map((m) => m.material.id);
  const [mine, all] = await Promise.all([loadPress(supabase, ids), loadPressTab(supabase, { materials: ids, sector: org?.industry ?? null })]);
  const geoMine = all.geo.filter((a) => a.yours.length).length;
  const mineList = matches.filter((m) => mine[m.material.id]?.length);
  // Onglet secteur : rubriques (innovation, projets, marchés, difficultés), avec leur nombre d'articles.
  const sectorItems = all.sector.map((a) => ({ a, cat: sectorCategory(a) }));
  const cat = typeof sp.rubrique === "string" && sp.rubrique in SECTOR_CATEGORIES ? (sp.rubrique as SectorCategory) : null;
  const shown = cat ? sectorItems.filter((x) => x.cat === cat) : sectorItems;

  return (
    <>
      <PageHeader title="Presse" description="Actualité des matières et des marchés, à partir de sources gratuites dont la réutilisation est autorisée." />
      <p className="mb-4 rounded-lg bg-vigilance-50 px-4 py-3 text-sm text-vigilance-700">
        <strong>Information non vérifiée par ChangeRadar.</strong> Titres et liens seulement : lisez l&apos;article d&apos;origine. La presse ne déclenche aucune alerte et ne modifie aucun score.
        Les textes officiels qui s&apos;appliquent à vous restent dans le <Link href="/radar" className="underline">Radar</Link>.
        {" "}Actualité fournie notamment par <a href="https://newsdata.io" target="_blank" rel="noopener noreferrer" className="underline">NewsData.io</a>.
      </p>
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Vues de la presse">
        {TABS.map(([k, label]) => (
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
                  ? <ul className="mt-2 max-h-[720px] divide-y divide-slate-100 overflow-y-auto pr-1">{shown.map(({ a }) => <Item key={a.url} a={a} />)}</ul>
                  : <p className="mt-3 text-sm text-ink-muted">Rien dans cette rubrique pour le moment.</p>}
              </>
            )
            : <p className="mt-3 text-sm text-ink-muted">Pas encore d&apos;article collecté pour ce secteur : la collecte a lieu chaque jour.</p>}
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
