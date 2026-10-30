import type { RadarConnector, RawEvent } from "../types";

/**
 * Connecteur EUR-Lex : base CELLAR de l'Office des publications de l'UE, interrogée en SPARQL
 * (point d'accès public, sans clé). Réutilisation autorisée (décision 2011/833/UE).
 * Collecte les actes publiés (règlements, directives, décisions, y compris d'exécution et
 * délégués) et leurs rectificatifs, avec titre français, date d'entrée en vigueur et thèmes EuroVoc.
 */
export const EURLEX_ENDPOINT = "https://publications.europa.eu/webapi/rdf/sparql";

const TYPES: Record<string, string> = {
  REG: "Règlement",
  REG_IMPL: "Règlement d'exécution",
  REG_DEL: "Règlement délégué",
  DIR: "Directive",
  DIR_IMPL: "Directive d'exécution",
  DIR_DEL: "Directive déléguée",
  DEC: "Décision",
  DEC_IMPL: "Décision d'exécution",
  DEC_DEL: "Décision déléguée",
};

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Requête 1 : les actes de la période, en lignes brutes. Aucune agrégation côté serveur : le point
 * d'accès renvoie des agrégats incohérents (dates inexistantes) quand on combine GROUP BY, tri et
 * limite. Le regroupement est fait ici, de façon déterministe (mergeRows).
 */
export function buildQuery(since: Date, until: Date, limit = 3000): string {
  const types = Object.keys(TYPES).map((t) => `<http://publications.europa.eu/resource/authority/resource-type/${t}>`).join(", ");
  return `PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
SELECT DISTINCT ?work ?celex ?date ?type ?title ?force WHERE {
  # L'ordre des clauses compte : filtrer d'abord par type d'acte (≈ 3 s), sinon dépassement du délai.
  ?work cdm:work_has_resource-type ?type .
  FILTER(?type IN (${types}))
  ?work cdm:work_date_document ?date .
  FILTER(?date >= "${isoDate(since)}"^^xsd:date && ?date <= "${isoDate(until)}"^^xsd:date)
  ?work cdm:resource_legal_id_celex ?celex .
  OPTIONAL { ?work cdm:resource_legal_date_entry-into-force ?force }
  ?exp cdm:expression_belongs_to_work ?work .
  ?exp cdm:expression_uses_language <http://publications.europa.eu/resource/authority/language/FRA> .
  ?exp cdm:expression_title ?title .
} LIMIT ${limit}`;
}

/**
 * Requête 2 : thèmes EuroVoc (libellés français) des actes de la même période. Mêmes filtres que la
 * requête 1 plutôt qu'une liste d'actes (VALUES) : ≈ 2,5 s au lieu de plus d'une minute.
 */
export function buildSubjectsQuery(since: Date, until: Date): string {
  const types = Object.keys(TYPES).map((t) => `<http://publications.europa.eu/resource/authority/resource-type/${t}>`).join(", ");
  return `PREFIX cdm: <http://publications.europa.eu/ontology/cdm#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
SELECT DISTINCT ?work ?label WHERE {
  ?work cdm:work_has_resource-type ?type .
  FILTER(?type IN (${types}))
  ?work cdm:work_date_document ?date .
  FILTER(?date >= "${isoDate(since)}"^^xsd:date && ?date <= "${isoDate(until)}"^^xsd:date)
  ?work cdm:work_is_about_concept_eurovoc ?ev .
  ?ev skos:prefLabel ?label .
  FILTER(lang(?label) = "fr")
} LIMIT 30000`;
}

type Binding = Record<string, { value: string } | undefined>;

