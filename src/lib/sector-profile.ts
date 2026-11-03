/**
 * Ce que l'outil montre selon le secteur (fonctions pures, testées). Les modules « matières » (prix, cartographie des
 * achats, brevets) n'ont pas de sens pour un cabinet d'avocats ou une agence de communication : ils sont masqués pour
 * les activités de service, sauf si l'entreprise a importé des données d'achats.
 */
export const SERVICE_SECTORS = new Set([
  "Commerce et distribution", "Numérique et télécoms", "Conseil et services aux entreprises", "Finance et assurance", "Immobilier",
  "Santé et action sociale", "Éducation et formation", "Communication et médias", "Culture, sport et loisirs", "Services et artisanat de proximité",
]);

/** Modules matières visibles : secteur inconnu ou productif, ou données d'achats présentes. */
export const showsMaterials = (industry: string | null | undefined, hasPurchaseData = false) => hasPurchaseData || !industry || !SERVICE_SECTORS.has(industry);

/** Secteurs sans matières propres au catalogue, rattachés à celles d'un secteur voisin (un restaurant suit les denrées). */
const MATERIAL_SECTOR: Record<string, string> = { "Agriculture et pêche": "Agroalimentaire", "Hôtellerie, restauration et tourisme": "Agroalimentaire", "Environnement, eau et déchets": "Chimie et plasturgie" };
export const materialSector = <T extends string | null | undefined>(industry: T): T | string => (industry && MATERIAL_SECTOR[industry]) || industry;
