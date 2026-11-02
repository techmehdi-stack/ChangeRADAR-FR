import type { Severity } from "@/lib/core/severity";
import { sha256 } from "@/lib/core/hash";
import type { BodaccRecord, CompanySnapshot, SupplierEventInput, Vigilance } from "./types";

function parseJson<T>(s: string | null | undefined): T | null {
  if (!s) return null;
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}

type Jugement = { nature?: string; famille?: string; date?: string; complementJugement?: string };
type Depot = { dateCloture?: string; typeDepot?: string; descriptif?: string };
type Modifs = { descriptif?: string };

const SEVERITY_BY_FAMILY: Record<string, Severity> = {
  collective: "important",
  conciliation: "important",
  retablissement_professionnel: "important",
  radiation: "critique",
  vente: "important",
  dpc: "info",
  modification: "info",
  immatriculation: "info",
  creation: "info",
  divers: "info",
};

const CRITICAL_JUDGMENT = /liquidation|redressement|insuffisance d'actif|insuffisance d’actif|faillite/i;

function truncate(s: string | undefined | null, n = 600): string | null {
  if (!s) return null;
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
}

/** Traduit une annonce BODACC en événement fournisseur, avec un niveau d'attention indicatif. */
export function bodaccToEvent(r: BodaccRecord): SupplierEventInput {
  const family = r.familleavis ?? "divers";
  const jugement = parseJson<Jugement>(r.jugement);
  const depot = parseJson<Depot>(r.depot);
  const modifs = parseJson<Modifs>(r.modificationsgenerales);
  let severity = SEVERITY_BY_FAMILY[family] ?? "info";
  if (family === "collective" && jugement?.nature && CRITICAL_JUDGMENT.test(jugement.nature)) severity = "critique";

  let title = r.familleavis_lib || "Annonce BODACC";
  let detail: string | null = null;
  if (jugement?.nature) {
    title = `${title} : ${jugement.nature}`;
    detail = truncate([jugement.date && `Jugement du ${jugement.date}.`, jugement.complementJugement].filter(Boolean).join(" "));
  } else if (depot) {
    title = depot.dateCloture ? `Dépôt des comptes (exercice clos le ${depot.dateCloture})` : "Dépôt des comptes";
    detail = truncate([depot.typeDepot, depot.descriptif].filter(Boolean).join(" — "));
  } else if (modifs?.descriptif) {
    detail = truncate(modifs.descriptif);
  }
  if (r.tribunal && family === "collective") detail = [detail, `Tribunal : ${r.tribunal}.`].filter(Boolean).join(" ");

  return {
    source: "bodacc",
    source_ref: r.id,
    kind: family,
    severity,
    title,
    detail,
    event_date: r.dateparution ?? null,
    url: r.url_complete ?? null,
    raw: { familleavis: family, typeavis: r.typeavis_lib ?? null, jugement, depot },
  };
}

/** Dernier dépôt des comptes annoncé (date de clôture la plus récente). */
export function lastAccountsFiling(records: BodaccRecord[]): CompanySnapshot["dernier_depot"] {
  let best: CompanySnapshot["dernier_depot"] = null;
  for (const r of records) {
    if (r.familleavis !== "dpc") continue;
    const d = parseJson<Depot>(r.depot);
    if (!d?.dateCloture) continue;
    if (!best || d.dateCloture > best.date_cloture) best = { date_cloture: d.dateCloture, date_parution: r.dateparution };
  }
  return best;
}

