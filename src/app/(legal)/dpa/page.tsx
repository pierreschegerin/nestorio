import type { Metadata } from "next";
import { ContentPage } from "@/components/layout/content-page";
export const metadata: Metadata = {
  title: "Accord de traitement des données — DPA — ReviewPulse",
  description:
    "Trame d’accord de sous-traitance au sens de l’article 28 du RGPD, à compléter et à conclure avec chaque client concerné.",
  robots: { index: false, follow: true },
};
export default function Page() {
  return (
    <ContentPage
      draft
      title="Accord de traitement des données — DPA"
      intro="Trame d’accord de sous-traitance au sens de l’article 28 du RGPD, à compléter et à conclure avec chaque client concerné."
      sections={[
        {
          title: "Parties, objet et durée",
          paragraphs: [
            "Responsable du traitement : [identité et adresse du client]. Sous-traitant : [identité et adresse de l’éditeur ReviewPulse]. Objet : collecte, organisation et analyse des avis ainsi que préparation de réponses sur instruction du client. Durée : [durée du contrat et période de restitution ou suppression].",
          ],
        },
        {
          title: "Nature des données et personnes concernées",
          paragraphs: [
            "Opérations : import, stockage, recherche, analyse par IA, export et suppression selon les fonctionnalités activées. Personnes : auteurs d’avis, personnes citées et utilisateurs habilités du client. Données : identifiants publics, contenu des avis, notes, dates et métadonnées nécessaires.",
            "[Annexe à compléter : catégories exactes, volume, fréquence, finalités, données sensibles éventuellement présentes, mesures de minimisation et consignes de suppression.]",
          ],
        },
        {
          title: "Instructions et confidentialité",
          paragraphs: [
            "Le sous-traitant traite les données uniquement sur instruction documentée du responsable, y compris pour les transferts, sauf obligation légale applicable dont il l’informe lorsque permis. Il alerte le responsable si une instruction lui paraît contraire au RGPD. Les personnes autorisées sont soumises à une obligation de confidentialité.",
          ],
        },
        {
          title: "Sécurité et violations",
          paragraphs: [
            "Le sous-traitant met en œuvre des mesures proportionnées au risque conformément à l’article 32. [Annexe à compléter et vérifier : contrôle d’accès, séparation des clients, chiffrement, sauvegardes, restauration, journalisation et tests réguliers.] Il notifie au responsable toute violation de données sans délai indu après en avoir pris connaissance, avec les informations utiles disponibles.",
          ],
        },
        {
          title: "Sous-traitants ultérieurs et transferts",
          paragraphs: [
            "[Annexe à compléter : nom de chaque prestataire, service, données, pays et garanties, notamment fournisseur IA, base de données, hébergement et collecte.] Choisir une autorisation écrite spécifique ou générale. En cas d’autorisation générale, prévoir une information préalable sur les changements et un délai d’opposition à définir.",
            "Les obligations de protection sont répercutées contractuellement. ReviewPulse demeure responsable envers le client de leur exécution par ses sous-traitants ultérieurs. Tout transfert international doit respecter le chapitre V du RGPD et les instructions du client.",
          ],
        },
        {
          title: "Assistance et audit",
          paragraphs: [
            "Le sous-traitant assiste le responsable dans les demandes de droits, la sécurité, les notifications de violations, les analyses d’impact et les consultations préalables, compte tenu des informations dont il dispose. Il met à disposition les informations nécessaires et permet les audits et inspections conformément à l’article 28.",
            "[À compléter : interlocuteurs, modalités pratiques d’audit, délais de coopération et répartition des frais qui ne font pas obstacle aux obligations légales.]",
          ],
        },
        {
          title: "Fin du contrat",
          paragraphs: [
            "Au choix du responsable, les données sont restituées ou supprimées à la fin de la prestation et les copies effacées, sauf obligation légale de conservation. [À compléter : format d’export, délais de suppression, cycle de purge des sauvegardes et attestation.]",
          ],
        },
        {
          title: "Acceptation et annexes",
          paragraphs: [
            "[À compléter : date d’effet, représentants habilités, signatures ou mécanisme d’acceptation, instructions du client, mesures de sécurité et liste des sous-traitants ultérieurs.] Cette trame ne vaut pas accord signé.",
          ],
        },
      ]}
    ></ContentPage>
  );
}
