/**
 * Informations légales de l'éditeur, à compléter AVANT l'ouverture au public.
 * Tant qu'un champ est vide, les pages légales l'affichent « à compléter » (visible, jamais inventé).
 * Les textes (mentions légales, confidentialité, CGV) sont des modèles à faire relire par un juriste.
 */
export const LEGAL = {
  /** Version des CGV et de la politique de confidentialité : enregistrée lors de l'acceptation à l'inscription. */
  version: "2026-11-03",
  updatedAt: "3 novembre 2026",
  editor: {
    /** Raison sociale ou nom de l'entrepreneur individuel. */
    name: "Mehdi Dalhi EI, sous le nom commercial ChangeRadar",
    /** Forme juridique : SAS, SARL, EI… */
    legalForm: "Entrepreneur individuel (micro-entreprise)",
    /** Capital social (sociétés). */
    capital: "",
    /** Adresse du siège social. */
    address: "1 rue Sanité Belair, 37100 Tours, France",
    /** Numéro SIREN et ville du RCS (ou RNE pour un entrepreneur individuel). */
    siren: "990 741 696 (SIRET 990 741 696 00019)",
    rcs: "",
    /** Numéro de TVA intracommunautaire. */
    vat: "",
    /** Franchise en base de TVA (micro-entreprise) : mention obligatoire sur les CGV et les factures. */
    vatExempt: true,
    /** Directeur ou directrice de la publication (personne physique). */
    publicationDirector: "Mehdi Dalhi",
    /** Adresse de contact générale. */
    // À remplacer par contact@changeradar.fr dès que la boîte du domaine existe.
    email: "tech.mehdi@gmail.com",
    phone: "",
  },
  /** Contact pour les demandes relatives aux données personnelles (DPO si désigné, sinon le responsable). */
  privacyEmail: "tech.mehdi@gmail.com",
  /** Ville du tribunal de commerce compétent (en principe celle du siège). */
  courtCity: "Tours",
  /** Hébergeurs : adresses à reprendre des contrats de service (mention obligatoire, LCEN art. 6). */
  hosts: [
    // Adresse des conditions d'utilisation de Vercel (section 23.3.4), relevée le 03/11/2026 : à reconfirmer à la source.
    { role: "Hébergement de l'application", name: "Vercel Inc.", address: "440 N Barranca Ave #4133, Covina, CA 91723, États-Unis", website: "https://vercel.com" },
    // Société contractante et adresse des conditions d'utilisation de Supabase (section 1(j)), relevées le 03/11/2026.
    { role: "Base de données, authentification et fichiers", name: "Supabase Pte. Ltd.", address: "65 Chulia Street #38-02/03, OCBC Centre, Singapour 049513", website: "https://supabase.com", note: "Projet hébergé dans une région de l'Union européenne." },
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
