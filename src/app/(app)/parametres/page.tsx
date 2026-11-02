import { addSite, deleteSite, inviteMember, setRole, updateOrganization, updateProfile, updateWatchProfile } from "@/app/actions/settings";
import { THEMES, THEME_IDS } from "@/lib/radar/themes";
import { signOutEverywhere } from "@/app/actions/auth";
import { deleteOrganization } from "@/app/actions/organization-data";
import { Badge, Button, Card, Field, Flash, Input, PageHeader, Select } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { COUNTRIES, COUNTRY_LABEL, EMPLOYEE_RANGES, JOB_FUNCTIONS, SECTORS, formatDate } from "@/lib/labels";

export const metadata = { title: "Paramètres" };

const PROFILE_FIELD_LABEL: Record<string, string> = {
  industry: "Secteur", employee_count: "Effectif", idcc: "Convention collective", tax_regime: "Régime fiscal", icpe: "Installations classées",
  transport_activity: "Transport", hazardous_substances: "Substances dangereuses", egapro: "Index égalité", bilan_ges: "Bilan GES",
};

export default async function SettingsPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  // Accessible après l'essai : export et suppression des données (RGPD).
  const { supabase, user, profile } = await requireProfile({ allowInactive: true });
  const isAdmin = profile.role === "admin";

  const { data: sites } = await supabase.from("industrial_sites").select("id, name, city, country, activity").order("name");
  const [{ data: org }, { data: members }, { data: invitations }, { count: sourceCount }] = await Promise.all([
    supabase.from("organizations").select("*, plans(*)").single(),
    supabase.from("profiles").select("id, email, full_name, role, created_at").order("created_at"),
    isAdmin
      ? supabase.from("invitations").select("id, email, role, created_at").is("accepted_at", null)
      : Promise.resolve({ data: [] as Array<{ id: string; email: string; role: string; created_at: string }> }),
    supabase.from("sources").select("id", { count: "exact", head: true }),
  ]);
  const plan = org?.plans as { name: string; price_eur_month: number; max_sources: number; max_users: number } | null;
  const prefs = profile.notification_preferences;

  return (
    <>
      <PageHeader title="Paramètres" />
      <Flash error={error} ok={ok} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-semibold">Mon profil et mes notifications</h2>
          <form action={updateProfile} className="space-y-4">
            <Field label="Adresse e-mail"><Input value={user.email ?? ""} disabled /></Field>
            <Field label="Nom affiché"><Input name="full_name" defaultValue={profile.full_name ?? ""} maxLength={120} /></Field>
            <Field label="Fonction">
              <Select name="job_function" defaultValue={profile.job_function ?? ""}>
                <option value="">—</option>
                {JOB_FUNCTIONS.map((f) => <option key={f}>{f}</option>)}
              </Select>
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="email_alerts" defaultChecked={prefs.email_alerts} /> Recevoir les alertes par e-mail
            </label>
            <Field label="Niveau d'attention minimal pour être notifié">
              <Select name="min_severity" defaultValue={prefs.min_severity}>
                <option value="info">Toutes les alertes</option>
                <option value="important">Important et critique</option>
                <option value="critique">Critique uniquement</option>
              </Select>
            </Field>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="weekly_digest" defaultChecked={prefs.weekly_digest !== false} className="mt-1" />
              <span>Recevoir le résumé du lundi<span className="block text-xs text-zinc-500">Un seul e-mail par semaine : ce qui est à traiter, puis à surveiller. Aucun envoi s&apos;il n&apos;y a rien de nouveau.</span></span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="immediate_alerts" defaultChecked={prefs.immediate_alerts !== false} className="mt-1" />
              <span>Recevoir les alertes immédiates<span className="block text-xs text-zinc-500">Le jour même, pour les seuls événements d&apos;importance critique : incident ou difficulté chez un fournisseur, concurrent ou client, texte officiel qui vous concerne directement.</span></span>
            </label>
            <Button type="submit">Enregistrer</Button>
          </form>
          <div className="mt-6 space-y-3 border-t border-zinc-100 pt-4">
            <h3 className="text-sm font-semibold">Sécurité du compte</h3>
            <a className="block text-sm text-brand-700 underline" href="/nouveau-mot-de-passe">Changer mon mot de passe</a>
            <form action={signOutEverywhere}>
              <Button variant="secondary" type="submit">Se déconnecter de tous les appareils</Button>
            </form>
            <p className="text-xs text-zinc-500">À utiliser en cas de perte ou de vol d&apos;un appareil, ou si vous suspectez un accès non autorisé.</p>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 font-semibold">Organisation</h2>
          <form action={updateOrganization} className="space-y-4">
            <Field label="Nom de l'entreprise"><Input name="name" defaultValue={org?.name} disabled={!isAdmin} required /></Field>
            <Field label="Secteur">
              <Select name="industry" defaultValue={org?.industry ?? ""} disabled={!isAdmin}>
                <option value="">—</option>
                {SECTORS.map((s) => <option key={s}>{s}</option>)}
              </Select>
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Taille">
                <Select name="employee_count" defaultValue={org?.employee_count ?? ""} disabled={!isAdmin}>
                  <option value="">—</option>
                  {EMPLOYEE_RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </Select>
              </Field>
              <Field label="Pays du siège">
                <Select name="country" defaultValue={org?.country ?? "FR"} disabled={!isAdmin}>
                  {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                </Select>
              </Field>
            </div>
            {isAdmin && <Button type="submit">Enregistrer</Button>}
          </form>
          <div className="mt-6 rounded-md bg-zinc-50 p-4 text-sm">
            <p className="font-medium">Formule : {plan?.name}</p>
            <p className="mt-1 text-zinc-600">{sourceCount ?? 0} / {plan?.max_sources} sources · {members?.length ?? 0} / {plan?.max_users} utilisateurs</p>
            <p className="mt-1 text-xs text-zinc-500">Aucun paiement en ligne : l&apos;abonnement et le changement de formule se font sur demande. <a href="/abonnement" className="text-brand-600 underline">Abonnement</a></p>
          </div>
        </Card>

        <Card className="lg:col-span-2" id="profil">
          <h2 className="mb-1 font-semibold">Profil de veille</h2>
          <p className="mb-4 text-sm text-ink-muted">Ces critères permettent de ne retenir que les textes qui s&apos;appliquent vraiment à votre entreprise, en expliquant pourquoi. L&apos;effectif se règle dans la carte « Organisation ».</p>
          {org?.siren && (
            <div className="mb-5 rounded-lg bg-slate-50 p-3 text-xs text-zinc-600">
              <p className="font-medium text-zinc-800">Pré-rempli depuis les registres publics (SIREN {org.siren}){org.profile_refreshed_at ? `, mis à jour le ${formatDate(org.profile_refreshed_at, false)}` : ""}. Mise à jour automatique chaque mois ; une valeur que vous modifiez n&apos;est jamais écrasée.</p>
              <ul className="mt-1 space-y-0.5">
                {Object.entries((org.public_profile?.sources ?? {}) as Record<string, { source: string; certainty: string }>).map(([k, v]) => (
                  <li key={k}>{PROFILE_FIELD_LABEL[k] ?? k} : {v.source}{v.certainty === "deduite" ? " (déduit, à confirmer)" : ""}</li>
                ))}
              </ul>
            </div>
          )}
          <form action={updateWatchProfile} className="grid gap-6 lg:grid-cols-2">
            <fieldset disabled={!isAdmin}>
              <legend className="mb-2 text-sm font-medium text-zinc-800">Thèmes suivis</legend>
              <div className="space-y-2">
                {THEME_IDS.map((t) => (
                  <label key={t} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="watched_themes" value={t} defaultChecked={(org?.watched_themes ?? []).includes(t)} /> {THEMES[t].label}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset disabled={!isAdmin} className="space-y-4">
              <Field label="Convention(s) collective(s) — numéro IDCC" hint="Figure sur vos bulletins de paie (ex. 292 pour la plasturgie). Plusieurs numéros séparés par des virgules.">
                <Input name="idcc" defaultValue={org?.idcc ?? ""} placeholder="ex. 292" inputMode="numeric" maxLength={60} />
              </Field>
              <Field label="Imposition des bénéfices">
                <Select name="tax_regime" defaultValue={org?.tax_regime ?? ""}>
                  <option value="">Non précisé</option>
                  <option value="is">Impôt sur les sociétés</option>
                  <option value="ir">Impôt sur le revenu</option>
                </Select>
              </Field>
              <Field label="Activité de transport">
                <Select name="transport_activity" defaultValue={org?.transport_activity ?? "aucune"}>
                  <option value="aucune">Aucun véhicule ni transport</option>
                  <option value="compte_propre">Véhicules pour nos propres besoins (compte propre)</option>
                  <option value="compte_autrui">Transport pour le compte de clients (compte d&apos;autrui)</option>
                </Select>
              </Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="icpe" defaultChecked={!!org?.icpe} /> Nous exploitons une installation classée (ICPE)</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="hazardous_substances" defaultChecked={!!org?.hazardous_substances} /> Nous utilisons ou stockons des substances dangereuses</label>
              {isAdmin && <Button type="submit">Enregistrer le profil</Button>}
            </fieldset>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-1 font-semibold">Sites industriels</h2>
          <p className="mb-4 text-sm text-ink-muted">Utilisés pour rapprocher les événements de vos implantations (pays, activité).</p>
          {sites?.length ? (
            <ul className="divide-y divide-slate-100 text-sm">
              {sites.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span><span className="font-medium">{s.name}</span> <span className="text-ink-muted">· {[s.city, COUNTRY_LABEL[s.country] ?? s.country, s.activity].filter(Boolean).join(" · ")}</span></span>
                  {isAdmin && <form action={deleteSite.bind(null, s.id)}><Button variant="ghost" type="submit" className="px-2 py-1 text-xs">Supprimer</Button></form>}
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-muted">Aucun site déclaré.</p>}
          {isAdmin && (
            <form action={addSite} className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-[1.2fr_1fr_1fr_1fr_auto] sm:items-end">
              <Input name="name" placeholder="Nom du site" required maxLength={160} aria-label="Nom du site" />
              <Input name="city" placeholder="Ville" maxLength={120} aria-label="Ville" />
              <Select name="country" defaultValue="FR" aria-label="Pays">{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</Select>
              <Input name="activity" placeholder="Activité (ex. : usinage)" maxLength={160} aria-label="Activité" />
              <Button type="submit">Ajouter</Button>
            </form>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-4 font-semibold">Utilisateurs</h2>
          <ul className="divide-y divide-zinc-100 text-sm">
            {members?.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  <span className="font-medium">{m.full_name || m.email}</span>
                  <span className="block text-xs text-zinc-500">{m.email} · depuis le {formatDate(m.created_at, false)}</span>
                </span>
                {isAdmin ? (
                  <form action={setRole.bind(null, m.id)} className="flex items-center gap-2">
                    <Select name="role" defaultValue={m.role} aria-label={`Rôle de ${m.email}`}>
                      <option value="admin">Administrateur</option>
                      <option value="member">Membre</option>
                    </Select>
                    <Button variant="secondary" type="submit">Appliquer</Button>
                  </form>
                ) : (
                  <Badge color={m.role === "admin" ? "blue" : "gray"}>{m.role === "admin" ? "Administrateur" : "Membre"}</Badge>
                )}
              </li>
            ))}
            {invitations?.map((i) => (
              <li key={i.id} className="flex items-center justify-between py-3 text-zinc-600">
                <span>{i.email}</span><Badge color="amber">Invitation en attente</Badge>
              </li>
            ))}
          </ul>
          {isAdmin && (
            <form action={inviteMember} className="mt-4 grid gap-3 border-t border-zinc-100 pt-4 sm:grid-cols-[1fr_auto_auto] sm:items-end">
              <Field label="Inviter un collègue"><Input type="email" name="email" placeholder="prenom.nom@entreprise.fr" required /></Field>
              <Select name="role" defaultValue="member" aria-label="Rôle">
                <option value="member">Membre</option>
                <option value="admin">Administrateur</option>
              </Select>
              <Button type="submit">Inviter</Button>
            </form>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-1 font-semibold">Données de l&apos;organisation</h2>
          <p className="mb-4 text-sm text-ink-muted">Conservation, export et suppression (RGPD).</p>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="text-sm text-zinc-700">
              <p className="mb-2 font-medium">Durées de conservation</p>
              <ul className="ml-4 list-disc space-y-1 text-ink-muted">
                <li>Données métier, versions de documents, analyses, actions et leur historique : tant que l&apos;organisation existe.</li>
                <li>Conversations de l&apos;assistant : 12 mois après la dernière question.</li>
                <li>Notifications : 90 jours après lecture (12 mois si non lues).</li>
                <li>Journal d&apos;audit et journaux d&apos;envoi d&apos;e-mails : 12 mois. Exécutions de collecte : 6 mois.</li>
              </ul>
              <p className="mt-2 text-xs text-ink-muted">Purge automatique chaque nuit.</p>
            </div>
            {isAdmin ? (
              <div className="space-y-5">
                <div>
                  <p className="mb-1 text-sm font-medium">Exporter toutes les données</p>
                  <p className="mb-2 text-xs text-ink-muted">Fichier JSON : organisation, membres, sites, fournisseurs, articles, stocks, achats, imports, sources, alertes, analyses, actions, notifications, journal.</p>
                  <a href="/parametres/export-donnees" className="inline-flex items-center rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50">Télécharger l&apos;export (JSON)</a>
                </div>
                <form action={deleteOrganization} className="space-y-3 rounded-lg border border-risk-100 bg-risk-50/40 p-4">
                  <p className="text-sm font-medium text-risk-700">Supprimer l&apos;organisation</p>
                  <p className="text-xs text-zinc-700">Supprime définitivement toutes les données, les fichiers importés et les comptes de tous les membres. Action irréversible : exportez d&apos;abord vos données.</p>
                  <Field label={`Saisissez « ${org?.name ?? ""} » pour confirmer`}><Input name="confirm_name" autoComplete="off" required /></Field>
                  <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm_irreversible" required className="mt-1" /> Je comprends que cette suppression est définitive.</label>
                  <Button type="submit" variant="danger">Supprimer définitivement</Button>
                </form>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">L&apos;export et la suppression des données sont réservés aux administrateurs.</p>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
