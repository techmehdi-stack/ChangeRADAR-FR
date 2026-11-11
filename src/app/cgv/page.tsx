import Link from "next/link";
import { Fill, LegalPage } from "@/components/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Conditions générales de vente et d'utilisation", description: "Conditions générales de vente et d'utilisation du service ShiftScope : essai, abonnement, responsabilités et données.", alternates: { canonical: "/cgv" } };

export default function TermsPage() {
  const e = LEGAL.editor;
  return (
    <LegalPage title="Conditions générales de vente et d'utilisation">
      <h2>1. Objet et acceptation</h2>
      <p>Les présentes conditions régissent l&apos;accès au service en ligne ShiftScope (le « Service »), édité par <Fill value={e.name} label="raison sociale" /> (l&apos;« Éditeur »), par les entreprises qui y souscrivent (le « Client ») et les personnes qu&apos;elles autorisent (les « Utilisateurs »). Elles sont acceptées lors de la création du compte et prévalent sur tout autre document, sauf conditions particulières signées par les deux parties (bon de commande, devis).</p>
      <p>Le Service est <strong>réservé aux professionnels</strong> agissant dans le cadre de leur activité. Les dispositions du Code de la consommation relatives au droit de rétractation ne s&apos;appliquent pas.</p>

      <h2>2. Description du Service</h2>
      <p>ShiftScope collecte des publications officielles et des informations publiques (Journal officiel, EUR-Lex, BODACC, Sirene, sources choisies par le Client), les classe, les rapproche des données que le Client importe, calcule des indicateurs de priorité et permet de suivre des actions et de produire des rapports. Une option d&apos;assistant fondé sur l&apos;intelligence artificielle peut être proposée.</p>
      <p><strong>Le Service est un outil d&apos;information et d&apos;aide à la décision. Il ne constitue pas un conseil juridique, fiscal, social ou douanier</strong> et ne garantit ni l&apos;exhaustivité de la veille ni la conformité du Client. Les synthèses, classements, scores et réponses générées sont indicatifs : seuls les textes officiels font foi, et toute décision reste de la responsabilité du Client, le cas échéant après avis d&apos;un professionnel qualifié.</p>

      <h2>3. Essai gratuit</h2>
      <ul>
        <li>Toute nouvelle organisation bénéficie d&apos;un essai gratuit de <strong>14 jours</strong>, avec l&apos;ensemble des fonctions, <strong>sans carte bancaire ni engagement</strong>.</li>
        <li>L&apos;essai <strong>ne se transforme pas automatiquement</strong> en abonnement payant : rien n&apos;est facturé sans accord écrit du Client.</li>
        <li>À la fin de l&apos;essai, l&apos;accès est suspendu. Les données restent exportables et sont conservées {LEGAL.retentionAfterTrialDays} jours, puis supprimées définitivement, sauf souscription d&apos;un abonnement.</li>
        <li>L&apos;Éditeur peut refuser ou interrompre un essai en cas d&apos;usage abusif (comptes multiples, extraction massive, atteinte à la sécurité).</li>
      </ul>

      <h2>4. Abonnement, prix et paiement</h2>
      <p>L&apos;abonnement est activé à la demande du Client, après communication du prix et acceptation d&apos;un devis ou bon de commande précisant la formule, la durée et les modalités de renouvellement. {e.vatExempt ? <>Les prix sont exprimés en euros. TVA non applicable, article 293 B du code général des impôts.</> : <>Les prix sont exprimés hors taxes ; la TVA applicable s&apos;y ajoute.</>}</p>
      <p>Sauf stipulation contraire, les factures sont payables à 30 jours à compter de leur date d&apos;émission. Conformément à l&apos;article L441-10 du Code de commerce, tout retard de paiement entraîne de plein droit des pénalités égales au taux d&apos;intérêt appliqué par la Banque centrale européenne à son opération de refinancement la plus récente majoré de 10 points, ainsi qu&apos;une indemnité forfaitaire pour frais de recouvrement de 40 €. Après mise en demeure restée sans effet pendant 15 jours, l&apos;Éditeur peut suspendre l&apos;accès au Service.</p>

      <h2>5. Compte et obligations des Utilisateurs</h2>
      <ul>
        <li>Le Client désigne au moins un administrateur, qui gère les Utilisateurs et leurs droits.</li>
        <li>Les identifiants sont personnels et confidentiels. Toute utilisation d&apos;un compte est réputée faite par son titulaire jusqu&apos;à signalement d&apos;une compromission.</li>
        <li>Il est interdit de tenter d&apos;accéder aux données d&apos;autres clients, de contourner les mesures de sécurité ou les limites d&apos;usage, d&apos;extraire massivement le contenu du Service ou de l&apos;utiliser à des fins illicites.</li>
        <li>Le Client garantit qu&apos;il est en droit d&apos;importer les données qu&apos;il saisit et qu&apos;elles ne portent atteinte à aucun droit de tiers.</li>
      </ul>

      <h2>6. Obligations de l&apos;Éditeur et disponibilité</h2>
      <p>L&apos;Éditeur fournit le Service avec diligence, selon une <strong>obligation de moyens</strong>. Il s&apos;efforce d&apos;assurer sa disponibilité, sans garantie de continuité : des interruptions peuvent survenir pour maintenance, mise à jour ou indisponibilité des sources publiques et des prestataires techniques. La collecte dépend de sources tierces dont l&apos;Éditeur ne maîtrise ni la disponibilité ni le contenu.</p>

      <h2>7. Données du Client</h2>
      <p>Le Client reste propriétaire de ses données. Il peut les exporter à tout moment (format ouvert) et les supprimer définitivement depuis les paramètres. L&apos;Éditeur ne les utilise que pour fournir le Service et ne les cède à aucun tiers. Le traitement des données personnelles est décrit dans la <Link href="/confidentialite" className="text-brand-700 underline">politique de confidentialité</Link> et dans l&apos;annexe ci-dessous.</p>

      <h2>8. Propriété intellectuelle</h2>
      <p>Le Service, son code et ses contenus propres restent la propriété de l&apos;Éditeur. Le Client bénéficie d&apos;un droit d&apos;utilisation personnel, non exclusif et non transférable, pour ses besoins internes, pendant la durée de l&apos;essai ou de l&apos;abonnement. Les textes officiels réutilisés restent soumis à leurs licences (voir les <Link href="/mentions-legales" className="text-brand-700 underline">mentions légales</Link>).</p>

      <h2>9. Responsabilité</h2>
      <p>L&apos;Éditeur ne saurait être responsable d&apos;un dommage indirect (perte d&apos;exploitation, de chiffre d&apos;affaires, de données, atteinte à l&apos;image), ni des décisions prises par le Client sur la base des informations du Service, ni d&apos;une erreur ou omission des sources publiques. Sauf faute lourde ou dolosive, la responsabilité totale de l&apos;Éditeur est limitée aux sommes effectivement payées par le Client au titre des douze mois précédant le fait générateur ; elle est nulle pendant l&apos;essai gratuit.</p>

      <h2>10. Confidentialité</h2>
      <p>Chaque partie garde confidentielles les informations non publiques de l&apos;autre partie dont elle a connaissance à l&apos;occasion du contrat, pendant sa durée et trois ans après sa fin.</p>

      <h2>11. Durée, résiliation</h2>
      <p>L&apos;abonnement court pour la durée prévue au bon de commande. Chaque partie peut résilier en cas de manquement grave de l&apos;autre non corrigé 30 jours après mise en demeure. À la fin du contrat, le Client dispose de {LEGAL.retentionAfterTrialDays} jours pour exporter ses données, qui sont ensuite supprimées, sous réserve des obligations légales de conservation de l&apos;Éditeur (pièces comptables).</p>

      <h2>12. Force majeure</h2>
      <p>Aucune partie n&apos;est responsable d&apos;un manquement causé par un cas de force majeure au sens de l&apos;article 1218 du Code civil.</p>

      <h2>13. Modification des conditions</h2>
      <p>L&apos;Éditeur peut faire évoluer les présentes conditions. Les Clients abonnés sont informés au moins 30 jours avant l&apos;entrée en vigueur d&apos;une modification substantielle et peuvent résilier sans frais avant cette date.</p>

      <h2>14. Droit applicable et litiges</h2>
      <p>Les présentes conditions sont soumises au droit français. Les parties recherchent d&apos;abord une solution amiable. À défaut, tout litige relève de la compétence exclusive du tribunal de commerce de <Fill value={LEGAL.courtCity} label="ville du tribunal compétent" />.</p>

      <h2 id="annexe">Annexe — Traitement des données personnelles pour le compte du Client (article 28 du RGPD)</h2>
      <h3>Objet et durée</h3>
      <p>L&apos;Éditeur (sous-traitant) traite, pour le compte du Client (responsable de traitement), les données personnelles contenues dans les données importées ou saisies dans le Service, pendant la durée de l&apos;essai ou de l&apos;abonnement, aux seules fins de fournir le Service.</p>
      <h3>Nature des données et personnes concernées</h3>
      <p>Coordonnées et noms des Utilisateurs ; noms, fonctions et coordonnées professionnelles de contacts chez les fournisseurs ou partenaires ; responsables d&apos;actions, commentaires et historiques. Aucune donnée sensible au sens de l&apos;article 9 du RGPD ne doit être importée.</p>
      <h3>Engagements de l&apos;Éditeur</h3>
      <ul>
        <li>Traiter les données uniquement sur instruction documentée du Client, constituée par les présentes conditions et l&apos;usage du Service.</li>
        <li>Garantir la confidentialité des données et former les personnes autorisées à y accéder.</li>
        <li>Mettre en œuvre des mesures de sécurité appropriées : cloisonnement par organisation, chiffrement des échanges, contrôle des accès, journalisation, sauvegardes.</li>
        <li>Recourir uniquement aux sous-traitants ultérieurs listés dans la <Link href="/confidentialite" className="text-brand-700 underline">politique de confidentialité</Link>, liés par des obligations équivalentes, et informer le Client de tout changement, auquel il peut s&apos;opposer.</li>
        <li>Aider le Client à répondre aux demandes d&apos;exercice des droits et à ses obligations de sécurité, d&apos;analyse d&apos;impact et de notification.</li>
        <li>Notifier au Client toute violation de données le concernant dans les meilleurs délais et au plus tard 48 heures après en avoir pris connaissance.</li>
        <li>Au terme du contrat, supprimer les données après la période d&apos;export prévue, sauf obligation légale de conservation.</li>
        <li>Mettre à disposition les informations nécessaires pour démontrer le respect de ces obligations et permettre des audits raisonnables, à la charge du Client, avec un préavis de 30 jours.</li>
      </ul>
    </LegalPage>
  );
}
