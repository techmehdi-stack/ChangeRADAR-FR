import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { PublicShell, TrialCta } from "@/components/public-shell";
import { guideBySlug, guideDate } from "@/lib/guides";
import { articleLd, faqLd, siteBase } from "@/lib/structured-data";
import { clip, DESCRIPTION_MAX, PAGE_TITLE_MAX } from "@/lib/seo-text";

const guide = guideBySlug("ppwr-reglement-emballages")!;
const path = `/guides/${guide.slug}`;

export const metadata: Metadata = {
  title: clip(guide.seoTitle, PAGE_TITLE_MAX),
  description: clip(guide.description, DESCRIPTION_MAX),
  alternates: { canonical: path },
  openGraph: { type: "article", title: guide.title, description: guide.description, url: path },
};

/** Calendrier : chaque ligne cite l'article du règlement (UE) 2025/40 dont elle est tirée. */
const CALENDAR: Array<{ date: string; what: string; ref: string }> = [
  { date: "11 février 2025", what: "Entrée en vigueur du règlement (vingt jours après sa publication du 22 janvier 2025).", ref: "art. 71" },
  { date: "12 août 2026", what: "Application générale du règlement. Limites de PFAS pour les emballages au contact des aliments. Documentation technique et déclaration UE de conformité exigées des fabricants.", ref: "art. 5, 15 et 71" },
  { date: "12 février 2028", what: "Espace vide des emballages de vente réduit au minimum nécessaire.", ref: "art. 24" },
  { date: "12 août 2028", what: "Étiquette harmonisée sur les matériaux de l'emballage, pour faciliter le tri (ou 24 mois après l'acte d'exécution, si c'est plus tard).", ref: "art. 12" },
  { date: "1er janvier 2030", what: "Emballages recyclables (classes A, B ou C), contenu recyclé minimal dans le plastique, poids et volume réduits au minimum, espace vide limité à 50 % pour les emballages groupés, de transport et du commerce en ligne, formats de plastique à usage unique interdits, premiers objectifs de réemploi.", ref: "art. 6, 7, 10, 24, 25 et 29" },
  { date: "1er janvier 2035", what: "Exigence de recyclage « à l'échelle » des emballages (ou cinq ans après les actes d'exécution, si c'est plus tard).", ref: "art. 6" },
  { date: "1er janvier 2038", what: "Seuls les emballages des classes de recyclabilité A ou B peuvent être mis sur le marché.", ref: "art. 6" },
  { date: "1er janvier 2040", what: "Contenu recyclé relevé (jusqu'à 65 %) et objectifs de réemploi plus élevés.", ref: "art. 7 et 29" },
];

const RECYCLED: Array<{ kind: string; y2030: string; y2040: string }> = [
  { kind: "Emballages sensibles au contact en PET (hors bouteilles de boisson)", y2030: "30 %", y2040: "50 %" },
  { kind: "Emballages sensibles au contact dans un autre plastique (hors bouteilles de boisson)", y2030: "10 %", y2040: "25 %" },
  { kind: "Bouteilles de boisson en plastique à usage unique", y2030: "30 %", y2040: "65 %" },
  { kind: "Autres emballages en plastique", y2030: "35 %", y2040: "65 %" },
];

