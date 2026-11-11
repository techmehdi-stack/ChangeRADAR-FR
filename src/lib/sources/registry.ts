/**
 * Registre des sources de données externes et de leur compatibilité avec une exploitation SaaS B2B.
 * Chaque connecteur est rattaché ici à sa licence (vérifiée à la date indiquée), à la mention à afficher et à ce qu'il
 * est permis de conserver. En mode commercial (COMMERCIAL_MODE=1), une source n'est interrogée que si son usage
 * commercial est autorisé : licence ouverte, offre payante souscrite (déclarée par variable d'environnement) ou accord
 * écrit de l'éditeur. Ce registre ne constitue pas un avis juridique.
 */

export type CommercialUse = "autorise" | "offre_payante" | "accord_requis" | "interdit";
export type Retention = "donnees" | "titre_lien" | "bibliographique";

export type SourceInfo = {
  id: string;
  name: string;
  domain: "réglementation" | "entreprises" | "marchés publics" | "prix" | "presse" | "brevets";
  licence: string;
  licenceUrl: string;
  commercialUse: CommercialUse;
  /** Mention à afficher à côté des données. */
  attribution: string;
  retention: Retention;
  verifiedOn: string;
  /** Pour une offre payante : variable d'environnement qui atteste l'abonnement (valeur « payant »). */
  paidPlanEnv?: string;
  notes?: string;
};

export const SOURCES: SourceInfo[] = [
  { id: "legifrance", name: "Légifrance (API PISTE)", domain: "réglementation", licence: "Licence Ouverte 2.0 (Etalab) ; conditions d'utilisation de PISTE", licenceUrl: "https://www.legifrance.gouv.fr/contenu/pied-de-page/open-data-et-api", commercialUse: "autorise", attribution: "Source : Légifrance", retention: "donnees", verifiedOn: "2026-10-30" },
  { id: "kali", name: "Conventions collectives (KALI, via Légifrance)", domain: "réglementation", licence: "Licence Ouverte 2.0 (Etalab)", licenceUrl: "https://www.legifrance.gouv.fr/contenu/pied-de-page/open-data-et-api", commercialUse: "autorise", attribution: "Source : Légifrance", retention: "donnees", verifiedOn: "2026-10-31" },
  { id: "bofip", name: "BOFiP-Impôts", domain: "réglementation", licence: "Licence Ouverte 2.0 (Etalab)", licenceUrl: "https://bofip.impots.gouv.fr", commercialUse: "autorise", attribution: "Source : BOFiP-Impôts (DGFiP)", retention: "donnees", verifiedOn: "2026-10-31" },
  { id: "eurlex", name: "EUR-Lex (Journal officiel de l'UE)", domain: "réglementation", licence: "Réutilisation autorisée, y compris commerciale (décision 2011/833/UE), avec mention de la source", licenceUrl: "https://eur-lex.europa.eu/content/legal-notice/legal-notice.html", commercialUse: "autorise", attribution: "Source : EUR-Lex, © Union européenne", retention: "donnees", verifiedOn: "2026-10-30" },
  { id: "federal_register", name: "Federal Register (États-Unis)", domain: "réglementation", licence: "Domaine public (œuvre du gouvernement fédéral américain)", licenceUrl: "https://www.federalregister.gov/reader-aids/developer-resources", commercialUse: "autorise", attribution: "Source : Federal Register", retention: "donnees", verifiedOn: "2026-11-01" },
  { id: "sirene", name: "Annuaire des entreprises et Sirene (API Recherche d'entreprises)", domain: "entreprises", licence: "Licence Ouverte 2.0 (Etalab)", licenceUrl: "https://www.data.gouv.fr/fr/dataservices/api-recherche-dentreprises/", commercialUse: "autorise", attribution: "Source : Annuaire des entreprises (data.gouv.fr), INSEE", retention: "donnees", verifiedOn: "2026-10-31" },
  { id: "bodacc", name: "BODACC", domain: "entreprises", licence: "Licence Ouverte 2.0 (DILA)", licenceUrl: "https://www.data.gouv.fr/fr/datasets/bodacc/", commercialUse: "autorise", attribution: "Source : BODACC (DILA)", retention: "donnees", verifiedOn: "2026-10-30" },
  { id: "georisques", name: "Géorisques (installations classées)", domain: "entreprises", licence: "Licence Ouverte 2.0 (Etalab)", licenceUrl: "https://www.georisques.gouv.fr/doc-api", commercialUse: "autorise", attribution: "Source : Géorisques (ministère de la Transition écologique)", retention: "donnees", verifiedOn: "2026-10-31" },
  { id: "boamp", name: "BOAMP (marchés publics)", domain: "marchés publics", licence: "Licence Ouverte (DILA)", licenceUrl: "https://www.data.gouv.fr/datasets/boamp", commercialUse: "autorise", attribution: "Source : BOAMP (DILA)", retention: "donnees", verifiedOn: "2026-11-01" },
  { id: "info_financiere", name: "Info-financière (informations réglementées des sociétés cotées, AMF)", domain: "entreprises", licence: "Licence Ouverte (DILA)", licenceUrl: "https://www.data.gouv.fr/datasets/info-financiere", commercialUse: "autorise", attribution: "Source : info-financiere.gouv.fr (AMF, DILA)", retention: "titre_lien", verifiedOn: "2026-11-02" },
  { id: "sec_edgar", name: "SEC EDGAR (dépôts officiels des sociétés cotées aux États-Unis)", domain: "entreprises", licence: "Domaine public (œuvre du gouvernement fédéral américain) ; règles d'accès « fair access » de la SEC", licenceUrl: "https://www.sec.gov/os/accessing-edgar-data", commercialUse: "autorise", attribution: "Source : SEC EDGAR", retention: "titre_lien", verifiedOn: "2026-11-02", notes: "Adresse de contact déclarée (SEC_CONTACT_EMAIL), 10 requêtes par seconde au plus." },
  { id: "insee", name: "INSEE (indices de prix, BDM)", domain: "prix", licence: "Licence Ouverte 2.0 (Etalab)", licenceUrl: "https://www.insee.fr/fr/information/2008466", commercialUse: "autorise", attribution: "Source : INSEE", retention: "donnees", verifiedOn: "2026-10-31" },
  { id: "destatis", name: "Destatis (office statistique allemand)", domain: "prix", licence: "Datenlizenz Deutschland – Namensnennung 2.0", licenceUrl: "https://www.govdata.de/dl-de/by-2-0", commercialUse: "autorise", attribution: "© Statistisches Bundesamt (Destatis)", retention: "donnees", verifiedOn: "2026-11-01" },
  { id: "ec_cereals", name: "Commission européenne, prix des céréales", domain: "prix", licence: "CC BY 4.0", licenceUrl: "https://agridata.ec.europa.eu/extensions/DataPortal/cereals.html", commercialUse: "autorise", attribution: "© Union européenne, CC BY 4.0", retention: "donnees", verifiedOn: "2026-11-01" },
  { id: "commission_ue", name: "Communiqués de la Commission européenne", domain: "presse", licence: "CC BY 4.0", licenceUrl: "https://commission.europa.eu/legal-notice_fr", commercialUse: "autorise", attribution: "© Union européenne, CC BY 4.0", retention: "titre_lien", verifiedOn: "2026-11-01" },
  { id: "eia", name: "U.S. Energy Information Administration", domain: "presse", licence: "Domaine public", licenceUrl: "https://www.eia.gov/about/copyrights_reuse.php", commercialUse: "autorise", attribution: "Source : U.S. Energy Information Administration", retention: "titre_lien", verifiedOn: "2026-11-01" },
  { id: "gdelt", name: "GDELT Project", domain: "presse", licence: "Utilisation libre, y compris commerciale, avec citation", licenceUrl: "https://www.gdeltproject.org/about.html#termsofuse", commercialUse: "autorise", attribution: "Presse mondiale via le GDELT Project", retention: "titre_lien", verifiedOn: "2026-11-01", notes: "Débit très limité : recherches groupées et espacées." },
  { id: "newsdata", name: "NewsData.io", domain: "presse", licence: "Offre gratuite : tests et projets personnels ; usage commercial : offre payante", licenceUrl: "https://newsdata.io/terms", commercialUse: "offre_payante", paidPlanEnv: "NEWSDATA_PLAN", attribution: "Actualité fournie par NewsData.io", retention: "titre_lien", verifiedOn: "2026-11-01" },
  { id: "newsapi_ai", name: "NewsAPI.ai (Event Registry)", domain: "presse", licence: "Usage commercial : abonnement payant", licenceUrl: "https://newsapi.ai/terms", commercialUse: "offre_payante", paidPlanEnv: "NEWSAPI_AI_PLAN", attribution: "Actualité fournie par NewsAPI.ai", retention: "titre_lien", verifiedOn: "2026-11-01" },
  { id: "epo_ops", name: "Office européen des brevets (Open Patent Services)", domain: "brevets", licence: "Conditions OPS : intégration dans des produits et services autorisée, pas de mise à disposition « en l'état » ; gratuit jusqu'à 4 Go par semaine", licenceUrl: "https://www.epo.org/en/service-support/ordering/terms-and-conditions/ops-terms-and-conditions", commercialUse: "autorise", attribution: "Source : Office européen des brevets (Espacenet)", retention: "bibliographique", verifiedOn: "2026-11-02" },
  { id: "rss", name: "Flux RSS de médias", domain: "presse", licence: "Selon chaque éditeur", licenceUrl: "", commercialUse: "accord_requis", attribution: "Selon l'éditeur", retention: "titre_lien", verifiedOn: "2026-11-02", notes: "Un flux n'est activé qu'après accord écrit de l'éditeur (Supply Chain Magazine et Voxlog l'interdisent sans accord)." },
];