/** Regroupe les lignes brutes par CELEX : plus petite date, premier titre et type par ordre alphabétique, thèmes triés. */
export function mergeRows(rows: Binding[], subjectsByWork: Map<string, string[]>): Binding[] {
  const groups = new Map<string, { works: Set<string>; dates: Set<string>; types: Set<string>; titles: Set<string>; forces: Set<string> }>();
  for (const r of rows) {
    const celex = r.celex?.value;
    if (!celex) continue;
    const g = groups.get(celex) ?? { works: new Set(), dates: new Set(), types: new Set(), titles: new Set(), forces: new Set() };
    if (r.work?.value) g.works.add(r.work.value);
    if (r.date?.value) g.dates.add(r.date.value.slice(0, 10));
    if (r.type?.value) g.types.add(r.type.value);
    if (r.title?.value) g.titles.add(r.title.value.replace(/\s+/g, " ").trim());
    if (r.force?.value) g.forces.add(r.force.value.slice(0, 10));
    groups.set(celex, g);
  }
  const first = (s: Set<string>) => [...s].sort()[0];
  return [...groups.entries()].map(([celex, g]) => {
    const subjects = [...new Set([...g.works].flatMap((w) => subjectsByWork.get(w) ?? []))];
    return {
      celex: { value: celex },
      d: g.dates.size ? { value: first(g.dates) } : undefined,
      ty: g.types.size ? { value: first(g.types) } : undefined,
      t: g.titles.size ? { value: first(g.titles) } : undefined,
      f: g.forces.size ? { value: first(g.forces) } : undefined,
      subjects: { value: subjects.join("|") },
    };
  });
}

async function sparql(query: string): Promise<Binding[]> {
  const res = await fetch(EURLEX_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/sparql-results+json" },
    body: new URLSearchParams({ query, format: "application/sparql-results+json" }),
    signal: AbortSignal.timeout(60_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`EUR-Lex (CELLAR) a répondu HTTP ${res.status}`);
  const json = (await res.json()) as { results?: { bindings?: Binding[] } };
  return json.results?.bindings ?? [];
}

/** Transforme la réponse SPARQL en publications (fonction pure, testée). */
export function parseBindings(bindings: Binding[]): RawEvent[] {
  const out: RawEvent[] = [];
  for (const b of bindings) {
    const celex = b.celex?.value?.trim();
    const title = b.t?.value?.replace(/\s+/g, " ").trim();
    if (!celex || !title || !/^[0-9A-Z()_.-]{6,40}$/.test(celex)) continue;
    const type = (b.ty?.value ?? "").split("/").pop() ?? "";
    // Tri : l'ordre renvoyé par GROUP_CONCAT varie d'une requête à l'autre et créerait de fausses « modifications ».
    const subjects = [...new Set((b.subjects?.value ?? "").split("|").map((s) => s.trim()).filter(Boolean))].sort((x, y) => x.localeCompare(y, "fr")).slice(0, 25);
    const corrigendum = /R\(\d+\)$/.test(celex);
    const date = b.d?.value?.slice(0, 10) ?? null;
    const force = b.f?.value?.slice(0, 10) ?? null;
    const actType = (corrigendum ? "Rectificatif — " : "") + (TYPES[type] ?? "Acte");
    out.push({
      external_reference: celex,
      title: title.length > 500 ? `${title.slice(0, 497)}…` : title,
      description: [
        `${actType} publié au Journal officiel de l'Union européenne.`,
        date ? `Date du document : ${date}.` : "",
        force ? `Entrée en vigueur : ${force}.` : "",
        subjects.length ? `Thèmes EuroVoc : ${subjects.join(", ")}.` : "",
      ].filter(Boolean).join(" "),
      published_at: date,
      effective_at: force,
      source_url: `https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:${encodeURIComponent(celex)}`,
      metadata: { act_type: actType, resource_type: type, subjects, corrigendum, celex },
    });
  }
  return out;
}

export const eurlexConnector: RadarConnector = {
  id: "eurlex",
  configured: () => true,
  async fetchSince(since, until = new Date()) {
    const [rows, subjectRows] = await Promise.all([sparql(buildQuery(since, until)), sparql(buildSubjectsQuery(since, until))]);
    const subjects = new Map<string, string[]>();
    for (const r of subjectRows) {
      const w = r.work?.value;
      const label = r.label?.value;
      if (w && label) subjects.set(w, [...(subjects.get(w) ?? []), label]);
    }
    return parseBindings(mergeRows(rows, subjects));
  },
};
