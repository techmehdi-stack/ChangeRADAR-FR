/**
 * Catalogue des matières suivies (lot K, volet prix). Chaque matière renvoie à UNE série de l'INSEE (identifiant
 * « idbank »), vérifiée à jour en septembre 2026 :
 * - « cours » : cours mondial d'une matière première (Cours des matières premières importées, IPPMP-NF) ;
 * - « indice » : indice de prix de production de l'industrie française, ensemble des marchés, base 100 en 2021 (IPPI-2021).
 * Rattachement : par mots-clés aux familles d'achats et articles de l'entreprise, sinon par défaut selon son secteur.
 * Table de correspondance à relire par un acheteur de chaque secteur.
 */
export type Material = {
  id: string;
  label: string;
  group: "Métaux" | "Plastiques et chimie" | "Énergie" | "Bois, papier et emballage" | "Construction" | "Électrique et électronique" | "Mécanique" | "Agricole et alimentaire" | "Textile";
  idbank: string;
  kind: "cours" | "indice";
  /** Termes recherchés (début de mot, sans accents) dans les familles d'achats et articles. */
  keywords: string[];
  /** Secteurs pour lesquels la matière est proposée par défaut, sans données d'achats. */
  sectors: string[];
  /** Sous-famille : matière plus générale dont elle fait partie (ex. PVC → matières plastiques de base). */
  parent?: string;
};

const CHIM = "Chimie et plasturgie", METAL = "Métallurgie et mécanique", ELEC = "Électronique et électrique", BTP = "Matériaux et construction",
  AGRO = "Agroalimentaire", TEXT = "Textile", NRJ = "Énergie", TRANS = "Logistique et transport", AUTO = "Automobile", AERO = "Aéronautique et défense",
  PHARMA = "Pharmacie et santé", EQUIP = "Équipements industriels", AUTRE = "Autre industrie";

