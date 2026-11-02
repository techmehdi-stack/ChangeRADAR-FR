import { fold, hasTerm } from "@/lib/impact/text";

/**
 * Analyse par règles (toujours disponible, sans IA) : type d'événement et catégorie de risque déduits du TITRE.
 * Les faits se limitent à ce que la source publie ; tout impact est une hypothèse, à vérifier.
 */
export type RiskCategory = "financier" | "industriel" | "logistique" | "geopolitique" | "reglementaire" | "environnemental" | "social" | "dependance" | "information";

type Rule = { type: string; label: string; category: RiskCategory; severity: number; terms: string[] };

export const EVENT_RULES: Rule[] = [
  { type: "procedure_collective", label: "Procédure collective", category: "financier", severity: 95, terms: ["redressement judiciaire", "liquidation judiciaire", "procedure de sauvegarde", "mise en liquidation", "depot de bilan", "cessation de paiements", "faillite", "bankruptcy", "insolvency", "chapter 11", "receivership", "insolvenz"] },
  { type: "fermeture_site", label: "Fermeture ou arrêt de site", category: "industriel", severity: 85, terms: ["fermeture d usine", "fermeture de l usine", "fermeture du site", "ferme son usine", "ferme son site", "arret de production", "arret de la production", "cessation d activite", "plant closure", "closes plant", "close plant", "halts production", "production halt", "shut down"] },
  { type: "sinistre", label: "Incendie, explosion ou accident", category: "industriel", severity: 80, terms: ["incendie", "explosion", "inondation", "effondrement", "accident industriel", "fire at", "blaze", "explosion at", "flood"] },
  { type: "cyberattaque", label: "Cyberattaque", category: "industriel", severity: 75, terms: ["cyberattaque", "rancongiciel", "ransomware", "cyber attaque", "cyberattack", "piratage", "hacked"] },
  { type: "difficultes", label: "Difficultés financières", category: "financier", severity: 65, terms: ["difficultes financieres", "en difficulte", "pertes", "perte nette", "endettement", "plan de restructuration", "restructuration", "avertissement sur resultats", "profit warning", "net loss", "operating loss", "losses", "debt", "restructuring", "chomage partiel"] },
  { type: "penurie", label: "Pénurie ou retard d'approvisionnement", category: "logistique", severity: 70, terms: ["penurie", "rupture d approvisionnement", "rupture de stock", "retards de livraison", "difficultes d approvisionnement", "force majeure", "shortage", "supply disruption", "delivery delays", "supply chain disruption"] },
  { type: "social", label: "Grève ou plan social", category: "social", severity: 60, terms: ["greve", "mouvement social", "plan social", "licenciements", "suppressions de postes", "suppression de postes", "pse", "strike", "walkout", "layoffs", "job cuts"] },
  { type: "sanctions", label: "Sanctions, douane ou restrictions commerciales", category: "geopolitique", severity: 65, terms: ["sanctions", "embargo", "droits de douane", "antidumping", "anti dumping", "restrictions a l exportation", "interdiction d exporter", "tariffs", "export ban", "export controls", "sanctioned"] },
  { type: "rappel_produit", label: "Rappel de produit ou non-conformité", category: "reglementaire", severity: 55, terms: ["rappel de produits", "rappel produit", "non conformite", "non conforme", "retrait du marche", "recall", "recalls", "non compliance"] },
  { type: "enquete", label: "Enquête, amende ou litige", category: "reglementaire", severity: 55, terms: ["mise en examen", "amende", "condamne", "condamnation", "enquete", "perquisition", "proces", "fined", "investigation", "lawsuit", "probe"] },
  { type: "environnement", label: "Pollution ou mise en demeure environnementale", category: "environnemental", severity: 55, terms: ["pollution", "mise en demeure", "fuite", "rejets", "contamination", "spill", "leak", "pollution incident"] },
  { type: "changement_controle", label: "Rachat, cession ou fusion", category: "dependance", severity: 40, terms: ["rachat", "rachete", "acquisition", "acquiert", "cession", "cede", "fusion", "reprise", "repreneur", "takeover", "acquires", "acquired", "merger", "buys", "sold to"] },
  { type: "developpement", label: "Investissement ou développement", category: "information", severity: 10, terms: ["investissement", "investit", "nouvelle usine", "extension", "inaugure", "recrute", "contrat", "invests", "new plant", "expansion", "wins contract"] },
];

export type RuleAnalysis = { type: string; label: string; category: RiskCategory; severity: number; matchedTerm: string | null };

/** Événement le plus grave décrit par le titre (fonction pure, testée). Sans mot reconnu : simple mention. */
export function analyzeTitle(title: string): RuleAnalysis {
  const t = fold(title);
  let best: RuleAnalysis = { type: "mention", label: "Mention dans la presse", category: "information", severity: 10, matchedTerm: null };
  for (const r of EVENT_RULES) {
    const term = r.terms.find((x) => hasTerm(t, x));
    if (term && r.severity > best.severity) best = { type: r.type, label: r.label, category: r.category, severity: r.severity, matchedTerm: term };
  }
  return best;
}

/** Hypothèses d'impact par catégorie : jamais présentées comme des faits. */
export const HYPOTHESES: Record<RiskCategory, string[]> = {
  financier: ["La situation financière du fournisseur pourrait affecter sa capacité à livrer ou à honorer ses engagements.", "Des conditions de paiement ou d'acompte pourraient être demandées."],
  industriel: ["La capacité de production du fournisseur pourrait être réduite pendant une durée inconnue.", "Les délais de livraison des articles concernés pourraient s'allonger."],
  logistique: ["Les livraisons pourraient être retardées ou réduites.", "Les stocks de sécurité pourraient être sollicités."],
  geopolitique: ["Les coûts d'achat ou les délais pourraient augmenter (droits, restrictions, sanctions).", "L'origine de certains produits pourrait devoir être vérifiée."],
  reglementaire: ["Des produits livrés pourraient être concernés par une non-conformité ou un rappel.", "Une vérification de conformité des lots reçus pourrait être nécessaire."],
  environnemental: ["Une décision administrative pourrait limiter l'activité du site concerné.", "Votre devoir de vigilance pourrait vous amener à demander des explications."],
  social: ["Un mouvement social pourrait perturber la production ou les expéditions.", "Les délais pourraient s'allonger pendant le mouvement."],
  dependance: ["Un changement d'actionnaire peut modifier les tarifs, les conditions commerciales ou la gamme.", "La continuité du contrat et des interlocuteurs est à vérifier."],
  information: ["Information à suivre, sans impact identifié à ce stade."],
};

export const RECOMMENDATIONS: Record<RiskCategory, string> = {
  financier: "Contacter le fournisseur pour faire le point, vérifier les commandes en cours et préparer une source alternative pour les articles critiques.",
  industriel: "Demander au fournisseur l'impact sur ses livraisons, vérifier la couverture de stock des articles concernés.",
  logistique: "Vérifier les dates de livraison confirmées et la couverture de stock ; anticiper les commandes si nécessaire.",
  geopolitique: "Vérifier l'origine des produits et l'impact sur les coûts ; consulter le Radar pour les textes officiels correspondants.",
  reglementaire: "Vérifier si des lots reçus sont concernés et demander les justificatifs de conformité.",
  environnemental: "Demander au fournisseur des explications et les mesures prises (devoir de vigilance).",
  social: "Demander au fournisseur un point sur la continuité des livraisons pendant le mouvement.",
  dependance: "Vérifier les clauses de changement de contrôle du contrat et confirmer les conditions commerciales.",
  information: "Aucune action requise : information à suivre.",
};
