import type { Metadata } from "next";
import { ContentPage } from "@/components/layout/content-page";
export const metadata: Metadata = {
  title: "Support & centre d’aide — ReviewPulse",
  description:
    "Une aide directe pour vos sources, vos analyses et votre compte.",
};
export default function Page() {
  return (
    <ContentPage
      title="Support & centre d’aide"
      intro="Une aide directe pour vos sources, vos analyses et votre compte."
      sections={[
        {
          title: "Une source ne se synchronise pas",
          paragraphs: [
            "Vérifiez les informations de l’établissement et la disponibilité du connecteur dans Sources, puis relancez la collecte. Si le problème persiste, contactez-nous avec le nom de la plateforme et le message d’erreur.",
          ],
        },
        {
          title: "Un brouillon ou une analyse semble incorrect",
          paragraphs: [
            "Les résultats produits par IA nécessitent une relecture. Vérifiez le contexte de l’avis et adaptez les consignes de réponse. Ne publiez pas de réponse comportant une information non vérifiée.",
          ],
        },
        {
          title: "Nous contacter",
          paragraphs: [
            "Écrivez à contact@reviewpulse.fr. Précisez le projet concerné et les étapes pour reproduire le problème, sans communiquer de mot de passe ni de clé API. Aucun délai de réponse contractuel n’est annoncé sur cette page.",
          ],
        },
      ]}
    />
  );
}