export const MATERIALS: Material[] = [
  // Métaux : cours mondiaux (Bourse des métaux de Londres) et prix de production français.
  { id: "cuivre", label: "Cuivre (cours LME, € par tonne)", group: "Métaux", idbank: "010767327", kind: "cours", keywords: ["cuivre", "laiton", "bronze", "copper"], sectors: [ELEC, METAL, EQUIP] },
  { id: "aluminium", label: "Aluminium (cours LME, indice en euros)", group: "Métaux", idbank: "010002093", kind: "cours", keywords: ["aluminium", "alu"], sectors: [METAL, AUTO, AERO, BTP] },
  { id: "nickel", label: "Nickel (cours LME, € par tonne)", group: "Métaux", idbank: "010767326", kind: "cours", keywords: ["nickel", "inox", "inoxydable"], sectors: [METAL, AERO, AUTO] },
  { id: "zinc", label: "Zinc (cours LME, indice en euros)", group: "Métaux", idbank: "010002098", kind: "cours", keywords: ["zinc", "galvanis"], sectors: [METAL, BTP] },
  { id: "plomb", label: "Plomb (cours LME, indice en euros)", group: "Métaux", idbank: "010002097", kind: "cours", keywords: ["plomb"], sectors: [] },
  { id: "etain", label: "Étain (cours LME, indice en euros)", group: "Métaux", idbank: "010002095", kind: "cours", keywords: ["etain", "soudure", "brasure"], sectors: [ELEC] },
  { id: "minerai_fer", label: "Minerai de fer (cours, $ par tonne)", group: "Métaux", idbank: "010002059", kind: "cours", keywords: ["minerai"], sectors: [METAL] },
  { id: "acier", label: "Produits sidérurgiques de base (prix France)", group: "Métaux", idbank: "010764962", kind: "indice", keywords: ["acier", "tole", "toles", "fer", "siderurg", "bobine", "fil machine"], sectors: [METAL, AUTO, EQUIP, BTP] },
  { id: "tubes_acier", label: "Tubes et profilés en acier (prix France)", group: "Métaux", idbank: "010764963", kind: "indice", keywords: ["tube", "tubes", "profile", "profiles", "tuyau"], sectors: [BTP] },
  { id: "alu_france", label: "Aluminium transformé (prix France)", group: "Métaux", idbank: "010764966", kind: "indice", keywords: ["aluminium", "alu", "profile aluminium"], sectors: [] },
  { id: "cuivre_france", label: "Cuivre transformé (prix France)", group: "Métaux", idbank: "010764967", kind: "indice", keywords: ["cuivre"], sectors: [] },
  { id: "fonderie", label: "Pièces de fonderie de fonte (prix France)", group: "Métaux", idbank: "010764970", kind: "indice", keywords: ["fonte", "fonderie", "piece de fonderie"], sectors: [AUTO, EQUIP] },
  // Plastiques et chimie
  { id: "plastiques_primaires", label: "Matières plastiques de base, granulés (prix France)", group: "Plastiques et chimie", idbank: "010764925", kind: "indice", keywords: ["plastique", "polymere", "resine", "granule", "granules", "pvc", "polychlorure", "polyethylene", "pehd", "pebd", "polypropylene", "polystyrene", "abs", "polyamide", "polycarbonate", "pet"], sectors: [CHIM, AUTO, TEXT] },
  // Seul polymère publié séparément par l'INSEE (prix de production pour le marché français, vérifié le 01/11/2026).
  { id: "pvc", label: "PVC et mélanges à base de PVC (prix marché français)", group: "Plastiques et chimie", idbank: "010763821", kind: "indice", keywords: ["pvc", "polychlorure", "chlorure de polyvinyle", "polyvinyle"], sectors: [CHIM, BTP], parent: "plastiques_primaires" },
  // Polymères détaillés : indice des prix de production ALLEMAND (Destatis, cube 61241BM007, base 100 en 2021),
  // vérifié à jour en septembre 2026. L'INSEE ne publie pas ces polymères séparément. L'ABS est inclus dans les styréniques.
  { id: "pe", label: "Polyéthylène, PE (prix Allemagne)", group: "Plastiques et chimie", idbank: "destatis:GP19-2016103501", kind: "indice", keywords: ["polyethylene", "pehd", "pebd", "pe hd", "pe bd", "pelbd"], sectors: [CHIM], parent: "plastiques_primaires" },
  { id: "pp", label: "Polypropylène, PP (prix Allemagne)", group: "Plastiques et chimie", idbank: "destatis:GP19-201651300", kind: "indice", keywords: ["polypropylene"], sectors: [CHIM, AUTO], parent: "plastiques_primaires" },
  { id: "styreniques", label: "Polymères du styrène : PS, ABS, SAN (prix Allemagne)", group: "Plastiques et chimie", idbank: "destatis:GP19-2016203501", kind: "indice", keywords: ["polystyrene", "abs", "styrene", "styrenique", "san", "pse"], sectors: [CHIM, AUTO, ELEC], parent: "plastiques_primaires" },
  { id: "pet", label: "PET, polyéthylène téréphtalate (prix Allemagne)", group: "Plastiques et chimie", idbank: "destatis:GP19-2016406201", kind: "indice", keywords: ["pet", "polyethylene terephtalate", "polyester"], sectors: [CHIM, AGRO, TEXT], parent: "plastiques_primaires" },
  { id: "pc", label: "Polycarbonate, PC (prix Allemagne)", group: "Plastiques et chimie", idbank: "destatis:GP19-201640400", kind: "indice", keywords: ["polycarbonate"], sectors: [ELEC], parent: "plastiques_primaires" },
  { id: "pa", label: "Polyamides, PA 6 et PA 66 (prix Allemagne)", group: "Plastiques et chimie", idbank: "destatis:GP19-201654500", kind: "indice", keywords: ["polyamide", "nylon", "pa6", "pa66"], sectors: [AUTO, ELEC], parent: "plastiques_primaires" },
  { id: "pom", label: "Polyacétals, POM (prix Allemagne)", group: "Plastiques et chimie", idbank: "destatis:GP19-2016401301", kind: "indice", keywords: ["polyacetal", "pom", "polyoxymethylene"], sectors: [], parent: "plastiques_primaires" },
  { id: "pu", label: "Polyuréthanes, PU (prix Allemagne)", group: "Plastiques et chimie", idbank: "destatis:GP19-2016567051", kind: "indice", keywords: ["polyurethane", "mousse pu"], sectors: [BTP], parent: "plastiques_primaires" },
  { id: "acryliques", label: "Polymères acryliques, PMMA (prix Allemagne)", group: "Plastiques et chimie", idbank: "destatis:GP19-201653900", kind: "indice", keywords: ["acrylique", "pmma", "plexiglas"], sectors: [], parent: "plastiques_primaires" },
  { id: "epoxy", label: "Résines époxy (prix Allemagne)", group: "Plastiques et chimie", idbank: "destatis:GP19-201640308", kind: "indice", keywords: ["epoxy", "epoxyde", "resine epoxy"], sectors: [], parent: "plastiques_primaires" },
  { id: "silicones", label: "Silicones (prix Allemagne)", group: "Plastiques et chimie", idbank: "destatis:GP19-2016570041", kind: "indice", keywords: ["silicone", "silicones"], sectors: [], parent: "plastiques_primaires" },
  { id: "plaques_plastique", label: "Plaques, feuilles, tubes et profilés plastiques (prix France)", group: "Plastiques et chimie", idbank: "010764944", kind: "indice", keywords: ["film", "films", "feuille plastique", "plaque", "gaine"], sectors: [CHIM, BTP] },
  { id: "emballages_plastique", label: "Emballages en plastique (prix France)", group: "Plastiques et chimie", idbank: "010764945", kind: "indice", keywords: ["emballage plastique", "emballages plastiques", "flacon", "bouteille plastique", "barquette", "sachet"], sectors: [AGRO, PHARMA, CHIM] },
  { id: "pieces_plastique", label: "Autres produits en plastique (prix France)", group: "Plastiques et chimie", idbank: "010764947", kind: "indice", keywords: ["piece plastique", "pieces plastiques", "piece injectee", "pieces injectees"], sectors: [AUTO] },
  { id: "caoutchouc_synth", label: "Caoutchouc synthétique (prix France)", group: "Plastiques et chimie", idbank: "010764926", kind: "indice", keywords: ["caoutchouc", "elastomere", "joint", "joints"], sectors: [CHIM, AUTO] },
  { id: "caoutchouc_naturel", label: "Caoutchouc naturel (cours)", group: "Plastiques et chimie", idbank: "010761829", kind: "cours", keywords: ["caoutchouc naturel", "latex"], sectors: [TRANS] },
  { id: "chimie_organique", label: "Produits chimiques organiques de base (prix France)", group: "Plastiques et chimie", idbank: "010764923", kind: "indice", keywords: ["solvant", "solvants", "produit chimique", "produits chimiques", "chimie", "additif", "additifs"], sectors: [CHIM, PHARMA] },
  { id: "peintures", label: "Peintures, vernis, encres (prix France)", group: "Plastiques et chimie", idbank: "010764927", kind: "indice", keywords: ["peinture", "peintures", "vernis", "encre", "encres", "revetement"], sectors: [BTP] },
  { id: "pneumatiques", label: "Pneumatiques (prix France)", group: "Plastiques et chimie", idbank: "010764941", kind: "indice", keywords: ["pneu", "pneus", "pneumatique"], sectors: [TRANS, AUTO] },
  // Énergie
  { id: "brent", label: "Pétrole brut Brent (€ par baril)", group: "Énergie", idbank: "010002078", kind: "cours", keywords: ["petrole", "brent"], sectors: [NRJ, CHIM, TRANS] },
  { id: "gazole", label: "Gazole (cours, € par tonne)", group: "Énergie", idbank: "010002076", kind: "cours", keywords: ["gazole", "gasoil", "carburant", "diesel", "fioul"], sectors: [TRANS, BTP, AGRO] },
  { id: "gaz_naturel", label: "Gaz naturel TTF (€ par MWh)", group: "Énergie", idbank: "010767333", kind: "cours", keywords: ["gaz", "gaz naturel"], sectors: [CHIM, METAL, BTP, AGRO, NRJ, TEXT, AUTRE] },
  { id: "electricite_gaz", label: "Électricité et gaz, production et distribution (prix France)", group: "Énergie", idbank: "010765551", kind: "indice", keywords: ["electricite", "energie"], sectors: [CHIM, METAL, EQUIP, AGRO, AUTRE, PHARMA, ELEC, AUTO, AERO, TEXT, BTP] },
  { id: "raffinage", label: "Produits du raffinage du pétrole (prix France)", group: "Énergie", idbank: "010764919", kind: "indice", keywords: ["carburant", "lubrifiant", "lubrifiants", "huile moteur"], sectors: [TRANS, NRJ] },
  // Bois, papier et emballage
  { id: "papier_carton", label: "Papier et carton (prix France)", group: "Bois, papier et emballage", idbank: "010764911", kind: "indice", keywords: ["papier", "carton"], sectors: [AUTRE] },
  { id: "emballages_carton", label: "Carton ondulé et emballages en papier ou carton (prix France)", group: "Bois, papier et emballage", idbank: "010764913", kind: "indice", keywords: ["carton", "cartons", "emballage carton", "caisse carton", "ondule"], sectors: [AGRO, PHARMA, CHIM, EQUIP, AUTRE] },
  { id: "pate_papier", label: "Pâte à papier (cours)", group: "Bois, papier et emballage", idbank: "010761827", kind: "cours", keywords: ["pate a papier", "cellulose"], sectors: [] },
  { id: "panneaux_bois", label: "Panneaux et placages à base de bois (prix France)", group: "Bois, papier et emballage", idbank: "010764906", kind: "indice", keywords: ["bois", "panneau", "panneaux", "palette", "palettes", "contreplaque"], sectors: [BTP] },
  { id: "bois_charpente", label: "Bois de charpente (cours)", group: "Bois, papier et emballage", idbank: "010762320", kind: "cours", keywords: ["bois de charpente", "charpente", "sciage"], sectors: [BTP] },
  // Construction
  { id: "ciment", label: "Ciment (prix France)", group: "Construction", idbank: "010764958", kind: "indice", keywords: ["ciment", "beton", "mortier"], sectors: [BTP] },
  { id: "verre_plat", label: "Verre plat (prix France)", group: "Construction", idbank: "010764950", kind: "indice", keywords: ["verre plat", "vitrage", "verre"], sectors: [BTP, AUTO] },
  { id: "verre_creux", label: "Verre creux, bouteilles et flacons (prix France)", group: "Construction", idbank: "010764952", kind: "indice", keywords: ["verre creux", "bouteille", "bouteilles", "flacon", "bocal"], sectors: [AGRO, PHARMA] },
  { id: "structures_metal", label: "Structures métalliques (prix France)", group: "Construction", idbank: "010764975", kind: "indice", keywords: ["charpente metallique", "structure metallique", "serrurerie"], sectors: [BTP] },
  // Électrique et électronique
  { id: "composants_elec", label: "Composants électroniques (prix France)", group: "Électrique et électronique", idbank: "010764992", kind: "indice", keywords: ["composant", "composants", "semi conducteur", "puce", "puces", "electronique"], sectors: [ELEC, AERO] },
  { id: "cartes_elec", label: "Cartes électroniques assemblées (prix France)", group: "Électrique et électronique", idbank: "010764993", kind: "indice", keywords: ["carte electronique", "cartes electroniques", "circuit imprime"], sectors: [ELEC, AUTO, AERO, EQUIP] },
  { id: "cables", label: "Fils et câbles électriques (prix France)", group: "Électrique et électronique", idbank: "010765002", kind: "indice", keywords: ["cable", "cables", "fil electrique", "faisceau"], sectors: [ELEC, BTP, AUTO] },
  { id: "moteurs_elec", label: "Moteurs, génératrices et transformateurs (prix France)", group: "Électrique et électronique", idbank: "010764999", kind: "indice", keywords: ["moteur", "moteurs", "transformateur", "generatrice"], sectors: [EQUIP, ELEC] },
  { id: "piles_batteries", label: "Piles et accumulateurs (prix France)", group: "Électrique et électronique", idbank: "010766269", kind: "indice", keywords: ["batterie", "batteries", "pile", "piles", "accumulateur"], sectors: [ELEC, AUTO] },
  // Mécanique
  { id: "usinage", label: "Usinage (prix France)", group: "Mécanique", idbank: "010764982", kind: "indice", keywords: ["usinage", "piece usinee", "pieces usinees", "decolletage"], sectors: [METAL, AERO, EQUIP] },
  { id: "outillage", label: "Outillage (prix France)", group: "Mécanique", idbank: "010764985", kind: "indice", keywords: ["outil", "outils", "outillage", "moule", "moules"], sectors: [METAL, EQUIP] },
  { id: "transmission", label: "Engrenages et organes de transmission (prix France)", group: "Mécanique", idbank: "010765012", kind: "indice", keywords: ["roulement", "roulements", "engrenage", "engrenages", "transmission"], sectors: [EQUIP] },
  { id: "pieces_auto", label: "Pièces et accessoires automobiles (prix France)", group: "Mécanique", idbank: "010765027", kind: "indice", keywords: ["piece automobile", "pieces automobiles", "equipement automobile"], sectors: [AUTO, TRANS] },
  // Agricole et alimentaire
  // Céréales : cotations hebdomadaires de la Commission européenne sur les places françaises (€ par tonne, rendu port).
  { id: "ble_meunier_rouen", label: "Blé tendre meunier, Rouen (€/t)", group: "Agricole et alimentaire", idbank: "ec:FR:milling-wheat:rouen", kind: "cours", keywords: ["ble", "ble tendre", "ble meunier", "cereale", "cereales"], sectors: [AGRO] },
  { id: "ble_meunier_lapallice", label: "Blé tendre meunier, La Pallice (€/t)", group: "Agricole et alimentaire", idbank: "ec:FR:milling-wheat:la-pallice", kind: "cours", keywords: ["ble", "ble tendre", "ble meunier"], sectors: [] },
  { id: "orge_fourragere", label: "Orge fourragère, Rouen (€/t)", group: "Agricole et alimentaire", idbank: "ec:FR:feed-barley:rouen", kind: "cours", keywords: ["orge", "orge fourragere", "escourgeon"], sectors: [AGRO] },
  { id: "orge_brasserie", label: "Orge de brasserie, moyenne de l'UE (€/t)", group: "Agricole et alimentaire", idbank: "ec:EU:malting-barley:national-average", kind: "cours", keywords: ["orge de brasserie", "orge brassicole", "malt", "malterie"], sectors: [AGRO] },
  { id: "ble_dur", label: "Blé dur, La Pallice (€/t)", group: "Agricole et alimentaire", idbank: "ec:FR:durum-wheat:la-pallice", kind: "cours", keywords: ["ble dur", "semoule"], sectors: [] },
  { id: "mais_rhin", label: "Maïs fourrager, Rhin (€/t)", group: "Agricole et alimentaire", idbank: "ec:FR:feed-maize:rhin", kind: "cours", keywords: ["mais grain", "mais fourrager", "grains de mais"], sectors: [AGRO] },
  { id: "mais_bordeaux", label: "Maïs fourrager, Bordeaux (€/t)", group: "Agricole et alimentaire", idbank: "ec:FR:feed-maize:bordeaux", kind: "cours", keywords: ["mais grain", "mais fourrager", "grains de mais"], sectors: [] },
  { id: "ble", label: "Blé (cours, cents US par boisseau)", group: "Agricole et alimentaire", idbank: "010002046", kind: "cours", keywords: ["ble", "farine", "cereale", "cereales"], sectors: [AGRO] },
  { id: "mais", label: "Maïs (cours)", group: "Agricole et alimentaire", idbank: "010002058", kind: "cours", keywords: ["mais", "amidon"], sectors: [AGRO] },
  { id: "soja", label: "Fèves de soja (cours)", group: "Agricole et alimentaire", idbank: "010002054", kind: "cours", keywords: ["soja"], sectors: [AGRO] },
  { id: "sucre", label: "Sucre (cours, cents US par livre)", group: "Agricole et alimentaire", idbank: "010002069", kind: "cours", keywords: ["sucre"], sectors: [AGRO] },
  { id: "cacao", label: "Cacao (cours)", group: "Agricole et alimentaire", idbank: "010002048", kind: "cours", keywords: ["cacao", "chocolat"], sectors: [AGRO] },
  { id: "cafe", label: "Café arabica (cours)", group: "Agricole et alimentaire", idbank: "010002042", kind: "cours", keywords: ["cafe"], sectors: [AGRO] },
  { id: "viandes", label: "Viandes de boucherie (prix France)", group: "Agricole et alimentaire", idbank: "010764855", kind: "indice", keywords: ["viande", "viandes"], sectors: [AGRO] },
  { id: "lait", label: "Produits laitiers et fromages (prix France)", group: "Agricole et alimentaire", idbank: "010764865", kind: "indice", keywords: ["lait", "laitier", "fromage", "beurre", "creme"], sectors: [AGRO] },
  { id: "farines", label: "Produits du travail des grains (prix France)", group: "Agricole et alimentaire", idbank: "010764868", kind: "indice", keywords: ["farine", "farines", "semoule"], sectors: [AGRO] },
  // Textile
  { id: "coton", label: "Coton (cours, indice en euros)", group: "Textile", idbank: "010002087", kind: "cours", keywords: ["coton"], sectors: [TEXT] },
  { id: "tissus", label: "Tissus (prix France)", group: "Textile", idbank: "010764889", kind: "indice", keywords: ["tissu", "tissus", "textile", "toile"], sectors: [TEXT] },
];

