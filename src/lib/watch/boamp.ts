import { fold } from "@/lib/impact/text";
import { searchName, type CompanySignal } from "./signals";

/**
 * Marchés publics remportés : avis d'attribution du BOAMP (DILA, Licence Ouverte — jeu « BOAMP » de data.gouv.fr,
 * vérifié le 01/11/2026), interface ouverte sans clé :
 * https://boamp-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/boamp/records
 * Le champ « titulaire » ne donne que des noms : la recherche se fait par le nom, puis l'entreprise est CONFIRMÉE par
 * son SIREN dans l'avis (format eForms : bloc « efac:Company » avec nom et « CompanyID » = SIRET). Un avis sans SIRET
 * n'est gardé que si le nom du titulaire est identique, et il est signalé comme tel.
 */
const API = process.env.BOAMP_API_URL || "https://boamp-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/boamp/records";

export type BoampRecord = { idweb: string; objet?: string | null; nomacheteur?: string | null; titulaire?: string[] | null; dateparution?: string | null; url_avis?: string | null; donnees?: string | null };

/** Couples (nom, SIRET) des entreprises citées dans l'avis eForms. */
export function companiesOf(donnees: string | null | undefined): Array<{ name: string; siret: string | null }> {
  if (!donnees) return [];
  const out: Array<{ name: string; siret: string | null }> = [];
  for (const block of donnees.split('"efac:Company"').slice(1)) {
    const head = block.slice(0, 2500);
    const name = /"cac:PartyName":\s*\{\s*"cbc:Name":\s*\{[^}]*"#text":\s*"([^"]+)"/.exec(head)?.[1];
    const siret = /"cbc:CompanyID":\s*"(\d{14})"/.exec(head)?.[1] ?? null;
    if (name) out.push({ name, siret });
  }
  return out;
}

const same = (a: string, b: string) => {
  const x = searchName(a);
  return !!x && x === searchName(b);
};

/** Avis d'attribution → marchés remportés par l'entreprise (fonction pure, testée). */
export function boampSignals(records: BoampRecord[], siren: string, name: string): CompanySignal[] {
  const out: CompanySignal[] = [];
  for (const r of records) {
    const winners = r.titulaire ?? [];
    const companies = companiesOf(r.donnees);
    const bySiren = companies.some((c) => c.siret?.startsWith(siren));
    // SIREN présent dans l'avis : confirmé. Sinon, seulement si l'avis ne donne aucun SIRET pour ce titulaire et que le nom est identique.
    const named = winners.find((w) => same(w, name));
    const otherSiret = named && companies.some((c) => same(c.name, name) && c.siret && !c.siret.startsWith(siren));
    if (!bySiren && (!named || otherSiret)) continue;
    const buyer = r.nomacheteur?.trim();
    out.push({
      source: "boamp",
      source_ref: r.idweb,
      kind: "marche_public",
      severity: "important",
      title: `Marché public remporté${buyer ? ` — ${buyer}` : ""}`,
      detail: `${(r.objet ?? "").replace(/\s+/g, " ").trim().slice(0, 240)}${bySiren ? "" : " (rapprochement par le nom : à vérifier)"}`,
      event_date: r.dateparution ?? null,
      url: r.url_avis ?? `https://www.boamp.fr/pages/avis/?q=idweb:${r.idweb}`,
    });
  }
  return out;
}

/** Mots génériques retirés de la recherche (« SOCIETE COOPERATIVE AGRICOLE AXEREAL » → « axereal »). */
const GENERIC = new Set(["societe", "cooperative", "agricole", "union", "groupe", "groupement", "compagnie", "entreprise", "entreprises", "etablissements", "ets", "et", "de", "des", "du", "la", "le", "les"]);
export function boampQuery(name: string): string | null {
  const n = searchName(name);
  const words = n?.split(" ").filter((w) => !GENERIC.has(w)) ?? [];
  return words.join("").length >= 3 ? words.join(" ") : n;
}

/** Avis d'attribution depuis `since` dont un titulaire porte le nom de l'entreprise. */
export async function fetchBoampAwards(name: string, since: string): Promise<BoampRecord[]> {
  const n = boampQuery(name);
  if (!n) return [];
  const where = `nature='ATTRIBUTION' and dateparution >= date'${since}' and search(titulaire, "${n.replace(/"/g, "")}")`;
  const params = new URLSearchParams({ where, order_by: "dateparution desc", limit: "50", select: "idweb,objet,nomacheteur,titulaire,dateparution,url_avis,donnees" });
  const res = await fetch(`${API}?${params}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!res.ok) throw new Error(`BOAMP : HTTP ${res.status}`);
  const json = (await res.json()) as { results?: BoampRecord[] };
  return (json.results ?? []).filter((r) => (r.titulaire ?? []).some((t) => fold(t).includes(` ${n.split(" ")[0]}`)));
}
