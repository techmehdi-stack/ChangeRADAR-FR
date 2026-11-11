/** Test « Suis-je concerné ? » des guides. Module séparé : le composant client ne charge pas le contenu des guides. */
export type GuideQuiz = { questions: string[]; rule: "any" | "all"; yes: string; no: string; partial?: string };

/** Verdict du test : concerné, pas concerné, ou concerné en partie (règle « all » avec au moins un oui). */
export function quizVerdict(quiz: GuideQuiz, answers: boolean[]): "yes" | "no" | "partial" {
  const yes = answers.filter(Boolean).length;
  if (quiz.rule === "any") return yes > 0 ? "yes" : "no";
  if (yes === quiz.questions.length) return "yes";
  return yes > 0 && quiz.partial ? "partial" : "no";
}
