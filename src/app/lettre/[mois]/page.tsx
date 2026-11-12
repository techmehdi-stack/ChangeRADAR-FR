import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/public-shell";
import { IssueView, NewsletterBox } from "@/components/newsletter";
import { createAdminClient } from "@/lib/supabase/admin";
import { monthLabel, type IssueContent } from "@/lib/newsletter";

type Params = { params: Promise<{ mois: string }> };

async function load(mois: string) {
  if (!/^\d{4}-\d{2}$/.test(mois)) return null;
  const { data } = await createAdminClient().from("newsletter_issues").select("content").eq("month", mois).eq("status", "envoyee").maybeSingle();
  return (data?.content as IssueContent | undefined) ?? null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { mois } = await params;
  if (!/^\d{4}-\d{2}$/.test(mois)) return {};
  const label = monthLabel(mois);
  return {
    title: `Veille réglementaire de ${label} pour l'industrie`,
    description: `Les textes officiels qui ont compté pour les PME industrielles en ${label}, les variations des prix des matières et les échéances à venir.`,
    alternates: { canonical: `/lettre/${mois}` },
  };
}

export default async function IssuePage({ params }: Params) {
  const { mois } = await params;
  const c = await load(mois);
  if (!c) notFound();
  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { href: "/lettre", label: "Lettre de veille" }, { label: c.label }]}>
      <IssueView c={c} />
      <NewsletterBox source={`archive:${mois}`} title="Recevez la prochaine lettre" />
      <p className="mt-6 text-sm"><Link href="/lettre" className="text-brand-700 hover:underline">Tous les numéros</Link></p>
    </PublicShell>
  );
}
