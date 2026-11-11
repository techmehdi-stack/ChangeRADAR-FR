"use client";

import { useState } from "react";
import Link from "next/link";
import { type GuideQuiz as Quiz, quizVerdict } from "@/lib/guide-quiz";

/** Test « Suis-je concerné ? » : quelques questions oui/non et une réponse claire, sans rien enregistrer. */
export function GuideQuiz({ quiz }: { quiz: Quiz }) {
  const [answers, setAnswers] = useState<Array<boolean | null>>(() => quiz.questions.map(() => null));
  const done = answers.every((a) => a !== null);
  const verdict = done ? quizVerdict(quiz, answers as boolean[]) : null;
  const set = (i: number, v: boolean) => setAnswers((a) => a.map((x, j) => (j === i ? v : x)));

  return (
    <div className="mt-4">
      <ol className="space-y-4">
        {quiz.questions.map((q, i) => (
          <li key={q} className="rounded-lg border border-zinc-200 p-4">
            <p className="text-sm font-medium text-navy-900">{i + 1}. {q}</p>
            <div className="mt-3 flex gap-2" role="group" aria-label={`Réponse à la question ${i + 1}`}>
              {([true, false] as const).map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  aria-pressed={answers[i] === v}
                  onClick={() => set(i, v)}
                  className={`rounded-full border px-4 py-1.5 text-sm ${answers[i] === v ? "border-brand-600 bg-brand-600 text-white" : "border-zinc-300 text-zinc-700 hover:border-brand-300"}`}
                >
                  {v ? "Oui" : "Non"}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <div aria-live="polite">
        {verdict && (
          <div className={`mt-4 rounded-lg p-4 text-sm ${verdict === "no" ? "bg-zinc-50 text-zinc-700" : "bg-brand-50 text-navy-900"}`}>
            <p className="font-semibold">{verdict === "yes" ? "Vous êtes concerné" : verdict === "partial" ? "Vous êtes peut-être concerné" : "Vous êtes probablement peu concerné"}</p>
            <p className="mt-1">{verdict === "yes" ? quiz.yes : verdict === "partial" ? quiz.partial : quiz.no}</p>
            {verdict !== "no" && (
              <p className="mt-2">
                <Link href="/inscription" className="font-medium text-brand-700 hover:underline">Recevoir les textes qui vous concernent avec ShiftScope</Link>
              </p>
            )}
            <button type="button" onClick={() => setAnswers(quiz.questions.map(() => null))} className="mt-2 text-xs text-zinc-500 underline hover:text-zinc-700">Recommencer</button>
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-zinc-500">Premier repérage indicatif : le texte officiel et sa lecture pour votre cas font foi.</p>
    </div>
  );
}
