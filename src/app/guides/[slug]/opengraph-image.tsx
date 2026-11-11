import { guideBySlug } from "@/lib/guides";
import { OG_SIZE, ogCard } from "@/lib/og-card";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Guide réglementaire ShiftScope";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const g = guideBySlug((await params).slug);
  return ogCard({ kicker: "Guide", title: g?.seoTitle ?? "Guides réglementaires", subtitle: g ? g.essentiel.quand : undefined });
}
