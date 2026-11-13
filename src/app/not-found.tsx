import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui";

export const metadata: Metadata = { title: "Page introuvable", robots: { index: false, follow: true } };

/** Vraie page 404 (statut 404), pour les visiteurs comme pour les utilisateurs connectés. */
export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-semibold">Page introuvable</h1>
      <p className="text-zinc-600">Cette page n&apos;existe pas ou a été déplacée.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <ButtonLink href="/">Retour à l&apos;accueil</ButtonLink>
        <ButtonLink href="/tableau-de-bord" variant="secondary">Mon tableau de bord</ButtonLink>
      </div>
    </main>
  );
}
