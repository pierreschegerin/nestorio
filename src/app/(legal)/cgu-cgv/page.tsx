import type { Metadata } from "next";
import { ContentPage } from "@/components/layout/content-page";
export const metadata: Metadata = {
  title: "Conditions générales d’utilisation et de vente — ReviewPulse",
  description:
    "Trame des conditions applicables au service ReviewPulse, à adapter à l’offre commerciale et aux clients effectivement visés.",
  robots: { index: false, follow: true },
};
export default function Page() {
  return (
    <ContentPage
      draft
      title="Conditions générales d’utilisation et de vente"
      intro="Trame des conditions applicables au service ReviewPulse, à adapter à l’offre commerciale et aux clients effectivement visés."
      sections={[
        {
          title: "Objet et parties",
          paragraphs: [
            "ReviewPulse permet de centraliser des avis clients, d’en analyser les tendances et de préparer des réponses. Le fournisseur est l’éditeur identifié dans les mentions légales. Clientèle visée : [à compléter : professionnels uniquement ou également consommateurs]. Version applicable, date d’effet et modalités d’acceptation : [à compléter].",
          ],
        },
        {
          title: "Compte et usage du service",
          paragraphs: [
            "L’utilisateur fournit des informations exactes, protège ses identifiants et s’assure de disposer des droits nécessaires pour importer et traiter les données. Les accès et publications sur les plateformes tierces restent soumis à leurs propres conditions. Les usages illicites et les atteintes aux droits des personnes sont interdits.",
          ],
        },
        {
          title: "Offres, prix et paiement",
          paragraphs: [
            "[À compléter : caractéristiques de chaque offre, quotas, prix HT/TTC, TVA, périodicité, moyens et échéances de paiement, essai éventuel, règles de changement de formule et conséquences des impayés.] Les frais et conditions doivent être communiqués avant toute commande.",
          ],
        },
        {
          title: "Durée et résiliation",
          paragraphs: [
            "[À compléter : durée de l’abonnement, reconduction, préavis, procédure effective de résiliation, prise d’effet, remboursements éventuels, export et suppression des données après clôture.] Prévoir un accès électronique à la résiliation lorsque la réglementation l’exige.",
          ],
        },
        {
          title: "Analyses et disponibilité",
          paragraphs: [
            "Les analyses et brouillons produits par intelligence artificielle peuvent contenir des erreurs. L’utilisateur vérifie leur exactitude avant de prendre une décision ou de publier une réponse. Aucune amélioration chiffrée des notes ne peut être garantie.",
            "[À compléter : maintenance, assistance, engagements de disponibilité, garanties, responsabilités et éventuel plafond adapté au contrat, sous réserve des dispositions impératives.]",
          ],
        },
        {
          title: "Données personnelles et propriété",
          paragraphs: [
            "Les données importées restent soumises aux droits de leurs titulaires. Le traitement est décrit dans la politique de confidentialité et, lorsque ReviewPulse agit pour le compte du client, dans le DPA. [À compléter : licence technique limitée à la fourniture du service et conditions de restitution.]",
          ],
        },
        {
          title: "Dispositions commerciales à adapter",
          paragraphs: [
            "Pour les clients professionnels : [à compléter : pénalités de retard, indemnité forfaitaire légale de recouvrement, conditions de règlement et modalités de contestation].",
            "Si des consommateurs sont acceptés : [à compléter : informations précontractuelles, droit de rétractation et formulaire type, conditions légales d’exécution anticipée, garanties et coordonnées du médiateur de la consommation compétent]. Ne pas appliquer automatiquement une renonciation au droit de rétractation.",
          ],
        },
        {
          title: "Droit applicable et litiges",
          paragraphs: [
            "Droit applicable : droit français, sous réserve des règles impératives applicables au client. [À compléter : procédure amiable et juridiction compétente selon la qualité des parties, sans priver un consommateur de ses protections légales.]",
          ],
        },
      ]}
    ></ContentPage>
  );
}
