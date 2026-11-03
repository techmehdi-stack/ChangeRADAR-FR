import { fold, hasTerm } from "@/lib/impact/text";

/**
 * Qualification par règles (toujours disponible, sans IA) d'un événement d'après son TITRE. Intelligence économique à
 * 360° : tout événement est conservé et qualifié (domaine, polarité, importance de base), y compris les actualités
 * positives, les opportunités et les signaux faibles. Les règles qualifient ; elles n'écartent rien.
 */
export type EventDomain =
  | "economie_finance" | "strategie_gouvernance" | "commercial" | "clients_contrats" | "fournisseurs_partenaires" | "industrie_production"
  | "investissements" | "rh_social" | "technologie_innovation" | "juridique_reglementaire" | "environnement_rse" | "geopolitique_commerce"
  | "transport_logistique" | "cybersecurite" | "reputation" | "fusions_acquisitions" | "autre";
export type Polarity = "positif" | "neutre" | "negatif" | "incertain";
export type Signal = "risque" | "opportunite" | "les_deux" | "neutre" | "incertain";
/** Ancienne catégorie de risque (colonne conservée pour compatibilité). */
export type RiskCategory = "financier" | "industriel" | "logistique" | "geopolitique" | "reglementaire" | "environnemental" | "social" | "dependance" | "information";

type Rule = { type: string; label: string; domain: EventDomain; polarity: Polarity; severity: number; terms: string[] };

