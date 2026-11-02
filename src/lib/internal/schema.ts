/**
 * Définition des imports de données internes (CDC V1.0 §2, module 2) : pour chaque type,
 * les champs attendus, leur type, s'ils sont obligatoires et les intitulés de colonnes
 * reconnus automatiquement (sans accents ni majuscules).
 */
export type DataType = "fournisseurs" | "articles" | "stocks" | "achats" | "sites";
export type FieldKind = "text" | "number" | "integer" | "date" | "country" | "siren" | "criticality" | "strategic" | "list" | "yesno";

export type FieldDef = { key: string; label: string; kind: FieldKind; required?: boolean; aliases: string[]; hint?: string };
export type TypeDef = { id: DataType; label: string; singular: string; description: string; fields: FieldDef[]; keyHint: string };

export const DATA_TYPES: TypeDef[] = [
  {
    id: "fournisseurs",
    label: "Fournisseurs",
    singular: "fournisseur",
    description: "Référentiel fournisseurs : identifiant, raison sociale, pays, catégorie d'achat, montant annuel, délai, criticité.",
    keyHint: "Un fournisseur est reconnu par son identifiant, à défaut par sa raison sociale.",
    fields: [
      { key: "external_reference", label: "Identifiant", kind: "text", aliases: ["identifiant", "id", "code", "code fournisseur", "reference", "ref fournisseur", "numero fournisseur", "n fournisseur"] },
      { key: "name", label: "Raison sociale", kind: "text", required: true, aliases: ["raison sociale", "nom", "fournisseur", "nom fournisseur", "societe", "supplier", "name"] },
      { key: "siren", label: "SIREN", kind: "siren", aliases: ["siren", "siret", "numero siren"], hint: "Facultatif : permet la surveillance publique (Sirene, BODACC)." },
      { key: "country", label: "Pays", kind: "country", aliases: ["pays", "country", "pays fournisseur"] },
      { key: "sector", label: "Secteur", kind: "text", aliases: ["secteur", "activite", "sector"] },
      { key: "purchase_category", label: "Catégorie d'achat", kind: "text", aliases: ["categorie d achat", "categorie achat", "famille", "famille achat", "famille d achats", "categorie", "purchase category"] },
      { key: "annual_purchase_amount", label: "Montant annuel (€)", kind: "number", aliases: ["montant annuel", "montant", "ca achat", "volume annuel", "depense annuelle", "annual amount"] },
      { key: "lead_time_days", label: "Délai (jours)", kind: "integer", aliases: ["delai", "delai jours", "lead time", "delai de livraison", "delai d approvisionnement"] },
      { key: "criticality", label: "Criticité", kind: "criticality", aliases: ["criticite", "criticality", "niveau de criticite"] },
      { key: "strategic_status", label: "Statut stratégique", kind: "strategic", aliases: ["statut strategique", "strategique", "statut", "strategic"] },
      // Supplier Intelligence : noms et mots-clés recherchés dans l'actualité.
      { key: "aliases", label: "Marques et filiales", kind: "list", aliases: ["marques", "marque", "filiales", "filiale", "marques et filiales", "noms commerciaux", "nom commercial", "alias", "brands"], hint: "Plusieurs valeurs séparées par « ; »." },
      { key: "group_name", label: "Groupe", kind: "text", aliases: ["groupe", "societe mere", "maison mere", "group", "parent"] },
      { key: "website", label: "Site web", kind: "text", aliases: ["site web", "site internet", "site", "website", "url"] },
      { key: "keywords", label: "Mots-clés", kind: "list", aliases: ["mots cles", "mot cle", "keywords", "produits", "technologies"], hint: "Plusieurs valeurs séparées par « ; »." },
      { key: "news_monitored", label: "Veille actualité", kind: "yesno", aliases: ["veille actualite", "surveillance actualite", "veille", "surveiller", "news"], hint: "oui / non" },
    ],
  },
  {
    id: "articles",
    label: "Articles et matières",
    singular: "article",
    description: "Référence, désignation, famille, fournisseurs principal et secondaire, pays d'origine, prix, unité, criticité.",
    keyHint: "Un article est reconnu par sa référence.",
    fields: [
      { key: "reference", label: "Référence", kind: "text", required: true, aliases: ["reference", "ref", "code article", "article", "sku", "code"] },
      { key: "name", label: "Désignation", kind: "text", required: true, aliases: ["designation", "libelle", "nom", "description", "name"] },
      { key: "category", label: "Famille", kind: "text", aliases: ["famille", "categorie", "famille d achats", "category"] },
      { key: "primary_supplier", label: "Fournisseur principal", kind: "text", aliases: ["fournisseur principal", "fournisseur", "fournisseur 1", "supplier"], hint: "Identifiant ou raison sociale d'un fournisseur importé." },
      { key: "secondary_supplier", label: "Fournisseur secondaire", kind: "text", aliases: ["fournisseur secondaire", "fournisseur 2", "second fournisseur"] },
      { key: "country_of_origin", label: "Pays d'origine", kind: "country", aliases: ["pays d origine", "origine", "pays", "country of origin"] },
      { key: "purchase_price", label: "Prix d'achat (€)", kind: "number", aliases: ["prix", "prix d achat", "prix unitaire", "pu", "price"] },
      { key: "unit", label: "Unité", kind: "text", aliases: ["unite", "unit", "udm", "unite de mesure"] },
      { key: "criticality", label: "Criticité", kind: "criticality", aliases: ["criticite", "criticality"] },
    ],
  },
  {
    id: "stocks",
    label: "Stocks",
    singular: "ligne de stock",
    description: "Référence article, stock disponible, stock de sécurité, consommation moyenne mensuelle, délai, site.",
    keyHint: "Une ligne est reconnue par l'article, le site et la date du relevé.",
    fields: [
      { key: "reference", label: "Référence article", kind: "text", required: true, aliases: ["reference", "ref", "code article", "article", "sku"] },
      { key: "available_quantity", label: "Stock disponible", kind: "number", required: true, aliases: ["stock disponible", "stock", "quantite", "quantite disponible", "disponible", "qty"] },
      { key: "safety_stock", label: "Stock de sécurité", kind: "number", aliases: ["stock de securite", "stock securite", "stock mini", "stock minimum", "safety stock"] },
      { key: "average_consumption", label: "Consommation moyenne mensuelle", kind: "number", aliases: ["consommation moyenne", "consommation", "conso moyenne", "conso mensuelle", "consommation mensuelle"] },
      { key: "lead_time_days", label: "Délai (jours)", kind: "integer", aliases: ["delai", "delai jours", "lead time", "delai de reapprovisionnement"] },
      { key: "site", label: "Site", kind: "text", aliases: ["site", "usine", "entrepot", "depot", "magasin"] },
      { key: "snapshot_date", label: "Date du relevé", kind: "date", aliases: ["date", "date du releve", "date inventaire", "date stock"], hint: "Par défaut : date du jour." },
    ],
  },
  {
    id: "achats",
    label: "Achats",
    singular: "achat",
    description: "Fournisseur, article, montant, quantité, date, site, catégorie.",
    keyHint: "Un achat identique (même fournisseur, article, date et montant) est signalé comme doublon.",
    fields: [
      { key: "supplier", label: "Fournisseur", kind: "text", required: true, aliases: ["fournisseur", "code fournisseur", "raison sociale", "supplier"], hint: "Identifiant ou raison sociale d'un fournisseur importé." },
      { key: "reference", label: "Article", kind: "text", aliases: ["article", "reference", "ref", "code article"] },
      { key: "amount", label: "Montant (€)", kind: "number", required: true, aliases: ["montant", "montant ht", "total", "amount", "valeur"] },
      { key: "quantity", label: "Quantité", kind: "number", aliases: ["quantite", "qte", "qty", "quantity"] },
      { key: "purchase_date", label: "Date", kind: "date", required: true, aliases: ["date", "date d achat", "date commande", "date de commande", "date facture"] },
      { key: "site", label: "Site", kind: "text", aliases: ["site", "usine", "etablissement"] },
      { key: "category", label: "Catégorie", kind: "text", aliases: ["categorie", "famille", "categorie d achat"] },
    ],
  },
  {
    id: "sites",
    label: "Sites industriels",
    singular: "site",
    description: "Identifiant, nom, pays, ville, activité, capacité.",
    keyHint: "Un site est reconnu par son nom.",
    fields: [
      { key: "external_reference", label: "Identifiant", kind: "text", aliases: ["identifiant", "id", "code", "code site"] },
      { key: "name", label: "Nom", kind: "text", required: true, aliases: ["nom", "site", "nom du site", "usine", "name"] },
      { key: "country", label: "Pays", kind: "country", aliases: ["pays", "country"] },
      { key: "city", label: "Ville", kind: "text", aliases: ["ville", "city", "commune", "localite"] },
      { key: "activity", label: "Activité", kind: "text", aliases: ["activite", "activity", "metier"] },
      { key: "capacity", label: "Capacité", kind: "text", aliases: ["capacite", "capacity"] },
    ],
  },
];

export const TYPE_BY_ID = Object.fromEntries(DATA_TYPES.map((t) => [t.id, t])) as Record<DataType, TypeDef>;
export const isDataType = (v: unknown): v is DataType => typeof v === "string" && v in TYPE_BY_ID;