/**
 * Coûts amont habituels de chaque matière (indicatif, à relire par un acheteur) : énergie et matières premières
 * dont la hausse se répercute en général sur son prix. Uniquement des séries du catalogue.
 */
const PETRO = ["brent", "gaz_naturel", "electricite_gaz"];
export const DRIVERS: Record<string, string[]> = {
  plastiques_primaires: PETRO, pvc: PETRO, pe: PETRO, pp: PETRO, styreniques: PETRO, pet: PETRO, pc: PETRO, pa: PETRO, pom: PETRO, pu: PETRO, acryliques: PETRO, epoxy: PETRO, silicones: ["electricite_gaz"], plaques_plastique: ["plastiques_primaires", "electricite_gaz"], emballages_plastique: ["plastiques_primaires", "electricite_gaz"],
  pieces_plastique: ["plastiques_primaires", "electricite_gaz"], caoutchouc_synth: PETRO, chimie_organique: PETRO, peintures: ["chimie_organique", "brent"],
  pneumatiques: ["caoutchouc_naturel", "caoutchouc_synth"], acier: ["minerai_fer", "electricite_gaz", "gaz_naturel"], tubes_acier: ["acier"], structures_metal: ["acier"],
  fonderie: ["minerai_fer", "electricite_gaz"], alu_france: ["aluminium", "electricite_gaz"], cuivre_france: ["cuivre"], cables: ["cuivre", "plastiques_primaires"],
  usinage: ["acier", "electricite_gaz"], outillage: ["acier"], transmission: ["acier"], pieces_auto: ["acier", "plastiques_primaires"],
  ciment: ["electricite_gaz", "gaz_naturel"], verre_plat: ["gaz_naturel"], verre_creux: ["gaz_naturel"], papier_carton: ["pate_papier", "gaz_naturel"],
  emballages_carton: ["papier_carton", "pate_papier"], raffinage: ["brent"], gazole: ["brent"], farines: ["ble_meunier_rouen", "ble"], tissus: ["coton"], aluminium: ["electricite_gaz"],
  // Céréales : marché mondial (cours américain), engrais azotés (gaz), transport (gazole).
  ble_meunier_rouen: ["ble", "gaz_naturel", "gazole"], ble_meunier_lapallice: ["ble", "gaz_naturel", "gazole"], ble_dur: ["ble", "gaz_naturel"],
  orge_fourragere: ["ble_meunier_rouen", "mais_rhin", "gaz_naturel"], orge_brasserie: ["orge_fourragere", "gaz_naturel"],
  mais_rhin: ["mais", "gaz_naturel", "gazole"], mais_bordeaux: ["mais", "gaz_naturel", "gazole"],
};

