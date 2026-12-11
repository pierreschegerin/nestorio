import { footerConfig, legalIdentity } from "@/config/footer";
import type { ContentPageProps } from "@/types/footer";

export function ContentPage({
  title,
  intro,
  sections,
  draft = false,
  children,
}: ContentPageProps) {
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-4">
        <p className="text-xs font-medium uppercase tracking-wider text-primary">
          ReviewPulse · {draft ? "Informations légales" : "Ressources"}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {title}
        </h1>
        <p className="text-base leading-7 text-muted-foreground">{intro}</p>
        {draft && (
          <aside
            aria-label="Document à compléter"
            className="rounded-lg border border-border bg-muted p-4 text-sm leading-6"
          >
            Modèle à compléter avant publication contractuelle. Les champs entre
            crochets, les engagements et les prestataires doivent être
            renseignés et validés par l’éditeur. Mise à jour du modèle :{" "}
            {legalIdentity.updatedAt}.
          </aside>
        )}
      </header>
      {sections.map((section) => (
        <section key={section.title} className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{section.title}</h2>
          {section.paragraphs.map((paragraph) => (
            <p
              key={paragraph}
              className="whitespace-pre-line text-sm leading-7 text-muted-foreground"
            >
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      {children}
      <p className="border-t border-border pt-6 text-sm leading-6 text-muted-foreground">
        Une question ?{" "}
        <a
          href={`mailto:${footerConfig.email}`}
          className="inline-flex min-h-11 items-center rounded-sm text-primary underline underline-offset-4"
        >
          {footerConfig.email}
        </a>
      </p>
    </article>
  );
}
