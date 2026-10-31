"use client";

import type { ReactNode } from "react";

/**
 * Formulaire de filtres (GET) appliqué dès qu'une liste déroulante, une case ou une date change :
 * pas besoin de cliquer sur « Filtrer ». Le champ texte reste validé par Entrée ou par le bouton.
 */
export function AutoSubmitForm({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <form
      method="get"
      className={className}
      onChange={(e) => {
        const t = e.target as unknown as HTMLInputElement;
        if (t.tagName === "SELECT" || t.type === "checkbox" || t.type === "date") {
          // Retour à la première page quand les critères changent.
          t.form?.querySelector<HTMLInputElement>('input[name="page"]')?.remove();
          t.form?.requestSubmit();
        }
      }}
    >
      {children}
    </form>
  );
}