/**
 * Termes cherchés dans les textes du Radar pour signaler un événement susceptible de faire bouger le prix
 * (antidumping, sanctions, réglementation). Plus précis que les mots-clés d'achats : « fer » ou « film » seuls
 * trouveraient des textes sans rapport (chemin de fer, cinéma).
 */
export const EVENT_TERMS: Record<string, string[]> = {
  plastiques_primaires: ["matieres plastiques", "polymeres", "polyethylene", "polypropylene", "polystyrene", "polyamide", "polycarbonate", "polyethylene terephtalate"],
  pvc: ["polychlorure de vinyle", "chlorure de polyvinyle", "pvc"],
  pe: ["polyethylene"], pp: ["polypropylene"], styreniques: ["polystyrene", "acrylonitrile butadiene styrene", "styrene"], pet: ["polyethylene terephtalate", "pet", "polyester"],
  pc: ["polycarbonate"], pa: ["polyamide"], pom: ["polyacetal"], pu: ["polyurethane"], acryliques: ["polymethacrylate", "acrylique"], epoxy: ["resines epoxy", "epoxy"], silicones: ["silicone"],
  emballages_plastique: ["emballages en plastique", "emballages plastiques", "dechets d emballages", "emballages et dechets"],
  caoutchouc_synth: ["caoutchouc synthetique", "elastomeres"], caoutchouc_naturel: ["caoutchouc naturel"],
  chimie_organique: ["produits chimiques organiques", "solvants"], pneumatiques: ["pneumatiques"],
  acier: ["acier", "produits siderurgiques", "ferroalliages", "fil machine"], tubes_acier: ["tubes en acier", "tubes et tuyaux"], fonderie: ["fonte"],
  aluminium: ["aluminium"], alu_france: ["aluminium"], cuivre: ["cuivre"], cuivre_france: ["cuivre"], nickel: ["nickel"], zinc: ["zinc"], etain: ["etain"], minerai_fer: ["minerai de fer"],
  brent: ["petrole brut", "produits petroliers"], gazole: ["gazole", "carburants"], gaz_naturel: ["gaz naturel"], electricite_gaz: ["prix de l electricite", "fourniture d electricite", "marche de l electricite"],
  papier_carton: ["papiers et cartons", "papier et carton"], emballages_carton: ["emballages en carton", "carton ondule"], pate_papier: ["pate a papier"], panneaux_bois: ["panneaux de bois", "contreplaque", "bois sciés"],
  ciment: ["ciment", "clinker"], verre_plat: ["verre plat", "vitrage solaire", "verre solaire"], verre_creux: ["verre creux", "recipients en verre"],
  composants_elec: ["semi conducteurs", "composants electroniques"], cables: ["cables", "fibres optiques"], piles_batteries: ["batteries", "piles"],
  // « maïs » seul confondrait la conjonction « mais » : formes composées uniquement.
  ble: ["ble", "cereales"], mais: ["mais doux", "grains de mais", "mais grain"], soja: ["soja"],
  ble_meunier_rouen: ["ble", "cereales", "farine"], ble_meunier_lapallice: ["ble", "cereales"], ble_dur: ["ble dur", "pates alimentaires"],
  orge_fourragere: ["orge", "cereales"], orge_brasserie: ["orge de brasserie", "orge brassicole", "malt", "biere"],
  mais_rhin: ["grains de mais", "mais grain", "mais doux"], mais_bordeaux: ["grains de mais", "mais grain"], sucre: ["sucre"], cacao: ["cacao"], cafe: ["cafe"], coton: ["coton"], tissus: ["tissus", "textiles"],
};

