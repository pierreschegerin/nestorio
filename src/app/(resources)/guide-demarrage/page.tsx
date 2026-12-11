import type { Metadata } from "next";
import { ContentPage } from "@/components/layout/content-page";
export const metadata: Metadata = {
  title: "Guide de démarrage — ReviewPulse",
  description:
    "Les premières étapes pour comprendre vos avis clients avec ReviewPulse.",
};
export default function Page() {
  return (
    <ContentPage
      title="Guide de démarrage"
      intro="Les premières étapes pour comprendre vos avis clients avec ReviewPulse."
      sections={[
        {
          title: "1. Créez votre espace",
          paragraphs: [
            "Inscrivez-vous, puis créez un projet pour votre établissement depuis le tableau de bord.",
          ],
        },
        {
          title: "2. Connectez une source",
          paragraphs: [
            "Dans Sources, choisissez un connecteur disponible et renseignez l’établissement ou son URL. Google Business, Trustpilot, Pages Jaunes et Avis Vérifiés sont disponibles. TripAdvisor et App Store sont prévus.",
          ],
        },
        {
          title: "3. Explorez vos avis",
          paragraphs: [
            "Consultez le fil d’avis et filtrez les retours pour repérer les sujets récurrents. Les analyses disponibles apparaissent dans votre espace.",
          ],
        },
        {
          title: "4. Préparez une réponse",
          paragraphs: [
            "Personnalisez les consignes, générez un brouillon et relisez-le avant de le publier depuis votre compte sur la plateforme concernée.",
          ],
        },
      ]}
    />
  );
}
