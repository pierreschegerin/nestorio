import type { Metadata } from "next";
import { ContentPage } from "@/components/layout/content-page";
export const metadata: Metadata = {
  title: "Nouveautés / Changelog — ReviewPulse",
  description: "Les capacités actuellement disponibles dans ReviewPulse.",
};
export default function Page() {
  return (
    <ContentPage
      title="Nouveautés / Changelog"
      intro="Les capacités actuellement disponibles dans ReviewPulse."
      sections={[
        {
          title: "Centralisation des avis",
          paragraphs: [
            "Connexion des sources disponibles et consultation des avis par projet. Les connecteurs prévus sont signalés dans la liste des sources.",
          ],
        },
        {
          title: "Analyse et réponses",
          paragraphs: [
            "Exploration des tendances et préparation de brouillons de réponse assistées par IA. Les contenus générés restent à vérifier avant utilisation.",
          ],
        },
        {
          title: "Suivre les évolutions",
          paragraphs: [
            "Les prochaines mises à jour seront documentées ici lorsqu’elles seront disponibles. Pour toute question sur une fonctionnalité, contactez contact@reviewpulse.fr.",
          ],
        },
      ]}
    />
  );
}