/**
 * Termes anglais, pour les textes américains (Federal Register) : intitulés des mesures antidumping et des
 * décrets « section 232 » (constaté : « Softwood Lumber Products From Canada », « Passenger Vehicle and Light Truck Tires »).
 */
const EVENT_TERMS_EN: Record<string, string[]> = {
  acier: ["steel", "wire rod", "rebar"], tubes_acier: ["welded pipe", "steel pipe", "line pipe"], fonderie: ["castings", "cast iron"],
  aluminium: ["aluminum"], alu_france: ["aluminum"], cuivre: ["copper"], cuivre_france: ["copper"], nickel: ["nickel"], zinc: ["zinc"], etain: ["tin mill"],
  pvc: ["polyvinyl chloride"], pet: ["polyethylene terephthalate"], styreniques: ["polystyrene"], pa: ["nylon"], pu: ["polyurethane"],
  plastiques_primaires: ["polyethylene", "polypropylene", "plastic resin"], caoutchouc_synth: ["synthetic rubber"], caoutchouc_naturel: ["natural rubber"],
  pneumatiques: ["tires", "tyres"], papier_carton: ["paper", "paperboard"], emballages_carton: ["paper bags", "corrugated"], pate_papier: ["wood pulp"],
  panneaux_bois: ["softwood lumber", "lumber", "plywood", "hardwood"], bois_charpente: ["softwood lumber", "lumber"],
  ciment: ["cement"], verre_plat: ["float glass", "solar glass"], verre_creux: ["glass containers"],
  cables: ["cable", "wire"], piles_batteries: ["batteries", "lithium"], composants_elec: ["semiconductors", "chips"], moteurs_elec: ["electric motors", "transformers"],
  transmission: ["bearings", "gears"], pieces_auto: ["automobile parts", "auto parts"],
  ble: ["wheat"], soja: ["soybeans"], ble_meunier_rouen: ["wheat", "grain exports"], ble_meunier_lapallice: ["wheat"], ble_dur: ["durum"],
  orge_fourragere: ["barley"], orge_brasserie: ["malting barley", "malt"], mais_rhin: ["corn", "maize"], mais_bordeaux: ["corn", "maize"], sucre: ["sugar"], cacao: ["cocoa"], cafe: ["coffee"], coton: ["cotton"], tissus: ["textiles", "woven fabric"], // « fabric » seul trouverait « Fabricated Structural Steel »
  gaz_naturel: ["natural gas", "lng"], brent: ["crude oil"],
};
for (const [id, terms] of Object.entries(EVENT_TERMS_EN)) EVENT_TERMS[id] = [...(EVENT_TERMS[id] ?? []), ...terms];

