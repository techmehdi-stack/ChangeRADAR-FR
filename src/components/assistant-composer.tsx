"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { askQuestion } from "@/app/actions/assistant";

function Submit({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={disabled || pending} className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700 disabled:opacity-50">
      {pending ? "Analyse des données…" : "Envoyer"}
    </button>
  );
}

function Pending() {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <p role="status" className="text-xs text-ink-muted">
      L&apos;assistant consulte vos données (événements, fournisseurs, stocks, achats, actions). Cela peut prendre jusqu&apos;à une minute.
    </p>
  );
}

/** Saisie de la question ; une suggestion remplit le champ et l'envoie. */
export function AssistantComposer({ conversationId, suggestions, disabled }: { conversationId: string | null; suggestions: string[]; disabled: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  return (
    <form ref={form} action={askQuestion} className="space-y-3">
      <input type="hidden" name="conversation_id" value={conversationId ?? ""} />
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Questions suggérées">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (!field.current) return;
                field.current.value = s;
                form.current?.requestSubmit();
              }}
              className="rounded-full border border-brand-100 bg-brand-50 px-3 py-1.5 text-left text-xs text-brand-700 hover:bg-brand-100 disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      <textarea
        ref={field}
        name="question"
        rows={3}
        required
        minLength={3}
        maxLength={2000}
        disabled={disabled}
        placeholder={disabled ? "Assistant non connecté" : "Ex. : quels fournisseurs sont exposés aux événements critiques du mois ?"}
        aria-label="Votre question"
        className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-zinc-50"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) form.current?.requestSubmit();
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Pending />
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-xs text-ink-muted sm:inline">Ctrl + Entrée pour envoyer</span>
          <Submit disabled={disabled} />
        </div>
      </div>
    </form>
  );
}
