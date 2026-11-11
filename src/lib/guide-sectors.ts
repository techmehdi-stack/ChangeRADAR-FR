/**
 * Guides classés par métier, pour la page /guides : chaque PME trouve en un clic les textes qui la concernent.
 * Les raisons restent conditionnelles (« si vous… ») : le guide dit ensuite précisément qui est visé.
 * Codes NAF : divisions de la nomenclature d'activités française, pour relier un prospect à son métier.
 */
export type GuideSector = {
  id: string;
  label: string;
  naf: string[];
  guides: Array<{ slug: string; why: string }>;
};

const ISO = { slug: "veille-reglementaire-iso-14001", why: "si vous êtes certifié ISO 14001 : la veille exigée en audit" };

export const GUIDE_SECTORS: GuideSector[] = [
  {
    id: "metallurgie-fonderie",
    label: "Métallurgie et fonderie",
    naf: ["24"],
    guides: [
      { slug: "cbam-mecanisme-ajustement-carbone-frontieres", why: "si vous importez de la fonte, de l'acier ou de l'aluminium hors de l'Union" },
      { slug: "reach-reglement-substances-chimiques", why: "pour vos alliages, produits de traitement et pièces livrées" },
      ISO,
    ],
  },
  {
    id: "mecanique-usinage",
    label: "Mécanique, usinage, chaudronnerie, traitement de surface",
    naf: ["25", "33"],
    guides: [
      { slug: "reach-reglement-substances-chimiques", why: "bains, peintures, huiles, et information de vos clients sur vos pièces" },
      { slug: "cbam-mecanisme-ajustement-carbone-frontieres", why: "si vous achetez hors de l'Union de l'acier, de l'aluminium ou des vis et boulons" },
      { slug: "reglement-machines-2023-1230", why: "si vous construisez ou modifiez des machines" },
      ISO,
    ],
  },
  {
    id: "machines-equipements",
    label: "Fabricants de machines et d'équipements",
    naf: ["28", "30"],
    guides: [
      { slug: "reglement-machines-2023-1230", why: "applicable le 20 janvier 2027 : notice numérique, cybersécurité, annexe I" },
      { slug: "reach-reglement-substances-chimiques", why: "substances très préoccupantes dans les composants que vous livrez" },
      { slug: "cbam-mecanisme-ajustement-carbone-frontieres", why: "si vous importez de l'acier ou de l'aluminium hors de l'Union" },
    ],
  },
  {
    id: "plasturgie-caoutchouc",
    label: "Plasturgie et caoutchouc",
    naf: ["22"],
    guides: [
      { slug: "ppwr-reglement-emballages", why: "si vous fabriquez des emballages : recyclabilité et plastique recyclé en 2030" },
      { slug: "reach-reglement-substances-chimiques", why: "additifs, plastifiants et colorants de vos matières" },
      { slug: "eudr-reglement-deforestation", why: "si vous travaillez le caoutchouc naturel" },
      ISO,
    ],
  },
  {
    id: "emballage-papier-carton",
    label: "Emballage, papier et carton",
    naf: ["17", "18"],
    guides: [
      { slug: "ppwr-reglement-emballages", why: "applicable depuis le 12 août 2026 : documentation technique, PFAS, étiquetage" },
      { slug: "eudr-reglement-deforestation", why: "papiers et cartons visés à partir du 30 décembre 2026" },
      { slug: "reach-reglement-substances-chimiques", why: "encres, colles et vernis" },
    ],
  },
  {
    id: "bois-ameublement",
    label: "Bois et ameublement",
    naf: ["16", "31"],
    guides: [
      { slug: "eudr-reglement-deforestation", why: "bois, meubles et caisses en bois visés à partir du 30 décembre 2026" },
      { slug: "ppwr-reglement-emballages", why: "palettes et caisses en bois sont des emballages de transport" },
      { slug: "reach-reglement-substances-chimiques", why: "vernis, colles et produits de traitement du bois" },
    ],
  },
  {
    id: "chimie-peintures",
    label: "Chimie, peintures, cosmétiques",
    naf: ["20", "21"],
    guides: [
      { slug: "reach-reglement-substances-chimiques", why: "enregistrement, fiches de données de sécurité, autorisations et restrictions" },
      { slug: "ppwr-reglement-emballages", why: "les emballages que vous remplissez et mettez sur le marché" },
      ISO,
    ],
  },
  {
    id: "agroalimentaire",
    label: "Agroalimentaire et boissons",
    naf: ["10", "11"],
    guides: [
      { slug: "ppwr-reglement-emballages", why: "PFAS déjà limités dans les emballages au contact des aliments" },
      { slug: "eudr-reglement-deforestation", why: "si vous utilisez du cacao, du café, du soja, de l'huile de palme ou de la viande bovine" },
      ISO,
    ],
  },
  {
    id: "electronique-electrique",
    label: "Électronique et équipements électriques",
    naf: ["26", "27"],
    guides: [
      { slug: "reach-reglement-substances-chimiques", why: "information de vos clients sur les substances présentes dans vos produits" },
      { slug: "ppwr-reglement-emballages", why: "les emballages de vos produits" },
      { slug: "reglement-machines-2023-1230", why: "si vous fabriquez des composants de sécurité ou des équipements de machines" },
    ],
  },
  {
    id: "textile-cuir",
    label: "Textile, habillement, cuir",
    naf: ["13", "14", "15"],
    guides: [
      { slug: "reach-reglement-substances-chimiques", why: "colorants et traitements des tissus, restrictions de l'annexe XVII" },
      { slug: "ppwr-reglement-emballages", why: "les emballages de vos produits" },
    ],
  },
  {
    id: "materiaux-construction",
    label: "Verre, céramique, béton, matériaux de construction",
    naf: ["23"],
    guides: [
      { slug: "cbam-mecanisme-ajustement-carbone-frontieres", why: "si vous importez du ciment ou du clinker hors de l'Union" },
      { slug: "reach-reglement-substances-chimiques", why: "adjuvants, émaux et produits de traitement" },
      ISO,
    ],
  },
];

/** Métier d'une entreprise à partir de son code NAF (« 25.62A » ou « 2562A »), ou null. */
export function sectorForNaf(naf: string): GuideSector | null {
  const div = naf.replace(/[^0-9]/g, "").slice(0, 2);
  return GUIDE_SECTORS.find((s) => s.naf.includes(div)) ?? null;
}
