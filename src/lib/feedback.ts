/** Types d'avis proposés par le bouton « Donner mon avis ». */
export const FEEDBACK_KINDS = { probleme: "Un problème", idee: "Une idée d'amélioration", question: "Une question", autre: "Autre chose" } as const;
export type FeedbackKind = keyof typeof FEEDBACK_KINDS;
