/**
 * Lecture d'un signal selon le rôle de l'entreprise (fonctions pures, testées) : le même fait n'a pas le même sens chez
 * un client (risque d'impayé) et chez un concurrent (occasion commerciale). Ces lectures sont des pistes, au conditionnel :
 * le fait lui-même reste celui de la source.
 */
export type WatchRole = "entreprise" | "concurrent" | "client" | "fournisseur" | "partenaire";
export type ReadingTone = "risque" | "opportunite";
export type Reading = { tone: ReadingTone; label: string; text: string };
export type ReadableSignal = { source: string; kind?: string | null; severity: string; polarity: string | null; event_domain: string | null; importance: number | null; event_date: string | null };

/** Avis défavorables : procédure collective, conciliation, radiation, cessation au répertoire. */
const BAD_KINDS = new Set(["collective", "conciliation", "retablissement_professionnel", "radiation", "etat"]);
const GOOD_DOMAINS = new Set(["investissements", "commercial", "clients_contrats", "technologie_innovation", "fusions_acquisitions", "industrie_production"]);

/** Sens du signal : celui de la qualification, sinon déduit de sa nature (les sources officielles n'ont pas de sens). */
export function directionOf(s: ReadableSignal): "favorable" | "defavorable" | null {
  if (s.polarity === "negatif") return "defavorable";
  if (s.polarity === "positif") return GOOD_DOMAINS.has(s.event_domain ?? "") ? "favorable" : null;
  if (s.kind === "marche_public") return "favorable";
  if (s.kind && BAD_KINDS.has(s.kind) && s.severity !== "info") return "defavorable";
  return null;
}

const READINGS: Partial<Record<WatchRole, { favorable: Reading; defavorable: Reading }>> = {
  concurrent: {
    favorable: { tone: "risque", label: "Concurrent renforcé", text: "Ce concurrent pourrait gagner du terrain : à regarder sur vos comptes et vos offres communes." },
    defavorable: { tone: "opportunite", label: "Occasion commerciale", text: "Ses clients pourraient chercher une alternative : à vérifier avec votre équipe commerciale." },
  },
  client: {
    favorable: { tone: "opportunite", label: "Occasion commerciale", text: "Ce client pourrait avoir de nouveaux besoins : un bon moment pour le contacter." },
    defavorable: { tone: "risque", label: "Risque client", text: "Risque possible d'impayé ou de baisse de commandes : à vérifier sur son encours et vos conditions de paiement." },
  },
  fournisseur: {
    favorable: { tone: "opportunite", label: "Fournisseur renforcé", text: "Sa situation pourrait s'améliorer : à prendre en compte dans vos négociations." },
    defavorable: { tone: "risque", label: "Risque fournisseur", text: "Vos livraisons pourraient être touchées : à vérifier avec lui, et prévoir une source de secours." },
  },
  partenaire: {
    favorable: { tone: "opportunite", label: "Partenaire renforcé", text: "Cela pourrait ouvrir des projets communs : à évoquer avec ce partenaire." },
    defavorable: { tone: "risque", label: "Risque partenaire", text: "Vos projets communs pourraient être touchés : à vérifier avec ce partenaire." },
  },
};

/** Ce que ce signal pourrait vouloir dire pour vous ; `null` si le fait n'appelle pas de lecture particulière. */
export function roleReading(role: WatchRole, s: ReadableSignal): Reading | null {
  const direction = directionOf(s);
  return direction ? READINGS[role]?.[direction] ?? null : null;
}

export type Standing = { risks: number; opportunities: number; total: number; level: "faible" | "modere" | "eleve" | "critique" | null };
const DAYS = 60;
const levelOf = (n: number): Standing["level"] => (n >= 75 ? "critique" : n >= 55 ? "eleve" : n >= 30 ? "modere" : "faible");
const weightOf = (s: ReadableSignal) => s.importance ?? (s.severity === "critique" ? 85 : s.severity === "important" ? 60 : 30);

/** Bilan des 60 derniers jours : risques et occasions, et niveau du risque le plus élevé (même règle que pour les fournisseurs). */
export function watchStanding(role: WatchRole, signals: ReadableSignal[], now = new Date()): Standing {
  const since = new Date(now.getTime() - DAYS * 86_400_000).toISOString().slice(0, 10);
  const recent = signals.filter((s) => (s.event_date ?? "") >= since);
  const read = recent.map((s) => ({ s, r: roleReading(role, s) }));
  const risky = read.filter((x) => x.r?.tone === "risque");
  return {
    risks: risky.length,
    opportunities: read.filter((x) => x.r?.tone === "opportunite").length,
    total: recent.length,
    level: risky.length ? levelOf(Math.max(...risky.map((x) => weightOf(x.s)))) : null,
  };
}
