import type { Metadata } from "next";
import { ContentPage } from "@/components/layout/content-page";
import { legalIdentity } from "@/config/footer";
export const metadata: Metadata = {
  title: "Mentions légales — ReviewPulse",
  description:
    "Identification de l’éditeur et informations relatives à la publication du site ReviewPulse.",
  robots: { index: false, follow: true },
};
export default function Page() {
  return (
    <ContentPage
      draft
      title="Mentions légales"
      intro="Identification de l’éditeur et informations relatives à la publication du site ReviewPulse."
      sections={[
        {
          title: "Direction de la publication",
          paragraphs: [
            "Directeur de la publication : [à compléter : nom et prénom]. Responsable de la rédaction, le cas échéant : [à compléter].",
          ],
        },
        {
          title: "Propriété intellectuelle",
          paragraphs: [
            "Les droits sur les contenus, le logiciel et les signes distinctifs de ReviewPulse appartiennent à leurs titulaires respectifs. Toute réutilisation doit respecter leurs droits et les exceptions prévues par la loi. Les marques des plateformes citées restent la propriété de leurs titulaires.",
          ],
        },
        {
          title: "Contact et signalement",
          paragraphs: [
            "Pour signaler un contenu ou une difficulté d’accès, écrivez à contact@reviewpulse.fr en précisant la page concernée et le motif du signalement.",
          ],
        },
      ]}
    >
      <section
        className="flex flex-col gap-3"
        aria-label="Coordonnées de l’éditeur"
      >
        <h2 className="text-xl font-semibold">Coordonnées de l’éditeur</h2>
        <ul className="flex flex-col gap-2 text-sm leading-7 text-muted-foreground">
          {[
            legalIdentity.publisher,
            legalIdentity.legalForm,
            legalIdentity.address,
            legalIdentity.registration,
            legalIdentity.vat,
            legalIdentity.phone,
            legalIdentity.publicationDirector,
          ].map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
      <section id="hebergement" className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Hébergement</h2>
        <p className="text-sm leading-7 text-muted-foreground">
          {legalIdentity.host}
          <br />
          {legalIdentity.hostAddress}
          <br />
          {legalIdentity.dataLocation}
        </p>
      </section>
    </ContentPage>
  );
}
