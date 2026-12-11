import type { Metadata } from "next";
import { ContentPage } from "@/components/layout/content-page";
import { CookiePreferences } from "@/components/layout/cookie-preferences";
export const metadata: Metadata = {
  title: "Politique de confidentialité — ReviewPulse",
  description:
    "Cette trame décrit les traitements à documenter pour les comptes, les avis clients et les échanges avec ReviewPulse.",
  robots: { index: false, follow: true },
};
export default function Page() {
  return (
    <ContentPage
      draft
      title="Politique de confidentialité"
      intro="Cette trame décrit les traitements à documenter pour les comptes, les avis clients et les échanges avec ReviewPulse."
      sections={[
        {
          title: "Responsable et rôles",
          paragraphs: [
            "Le responsable des traitements liés aux comptes et à la relation commerciale est [à compléter : identité et adresse de l’éditeur]. Contact pour les droits : contact@reviewpulse.fr. Délégué à la protection des données, si désigné : [à compléter]. Pour les avis traités sur instruction du client, les rôles sont précisés dans le DPA.",
          ],
        },
        {
          title: "Données et provenance",
          paragraphs: [
            "Selon les fonctionnalités utilisées : adresse électronique et identifiants de compte, organisation, établissements, sources connectées, contenus des avis, notes, noms publics des auteurs, dates, analyses et échanges avec l’assistance. Les avis proviennent des plateformes choisies par le client et peuvent être collectés indirectement.",
            "[À compléter : inventaire exact des données, informations de facturation, journaux techniques et éventuels prestataires de collecte. Informer les personnes concernées par une collecte indirecte selon les exigences et exceptions applicables de l’article 14 du RGPD.]",
          ],
        },
        {
          title: "Finalités et bases légales",
          paragraphs: [
            "Compte, authentification et fourniture du service : exécution du contrat ou mesures précontractuelles. Facturation et conservation légale : obligations légales. Sécurité et prévention des abus : intérêt légitime, à documenter. Réponse aux demandes de contact : mesures précontractuelles ou intérêt légitime selon la demande.",
            "Analyse des avis pour le compte du client : instructions documentées de ce dernier, qui détermine sa base légale. Prospection et traceurs facultatifs, s’ils sont mis en place : base légale à déterminer et consentement lorsque requis. [À compléter : caractère obligatoire de chaque donnée, conséquences de l’absence de fourniture, intérêts légitimes et éventuel profilage ou décision automatisée.]",
          ],
        },
        {
          title: "Destinataires et transferts",
          paragraphs: [
            "L’accès est limité aux personnes habilitées et aux prestataires nécessaires au service. Les textes d’avis soumis à une analyse sont transmis au fournisseur d’intelligence artificielle configuré. [À compléter : liste exacte des fournisseurs, rôles, pays de traitement, accès distants et sauvegardes.]",
            "En cas de transfert hors de l’Espace économique européen : [documenter le pays, la décision d’adéquation ou les garanties appropriées telles que les clauses contractuelles types, les mesures complémentaires et les moyens d’obtenir une copie des garanties]. L’hébergement européen ne suffit pas à exclure les transferts.",
          ],
        },
        {
          title: "Durées de conservation",
          paragraphs: [
            "[À compléter avant publication : durée d’activité du compte et délai de suppression après clôture ; durée des avis et analyses décidée avec le client ; délais de purge des sauvegardes ; conservation des journaux ; traitement des demandes de support ; archivage légal des factures.] Chaque durée doit être justifiée par sa finalité et distinguer usage courant et archivage.",
          ],
        },
        {
          title: "Exercer vos droits",
          paragraphs: [
            "Dans les conditions prévues par le RGPD, vous pouvez demander l’accès, la rectification, l’effacement, la limitation, la portabilité et vous opposer à certains traitements. Vous pouvez retirer un consentement à tout moment, sans remettre en cause le traitement antérieur. Vous pouvez également communiquer des directives concernant le sort de vos données après votre décès.",
            "Adressez votre demande à contact@reviewpulse.fr. Une preuve d’identité ne sera demandée qu’en cas de doute raisonnable. La réponse intervient en principe sous un mois, avec prolongation motivée possible dans les conditions légales. Si votre demande concerne un avis traité pour un client, ReviewPulse l’assiste ou transmet la demande au responsable compétent.",
            "Vous pouvez introduire une réclamation auprès de la CNIL : www.cnil.fr, 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07.",
          ],
        },
      ]}
    >
      <section id="securite" className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">
          Sécurité et protection des données
        </h2>
        <p className="text-sm leading-7 text-muted-foreground">
          [À compléter : mesures effectivement déployées, habilitations,
          séparation des espaces, sauvegardes, chiffrement et procédure de
          gestion des incidents.] Pour signaler une vulnérabilité, contactez
          contact@reviewpulse.fr sans transmettre de données personnelles
          inutiles.
        </p>
      </section>
      <section id="cookies" className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Cookies et stockages locaux</h2>
        <p className="text-sm leading-7 text-muted-foreground">
          Le service utilise des cookies d’authentification et des préférences
          nécessaires au fonctionnement, dont le thème. Aucun traceur
          publicitaire ou de mesure d’audience facultative n’est actuellement
          intégré. La confirmation des préférences est conservée localement
          pendant 180 jours. [À compléter : noms exacts et durées des cookies de
          session selon la configuration déployée.] Tout ajout de traceur
          facultatif devra être précédé d’une information et du recueil du
          consentement lorsque requis.
        </p>
        <CookiePreferences />
      </section>
      <p className="text-sm">
        <a
          href="https://www.cnil.fr/fr/plaintes"
          className="inline-flex min-h-11 items-center rounded-sm text-primary underline underline-offset-4"
        >
          Déposer une réclamation auprès de la CNIL
        </a>
      </p>
    </ContentPage>
  );
}
