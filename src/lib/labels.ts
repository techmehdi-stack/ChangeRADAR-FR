export const ALERT_STATUS = {
  nouveau: { label: "Nouveau", color: "blue" },
  a_examiner: { label: "À examiner", color: "amber" },
  traite: { label: "Traité", color: "green" },
  ignore: { label: "Ignoré", color: "gray" },
} as const;
export type AlertStatus = keyof typeof ALERT_STATUS;

export const SEVERITY = {
  info: { label: "Information", color: "gray" },
  important: { label: "Important", color: "amber" },
  critique: { label: "Critique", color: "red" },
} as const;

export const SOURCE_STATUS = {
  active: { label: "Active", color: "green" },
  inactive: { label: "Désactivée", color: "gray" },
  error: { label: "En erreur", color: "red" },
} as const;

export const RUN_RESULT: Record<string, { label: string; color: "gray" | "blue" | "green" | "amber" | "red" }> = {
  running: { label: "En cours", color: "blue" },
  unchanged: { label: "Contenu inchangé", color: "gray" },
  changed: { label: "Document modifié", color: "amber" },
  new_document: { label: "Nouveau document", color: "blue" },
  error: { label: "Erreur de collecte", color: "red" },
};

export const FREQUENCY = { hourly: "Toutes les heures", daily: "Quotidienne", weekly: "Hebdomadaire" } as const;

export const CATEGORIES = [
  "Réglementation", "Réglementation FR", "Droit UE", "Environnement", "Santé & sécurité au travail", "Sécurité produits",
  "Aéronautique", "Normes & référentiels", "Fiscal & douane", "Social & entreprise", "Données personnelles",
  "Marchés publics", "Fournisseurs", "Démonstration", "Autre",
];

/** Secteurs (CDC V1.0 §1.2 — marché multisectoriel) : industrie, puis agriculture, commerce et services. */
export const SECTORS = [
  "Automobile", "Aéronautique et défense", "Agroalimentaire", "Chimie et plasturgie", "Métallurgie et mécanique",
  "Équipements industriels", "Électronique et électrique", "Textile", "Matériaux et construction", "Énergie",
  "Pharmacie et santé", "Logistique et transport", "Environnement, eau et déchets", "Agriculture et pêche",
  "Commerce et distribution", "Hôtellerie, restauration et tourisme", "Numérique et télécoms", "Conseil et services aux entreprises",
  "Finance et assurance", "Immobilier", "Santé et action sociale", "Éducation et formation", "Communication et médias",
  "Culture, sport et loisirs", "Services et artisanat de proximité", "Autre industrie",
];

export const EMPLOYEE_RANGES: Array<{ value: string; label: string }> = [
  { value: "1-9", label: "1 à 9 salariés" },
  { value: "10-49", label: "10 à 49 salariés" },
  { value: "50-249", label: "50 à 249 salariés (PME)" },
  { value: "250-999", label: "250 à 999 salariés (ETI)" },
  { value: "1000-4999", label: "1 000 à 4 999 salariés (ETI)" },
  { value: "5000+", label: "5 000 salariés et plus" },
];

