import { employeeRange } from "@/lib/scoring/profile";
import verification from "./verification.json";

/**
 * Obligations et normes selon la taille et le secteur (lot H).
 * Chaque obligation légale cite son article ; `npm run verify:obligations` relit l'article EN VIGUEUR sur Légifrance
 * et vérifie que le seuil y figure (résultat dans verification.json, date affichée). Les textes ci-dessous
 * reprennent l'article, sans rien y ajouter. À faire relire par un juriste avant mise en production.
 */
export type Status = "deja_fait" | "concerne" | "a_verifier" | "non_concerne";
export type OrgFacts = {
  employeeCount: string | null;
  industry: string | null;
  icpe: boolean;
  icpeSites: Array<{ commune: string | null; regime: string; seveso: string | null }>;
  egapro: boolean;
  bilanGes: boolean;
};
export type ObligationResult = { id: string; title: string; theme: string; what: string; status: Status; why: string; source: { label: string; url: string | null; checkedAt: string | null; verified: boolean } };
export type StandardResult = { id: string; name: string; scope: string; interest: string; why: string };

type Range = { min: number; max: number } | null;
type Rule = { id: keyof typeof verification; title: string; theme: string; what: string; eval: (f: OrgFacts, r: Range) => { status: Status; why: string } | null };

/** Seuil d'effectif (« au moins N ») comparé à la tranche : concerné, à vérifier (tranche à cheval) ou non concerné. */
function threshold(r: Range, n: number, label: string): { status: Status; why: string } {
  if (!r) return { status: "a_verifier", why: `Seuil : ${label}. Votre effectif n'est pas renseigné.` };
  if (r.min >= n) return { status: "concerne", why: `Seuil : ${label}. Votre effectif l'atteint.` };
  if (r.max < n) return { status: "non_concerne", why: `Seuil : ${label}. Votre effectif est en dessous.` };
  return { status: "a_verifier", why: `Seuil : ${label}. Votre tranche d'effectif chevauche ce seuil : vérifiez votre effectif exact.` };
}
const employer = (r: Range) => (!r || r.max >= 1 ? { status: "concerne" as Status, why: "Tout employeur est concerné." } : null);

