import type { Severity } from "@/lib/core/severity";
import { fold } from "@/lib/impact/text";
import { EMPLOYEE_RANGES } from "@/lib/labels";
import { bodaccToEvent, snapshotEvents } from "@/lib/suppliers/signals";
import type { BodaccRecord, CompanySnapshot } from "@/lib/suppliers/types";

/**
 * Signaux publics sur les entreprises suivies (concurrents, clients, fournisseurs, partenaires).
 * Réutilise la lecture du BODACC et de l'annuaire du module fournisseurs ; ajoute les installations classées
 * (Géorisques), l'effectif, les publications (index égalité, bilan GES), la presse et les textes du Radar.
 */
export type WatchSnapshot = {
  company: CompanySnapshot;
  icpe_sites: Array<{ siret: string; commune: string | null; regime: string; seveso: string | null }>;
  egapro: boolean;
  /** Marchés publics déjà recherchés sur 12 mois. */
  boamp?: boolean;
  bilan_ges: boolean;
};
export type CompanySignal = {
  source: "bodacc" | "sirene" | "georisques" | "presse" | "radar" | "boamp";
  source_ref: string;
  kind: string;
  severity: Severity;
  title: string;
  detail: string | null;
  event_date: string | null;
  url: string | null;
};

const rangeLabel = (code: string | null) => {
  const map: Record<string, string> = { "01": "1-9", "02": "1-9", "03": "1-9", "11": "10-49", "12": "10-49", "21": "50-249", "22": "50-249", "31": "50-249", "32": "250-999", "41": "250-999", "42": "1000-4999", "51": "1000-4999", "52": "5000+", "53": "5000+" };
  const r = map[code ?? ""];
  return EMPLOYEE_RANGES.find((x) => x.value === r)?.label ?? "non renseigné";
};

/** Annonces BODACC → signaux ; au premier passage, seules celles des 12 derniers mois (historique récent). */
export function bodaccSignals(records: BodaccRecord[], since: string | null): CompanySignal[] {
  return records
    .filter((r) => !since || (r.dateparution ?? "") >= since)
    .map((r) => {
      const e = bodaccToEvent(r);
      return { source: "bodacc", source_ref: e.source_ref, kind: e.kind, severity: e.severity, title: e.title, detail: e.detail, event_date: e.event_date, url: e.url };
    });
}

/**
 * Évolutions entre deux états (fonction pure, testée) : annuaire (cessation, siège, dirigeants, comptes publiés),
 * tranche d'effectif, nouvelles installations classées ou changement de régime, publications.
 * Au premier passage (pas d'état précédent) : aucun signal d'évolution, l'état sert de référence.
 */
export function watchDiff(prev: WatchSnapshot | null, cur: WatchSnapshot): CompanySignal[] {
  if (!prev) return [];
  const today = cur.company.fetched_at.slice(0, 10);
  const annuaire = `https://annuaire-entreprises.data.gouv.fr/entreprise/${cur.company.siren}`;
  const out: CompanySignal[] = snapshotEvents(prev.company, cur.company).map((e) => ({ source: "sirene", source_ref: e.source_ref, kind: e.kind, severity: e.severity, title: e.title, detail: e.detail, event_date: e.event_date, url: e.url }));
  if (prev.company.tranche_effectif && cur.company.tranche_effectif && prev.company.tranche_effectif !== cur.company.tranche_effectif) {
    out.push({ source: "sirene", source_ref: `effectif:${cur.company.tranche_effectif}`, kind: "effectif", severity: "info", title: "Changement de tranche d'effectif", detail: `${rangeLabel(prev.company.tranche_effectif)} → ${rangeLabel(cur.company.tranche_effectif)}.`, event_date: today, url: annuaire });
  }
  for (const site of cur.icpe_sites) {
    const before = prev.icpe_sites.find((s) => s.siret === site.siret);
    if (before && before.regime === site.regime) continue;
    out.push({
      source: "georisques",
      source_ref: `icpe:${site.siret}:${site.regime}`,
      kind: "icpe",
      severity: "info",
      title: before ? `Installation classée : passage au régime « ${site.regime.toLowerCase()} »` : `Nouvelle installation classée (${site.regime.toLowerCase()})`,
      detail: `Site de ${site.commune ?? site.siret}${before ? ` (auparavant : ${before.regime.toLowerCase()})` : ""}${site.seveso ? `, ${site.seveso}` : ""}. Peut signaler une extension de capacité.`,
      event_date: today,
      url: "https://www.georisques.gouv.fr/risques/installations/donnees",
    });
  }
  if (cur.egapro && !prev.egapro) out.push({ source: "sirene", source_ref: `egapro:${today.slice(0, 4)}`, kind: "publication", severity: "info", title: "Index de l'égalité femmes-hommes publié", detail: null, event_date: today, url: annuaire });
  if (cur.bilan_ges && !prev.bilan_ges) out.push({ source: "sirene", source_ref: `bges:${today.slice(0, 4)}`, kind: "publication", severity: "info", title: "Bilan des émissions de gaz à effet de serre publié", detail: null, event_date: today, url: annuaire });
  return out;
}

// Formes juridiques françaises et étrangères (fournisseurs internationaux : « Volkswagen AG », « BASF SE », « Dow Inc »).
const LEGAL_FORMS = /\b(sas|sasu|sa|sarl|eurl|sca|sci|snc|se|scop|groupe|group|holding|societe|ste|et cie|cie|gmbh|ag|kg|ltd|llc|inc|plc|corp|bv|nv|spa|srl|sl|oy|ab|as)\b/g;

/**
 * Forme du nom cherchée dans les titres (fonction pure, testée) : sans forme juridique ni sigle entre parenthèses.
 * Moins de 4 lettres : trop ambigu, pas de recherche (aucun rapprochement plutôt qu'un faux).
 */
export function searchName(name: string): string | null {
  const base = fold(name.replace(/\([^)]*\)/g, " ")).replace(LEGAL_FORMS, " ").replace(/\s+/g, " ").trim();
  return base.replace(/\s/g, "").length >= 4 ? base : null;
}

/** Le titre cite-t-il l'entreprise ? Expression entière, jamais un fragment de mot. */
export function titleCites(title: string, name: string): boolean {
  const n = searchName(name);
  return !!n && fold(title).includes(` ${n} `);
}