/**
 * Termes qui écartent un texte pour une matière (constaté le 01/11/2026) : « Polyethylene Terephthalate » est du PET,
 * pas du PE ; « Steel Wire Strand » ou « Welded Wire Mesh » sont de l'acier, pas des câbles électriques.
 */
export const EVENT_EXCLUDE: Record<string, string[]> = {
  pe: ["terephthalate", "terephtalate"],
  cables: ["steel wire", "wire strand", "wire mesh", "wire rod", "wire nails", "steel", "cables en acier"],
};

export const MATERIAL_BY_ID = Object.fromEntries(MATERIALS.map((m) => [m.id, m]));
export const isDestatis = (idbank: string) => idbank.startsWith("destatis:");
/** Séries INSEE (identifiants à 9 chiffres) et codes produits Destatis (« GP19-… »). */
export const isEc = (idbank: string) => idbank.startsWith("ec:");
export const ALL_IDBANKS = [...new Set(MATERIALS.map((m) => m.idbank).filter((id) => /^\d{9}$/.test(id)))];
export const DESTATIS_CODES = [...new Set(MATERIALS.map((m) => m.idbank).filter(isDestatis).map((id) => id.slice("destatis:".length)))];
export const inseeSeriesUrl = (idbank: string) => `https://www.insee.fr/fr/statistiques/serie/${idbank}`;
/** Lien vers la source et mention obligatoire de la licence. */
export function sourceOf(idbank: string): { label: string; url: string; licence: string } {
  if (isEc(idbank)) return { label: "Commission européenne, prix des céréales (hebdomadaire)", url: "https://agridata.ec.europa.eu/extensions/DataPortal/cereals.html", licence: "© Union européenne, CC BY 4.0" };
  return isDestatis(idbank)
    ? { label: `Destatis, indice des prix de production, ${idbank.slice(9)}`, url: "https://www-genesis.destatis.de/datenbank/online/statistic/61241/table/61241-0004", licence: "© Statistisches Bundesamt (Destatis), Datenlizenz Deutschland – Namensnennung 2.0" }
    : { label: `INSEE, série ${idbank}`, url: inseeSeriesUrl(idbank), licence: "Licence Ouverte (Etalab)" };
}