/** Règles par ordre d'importance de base décroissante ; la plus importante qui correspond l'emporte. */
export const EVENT_RULES: Rule[] = [
  { type: "procedure_collective", label: "Procédure collective", domain: "economie_finance", polarity: "negatif", severity: 95, terms: ["redressement judiciaire", "liquidation judiciaire", "procedure de sauvegarde", "mise en liquidation", "depot de bilan", "cessation de paiements", "faillite", "bankruptcy", "insolvency", "chapter 11", "receivership", "insolvenz"] },
  { type: "fermeture_site", label: "Fermeture ou arrêt de site", domain: "industrie_production", polarity: "negatif", severity: 85, terms: ["fermeture d usine", "fermeture de l usine", "fermeture du site", "ferme son usine", "ferme son site", "arret de production", "arret de la production", "cessation d activite", "ferme cette usine", "ferme l usine", "ferme une usine", "ferme ses usines", "ferme deux usines", "ferme le site", "ferme son centre", "fermer l usine", "fermer son usine", "fermera son usine", "fermera l usine", "fermeture de son usine", "fermeture d une usine", "fermeture de site", "fermeture de deux usines", "mise a l arret", "usine a l arret", "chomage technique", "plant closure", "closes plant", "close plant", "halts production", "production halt", "shut down"] },
  { type: "sinistre", label: "Incendie, explosion, vol ou accident", domain: "industrie_production", polarity: "negatif", severity: 80, terms: ["incendie", "explosion", "inondation", "effondrement", "accident industriel", "prejudice estime", "cambriolage", "derobe", "derobes", "volees", "vol de cables", "vol de marchandises", "vol de pieces", "vol de modules", "vol de batteries", "vol de cellules", "sabotage", "malveillance", "fire at", "blaze", "explosion at", "flood"] },
  { type: "cyberattaque", label: "Cyberattaque", domain: "cybersecurite", polarity: "negatif", severity: 75, terms: ["cyberattaque", "rancongiciel", "ransomware", "cyber attaque", "cyberattack", "piratage", "hacked", "fuite de donnees", "data breach"] },
  { type: "penurie", label: "Pénurie ou retard d'approvisionnement", domain: "transport_logistique", polarity: "negatif", severity: 70, terms: ["penurie", "rupture d approvisionnement", "rupture de stock", "retards de livraison", "difficultes d approvisionnement", "problemes d approvisionnement", "tensions sur l approvisionnement", "manque de pieces", "manque de composants", "penurie de pieces", "perturbent les lignes", "perturbe la production", "production perturbee", "usines perturbees", "lignes a l arret", "force majeure", "parts shortage", "shortage", "supply disruption", "delivery delays", "supply chain disruption"] },
  { type: "difficultes", label: "Difficultés financières", domain: "economie_finance", polarity: "negatif", severity: 65, terms: ["difficultes financieres", "en difficulte", "pertes", "perte nette", "endettement", "plan de restructuration", "restructuration", "avertissement sur resultats", "profit warning", "net loss", "operating loss", "losses", "debt", "restructuring", "chomage partiel"] },
  { type: "sanctions", label: "Sanctions, douane ou restrictions commerciales", domain: "geopolitique_commerce", polarity: "negatif", severity: 65, terms: ["sanctions", "embargo", "droits de douane", "antidumping", "anti dumping", "restrictions a l exportation", "interdiction d exporter", "tariffs", "export ban", "export controls", "sanctioned"] },
  { type: "reputation", label: "Polémique ou atteinte à la réputation", domain: "reputation", polarity: "negatif", severity: 60, terms: ["polemique", "scandale", "boycott", "bad buzz", "controverse", "scandal", "controversy", "backlash"] },
  { type: "social", label: "Grève ou plan social", domain: "rh_social", polarity: "negatif", severity: 60, terms: ["greve", "mouvement social", "plan social", "licenciements", "suppressions de postes", "suppression de postes", "suppressions d emplois", "suppression d emplois", "emplois menaces", "postes menaces", "plan de sauvegarde de l emploi", "rupture conventionnelle collective", "pse", "strike", "walkout", "layoffs", "job cuts"] },
  { type: "rappel_produit", label: "Rappel de produit ou non-conformité", domain: "juridique_reglementaire", polarity: "negatif", severity: 55, terms: ["rappel de produits", "rappel produit", "non conformite", "non conforme", "retrait du marche", "recall", "recalls", "non compliance"] },
  { type: "enquete", label: "Enquête, amende ou litige", domain: "juridique_reglementaire", polarity: "negatif", severity: 55, terms: ["mise en examen", "amende", "condamne", "condamnation", "enquete", "perquisition", "proces", "fined", "investigation", "lawsuit", "probe"] },
  { type: "pollution", label: "Pollution ou mise en demeure environnementale", domain: "environnement_rse", polarity: "negatif", severity: 55, terms: ["pollution", "mise en demeure", "contamination", "spill", "leak", "pollution incident"] },
  { type: "fusion_acquisition", label: "Rachat, cession ou fusion", domain: "fusions_acquisitions", polarity: "incertain", severity: 50, terms: ["rachat", "rachete", "acquisition", "acquiert", "cession", "cede", "fusion", "repreneur", "takeover", "acquires", "acquired", "merger", "buys", "sold to"] },
  { type: "contrat", label: "Contrat, commande ou partenariat", domain: "clients_contrats", polarity: "positif", severity: 45, terms: ["contrat", "commande", "remporte", "signe un", "signe avec", "partenariat", "alliance", "accord avec", "wins contract", "contract", "order from", "partnership", "agreement with"] },
  { type: "investissement", label: "Investissement ou extension", domain: "investissements", polarity: "positif", severity: 45, terms: ["investit", "investissement", "nouvelle usine", "nouveau site", "accelere sa croissance", "ouverture d une usine", "ouvre une usine", "ouverture d un site", "extension", "inaugure", "agrandit", "invests", "investment", "new plant", "new factory", "expansion"] },
  { type: "gouvernance", label: "Changement de direction ou de stratégie", domain: "strategie_gouvernance", polarity: "neutre", severity: 40, terms: ["nomme", "nommee", "nouveau directeur", "nouvelle directrice", "nouveau president", "nouveau pdg", "demission", "quitte la direction", "strategie", "plan strategique", "appointed", "appoints", "steps down", "new ceo", "strategy"] },
  { type: "resultats_hausse", label: "Résultats ou activité en hausse", domain: "economie_finance", polarity: "positif", severity: 40, terms: ["chiffre d affaires en hausse", "en croissance", "croissance de", "benefice en hausse", "resultats record", "croissance a deux chiffres", "forte croissance", "solide performance", "croissance organique", "croissance dans", "depasse les previsions", "releve ses objectifs", "releve ses previsions", "hausse des ventes", "ventes progressent", "revenue up", "profit rises", "record revenue", "record sales", "record results", "beats estimates", "raises guidance", "raises outlook", "sales rise"] },
  { type: "resultats_baisse", label: "Objectifs ou prévisions en baisse", domain: "economie_finance", polarity: "negatif", severity: 50, terms: ["abaisse ses objectifs", "abaisse ses previsions", "revoit a la baisse", "en recul", "chiffre d affaires en baisse", "baisse des ventes", "lowers guidance", "cuts outlook", "misses estimates", "sales fall", "revenue falls"] },
  { type: "innovation", label: "Innovation ou nouveau produit", domain: "technologie_innovation", polarity: "positif", severity: 35, terms: ["innovation", "innove", "brevet", "nouveau produit", "nouvelle gamme", "lance", "devoile", "recherche et developpement", "launches", "unveils", "patent", "new product"] },
  { type: "resultats", label: "Publication de résultats", domain: "economie_finance", polarity: "neutre", severity: 30, terms: ["resultats", "chiffre d affaires", "resultats annuels", "resultats semestriels", "results", "revenue", "sales"] },
  { type: "recrutement", label: "Recrutement ou créations d'emplois", domain: "rh_social", polarity: "positif", severity: 30, terms: ["recrute", "recrutement", "embauche", "creations d emplois", "hiring", "new jobs"] },
  { type: "rse", label: "Engagement environnemental ou RSE", domain: "environnement_rse", polarity: "positif", severity: 30, terms: ["decarbonation", "neutralite carbone", "bas carbone", "iso 14001", "certification", "recyclage", "energies renouvelables", "decarbonisation", "net zero", "renewable"] },
  { type: "commercial", label: "Activité commerciale", domain: "commercial", polarity: "neutre", severity: 25, terms: ["salon", "nouveau client", "export", "tarifs", "trade show", "pricing"] },
  { type: "fournisseurs", label: "Fournisseurs ou partenaires", domain: "fournisseurs_partenaires", polarity: "neutre", severity: 25, terms: ["fournisseur", "fournisseurs", "sous traitant", "approvisionnement", "supplier", "suppliers", "sourcing"] },
  { type: "logistique", label: "Transport et logistique", domain: "transport_logistique", polarity: "neutre", severity: 25, terms: ["logistique", "entrepot", "plateforme logistique", "livraison", "logistics", "warehouse", "shipping"] },
];

