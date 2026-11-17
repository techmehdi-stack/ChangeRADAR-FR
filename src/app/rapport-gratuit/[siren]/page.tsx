import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/public-shell";
import { buildFreeReport, REPORT_DAYS, type FreeReport } from "@/lib/free-report";
import { materialSlug, monthLabel, pctLabel, SOURCE_LABEL } from "@/lib/public-pages";
import { IDCC_NAMES } from "@/lib/scoring/profile";
import { LEVEL_LABEL } from "@/lib/scoring/engine";
import { allowByIp } from "@/lib/security/rate-limit";
import { isValidSiren } from "@/lib/suppliers/sources";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ siren: string }> };

// Un rapport par entreprise : utile au visiteur, mais pas une page à proposer aux moteurs (contenu calculé, sans fin).
export const metadata: Metadata = {
  title: "Votre rapport ShiftScope",
  robots: { index: false, follow: true },
};

const SHOWN = 8;
const date = (d: string | null) => (d ? new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }) : "");
const LEVEL_TONE: Record<string, string> = { critique: "bg-risk-50 text-risk-700", eleve: "bg-vigilance-50 text-vigilance-700", modere: "bg-brand-50 text-brand-700", faible: "bg-zinc-100 text-zinc-600" };
const tone = (v: number | null) => (v == null ? "text-zinc-500" : v > 0 ? "text-risk-700" : v < 0 ? "text-positive-700" : "text-zinc-600");
const STATUS_LABEL = { concerne: "Concerné", a_verifier: "À vérifier", deja_fait: "Déjà publié", non_concerne: "Non concerné" } as const;

function Problem({ title, text }: { title: string; text: string }) {
  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { href: "/rapport-gratuit", label: "Rapport gratuit" }, { label: "Rapport" }]} source="rapport-gratuit">
      <h1 className="text-2xl font-semibold text-navy-900">{title}</h1>
      <p className="mt-3 max-w-2xl text-zinc-600">{text}</p>
      <Link href="/rapport-gratuit" className="mt-6 inline-block rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">Nouvelle recherche</Link>
    </PublicShell>
  );
}