const TODO: Array<{ title: string; text: string }> = [
  { title: "Faire l'inventaire de vos emballages", text: "Pour chaque référence : matériau, poids, part de plastique, usage (vente, groupé, transport), fournisseur. C'est la base de tout le reste." },
  { title: "Demander les preuves PFAS à vos fournisseurs", text: "Pour les emballages au contact des aliments, l'interdiction s'applique déjà. Le règlement prévoit que le fabricant de l'emballage puisse obtenir, sur demande, la preuve de la quantité de fluor mesurée (article 5, paragraphe 5)." },
  { title: "Préparer la documentation technique", text: "Si vous fabriquez des emballages, ou les faites fabriquer sous votre nom ou votre marque : évaluation de la conformité, documentation technique de l'annexe VII et déclaration UE de conformité, à conserver cinq ans (dix ans pour les emballages réutilisables)." },
  { title: "Mesurer votre part de plastique recyclé", text: "Comparez la situation actuelle aux minimums de 2030. Un changement de matière se négocie souvent plusieurs années à l'avance avec les fournisseurs." },
  { title: "Regarder vos emballages de transport", text: "Palettes, caisses, bacs, fûts, film de palettisation : 40 % devront être réutilisables à partir de 2030, et la totalité entre vos propres sites ou pour livrer un client en France (article 29)." },
  { title: "Suivre les textes d'application", text: "Plusieurs points dépendent d'actes de la Commission : critères de recyclabilité (au plus tard le 1er janvier 2028), méthode de calcul du contenu recyclé (au plus tard le 31 décembre 2026), étiquette harmonisée et méthode de l'espace vide. Leurs dates peuvent décaler certaines échéances." },
];

