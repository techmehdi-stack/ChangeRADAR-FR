import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";
import { SiteAnalytics } from "@/components/site-analytics";

export const metadata: Metadata = {
  // Adresse du site pour les liens canoniques des pages publiques (APP_URL : domaine de production).
  metadataBase: new URL(process.env.APP_URL ?? "https://www.changeradar.fr"),
  title: { default: "ChangeRadar — veille réglementaire pour PME", template: "%s · ChangeRadar" },
  description: "Suivez les évolutions réglementaires et documentaires qui concernent votre PME, avec preuve et lien vers la source.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Lire les en-têtes rend chaque page dynamique : indispensable pour que le nonce CSP,
  // différent à chaque requête, soit apposé sur les scripts de Next.js.
  await headers();
  return (
    <html lang="fr">
      <body className="min-h-screen font-sans antialiased">{children}<SiteAnalytics /></body>
    </html>
  );
}