export type RuleAnalysis = { type: string; label: string; domain: EventDomain; polarity: Polarity; severity: number; matchedTerm: string | null };

/** Qualification du titre (fonction pure, testée). Sans mot reconnu : mention, conservée et notée faible. */
export function analyzeTitle(title: string): RuleAnalysis {
  const t = fold(title);
  let best: RuleAnalysis = { type: "mention", label: "Mention dans la presse", domain: "autre", polarity: "neutre", severity: 15, matchedTerm: null };
  for (const r of EVENT_RULES) {
    const term = r.terms.find((x) => hasTerm(t, x));
    if (term && r.severity > best.severity) best = { type: r.type, label: r.label, domain: r.domain, polarity: r.polarity, severity: r.severity, matchedTerm: term };
  }
  return best;
}

export function signalOf(p: Polarity): Signal {
  return p === "negatif" ? "risque" : p === "positif" ? "opportunite" : p === "incertain" ? "incertain" : "neutre";
}

/** Correspondance avec l'ancienne catégorie de risque. */
export function legacyCategory(d: EventDomain, p: Polarity): RiskCategory {
  if (p === "positif" || p === "neutre") return "information";
  const map: Partial<Record<EventDomain, RiskCategory>> = {
    economie_finance: "financier", industrie_production: "industriel", cybersecurite: "industriel", transport_logistique: "logistique",
    geopolitique_commerce: "geopolitique", juridique_reglementaire: "reglementaire", environnement_rse: "environnemental", rh_social: "social",
    fusions_acquisitions: "dependance", fournisseurs_partenaires: "dependance", reputation: "reglementaire",
  };
  return map[d] ?? "information";
}

/** Part des conséquences opérationnelles possibles selon le domaine (achats, production, approvisionnement), de 0 à 2. */
export const DOMAIN_REACH: Record<EventDomain, [number, number, number]> = {
  economie_finance: [2, 1, 2], strategie_gouvernance: [1, 0, 1], commercial: [1, 0, 0], clients_contrats: [1, 0, 1], fournisseurs_partenaires: [1, 1, 2],
  industrie_production: [1, 2, 2], investissements: [1, 1, 1], rh_social: [0, 1, 2], technologie_innovation: [1, 1, 0], juridique_reglementaire: [1, 2, 1],
  environnement_rse: [1, 1, 1], geopolitique_commerce: [2, 0, 1], transport_logistique: [1, 1, 2], cybersecurite: [1, 1, 2], reputation: [1, 0, 0],
  fusions_acquisitions: [2, 0, 1], autre: [0, 0, 0],
};