export default function PpwrGuidePage() {
  const base = siteBase();
  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { href: "/guides", label: "Guides" }, { label: "PPWR : règlement emballages" }]}>
      <JsonLd graph={[articleLd(base, { path, title: guide.title, description: guide.description, updated: guide.updated }), faqLd(guide.faq)]} />
      <article className="max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight text-navy-900">{guide.title}</h1>
        <p className="mt-2 text-sm text-zinc-500">Mis à jour le {guideDate(guide.updated)} · d&apos;après le texte officiel publié sur EUR-Lex</p>

        <p className="mt-6 text-zinc-700">
          Le règlement (UE) 2025/40, appelé PPWR (<i lang="en">Packaging and Packaging Waste Regulation</i>), remplace la directive de 1994 sur les
          emballages. Il est <strong>applicable depuis le 12 août 2026</strong> et s&apos;impose directement en France, sans loi de transposition.
          Plasturgie, emballage, agroalimentaire, cosmétique, chimie : toute PME qui fabrique, remplit, importe ou expédie des emballages est concernée,
          avec des échéances qui s&apos;étalent jusqu&apos;en 2040.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Le calendrier à retenir</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 text-zinc-500">
              <tr><th scope="col" className="py-2 pr-4 font-medium">Date</th><th scope="col" className="py-2 pr-4 font-medium">Ce qui change</th><th scope="col" className="hidden py-2 font-medium sm:table-cell">Article</th></tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {CALENDAR.map((c) => (
                <tr key={c.date} className="align-top">
                  <td className="py-3 pr-4 font-medium text-navy-900 sm:whitespace-nowrap">{c.date}</td>
                  <td className="py-3 pr-4 text-zinc-700">{c.what}<span className="mt-1 block text-xs text-zinc-500 sm:hidden">{c.ref}</span></td>
                  <td className="hidden whitespace-nowrap py-3 text-zinc-500 sm:table-cell">{c.ref}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">PFAS : ce qui est déjà interdit dans les emballages alimentaires</h2>
        <p className="mt-3 text-zinc-700">
          Depuis le 12 août 2026, un emballage destiné à entrer en contact avec des denrées alimentaires ne peut plus être mis sur le marché s&apos;il
          atteint l&apos;une de ces trois valeurs (article 5, paragraphe 5) :
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-6 text-zinc-700">
          <li><strong>25 ppb</strong> pour un PFAS donné, mesuré par analyse ciblée (PFAS polymères exclus) ;</li>
          <li><strong>250 ppb</strong> pour la somme des PFAS mesurés par analyse ciblée (PFAS polymères exclus) ;</li>
          <li><strong>50 ppm</strong> pour l&apos;ensemble des PFAS, polymères compris.</li>
        </ul>
        <p className="mt-3 text-zinc-700">
          Si le fluor total dépasse 50 mg/kg, le fournisseur de la matière doit pouvoir prouver, sur demande, quelle part de ce fluor provient de
          PFAS. Ce qui compte est la date de <em>mise sur le marché</em> de l&apos;emballage : en cas de doute sur un stock, vérifiez avec votre
          fournisseur ou votre fédération professionnelle.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Recyclabilité : des classes A, B et C</h2>
        <p className="mt-3 text-zinc-700">
          Tous les emballages devront être recyclables (article 6). À partir du 1er janvier 2030 (ou 24 mois après les actes délégués qui fixeront
          les critères, s&apos;ils arrivent plus tard), un emballage qui n&apos;entre pas dans les classes A, B ou C ne pourra plus être mis sur le
          marché. À partir du 1er janvier 2038, seules les classes A et B resteront autorisées. Les critères détaillés doivent être adoptés par la
          Commission au plus tard le 1er janvier 2028 : c&apos;est le texte à surveiller pour savoir où se situent vos emballages.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Plastique recyclé : les minimums de 2030 et 2040</h2>
        <p className="mt-3 text-zinc-700">
          La partie en plastique de chaque emballage devra contenir une part minimale de plastique recyclé issu de déchets post-consommation,
          calculée en moyenne par usine et par an (article 7) :
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 text-zinc-500">
              <tr><th scope="col" className="py-2 pr-4 font-medium">Type d&apos;emballage</th><th scope="col" className="py-2 pr-4 font-medium">2030</th><th scope="col" className="py-2 font-medium">2040</th></tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {RECYCLED.map((r) => (
                <tr key={r.kind}><td className="py-3 pr-4 text-zinc-700">{r.kind}</td><td className="py-3 pr-4 font-medium text-navy-900">{r.y2030}</td><td className="py-3 font-medium text-navy-900">{r.y2040}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-zinc-600">
          L&apos;échéance de 2030 peut glisser à trois ans après l&apos;acte d&apos;exécution sur la méthode de calcul. Sont notamment exclus : les
          emballages en plastique compostables, certains emballages de médicaments et de dispositifs médicaux, et toute partie en plastique
          représentant moins de 5 % de la masse de l&apos;emballage.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Moins d&apos;emballage, moins de vide</h2>
        <p className="mt-3 text-zinc-700">
          D&apos;ici au 1er janvier 2030, le fabricant ou l&apos;importateur doit réduire le poids et le volume de ses emballages au minimum
          nécessaire à leur fonction (article 10). Ceux qui remplissent des emballages groupés, de transport ou du commerce en ligne devront
          respecter un <strong>taux d&apos;espace vide de 50 % au maximum</strong> à la même date ; pour les emballages de vente, l&apos;espace vide
          doit être réduit au minimum dès le 12 février 2028 (article 24).
        </p>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Les formats interdits à partir de 2030</h2>
        <p className="mt-3 text-zinc-700">L&apos;annexe V interdit à partir du 1er janvier 2030 plusieurs formats de plastique à usage unique (article 25), notamment :</p>
        <ul className="mt-3 list-disc space-y-1 pl-6 text-zinc-700">
          <li>les emballages groupés au point de vente, comme les films de fardelage, sauf s&apos;ils sont nécessaires à la manipulation ;</li>
          <li>les emballages de moins de 1,5 kg de fruits et légumes frais non transformés, avec des dérogations possibles ;</li>
          <li>la vaisselle et les emballages jetables pour les repas consommés sur place dans la restauration ;</li>
          <li>les portions individuelles (sauces, confitures, sucre, crème pour café) servies dans la restauration, sauf exceptions.</li>
        </ul>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Emballages de transport : 40 % réutilisables en 2030</h2>
        <p className="mt-3 text-zinc-700">
          À partir du 1er janvier 2030, les entreprises qui utilisent des palettes, caisses, bacs, boîtes pliables, fûts, bidons ou films de
          palettisation pour transporter des produits dans l&apos;Union devront veiller à ce qu&apos;au moins 40 % de ces emballages soient
          réutilisables dans un système de réemploi ; l&apos;objectif passe à 70 % en 2040 (article 29). La règle est plus stricte pour deux
          flux : entre vos propres sites (ou ceux d&apos;une entreprise liée ou partenaire), et pour livrer une autre entreprise dans le même État
          membre, ces emballages doivent être réutilisables. Des exceptions existent, par exemple pour le transport de marchandises dangereuses.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Les obligations des fabricants d&apos;emballages</h2>
        <p className="mt-3 text-zinc-700">
          Avant de mettre un emballage sur le marché, le fabricant réalise l&apos;évaluation de la conformité, établit la documentation technique
          (annexe VII) puis la déclaration UE de conformité (article 15). Il les conserve cinq ans pour un emballage à usage unique et dix ans pour
          un emballage réutilisable. Est concernée l&apos;entreprise qui fabrique l&apos;emballage, mais aussi celle qui le fait concevoir ou
          fabriquer sous son propre nom ou sa propre marque.
        </p>
        <p className="mt-3 text-zinc-700">
          Côté responsabilité élargie du producteur, chaque producteur doit s&apos;inscrire au registre des producteurs de chaque État membre où il
          met des emballages ou des produits emballés à disposition pour la première fois (article 44).
        </p>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Microentreprises : quelques aménagements</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6 text-zinc-700">
          <li>Une microentreprise qui fait fabriquer ses emballages sous sa marque par un fournisseur établi dans l&apos;Union n&apos;est pas considérée comme le fabricant : c&apos;est le fournisseur qui l&apos;est (article 15, paragraphe 12).</li>
          <li>Une microentreprise qui met à disposition au plus 1 000 kg d&apos;emballages par an dans un État membre est exemptée des objectifs de réemploi pour cette année (article 29, paragraphe 13).</li>
          <li>Les États membres peuvent autoriser les microentreprises de la restauration à garder certains emballages à usage unique si leur remplacement est techniquement impossible (article 25, paragraphe 4).</li>
        </ul>
        <p className="mt-3 text-sm text-zinc-600">Une microentreprise compte moins de 10 personnes et un chiffre d&apos;affaires ou un bilan annuel de 2 millions d&apos;euros au plus (recommandation 2003/361/CE).</p>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Que faire dès maintenant ?</h2>
        <ol className="mt-4 space-y-4">
          {TODO.map((t, i) => (
            <li key={t.title} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">{i + 1}</span>
              <div><p className="font-medium text-navy-900">{t.title}</p><p className="mt-0.5 text-sm text-zinc-600">{t.text}</p></div>
            </li>
          ))}
        </ol>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Questions fréquentes</h2>
        <div className="mt-4 divide-y divide-zinc-100">
          {guide.faq.map((f) => (
            <details key={f.q} className="py-3">
              <summary className="cursor-pointer font-medium text-navy-900">{f.q}</summary>
              <p className="mt-2 text-sm text-zinc-700">{f.a}</p>
            </details>
          ))}
        </div>
      </article>

      <TrialCta
        title="Les textes d'application du PPWR, dès leur publication"
        text="Critères de recyclabilité, étiquette harmonisée, méthode de calcul du plastique recyclé : ShiftScope suit le Journal officiel de l'Union européenne et le Journal officiel français, et vous signale les textes qui concernent vos emballages, avec la source et l'action à mener."
      />

      <p className="mt-8 text-sm text-zinc-600">
        À lire aussi : <Link href={`/veille-reglementaire/${guide.themeSlug}`} className="text-brand-700 hover:underline">veille réglementaire environnement et QHSE</Link>
        {" · "}<Link href="/prix/plastiques-primaires" className="text-brand-700 hover:underline">prix des plastiques</Link>
        {" · "}<Link href="/prix/emballages-carton" className="text-brand-700 hover:underline">prix des emballages en carton</Link>
      </p>
      <p className="mt-6 text-xs text-zinc-500">
        Source : <a href={guide.source.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-zinc-700">{guide.source.label}</a>.
        Synthèse informative à vérifier dans le texte officiel ; ne constitue pas un conseil juridique.
      </p>
    </PublicShell>
  );
}
