import Link from "next/link";
import { Fill, LegalPage } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Mentions légales", description: "Mentions légales du site ShiftScope : éditeur, hébergeurs, contact, propriété intellectuelle et sources des données.", alternates: { canonical: "/mentions-legales" } };

export default function LegalNoticePage() {
  const e = LEGAL.editor;
  return (
    <LegalPage title="Mentions légales">
      <p>Conformément à l&apos;article 6 de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l&apos;économie numérique (LCEN), les informations suivantes sont portées à la connaissance des utilisateurs du site et du service ShiftScope.</p>

      <h2>Éditeur</h2>
      <ul>
        <li>Nom ou raison sociale : <Fill value={e.name} label="raison sociale" /></li>
        <li>Forme juridique : <Fill value={e.legalForm} label="forme juridique" />{e.capital && <> au capital de {e.capital}</>}</li>
        <li>Siège social : <Fill value={e.address} label="adresse du siège" /></li>
        <li>SIREN : <Fill value={e.siren} label="SIREN" />{e.rcs && <> — RCS {e.rcs}</>}</li>
        {e.vat && <li>TVA intracommunautaire : {e.vat}</li>}
        {e.vatExempt && <li>TVA non applicable, article 293 B du code général des impôts</li>}
        <li>Contact : <Fill value={e.email} label="e-mail de contact" />{e.phone && <> — {e.phone}</>}</li>
        <li>Directeur ou directrice de la publication : <Fill value={e.publicationDirector} label="directeur de la publication" /></li>
      </ul>

      <h2>Hébergement</h2>
      <ul>
        {LEGAL.hosts.map((h) => (
          <li key={h.name}>{h.role} : {h.name} — <Fill value={h.address} label={`adresse de ${h.name}`} /> — {h.website}{"note" in h && h.note ? ` ${h.note}` : ""}</li>
        ))}
      </ul>

      <h2>Propriété intellectuelle</h2>
      <p>La structure du site, son code, ses textes, graphismes et le nom ShiftScope sont la propriété de l&apos;éditeur, sauf mention contraire. Toute reproduction non autorisée est interdite. Les marques et noms des sources citées appartiennent à leurs titulaires respectifs.</p>

      <h2>Données publiques réutilisées</h2>
      <p>ShiftScope réutilise des informations publiques, dans le respect de leurs licences :</p>
      <ul>
        <li><strong>Légifrance</strong> (Journal officiel de la République française), via l&apos;API de la DILA sur la plateforme PISTE — Licence Ouverte / Open Licence (Etalab 2.0). Source : Légifrance, DILA.</li>
        <li><strong>EUR-Lex</strong> (Journal officiel de l&apos;Union européenne) — réutilisation autorisée par la décision 2011/833/UE de la Commission. Source : © Union européenne, https://eur-lex.europa.eu.</li>
        <li><strong>BODACC</strong> et <strong>base Sirene</strong> (annonces légales et identité des entreprises) — Licence Ouverte (Etalab 2.0). Sources : DILA, INSEE.</li>
      </ul>
      <p>Les synthèses, classements et scores produits par ShiftScope sont des informations dérivées, à visée informative ; ils ne se substituent pas aux textes officiels, qui seuls font foi.</p>

      <h2>Absence de conseil juridique</h2>
      <p>ShiftScope est un outil de veille et d&apos;aide à la priorisation. Il ne constitue pas un conseil juridique, fiscal ou social et ne garantit pas la conformité réglementaire de l&apos;utilisateur. Voir les <Link href="/cgv" className="text-brand-700 underline">conditions générales</Link>.</p>

      <h2>Données personnelles et cookies</h2>
      <p>Voir la <Link href="/confidentialite" className="text-brand-700 underline">politique de confidentialité</Link>. Le site n&apos;utilise que des cookies strictement nécessaires à la connexion ; il n&apos;utilise ni mesure d&apos;audience ni publicité.</p>
    </LegalPage>
  );
}
