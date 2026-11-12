import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { Logo } from "@/components/logo";
import { SideNav, TopNav, type NavSection } from "@/components/nav-links";
import {
  IconAlert, IconBell, IconChart, IconBuilding, IconDoc, IconGrid, IconJournal, IconList, IconLogout, IconNetwork, IconRadio, IconSearch, IconSettings, IconShield, IconSparkle, IconTarget,
} from "@/components/landing/icons";
import { requireProfile } from "@/lib/supabase/server";
import { isAssistantConnected } from "@/lib/assistant/engine";
import { isPlatformAdmin } from "@/lib/platform-admin";
import { showsMaterials } from "@/lib/sector-profile";
import { Freshness } from "@/components/freshness";

function initials(name: string | null, email: string) {
  const src = (name ?? "").trim() || email.split("@")[0];
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "")).toUpperCase();
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Le cadre reste affiché après l'essai (page Abonnement) ; chaque page applique elle-même le blocage.
  const { supabase, profile, subscription } = await requireProfile({ allowInactive: true });
  const [{ data: org }, { count: newAlerts }, { count: openActions }, { count: watched }, { count: unread }, { data: taskRuns }, { count: purchaseData }] = await Promise.all([
    supabase.from("organizations").select("name, is_demo, industry").single(),
    supabase.from("alerts").select("id", { count: "exact", head: true }).eq("status", "nouveau"),
    supabase.from("action_plans").select("id", { count: "exact", head: true }).in("status", ["a_traiter", "en_cours", "en_attente"]),
    supabase.from("suppliers").select("id", { count: "exact", head: true }).eq("vigilance", "alerte").eq("monitored", true),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    supabase.from("task_runs").select("task, finished_at, ok"),
    supabase.from("dependency_nodes").select("id", { count: "exact", head: true }),
  ]);
  // Activités de service : pas de modules matières, sauf si l'entreprise a importé des données d'achats.
  const materials = showsMaterials(org?.industry, !!purchaseData);
  const i = { width: 18, height: 18 };

  // Lot I : l'essentiel du dirigeant d'abord ; les modules achats (facultatifs) et les outils ensuite.
  const sections: NavSection[] = [
    {
      title: "L'essentiel",
      items: [
        { href: "/tableau-de-bord", label: "À traiter", icon: <IconGrid {...i} /> },
        { href: "/radar", label: "Tous les textes", icon: <IconTarget {...i} /> },
        { href: "/presse", label: "Presse", icon: <IconJournal {...i} /> },
        { href: "/obligations", label: "Obligations et normes", icon: <IconShield {...i} /> },
        { href: "/actions", label: "Actions", badge: openActions ?? 0, icon: <IconList {...i} /> },
        { href: "/calendrier", label: "Calendrier", icon: <IconList {...i} /> },
        { href: "/reporting", label: "Rapports", icon: <IconDoc {...i} /> },
      ],
    },
    {
      title: materials ? "Achats et fournisseurs" : "Partenaires et marché",
      items: [
        ...(materials ? [
          { href: "/alertes-achats", label: "Alertes achats", icon: <IconAlert {...i} /> },
          { href: "/matieres", label: "Prix des matières", icon: <IconChart {...i} /> },
          { href: "/donnees", label: "Mes données d'achats", icon: <IconDoc {...i} /> },
          { href: "/cartographie", label: "Cartographie", icon: <IconNetwork {...i} /> },
        ] : []),
        { href: "/fournisseurs/veille", label: "Veille fournisseurs", icon: <IconRadio {...i} /> },
        { href: "/fournisseurs", label: "Fournisseurs", badge: watched ?? 0, icon: <IconBuilding {...i} /> },
        { href: "/concurrents", label: "Concurrents et clients", icon: <IconTarget {...i} /> },
        { href: "/appels-offres", label: "Appels d'offres", icon: <IconDoc {...i} /> },
      ],
    },
    {
      title: "Outils",
      items: [
        ...(isAssistantConnected() ? [{ href: "/assistant", label: "Assistant IA", icon: <IconSparkle {...i} /> }] : []),
        { href: "/alertes", label: "Pages suivies", badge: newAlerts ?? 0, icon: <IconAlert {...i} /> },
        { href: "/sources", label: "Gérer les pages", icon: <IconRadio {...i} /> },
        ...(profile.role === "admin" ? [{ href: "/journal", label: "Journal", icon: <IconJournal {...i} /> }] : []),
        // Pilotage de la plateforme : visible pour l'éditeur seulement (la page renvoie « introuvable » aux autres).
        ...(isPlatformAdmin(profile.email) ? [{ href: "/pilotage", label: "Pilotage", icon: <IconChart {...i} /> }] : []),
        { href: "/parametres", label: "Paramètres", icon: <IconSettings {...i} /> },
        { href: "/avis", label: "Donner mon avis", icon: <IconSparkle {...i} /> },
      ],
    },
  ];
  const avatar = initials(profile.full_name, profile.email);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col justify-between bg-navy-900 px-3 py-6 lg:flex print:hidden">
        <div className="absolute inset-0 -z-0 bg-[radial-gradient(ellipse_at_0%_0%,rgba(36,86,235,0.25),transparent_55%)]" aria-hidden="true" />
        <div className="relative">
          <Link href="/tableau-de-bord" className="mb-8 block px-3"><Logo tone="light" /></Link>
          <SideNav sections={sections} />
        </div>
        <div className="relative mx-1 rounded-xl border border-white/10 bg-white/5 p-3">
          <p className="truncate text-sm font-medium text-white">{org?.name}</p>
          <p className="truncate text-xs text-white/50">{profile.role === "admin" ? "Administrateur" : "Membre"}</p>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Barre du haut (grand écran) */}
        <header className="sticky top-0 z-20 hidden items-center gap-4 border-b border-zinc-200/80 bg-white/85 px-6 py-3 backdrop-blur lg:flex print:hidden">
          <form action="/recherche" method="get" className="relative flex-1 max-w-xl" role="search">
            <IconSearch width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input name="q" placeholder="Rechercher un fournisseur, un texte, une matière…" aria-label="Rechercher dans tout l'espace" className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100" />
          </form>
          <div className="ml-auto flex items-center gap-3">
            <Link href="/avis" className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100">Donner mon avis</Link>
            <Link href="/notifications" className="relative rounded-lg p-2 text-zinc-600 hover:bg-zinc-100" aria-label={`Notifications non lues : ${unread ?? 0}`}>
              <IconBell width={20} height={20} />
              {!!unread && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-risk-500 px-1 text-[10px] font-bold text-white">{unread}</span>}
            </Link>
            <Link href="/parametres" className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-zinc-100">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-800 text-xs font-semibold text-white">{avatar}</span>
              <span className="hidden text-left xl:block">
                <span className="block max-w-[180px] truncate text-sm font-medium leading-tight">{profile.full_name || profile.email}</span>
                <span className="block max-w-[180px] truncate text-xs text-zinc-500">{org?.name}</span>
              </span>
            </Link>
            <form action={signOut}>
              <button type="submit" className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800" aria-label="Déconnexion" title="Déconnexion"><IconLogout width={18} height={18} /></button>
            </form>
          </div>
        </header>

        {/* Barre compacte (mobile, tablette) */}
        <header className="bg-navy-900 px-4 pt-3 lg:hidden print:hidden">
          <div className="mb-3 flex items-center justify-between">
            <Link href="/tableau-de-bord"><Logo tone="light" /></Link>
            <div className="flex items-center gap-1">
              <Link href="/notifications" className="relative rounded-lg p-2 text-white/80" aria-label={`Notifications non lues : ${unread ?? 0}`}>
                <IconBell width={20} height={20} />
                {!!unread && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-risk-500" />}
              </Link>
              <form action={signOut}><button className="rounded-lg p-2 text-white/80" type="submit" aria-label="Déconnexion"><IconLogout width={18} height={18} /></button></form>
            </div>
          </div>
          <TopNav sections={sections} />
        </header>

        {subscription.status === "essai" && subscription.daysLeft != null && (
          <div role="status" className={`border-b px-4 py-2 text-center text-sm sm:px-6 ${subscription.daysLeft <= 7 ? "border-vigilance-100 bg-vigilance-50 text-vigilance-700" : "border-brand-100 bg-brand-50 text-brand-700"}`}>
            <strong>Essai gratuit :</strong> {subscription.daysLeft} jour{subscription.daysLeft > 1 ? "s" : ""} restant{subscription.daysLeft > 1 ? "s" : ""}.{" "}
            <Link href="/abonnement" className="font-semibold underline">Choisir une offre</Link>
            {" · "}<Link href="/demande-demo?type=demarrage" className="font-semibold underline">Appel de démarrage offert</Link>
          </div>
        )}
        {!subscription.active && (
          <div role="alert" className="border-b border-risk-100 bg-risk-50 px-4 py-2 text-center text-sm text-risk-700 sm:px-6">
            <strong>Votre essai gratuit est terminé.</strong> Vos données sont conservées : demandez l&apos;activation de votre abonnement pour retrouver l&apos;accès.
          </div>
        )}
        {org?.is_demo && (
          <div role="note" className="border-b border-vigilance-100 bg-vigilance-50 px-4 py-2 text-center text-sm text-vigilance-700 sm:px-6">
            <strong>Organisation de démonstration.</strong> Fournisseurs, articles, stocks, achats et actions sont <strong>fictifs</strong>.
            Les événements du Radar sont de vrais textes officiels (Journal officiel, EUR-Lex, conventions collectives, BOFiP).
            {profile.read_only && (
              <form action="/demo" method="post" className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
                <span>Démonstration en <strong>lecture seule</strong> : naviguez librement.</span>
                <input type="hidden" name="action" value="quitter" />
                <button type="submit" className="rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white hover:bg-brand-500">Créer mon compte d&apos;essai gratuit</button>
              </form>
            )}
          </div>
        )}
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6"><Freshness runs={taskRuns ?? []} />{children}</main>
        <footer className="mx-auto max-w-7xl px-4 pb-8 text-xs text-zinc-500 sm:px-6">
          Synthèses informatives, à vérifier dans les textes officiels ; ShiftScope ne constitue pas un conseil juridique.
          {" · "}<Link href="/mentions-legales" className="hover:underline">Mentions légales</Link>
          {" · "}<Link href="/confidentialite" className="hover:underline">Confidentialité</Link>
          {" · "}<Link href="/cgv" className="hover:underline">CGV</Link>
        </footer>
      </div>
    </div>
  );
}