/** Hypothèses par domaine et polarité : jamais présentées comme des faits. */
export function hypothesesFor(d: EventDomain, p: Polarity): string[] {
  if (p === "positif") {
    const pos: Partial<Record<EventDomain, string>> = {
      investissements: "Une capacité ou un site supplémentaire pourrait améliorer la disponibilité ou les délais du fournisseur.",
      clients_contrats: "Un nouveau contrat pourrait renforcer le fournisseur, ou mobiliser ses capacités au détriment d'autres clients.",
      technologie_innovation: "Une innovation pourrait offrir une opportunité d'achat (produit, procédé, coût) à évaluer.",
      economie_finance: "Une situation financière solide réduit, en principe, le risque de défaillance.",
      rh_social: "Des recrutements peuvent signaler une hausse d'activité ou de capacité.",
      environnement_rse: "Un engagement environnemental peut faciliter vos propres objectifs (bilan carbone, devoir de vigilance).",
    };
    return [pos[d] ?? "Information favorable à suivre ; impact sur vos achats non établi."];
  }
  if (p === "neutre") return ["Information à suivre ; aucun impact sur vos achats n'est établi à ce stade."];
  const neg: Partial<Record<EventDomain, string[]>> = {
    economie_finance: ["La situation financière du fournisseur pourrait affecter sa capacité à livrer ou à honorer ses engagements.", "Des conditions de paiement ou d'acompte pourraient être demandées."],
    industrie_production: ["La capacité de production du fournisseur pourrait être réduite pendant une durée inconnue.", "Les délais de livraison des articles concernés pourraient s'allonger."],
    cybersecurite: ["Les commandes, la facturation ou les expéditions du fournisseur pourraient être perturbées.", "Des échanges de données avec le fournisseur pourraient devoir être sécurisés."],
    transport_logistique: ["Les livraisons pourraient être retardées ou réduites.", "Les stocks de sécurité pourraient être sollicités."],
    geopolitique_commerce: ["Les coûts d'achat ou les délais pourraient augmenter (droits, restrictions, sanctions).", "L'origine de certains produits pourrait devoir être vérifiée."],
    juridique_reglementaire: ["Des produits livrés pourraient être concernés par une non-conformité ou une procédure.", "Une vérification de conformité des lots reçus pourrait être nécessaire."],
    environnement_rse: ["Une décision administrative pourrait limiter l'activité du site concerné.", "Votre devoir de vigilance pourrait vous amener à demander des explications."],
    rh_social: ["Un mouvement social pourrait perturber la production ou les expéditions."],
    reputation: ["Une atteinte à la réputation du fournisseur pourrait rejaillir sur ses clients."],
    fusions_acquisitions: ["Un changement d'actionnaire peut modifier les tarifs, les conditions commerciales ou la gamme."],
  };
  if (p === "incertain") return [...(neg[d] ?? []), "L'effet de cet événement (favorable ou défavorable) reste incertain à ce stade."];
  return neg[d] ?? ["Événement défavorable dont l'effet sur vos achats reste à apprécier."];
}

export function recommendationFor(d: EventDomain, p: Polarity): string {
  if (p === "neutre") return "Aucune action requise : information à suivre.";
  if (p === "positif") return d === "technologie_innovation" || d === "investissements" ? "Évaluer l'opportunité avec le fournisseur (capacité, nouveaux produits, conditions)." : "Information favorable : aucune action requise, à suivre.";
  const rec: Partial<Record<EventDomain, string>> = {
    economie_finance: "Contacter le fournisseur pour faire le point, vérifier les commandes en cours et préparer une source alternative pour les articles critiques.",
    industrie_production: "Demander au fournisseur l'impact sur ses livraisons, vérifier la couverture de stock des articles concernés.",
    cybersecurite: "Vérifier avec le fournisseur l'état de ses commandes et expéditions ; rester vigilant sur les échanges (factures, changements de coordonnées bancaires).",
    transport_logistique: "Vérifier les dates de livraison confirmées et la couverture de stock ; anticiper les commandes si nécessaire.",
    geopolitique_commerce: "Vérifier l'origine des produits et l'impact sur les coûts ; consulter le Radar pour les textes officiels correspondants.",
    juridique_reglementaire: "Vérifier si des lots reçus sont concernés et demander les justificatifs de conformité.",
    environnement_rse: "Demander au fournisseur des explications et les mesures prises (devoir de vigilance).",
    rh_social: "Demander au fournisseur un point sur la continuité des livraisons pendant le mouvement.",
    reputation: "Suivre l'évolution et apprécier le risque d'image lié à ce fournisseur.",
    fusions_acquisitions: "Vérifier les clauses de changement de contrôle du contrat et confirmer les conditions commerciales.",
  };
  return rec[d] ?? "Apprécier l'effet de l'événement avec le fournisseur.";
}
