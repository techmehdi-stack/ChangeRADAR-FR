/**
 * Connecteur de démonstration : document fictif à deux versions contrôlées.
 * 1re collecte → version 1 (référence) ; collectes suivantes → version 2.
 * Permet de vérifier le parcours complet sans dépendre d'une source externe.
 * Ce texte est FICTIF et ne reproduit aucun texte officiel.
 */
export const DEMO_V1 = `NOTE DE DÉMONSTRATION CHANGERADAR — DOCUMENT FICTIF
Référentiel interne fictif « Traçabilité des lots » — version 1
Article 1 — Objet
Le présent référentiel décrit les règles de traçabilité des lots de fabrication.
Article 2 — Enregistrement
Chaque lot fait l'objet d'un enregistrement papier conservé 3 ans.
Article 3 — Contrôle
Un contrôle documentaire est réalisé une fois par an par le responsable qualité.`;

export const DEMO_V2 = `NOTE DE DÉMONSTRATION CHANGERADAR — DOCUMENT FICTIF
Référentiel interne fictif « Traçabilité des lots » — version 2
Article 1 — Objet
Le présent référentiel décrit les règles de traçabilité des lots de fabrication.
Article 2 — Enregistrement
Chaque lot fait l'objet d'un enregistrement électronique conservé 5 ans.
Article 3 — Contrôle
Un contrôle documentaire est réalisé deux fois par an par le responsable qualité.
Article 4 — Entrée en application
Les dispositions de la version 2 s'appliquent à compter du 1er mars 2027.`;

export function demoDocument(previousVersionCount: number): string {
  return previousVersionCount === 0 ? DEMO_V1 : DEMO_V2;
}
