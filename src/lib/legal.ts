/**
 * Informations légales de l'éditeur, à compléter AVANT l'ouverture au public.
 * Tant qu'un champ est vide, les pages légales l'affichent « à compléter » (visible, jamais inventé).
 * Les textes (mentions légales, confidentialité, CGV) sont des modèles à faire relire par un juriste.
 */
export const LEGAL = {
  /** Version des CGV et de la politique de confidentialité : enregistrée lors de l'acceptation à l'inscription. */
  version: "2026-10-31",
  updatedAt: "31 octobre 2026",
  editor: {
    /** Raison sociale ou nom de l'entrepreneur individuel. */
    name: "",
    /** Forme juridique : SAS, SARL, EI… */
    legalForm: "",
    /** Capital social (sociétés). */
    capital: "",
    /** Adresse du siège social. */
    address: "",
    /** Numéro SIREN et ville du RCS (ou RNE pour un entrepreneur individuel). */
    siren: "",
    rcs: "",
    /** Numéro de TVA intracommunautaire. */
    vat: "",
    /** Directeur ou directrice de la publication (personne physique). */
    publicationDirector: "",
    /** Adresse de contact générale. */
    email: "",
    phone: "",
  },
  /** Contact pour les demandes relatives aux données personnelles (DPO si désigné, sinon le responsable). */
  privacyEmail: "",
  /** Ville du tribunal de commerce compétent (en principe celle du siège). */
  courtCity: "",
  /** Hébergeurs : adresses à reprendre des contrats de service (mention obligatoire, LCEN art. 6). */
  hosts: [
    { role: "Hébergement de l'application", name: "Vercel Inc.", address: "", website: "https://vercel.com" },
    { role: "Base de données, authentification et fichiers", name: "Supabase Inc.", address: "", website: "https://supabase.com", note: "Projet hébergé dans une région de l'Union européenne." },
  ],
  /** Sous-traitants traitant des données personnelles (politique de confidentialité, annexe des CGV). */
  processors: [
    { name: "Supabase", purpose: "Base de données, authentification, stockage des fichiers importés", location: "Union européenne (région du projet)" },
    { name: "Vercel", purpose: "Hébergement et exécution de l'application", location: "Réseau mondial ; société établie aux États-Unis" },
    { name: "Resend", purpose: "Envoi des e-mails (alertes, invitations, réinitialisation)", location: "Société établie aux États-Unis" },
    { name: "Anthropic", purpose: "Assistant IA et classification (uniquement si l'option est activée)", location: "Société établie aux États-Unis" },
    // À confirmer avant mise en production : localisation exacte de la société (Event Registry, Slovénie selon ses mentions).
    { name: "NewsData.io (ou NewsAPI.ai, selon le fournisseur retenu)", purpose: "Recherche d'actualité : reçoit les noms des entreprises et fournisseurs suivis et des mots-clés de matières, aucune donnée personnelle", location: "À confirmer avant mise en production" },
    { name: "GDELT Project", purpose: "Recherche d'actualité : reçoit les noms des fournisseurs suivis (requêtes groupées), aucune donnée personnelle", location: "Service établi aux États-Unis" },
  ],
  /** Durée de conservation des données d'une organisation après la fin de l'essai sans abonnement. */
  retentionAfterTrialDays: 90,
} as const;

/** Champs obligatoires des mentions légales encore vides (affichés sur les pages et contrôlés par les tests). */
export function missingLegalFields(): string[] {
  const e = LEGAL.editor;
  const required: Array<[string, string]> = [
    ["raison sociale", e.name], ["forme juridique", e.legalForm], ["adresse du siège", e.address], ["SIREN", e.siren],
    ["directeur de la publication", e.publicationDirector], ["e-mail de contact", e.email], ["e-mail données personnelles", LEGAL.privacyEmail],
    ["ville du tribunal compétent", LEGAL.courtCity], ...LEGAL.hosts.map((h) => [`adresse de ${h.name}`, h.address] as [string, string]),
  ];
  return required.filter(([, v]) => !v.trim()).map(([k]) => k);
}