export default async function FreeReportPage({ params }: Params) {
  const { siren } = await params;
  if (!isValidSiren(siren)) notFound();
  if (!(await allowByIp("freeReport"))) return <Problem title="Trop de rapports demandés" text="Vous avez demandé beaucoup de rapports depuis votre connexion. Réessayez dans une heure." />;

  let r: FreeReport;
  try {
    r = await buildFreeReport(siren);
  } catch (e) {
    const msg = (e as Error).message;
    if (/Aucune entreprise/.test(msg)) return <Problem title="Entreprise introuvable" text={`Aucune entreprise ne correspond au SIREN ${siren} dans le registre public.`} />;
    console.error("[rapport gratuit]", siren, msg);
    return <Problem title="Rapport momentanément indisponible" text="Un registre public ne répond pas pour le moment. Réessayez dans quelques minutes." />;
  }

  const p = r.profile;
  const top = r.concerned.slice(0, SHOWN);
  const facts = [
    p.industry && { label: "Secteur", value: p.industry, note: p.naf ? `code d'activité ${p.naf}` : null },
    { label: "Effectif", value: p.employee_count ? `${p.employee_count} salariés` : "non publié", note: null },
    { label: "Convention collective", value: p.idcc.length ? p.idcc.map((n) => IDCC_NAMES[n] ? `${IDCC_NAMES[n]} (IDCC ${n})` : `IDCC ${n}`).join(", ") : "non déclarée", note: null },
    { label: "Installation classée", value: p.icpe ? `oui : ${p.icpe_sites.map((s) => s.commune ?? "site").join(", ")}` : p.establishments_checked ? "aucune trouvée" : "non vérifiée", note: null },
  ].filter(Boolean) as Array<{ label: string; value: string; note: string | null }>;

  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { href: "/rapport-gratuit", label: "Rapport gratuit" }, { label: p.name }]} source="rapport-gratuit">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Rapport gratuit · SIREN {p.siren}</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-navy-900">Ce qui concerne {p.name}</h1>
      <p className="mt-3 max-w-3xl text-lg text-navy-900">
        Sur {r.scanned.toLocaleString("fr-FR")} textes officiels publiés ces {REPORT_DAYS} derniers jours, {r.concerned.length ? <strong>{r.concerned.length.toLocaleString("fr-FR")} concernent {p.name}</strong> : <>aucun ne vise clairement {p.name}</>} d&apos;après
        son profil public{p.siege?.commune ? ` (siège à ${p.siege.commune})` : ""}.
      </p>

      <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="rounded-xl border border-zinc-200 p-4">
            <dt className="text-sm text-zinc-500">{f.label}</dt>
            <dd className="mt-1 font-medium text-navy-900">{f.value}</dd>
            {f.note && <dd className="text-xs text-zinc-500">{f.note}</dd>}
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-zinc-500">D&apos;après l&apos;Annuaire des entreprises (Sirene) et Géorisques. Le secteur est déduit du code d&apos;activité.</p>

      <h2 className="mt-10 text-xl font-semibold text-navy-900">Les textes officiels qui vous concernent</h2>
      {top.length ? (
        <>
          <p className="mt-1 text-sm text-zinc-500">Les {top.length} plus importants sur {r.concerned.length}, avec la raison du rapprochement et le lien vers le texte officiel.</p>
          <ol className="mt-4 space-y-3">
            {top.map((t) => (
              <li key={t.id} className="rounded-xl border border-zinc-200 p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={`rounded-full px-2 py-0.5 font-medium ${LEVEL_TONE[t.level]}`}>{LEVEL_LABEL[t.level]}</span>
                  <span className="text-zinc-500">{SOURCE_LABEL[t.source_id]}{t.published_at ? ` · ${date(t.published_at)}` : ""}</span>
                </div>
                <a href={t.source_url} target="_blank" rel="noopener noreferrer" className="mt-2 block font-medium text-navy-900 hover:text-brand-700 hover:underline">{t.title}</a>
                <p className="mt-1 text-sm text-zinc-600">{t.why}</p>
                {t.action && <p className="mt-1 text-sm text-zinc-500">À faire : {t.action.charAt(0).toLowerCase() + t.action.slice(1)}</p>}
              </li>
            ))}
          </ol>
          {r.concerned.length > top.length && (
            <p className="mt-3 text-sm text-zinc-600">
              Et {(r.concerned.length - top.length).toLocaleString("fr-FR")} autres textes : vous les voyez tous, avec l&apos;action à mener, pendant l&apos;essai gratuit.
            </p>
          )}
        </>
      ) : (
        <p className="mt-2 max-w-3xl text-sm text-zinc-600">
          Avec le seul profil public, aucun texte récent ne vise clairement votre entreprise. Avec vos fournisseurs, vos achats et vos sites, ShiftScope
          rapproche aussi les textes qui citent vos matières, vos pays d&apos;approvisionnement et vos partenaires.
        </p>
      )}

      {!!r.materials.length && (
        <>
          <h2 className="mt-10 text-xl font-semibold text-navy-900">Le prix des matières de votre secteur</h2>
          <p className="mt-1 text-sm text-zinc-500">Indices officiels, les plus fortes variations sur 3 mois d&apos;abord.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-sm">
              <thead><tr className="border-b border-zinc-200 text-left text-zinc-500"><th className="py-2 font-medium">Matière</th><th className="py-2 font-medium">Dernier relevé</th><th className="py-2 text-right font-medium">3 mois</th><th className="py-2 text-right font-medium">12 mois</th></tr></thead>
              <tbody>
                {r.materials.map((m) => (
                  <tr key={m.material.id} className="border-b border-zinc-100">
                    <td className="py-2"><Link href={`/prix/${materialSlug(m.material)}`} className="text-brand-700 hover:underline">{m.material.label}</Link></td>
                    <td className="py-2 text-zinc-600">{monthLabel(m.series?.lastPeriod ?? null)}</td>
                    <td className={`py-2 text-right tabular-nums ${tone(m.variation.pct3)}`}>{pctLabel(m.variation.pct3)}</td>
                    <td className={`py-2 text-right tabular-nums ${tone(m.variation.pct12)}`}>{pctLabel(m.variation.pct12)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!!r.obligations.length && (
        <>
          <h2 className="mt-10 text-xl font-semibold text-navy-900">Vos obligations selon votre effectif</h2>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {r.obligations.map((o) => (
              <li key={o.id} className="rounded-xl border border-zinc-200 p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-navy-900">{o.title}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${o.status === "concerne" ? "bg-brand-50 text-brand-700" : o.status === "deja_fait" ? "bg-positive-50 text-positive-700" : "bg-vigilance-50 text-vigilance-700"}`}>{STATUS_LABEL[o.status]}</span>
                </div>
                <p className="mt-1 text-zinc-600">{o.why}</p>
                <p className="mt-1 text-xs text-zinc-500">{o.source.url ? <a href={o.source.url} target="_blank" rel="noopener noreferrer" className="underline">{o.source.label}</a> : o.source.label}</p>
              </li>
            ))}
          </ul>
        </>
      )}

      <aside className="mt-10 rounded-2xl bg-navy-900 p-6 text-white sm:p-8">
        <h2 className="text-xl font-semibold">Recevez ce rapport à jour chaque semaine</h2>
        <p className="mt-2 max-w-2xl text-sm text-white/75">
          Pendant 14 jours, ShiftScope suit pour {p.name} les nouveaux textes, le prix de vos matières et l&apos;actualité de vos fournisseurs,
          avec l&apos;action à mener pour chaque alerte. Sans carte bancaire.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/inscription" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold hover:bg-brand-500">Essai gratuit 14 jours</Link>
          <Link href="/demande-demo" className="rounded-full border border-white/30 px-5 py-2.5 text-sm font-semibold hover:bg-white/10">Échanger 20 minutes</Link>
        </div>
      </aside>

      <p className="mt-8 text-xs text-zinc-500">
        Premier tri automatique à partir de données publiques (Annuaire des entreprises, Géorisques, Légifrance, EUR-Lex, BOFiP, INSEE), calculé le{" "}
        {new Date(p.fetched_at).toLocaleDateString("fr-FR", { dateStyle: "long" })}. Il ne remplace pas l&apos;avis de votre juriste ou de votre expert-comptable.{" "}
        <Link href="/rapport-gratuit" className="underline">Faire un autre rapport</Link>
      </p>
    </PublicShell>
  );
}