const euros = (n: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n)} €`;

/** Événements déduits de la comparaison de deux états Sirene successifs. */
export function snapshotEvents(prev: CompanySnapshot, cur: CompanySnapshot): SupplierEventInput[] {
  const events: SupplierEventInput[] = [];
  const base = { source: "sirene" as const, url: `https://annuaire-entreprises.data.gouv.fr/entreprise/${cur.siren}`, raw: {} };
  const today = cur.fetched_at.slice(0, 10);

  if (prev.etat !== cur.etat) {
    events.push({
      ...base,
      source_ref: `etat:${cur.etat}:${cur.date_fermeture ?? today}`,
      kind: "etat",
      severity: cur.etat === "C" ? "critique" : "info",
      title: cur.etat === "C" ? "Entreprise déclarée cessée au répertoire Sirene" : "Entreprise de nouveau active au répertoire Sirene",
      detail: cur.date_fermeture ? `Date de fermeture indiquée : ${cur.date_fermeture}.` : null,
      event_date: cur.date_fermeture ?? today,
    });
  }
  if (prev.siege.siret && cur.siege.siret && prev.siege.siret !== cur.siege.siret) {
    events.push({
      ...base,
      source_ref: `siege:${cur.siege.siret}`,
      kind: "siege",
      severity: "info",
      title: "Changement de siège social",
      detail: `Ancien siège : ${prev.siege.adresse ?? "non précisé"}. Nouveau siège : ${cur.siege.adresse ?? "non précisé"}.`,
      event_date: today,
    });
  }
  if (prev.dirigeants.join("|") !== cur.dirigeants.join("|")) {
    const added = cur.dirigeants.filter((d) => !prev.dirigeants.includes(d));
    const removed = prev.dirigeants.filter((d) => !cur.dirigeants.includes(d));
    events.push({
      ...base,
      source_ref: `dirigeants:${sha256(cur.dirigeants.join("|")).slice(0, 16)}`,
      kind: "dirigeants",
      severity: "info",
      title: "Changement de dirigeants",
      detail: [added.length && `Arrivée : ${added.join(", ")}.`, removed.length && `Départ : ${removed.join(", ")}.`].filter(Boolean).join(" ") || null,
      event_date: today,
    });
  }
  for (const [year, f] of Object.entries(cur.finances)) {
    if (prev.finances[year]) continue;
    const negative = typeof f.resultat_net === "number" && f.resultat_net < 0;
    events.push({
      ...base,
      source_ref: `finances:${year}`,
      kind: "finances",
      severity: negative ? "important" : "info",
      title: `Comptes ${year} publiés${negative ? " : résultat net négatif" : ""}`,
      detail: [
        typeof f.ca === "number" && `Chiffre d'affaires : ${euros(f.ca)}.`,
        typeof f.resultat_net === "number" && `Résultat net : ${euros(f.resultat_net)}.`,
      ].filter(Boolean).join(" ") || null,
      event_date: today,
    });
  }
  return events;
}

export type EventForVigilance = { severity: Severity; status: string; event_date: string | null; title: string };

const MONTH = 30.44 * 86_400_000;

/**
 * Niveau de vigilance INDICATIF, fondé uniquement sur des faits publics. Ce n'est pas une note de
 * solvabilité : il signale ce qui mérite d'être examiné.
 */
export function computeVigilance(snapshot: CompanySnapshot | null, events: EventForVigilance[], now = new Date()): Vigilance {
  const reasons: string[] = [];
  let level: Vigilance["level"] = "aucun";
  const raise = (l: Vigilance["level"], reason: string) => {
    if (l === "alerte" || (l === "surveiller" && level === "aucun")) level = l;
    reasons.push(reason);
  };

  if (snapshot?.etat === "C") raise("alerte", "Entreprise cessée au répertoire Sirene.");

  const horizon = now.getTime() - 24 * MONTH;
  for (const e of events) {
    if (e.status === "ignore" || e.status === "traite") continue;
    if (!e.event_date || new Date(e.event_date).getTime() < horizon) continue;
    if (e.severity === "critique") raise("alerte", e.title);
    else if (e.severity === "important") raise("surveiller", e.title);
  }

  if (snapshot) {
    const years = Object.keys(snapshot.finances).sort();
    const latest = years.at(-1);
    const f = latest ? snapshot.finances[latest] : null;
    if (f && typeof f.resultat_net === "number" && f.resultat_net < 0) {
      raise("surveiller", `Résultat net négatif sur les derniers comptes publiés (${latest}).`);
    }
    // Comptes attendus au plus tard ~7 mois après la clôture : au-delà de 21 mois après la dernière
    // clôture publiée, l'exercice suivant aurait dû être déposé (sauf changement de date de clôture).
    if (snapshot.dernier_depot && snapshot.etat === "A") {
      const age = now.getTime() - new Date(snapshot.dernier_depot.date_cloture).getTime();
      if (age > 21 * MONTH) {
        raise("surveiller", `Aucun dépôt de comptes publié pour l'exercice suivant celui clos le ${snapshot.dernier_depot.date_cloture} (à vérifier).`);
      }
    }
  }
  return { level, reasons: [...new Set(reasons)] };
}

/**
 * Derniers comptes publiés d'un fournisseur, pour la liste (fonction pure, testée) : dernier exercice renseigné et
 * évolution du chiffre d'affaires par rapport à l'exercice précédent publié.
 */
export function latestAccounts(finances: CompanySnapshot["finances"] | undefined | null): { year: string; ca: number | null; resultat_net: number | null; caChange: number | null } | null {
  const years = Object.keys(finances ?? {}).filter((y) => finances![y].ca != null || finances![y].resultat_net != null).sort().reverse();
  if (!years.length) return null;
  const cur = finances![years[0]];
  const prev = years[1] ? finances![years[1]] : null;
  const caChange = cur.ca != null && prev?.ca ? (cur.ca - prev.ca) / Math.abs(prev.ca) : null;
  return { year: years[0], ca: cur.ca, resultat_net: cur.resultat_net, caChange };
}
