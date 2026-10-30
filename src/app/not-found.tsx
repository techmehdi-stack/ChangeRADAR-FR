import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-semibold">Page introuvable</h1>
      <p className="text-zinc-600">Cette page n&apos;existe pas ou vous n&apos;y avez pas accès.</p>
      <ButtonLink href="/tableau-de-bord">Retour au tableau de bord</ButtonLink>
    </main>
  );
}