export const SOURCE_BY_ID: Record<string, SourceInfo> = Object.fromEntries(SOURCES.map((s) => [s.id, s]));

export const commercialMode = (env: Record<string, string | undefined> = process.env) => env.COMMERCIAL_MODE === "1";

/**
 * La source peut-elle être interrogée ? Hors mode commercial (développement, préproduction) : oui, sauf interdiction.
 * En mode commercial : licence compatible, offre payante attestée, ou accord de l'éditeur (`agreement`).
 */
export function sourceAllowed(id: string, opts: { agreement?: boolean; env?: Record<string, string | undefined> } = {}): { allowed: boolean; reason: string } {
  const s = SOURCE_BY_ID[id];
  const env = opts.env ?? process.env;
  if (!s) return { allowed: false, reason: "Source inconnue du registre" };
  if (s.commercialUse === "interdit") return { allowed: false, reason: "Réutilisation interdite par l'éditeur" };
  if (!commercialMode(env)) return { allowed: true, reason: "Mode développement" };
  if (s.commercialUse === "autorise") return { allowed: true, reason: s.licence };
  if (s.commercialUse === "offre_payante") {
    const paid = !!s.paidPlanEnv && env[s.paidPlanEnv] === "payant";
    return paid ? { allowed: true, reason: "Offre payante déclarée" } : { allowed: false, reason: `Offre payante requise (${s.paidPlanEnv}=payant)` };
  }
  return opts.agreement ? { allowed: true, reason: "Accord de l'éditeur" } : { allowed: false, reason: "Accord écrit de l'éditeur requis" };
}