const RULES: Rule[] = [
  { id: "duerp", theme: "Santé et sécurité", title: "Document unique d'évaluation des risques", what: "Transcrire et mettre à jour dans un document unique l'évaluation des risques pour la santé et la sécurité, par unité de travail, y compris les ambiances thermiques.", eval: (_f, r) => employer(r) },
  { id: "entretien_parcours", theme: "RH", title: "Entretien de parcours professionnel", what: "Un entretien la première année suivant l'embauche, puis tous les quatre ans ; un état des lieux récapitulatif tous les huit ans. Dans les entreprises d'au moins cinquante salariés, abondement du compte personnel de formation si ces entretiens et une formation n'ont pas eu lieu.", eval: (_f, r) => employer(r) },
  { id: "cse", theme: "RH", title: "Comité social et économique (CSE)", what: "Mettre en place un CSE lorsque l'effectif d'au moins onze salariés est atteint pendant douze mois consécutifs.", eval: (_f, r) => threshold(r, 11, "au moins 11 salariés") },
  { id: "oeth", theme: "RH", title: "Emploi des travailleurs handicapés", what: "Tout employeur déclare l'effectif des bénéficiaires de l'obligation d'emploi ; les obligations des articles L5212-2 à L5212-17 s'appliquent à partir de vingt salariés.", eval: (_f, r) => { const t = threshold(r, 20, "au moins 20 salariés"); return t.status === "non_concerne" ? { status: "concerne", why: "Déclaration due par tout employeur ; les autres obligations s'appliquent à partir de 20 salariés." } : t; } },
  { id: "reglement_interieur", theme: "RH", title: "Règlement intérieur", what: "Obligatoire dans les entreprises ou établissements d'au moins cinquante salariés, douze mois après le franchissement du seuil.", eval: (_f, r) => threshold(r, 50, "au moins 50 salariés") },
  { id: "index_egalite", theme: "RH", title: "Index de l'égalité femmes-hommes", what: "Publier chaque année les indicateurs relatifs aux écarts de rémunération entre les femmes et les hommes et les actions mises en œuvre.", eval: (f, r) => { const t = threshold(r, 50, "au moins 50 salariés"); return f.egapro && t.status !== "non_concerne" ? { status: "deja_fait", why: "Un index est publié selon les registres publics : pensez à la publication de cette année." } : t; } },
  { id: "participation", theme: "RH", title: "Participation aux résultats", what: "Garantir le droit des salariés à participer aux résultats de l'entreprise.", eval: (_f, r) => threshold(r, 50, "au moins 50 salariés") },
  { id: "referent_harcelement", theme: "RH", title: "Référent harcèlement sexuel et agissements sexistes", what: "Désigner un référent chargé d'orienter, d'informer et d'accompagner les salariés.", eval: (_f, r) => threshold(r, 250, "au moins 250 salariés") },
  { id: "beges", theme: "Environnement et énergie", title: "Bilan des émissions de gaz à effet de serre", what: "Établir un bilan des émissions de gaz à effet de serre (personnes morales de droit privé employant plus de cinq cents personnes ; plus de deux cent cinquante en outre-mer).", eval: (f, r) => { const t = threshold(r, 501, "plus de 500 personnes (250 en outre-mer)"); return f.bilanGes && t.status !== "non_concerne" ? { status: "deja_fait", why: "Un bilan est publié selon les registres publics : vérifiez qu'il est à jour." } : t; } },
  { id: "audit_energetique", theme: "Environnement et énergie", title: "Audit énergétique ou système de management de l'énergie", what: "Audit énergétique tous les quatre ans si la consommation annuelle moyenne d'énergie finale atteint 2,75 GWh, sauf système de management de l'énergie certifié ; ce système est obligatoire à partir de 23,6 GWh. Plan d'action à établir dans les deux cas.", eval: () => ({ status: "a_verifier", why: "Dépend de votre consommation d'énergie, que les registres publics ne donnent pas : comparez vos factures annuelles à 2,75 GWh." }) },
  { id: "icpe", theme: "Environnement et énergie", title: "Installation classée pour la protection de l'environnement", what: "Respecter le régime de l'installation (autorisation, enregistrement ou déclaration) et les prescriptions qui s'y attachent.", eval: (f) => f.icpe ? { status: "concerne", why: f.icpeSites.length ? `Installation(s) trouvée(s) dans Géorisques : ${f.icpeSites.map((s) => `${s.commune ?? "site"} (${s.regime.toLowerCase()}${s.seveso ? `, ${s.seveso}` : ""})`).join(", ")}.` : "Déclaré dans votre profil." } : null },
];

const V = verification as Record<string, { ok: boolean; code: string; article: string; url?: string; checked_at: string }>;

export function evaluateObligations(f: OrgFacts): ObligationResult[] {
  const r = employeeRange(f.employeeCount);
  const order: Record<Status, number> = { concerne: 0, a_verifier: 1, deja_fait: 2, non_concerne: 3 };
  return RULES.flatMap((rule) => {
    const e = rule.eval(f, r);
    if (!e) return [];
    const v = V[rule.id];
    return [{ id: rule.id, title: rule.title, theme: rule.theme, what: rule.what, ...e, source: { label: `${v?.code ?? ""}, article ${v?.article ?? ""}`, url: v?.url ?? null, checkedAt: v?.checked_at ?? null, verified: !!v?.ok } }];
  }).sort((a, b) => order[a.status] - order[b.status]);
}

