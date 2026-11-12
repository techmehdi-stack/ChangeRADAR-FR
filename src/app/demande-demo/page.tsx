import Link from "next/link";
import { requestDemo } from "@/app/actions/demo";
import { AuthShell } from "@/components/auth-shell";
import { Button, Field, Flash, Input, Select, Textarea } from "@/components/ui";
import { readFlash, type Search } from "@/lib/flash";
import { EMPLOYEE_RANGES, JOB_FUNCTIONS, SECTORS } from "@/lib/labels";
import { KICKOFF_MINUTES, KICKOFF_STEPS } from "@/lib/kickoff";

export const metadata = { title: "Demander une démonstration ou un devis", description: "Découvrez ShiftScope en 30 minutes ou recevez une offre adaptée à votre PME : réglementation, matières premières, fournisseurs et appels d'offres.", alternates: { canonical: "/demande-demo" } };

export default async function DemoPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  // Même formulaire pour trois demandes : « ?type=devis » (bouton « Demander un devis ») et « ?type=demarrage »
  // (appel de démarrage offert, page d'accueil et application).
  const type = one(sp.type);
  const quote = type === "devis";
  const kickoff = type === "demarrage";
  return (
    <AuthShell title={quote ? "Demander un devis" : kickoff ? "Réserver votre appel de démarrage" : "Demander une démonstration"} wide footer={<>Vous préférez essayer seul ? <Link className="font-medium text-brand-600" href="/inscription">Créer un compte</Link></>}>
      <Flash error={error} ok={ok} />
      {kickoff && !ok && (
        <div className="mb-5 rounded-lg border border-brand-100 bg-brand-50/60 p-4 text-sm text-zinc-700">
          <p className="font-medium text-navy-900">{KICKOFF_MINUTES} minutes, offertes, en visio ou par téléphone</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {KICKOFF_STEPS.map((s) => <li key={s}>{s}</li>)}
          </ul>
          <p className="mt-2 text-xs text-ink-muted">Pendant l&apos;essai gratuit ou avant de commencer. Nous vous recontactons pour fixer le créneau.</p>
        </div>
      )}
      {!ok && (
        <form action={requestDemo} className="grid gap-4 sm:grid-cols-2">
          {(quote || kickoff) && <input type="hidden" name="type" value={type} />}
          <Field label="Nom et prénom"><Input name="full_name" required minLength={2} maxLength={120} autoComplete="name" /></Field>
          <Field label="E-mail professionnel"><Input type="email" name="email" required maxLength={254} autoComplete="email" /></Field>
          <Field label="Entreprise"><Input name="company" required minLength={2} maxLength={160} autoComplete="organization" /></Field>
          <Field label="Fonction">
            <Select name="job_function" defaultValue=""><option value="">—</option>{JOB_FUNCTIONS.map((f) => <option key={f}>{f}</option>)}</Select>
          </Field>
          <Field label="Taille de l'entreprise">
            <Select name="company_size" defaultValue=""><option value="">—</option>{EMPLOYEE_RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select>
          </Field>
          <Field label="Secteur">
            <Select name="industry" defaultValue=""><option value="">—</option>{SECTORS.map((s) => <option key={s}>{s}</option>)}</Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label={kickoff ? "Vos disponibilités et vos priorités (facultatif)" : "Votre besoin (facultatif)"} hint={quote ? "Ex. : 3 utilisateurs, 2 sites, suivi des prix des plastiques et de nos concurrents." : kickoff ? "Ex. : mardi ou jeudi matin ; priorité aux fournisseurs et aux textes environnement." : "Ex. : suivre nos 40 fournisseurs critiques et les exigences REACH."}>
              <Textarea name="message" rows={4} maxLength={2000} />
            </Field>
          </div>
          {/* Champ piège pour les robots, invisible pour les personnes et les lecteurs d'écran. */}
          <div className="absolute -left-[9999px]" aria-hidden="true">
            <label>Site web <input name="website" tabIndex={-1} autoComplete="off" /></label>
            <input type="hidden" name="ts" value={Date.now()} />
          </div>
          <label className="flex items-start gap-2 text-xs text-ink-muted sm:col-span-2">
            <input type="checkbox" name="consent" required className="mt-0.5" />
            <span>J&apos;accepte que ShiftScope utilise ces informations pour me recontacter au sujet de {quote ? "ce devis" : kickoff ? "cet appel" : "cette démonstration"}. Elles ne sont ni revendues ni utilisées à d&apos;autres fins, et sont conservées 3 ans au plus (<Link href="/confidentialite" className="underline">politique de confidentialité</Link>).</span>
          </label>
          <div className="sm:col-span-2"><Button type="submit" className="w-full">Envoyer la demande</Button></div>
        </form>
      )}
    </AuthShell>
  );
}
