/**
 * Appels d'offres ouverts : avis du BOAMP (DILA, Licence Ouverte) dont la date limite n'est pas passée. Les mots-clés
 * sont ceux de ce qu'un acheteur public commande à chaque secteur, modifiables sur la page ; recherche dans l'objet.
 */
export const BOAMP_URL = process.env.BOAMP_API_URL || "https://boamp-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/boamp/records";

export const SECTOR_TENDERS: Record<string, string[]> = {
  "Automobile": ["véhicules", "pièces détachées", "pneumatiques", "entretien véhicules"],
  "Aéronautique et défense": ["aéronautique", "défense", "drones", "armement"],
  "Agroalimentaire": ["denrées alimentaires", "restauration collective", "produits laitiers", "viande", "fruits et légumes"],
  "Chimie et plasturgie": ["plastique", "plastiques", "bacs roulants", "sacs poubelle", "produits chimiques", "produits d'entretien"],
  "Métallurgie et mécanique": ["serrurerie", "métallerie", "charpente métallique", "mobilier urbain", "usinage"],
  "Équipements industriels": ["maintenance industrielle", "machines", "équipements techniques", "ascenseurs", "pompes"],
  "Électronique et électrique": ["électricité", "éclairage public", "câblage", "courants faibles", "bornes de recharge"],
  "Textile": ["vêtements de travail", "habillement", "linge", "uniformes", "blanchisserie"],
  "Matériaux et construction": ["travaux", "réhabilitation", "gros oeuvre", "voirie", "construction", "rénovation"],
  "Énergie": ["fourniture d'électricité", "fourniture de gaz", "photovoltaïque", "chauffage", "performance énergétique"],
  "Pharmacie et santé": ["médicaments", "dispositifs médicaux", "consommables médicaux", "matériel médical"],
  "Logistique et transport": ["transport", "déménagement", "logistique", "transport scolaire", "messagerie"],
  "Environnement, eau et déchets": ["déchets", "assainissement", "eau potable", "collecte", "espaces verts"],
  "Agriculture et pêche": ["espaces verts", "denrées alimentaires", "produits agricoles", "plantations"],
  "Commerce et distribution": ["fournitures", "mobilier", "petit matériel", "fournitures de bureau"],
  "Hôtellerie, restauration et tourisme": ["restauration", "traiteur", "hébergement", "repas", "tourisme"],
  "Numérique et télécoms": ["logiciel", "informatique", "cybersécurité", "site internet", "télécommunications"],
  "Conseil et services aux entreprises": ["assistance à maîtrise d'ouvrage", "étude", "audit", "conseil", "nettoyage", "gardiennage"],
  "Finance et assurance": ["assurance", "assurances", "prestations financières", "commissariat aux comptes"],
  "Immobilier": ["gestion immobilière", "diagnostics immobiliers", "maîtrise d'oeuvre", "syndic"],
  "Santé et action sociale": ["aide à domicile", "prestations de santé", "médecine du travail", "action sociale"],
  "Éducation et formation": ["formation", "formations professionnelles", "enseignement"],
  "Communication et médias": ["communication", "impression", "signalétique", "vidéo", "événementiel"],
  "Culture, sport et loisirs": ["équipements sportifs", "spectacle", "billetterie", "médiation culturelle", "exposition"],
  "Services et artisanat de proximité": ["nettoyage", "entretien", "réparation", "plomberie", "menuiserie"],
  "Autre industrie": ["fournitures", "équipements", "maintenance"],
};

export const defaultTenderKeywords = (industry: string | null | undefined) => SECTOR_TENDERS[industry ?? ""] ?? [];

/** Département du siège, d'après le code postal de l'adresse (« 12 rue X 37100 TOURS » → 37 ; Corse et outre-mer gérés). */
export function departmentOf(address: string | null | undefined): string | null {
  const cp = /\b(\d{5})\b/.exec(address ?? "")?.[1];
  if (!cp) return null;
  if (cp.startsWith("97") || cp.startsWith("98")) return cp.slice(0, 3);
  if (cp.startsWith("20")) return Number(cp) < 20200 ? "2A" : "2B";
  return cp.slice(0, 2).replace(/^0/, "");
}

const esc = (s: string) => s.replace(/["\\]/g, " ").trim();

/** Filtre de l'interface BOAMP (fonction pure, testée) : appels ouverts, mots-clés dans l'objet, département facultatif. */
export function tenderWhere(keywords: string[], department: string | null): string {
  const words = keywords.map(esc).filter((k) => k.length >= 2).slice(0, 12);
  const parts = [`nature="APPEL_OFFRE"`, "datelimitereponse>=now()"];
  if (words.length) parts.push(`(${words.map((k) => `search(objet,"${k}")`).join(" or ")})`);
  if (department) parts.push(`code_departement="${esc(department)}"`);
  return parts.join(" and ");
}

/** Mots-clés saisis, séparés par des virgules ou des points-virgules. */
export const parseKeywords = (s: string) => s.split(/[,;]/).map((x) => x.trim()).filter(Boolean);

export type Tender = { idweb: string; objet: string | null; nomacheteur: string | null; dateparution: string | null; datelimitereponse: string | null; code_departement: string[] | null; url_avis?: string | null; famille_libelle?: string | null };

export async function fetchTenders(keywords: string[], department: string | null, offset: number, limit = 25): Promise<{ total: number; results: Tender[] }> {
  const params = new URLSearchParams({
    where: tenderWhere(keywords, department), order_by: "datelimitereponse asc", limit: String(limit), offset: String(offset),
    select: "idweb,objet,nomacheteur,dateparution,datelimitereponse,code_departement,url_avis,famille_libelle",
  });
  const res = await fetch(`${BOAMP_URL}?${params}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20_000), next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`BOAMP : HTTP ${res.status}`);
  const json = (await res.json()) as { total_count?: number; results?: Tender[] };
  return { total: json.total_count ?? 0, results: json.results ?? [] };
}