/** Normes VOLONTAIRES : aucune n'est obligatoire ; l'intérêt est décrit sans promesse. */
const INDUSTRY = ["Automobile", "Aéronautique et défense", "Agroalimentaire", "Chimie et plasturgie", "Métallurgie et mécanique", "Équipements industriels", "Électronique et électrique", "Textile", "Matériaux et construction", "Énergie", "Pharmacie et santé", "Autre industrie"];
const STANDARDS: Array<{ id: string; name: string; scope: string; interest: string; when: (f: OrgFacts, r: Range) => string | null }> = [
  { id: "iatf16949", name: "IATF 16949", scope: "Qualité, secteur automobile", interest: "Référentiel qualité attendu par la plupart des constructeurs automobiles de leurs fournisseurs de pièces.", when: (f) => (f.industry === "Automobile" ? "Votre secteur est l'automobile." : null) },
  { id: "en9100", name: "EN 9100", scope: "Qualité, aéronautique, spatial et défense", interest: "Référentiel qualité commun de la chaîne d'approvisionnement aéronautique et spatiale.", when: (f) => (f.industry === "Aéronautique et défense" ? "Votre secteur est l'aéronautique et la défense." : null) },
  { id: "iso13485", name: "ISO 13485", scope: "Qualité, dispositifs médicaux", interest: "Système qualité de référence pour concevoir ou fabriquer des dispositifs médicaux.", when: (f) => (f.industry === "Pharmacie et santé" ? "Votre secteur est la pharmacie et la santé." : null) },
  { id: "food", name: "ISO 22000, FSSC 22000 ou IFS Food", scope: "Sécurité des aliments", interest: "Référentiels de sécurité des aliments, souvent demandés par la grande distribution et les industriels clients.", when: (f) => (f.industry === "Agroalimentaire" ? "Votre secteur est l'agroalimentaire." : null) },
  { id: "qualibat", name: "Qualibat", scope: "Qualification des entreprises du bâtiment", interest: "Atteste des compétences par activité ; fréquemment demandée dans les marchés de travaux.", when: (f) => (f.industry === "Matériaux et construction" ? "Votre secteur est les matériaux et la construction." : null) },
  { id: "iso9001", name: "ISO 9001", scope: "Management de la qualité", interest: "Socle qualité le plus répandu, souvent demandé par les donneurs d'ordre industriels ; base des référentiels sectoriels.", when: (f) => (f.industry && INDUSTRY.includes(f.industry) ? "Entreprise industrielle." : null) },
  { id: "iso50001", name: "ISO 50001", scope: "Management de l'énergie", interest: "Un système de management de l'énergie certifié dispense de l'audit énergétique obligatoire (Code de l'énergie, article L233-1) et devient lui-même obligatoire à partir de 23,6 GWh par an.", when: (f) => (f.industry && INDUSTRY.includes(f.industry) ? "Activité industrielle consommatrice d'énergie : comparez vos consommations aux seuils de l'audit énergétique." : null) },
  { id: "iso14001", name: "ISO 14001", scope: "Management environnemental", interest: "Organise le suivi des exigences environnementales et des prescriptions applicables à vos sites.", when: (f) => (f.icpe ? "Vous exploitez une installation classée." : null) },
  { id: "iso45001", name: "ISO 45001", scope: "Santé et sécurité au travail", interest: "Prolonge le document unique par un système de prévention suivi et amélioré dans la durée.", when: (f, r) => (f.industry && INDUSTRY.includes(f.industry) && (r?.min ?? 0) >= 50 ? "Entreprise industrielle d'au moins 50 salariés." : null) },
  { id: "iso27001", name: "ISO 27001", scope: "Sécurité de l'information", interest: "Structure la protection des données et des systèmes ; de plus en plus demandée par les clients dans les audits fournisseurs.", when: (_f, r) => ((r?.min ?? 0) >= 250 ? "Entreprise d'au moins 250 salariés." : null) },
];

export function suggestStandards(f: OrgFacts): StandardResult[] {
  const r = employeeRange(f.employeeCount);
  return STANDARDS.flatMap((s) => { const why = s.when(f, r); return why ? [{ id: s.id, name: s.name, scope: s.scope, interest: s.interest, why }] : []; });
}

export const lastVerification = () => Object.values(V).map((v) => v.checked_at).sort().at(-1) ?? null;
export const allVerified = () => Object.values(V).every((v) => v.ok);
