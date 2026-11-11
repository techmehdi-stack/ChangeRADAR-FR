import { OG_SIZE, ogCard } from "@/lib/og-card";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "ShiftScope, veille réglementaire pour les PME industrielles";

export default function Image() {
  return ogCard({
    kicker: "Veille",
    title: "Les textes, les prix et les marchés qui touchent votre PME, chaque semaine",
    subtitle: "Journaux officiels français et européen, prix des matières, appels d'offres",
  });
}