export const COUNTRIES: Array<{ code: string; label: string }> = [
  { code: "FR", label: "France" }, { code: "BE", label: "Belgique" }, { code: "CH", label: "Suisse" }, { code: "LU", label: "Luxembourg" },
  { code: "DE", label: "Allemagne" }, { code: "ES", label: "Espagne" }, { code: "IT", label: "Italie" }, { code: "PT", label: "Portugal" },
  { code: "NL", label: "Pays-Bas" }, { code: "PL", label: "Pologne" }, { code: "CZ", label: "Tchéquie" }, { code: "RO", label: "Roumanie" },
  { code: "GB", label: "Royaume-Uni" }, { code: "MA", label: "Maroc" }, { code: "TN", label: "Tunisie" }, { code: "TR", label: "Turquie" },
  { code: "US", label: "États-Unis" }, { code: "CA", label: "Canada" }, { code: "MX", label: "Mexique" }, { code: "BR", label: "Brésil" },
  { code: "CN", label: "Chine" }, { code: "IN", label: "Inde" }, { code: "JP", label: "Japon" }, { code: "KR", label: "Corée du Sud" },
];
/** Libellés complémentaires pour l'affichage (pays cités dans les publications, hors liste de saisie). */
const MORE_COUNTRIES: Record<string, string> = {
  AT: "Autriche", SE: "Suède", DK: "Danemark", FI: "Finlande", NO: "Norvège", IE: "Irlande", HU: "Hongrie", SK: "Slovaquie",
  SI: "Slovénie", BG: "Bulgarie", GR: "Grèce", HR: "Croatie", EE: "Estonie", LV: "Lettonie", LT: "Lituanie", CY: "Chypre", MT: "Malte",
  TH: "Thaïlande", VN: "Viêt Nam", TW: "Taïwan", ID: "Indonésie", MY: "Malaisie", SG: "Singapour", PH: "Philippines", PK: "Pakistan",
  BD: "Bangladesh", DZ: "Algérie", EG: "Égypte", ZA: "Afrique du Sud", AU: "Australie", NZ: "Nouvelle-Zélande", RU: "Russie",
  UA: "Ukraine", BY: "Biélorussie", IR: "Iran", IL: "Israël", SA: "Arabie saoudite", AE: "Émirats arabes unis", AR: "Argentine",
  CL: "Chili", CO: "Colombie", PE: "Pérou", EU: "Union européenne",
};
export const COUNTRY_LABEL = { ...MORE_COUNTRIES, ...Object.fromEntries(COUNTRIES.map((c) => [c.code, c.label])) } as Record<string, string>;

/** Fonctions utilisateur (CDC V1.0 §1.2 — directions ciblées). */
export const JOB_FUNCTIONS = [
  "Direction générale", "Supply chain", "Achats", "Approvisionnements", "Finance", "Risques et conformité",
  "Qualité / QHSE", "Production", "Juridique", "Autre",
];

/** Fonctions concernées par la veille (sélection multiple à l'onboarding). */
export const FUNCTIONS = ["Direction", "Supply chain", "Achats", "Approvisionnements", "Finance", "Risques et conformité", "Qualité / QHSE", "Production"];

export const VIGILANCE = {
  aucun: { label: "Aucun signal", color: "green" },
  surveiller: { label: "À surveiller", color: "amber" },
  alerte: { label: "Alerte", color: "red" },
} as const;

export const CRITICALITY = { faible: "Faible", moyenne: "Moyenne", haute: "Haute" } as const;

export const SUPPLIER_CATEGORIES = ["Fournisseur direct", "Sous-traitant", "Prestataire", "Transporteur", "Autre"];

/** Tranches d'effectif salarié INSEE. */
export const EFFECTIF: Record<string, string> = {
  NN: "Non renseigné", "00": "0 salarié", "01": "1 à 2", "02": "3 à 5", "03": "6 à 9", "11": "10 à 19", "12": "20 à 49",
  "21": "50 à 99", "22": "100 à 199", "31": "200 à 249", "32": "250 à 499", "41": "500 à 999", "42": "1 000 à 1 999",
  "51": "2 000 à 4 999", "52": "5 000 à 9 999", "53": "10 000 et plus",
};

export const COMPANY_CATEGORY: Record<string, string> = { PME: "PME", ETI: "ETI", GE: "Grande entreprise" };

export function formatEuros(n: number | null | undefined): string {
  if (typeof n !== "number") return "—";
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
}

export function formatDate(d: string | null | undefined, withTime = true): string {
  if (!d) return "—";
  return new Date(d).toLocaleString("fr-FR", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
    timeZone: "Europe/Paris",
  });
}
