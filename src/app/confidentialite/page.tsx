import Link from "next/link";
import { Fill, LegalPage } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Politique de confidentialité", description: "Quelles données personnelles ShiftScope traite, pourquoi, combien de temps, et comment exercer vos droits.", alternates: { canonical: "/confidentialite" } };

export default function PrivacyPage() {
  const e = LEGAL.editor;
  return (
    <LegalPage title="Politique de confidentialité">
      <p>Cette politique explique quelles données personnelles ShiftScope traite, pourquoi, combien de temps, et comment exercer vos droits, conformément au règlement (UE) 2016/679 (RGPD) et à la loi n° 78-17 du 6 janvier 1978 « Informatique et libertés ».</p>

      <h2>1. Qui est responsable ?</h2>
      <p><strong>Responsable de traitement</strong> pour les comptes utilisateurs, la relation commerciale, les demandes de démonstration et la sécurité du service : <Fill value={e.name} label="raison sociale" />, <Fill value={e.address} label="adresse du siège" />. Contact données personnelles : <Fill value={LEGAL.privacyEmail} label="e-mail données personnelles" />.</p>
      <p><strong>Sous-traitant</strong> (article 28 du RGPD) pour les données que nos clients importent ou saisissent dans leur espace (fournisseurs, articles, actions, noms des responsables, commentaires…) : le client en reste responsable de traitement, et ShiftScope ne les traite que pour fournir le service, selon l&apos;annexe des <Link href="/cgv#annexe" className="text-brand-700 underline">conditions générales</Link>.</p>

      <h2>2. Quelles données, pour quoi faire, sur quelle base ?</h2>
      <table>
        <thead><tr><th>Données</th><th>Finalité</th><th>Base légale</th></tr></thead>
        <tbody>
          <tr><td>E-mail, mot de passe (chiffré, jamais lisible), nom, fonction</td><td>Créer et sécuriser le compte, fournir le service</td><td>Exécution du contrat (art. 6.1.b)</td></tr>
          <tr><td>Informations sur l&apos;entreprise (nom, secteur, taille, pays, sites)</td><td>Personnaliser la veille et les analyses</td><td>Exécution du contrat</td></tr>
          <tr><td>Journal d&apos;activité (connexions, actions sensibles, adresse IP, navigateur)</td><td>Sécurité, prévention des abus, preuve en cas de litige</td><td>Intérêt légitime (art. 6.1.f)</td></tr>
          <tr><td>E-mails de service (alertes, rappels de fin d&apos;essai, invitations)</td><td>Informer des éléments liés au compte</td><td>Exécution du contrat ; désactivables dans les paramètres pour les alertes</td></tr>
          <tr><td>Demande de démonstration, de devis ou d&apos;appel de démarrage (nom, e-mail, entreprise, fonction, besoin)</td><td>Vous recontacter au sujet de votre demande</td><td>Consentement (art. 6.1.a), retirable à tout moment</td></tr>
          <tr><td>Inscription à la lettre de veille (e-mail, date, page d&apos;inscription, confirmation)</td><td>Envoyer la lettre mensuelle</td><td>Consentement (art. 6.1.a), confirmé par un clic dans un e-mail et retirable en un clic dans chaque lettre</td></tr>
          <tr><td>Questions posées à l&apos;assistant IA (si activé)</td><td>Répondre à partir des données de votre organisation</td><td>Exécution du contrat</td></tr>
          <tr><td>Avis envoyés depuis l&apos;application (message, écran concerné, e-mail de l&apos;auteur)</td><td>Répondre et améliorer le service</td><td>Intérêt légitime (art. 6.1.f)</td></tr>
        </tbody>
      </table>
      <p>Aucune donnée n&apos;est vendue, louée ni utilisée à des fins publicitaires. Aucune décision produisant des effets juridiques n&apos;est prise de façon automatisée : les scores sont des indicateurs de priorisation soumis à validation humaine.</p>

      <h2>3. Combien de temps ?</h2>
      <table>
        <thead><tr><th>Données</th><th>Durée</th></tr></thead>
        <tbody>
          <tr><td>Compte et données de l&apos;organisation</td><td>Pendant l&apos;abonnement ; suppression immédiate et définitive sur demande d&apos;un administrateur (Paramètres)</td></tr>
          <tr><td>Essai gratuit non poursuivi</td><td>{LEGAL.retentionAfterTrialDays} jours après la fin de l&apos;essai, puis suppression définitive</td></tr>
          <tr><td>Journal d&apos;activité et journaux d&apos;envoi d&apos;e-mails</td><td>12 mois</td></tr>
          <tr><td>Conversations avec l&apos;assistant</td><td>12 mois après la dernière question</td></tr>
          <tr><td>Notifications</td><td>90 jours après lecture (12 mois si non lues)</td></tr>
          <tr><td>Avis envoyés depuis l&apos;application</td><td>Pendant l&apos;abonnement, supprimés avec le compte de l&apos;organisation</td></tr>
          <tr><td>Demandes de démonstration (prospects)</td><td>3 ans après la demande</td></tr>
          <tr><td>Lettre de veille</td><td>Jusqu&apos;à la désinscription, puis suppression immédiate de l&apos;adresse ; inscription non confirmée supprimée après 30 jours</td></tr>
          <tr><td>Pièces comptables (abonnés)</td><td>10 ans (obligation légale, article L123-22 du Code de commerce)</td></tr>
        </tbody>
      </table>

      <h2>4. Qui y a accès ?</h2>
      <p>Les membres de votre organisation, selon leurs droits ; l&apos;éditeur, pour l&apos;exploitation et le support, dans la limite du nécessaire ; et nos sous-traitants techniques :</p>
      <table>
        <thead><tr><th>Sous-traitant</th><th>Rôle</th><th>Localisation</th></tr></thead>
        <tbody>{LEGAL.processors.map((p) => <tr key={p.name}><td>{p.name}</td><td>{p.purpose}</td><td>{p.location}</td></tr>)}</tbody>
      </table>
      <p>Lorsque des données sont transférées hors de l&apos;Union européenne, ces transferts sont encadrés par les garanties prévues par le RGPD (décision d&apos;adéquation, notamment le cadre de protection des données UE–États-Unis pour les sociétés certifiées, ou clauses contractuelles types de la Commission européenne). Chaque organisation est isolée des autres au niveau de la base de données.</p>

      <h2>5. Sécurité</h2>
      <p>Chiffrement des échanges (HTTPS), mots de passe hachés, cloisonnement des données par organisation vérifié par des tests automatisés, journal d&apos;audit, limitation des tentatives de connexion, sauvegardes. En cas de violation de données présentant un risque, la CNIL et, le cas échéant, les personnes concernées sont informées dans les conditions prévues aux articles 33 et 34 du RGPD.</p>

      <h2>6. Cookies</h2>
      <p>Le site n&apos;utilise que des <strong>cookies strictement nécessaires</strong> : le cookie de session qui vous maintient connecté (sécurisé, inaccessible aux scripts). Ils sont exemptés de consentement (article 82 de la loi « Informatique et libertés », lignes directrices de la CNIL). Aucun cookie de mesure d&apos;audience, de publicité ou de réseau social n&apos;est déposé.</p>

      <h2>7. Vos droits</h2>
      <p>Vous disposez des droits d&apos;accès, de rectification, d&apos;effacement, de limitation, de portabilité et d&apos;opposition, ainsi que du droit de retirer votre consentement et de définir des directives sur le sort de vos données après votre décès. Un administrateur peut exporter toutes les données de l&apos;organisation ou les supprimer depuis <strong>Paramètres → Données de l&apos;organisation</strong>. Pour toute autre demande : <Fill value={LEGAL.privacyEmail} label="e-mail données personnelles" />. Une réponse vous est apportée dans un délai d&apos;un mois.</p>
      <p>Si vous estimez que vos droits ne sont pas respectés, vous pouvez introduire une réclamation auprès de la CNIL (www.cnil.fr).</p>
    </LegalPage>
  );
}
