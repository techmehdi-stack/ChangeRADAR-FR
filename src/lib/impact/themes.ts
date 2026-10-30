import type { NodeType } from "./types";

/**
 * Dictionnaire des thèmes opérationnels. Les termes sont recherchés en début de mot, sans
 * accents (« emballage » trouve « Emballages »). Volontairement explicite et vérifiable :
 * chaque rapprochement affiché à l'utilisateur cite le terme et l'extrait qui l'ont déclenché.
 */
export type Theme = {
  id: string;
  label: string;
  terms: string[];
  /** Fonctions de l'entreprise à associer à l'examen. */
  functions: string[];
  /** Types d'éléments de la cartographie où regarder en priorité. */
  lookAt: NodeType[];
  /** Vérification type proposée, {cible} étant remplacé par l'élément concerné. */
  check: string;
};

export const THEMES: Theme[] = [
  {
    id: "transport",
    label: "Transport et logistique",
    terms: ["transport", "logistique", "marchandises dangereuses", "adr", "poids lourd", "camion", "livraison", "expedition", "fret", "chargement", "entreposage", "stockage", "convoyage", "transporteur", "incoterm"],
    functions: ["Supply chain", "Logistique", "Achats"],
    lookAt: ["flux", "site", "fournisseur"],
    check: "Vérifier si les conditions de transport ou les coûts logistiques de {cible} sont affectés.",
  },
  {
    id: "emballage",
    label: "Emballages",
    terms: ["emballage", "conditionnement", "palette", "carton", "film plastique", "recyclabilite", "recyclable", "ppwr", "rep emballage", "etiquetage", "marquage"],
    functions: ["Achats", "Supply chain", "Qualité / QHSE"],
    lookAt: ["famille", "produit", "fournisseur"],
    check: "Vérifier si les emballages liés à {cible} doivent être revus (matériaux, marquage, filière de recyclage).",
  },
  {
    id: "substances",
    label: "Substances chimiques",
    terms: ["reach", "svhc", "substance", "clp", "fiche de donnees de securite", "fds", "rohs", "cmr", "biocide", "solvant", "pfas", "restriction"],
    functions: ["Qualité / QHSE", "Achats", "Production"],
    lookAt: ["famille", "produit", "fournisseur", "processus"],
    check: "Demander à {cible} la confirmation de conformité (déclaration REACH / FDS à jour).",
  },
  {
    id: "environnement",
    label: "Environnement et installations",
    terms: ["icpe", "installation classee", "dechet", "rejet", "emission", "eaux usees", "effluent", "bruit", "nuisance", "biodiversite", "pollution", "autorisation environnementale", "bilan carbone", "gaz a effet de serre"],
    functions: ["Qualité / QHSE", "Production", "Direction"],
    lookAt: ["processus", "site"],
    check: "Examiner si {cible} est concerné par la nouvelle exigence environnementale (seuils, rubriques, déclarations).",
  },
  {
    id: "documentaire",
    label: "Exigences documentaires fournisseurs",
    terms: ["certificat", "certification", "attestation", "declaration de conformite", "tracabilite", "enregistrement", "audit", "justificatif", "devoir de vigilance", "conservation", "archivage", "dossier technique"],
    functions: ["Achats", "Qualité / QHSE"],
    lookAt: ["fournisseur", "famille", "processus"],
    check: "Vérifier que les documents et enregistrements désormais demandés sont disponibles pour {cible}.",
  },
  {
    id: "energie",
    label: "Énergie",
    terms: ["energie", "electricite", "gaz naturel", "carburant", "efficacite energetique", "audit energetique", "consommation energetique", "chauffage"],
    functions: ["Production", "Direction", "Achats"],
    lookAt: ["site", "processus"],
    check: "Évaluer l'effet sur les consommations ou les coûts énergétiques de {cible}.",
  },
  {
    id: "sst",
    label: "Santé et sécurité au travail",
    terms: ["salarie", "travailleur", "exposition", "valeur limite", "epi", "equipement de protection", "machine", "equipement de travail", "risque professionnel", "accident du travail", "suivi medical", "habilitation", "autorisation de conduite"],
    functions: ["Qualité / QHSE", "Production", "Ressources humaines"],
    lookAt: ["processus", "site"],
    check: "Vérifier l'évaluation des risques et les habilitations pour {cible}.",
  },
  {
    id: "douane",
    label: "Douane et commerce international",
    terms: ["douane", "origine", "tarif douanier", "nomenclature douaniere", "macf", "ajustement carbone", "double usage", "embargo", "importation", "exportation", "droits de douane"],
    functions: ["Supply chain", "Achats", "Juridique"],
    lookAt: ["fournisseur", "flux", "famille"],
    check: "Vérifier l'origine, le classement douanier et les formalités pour {cible}.",
  },
  {
    id: "qualite",
    label: "Qualité et normes",
    terms: ["iso 9001", "en 9100", "iatf", "norme", "non conformite", "controle qualite", "controle documentaire", "specification", "cahier des charges", "qualification", "homologation"],
    functions: ["Qualité / QHSE", "Production", "Achats"],
    lookAt: ["processus", "produit", "fournisseur"],
    check: "Vérifier si les procédures et contrôles qualité de {cible} doivent être mis à jour.",
  },
  {
    id: "donnees",
    label: "Données et cybersécurité",
    terms: ["donnees personnelles", "rgpd", "cybersecurite", "nis2", "sous traitant de donnees", "hebergement", "cookie"],
    functions: ["Juridique", "Direction"],
    lookAt: ["fournisseur", "processus"],
    check: "Vérifier le traitement des données confié à {cible} et les clauses contractuelles.",
  },
];

export const THEME_BY_ID = Object.fromEntries(THEMES.map((t) => [t.id, t])) as Record<string, Theme>;
