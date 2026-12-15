import { Star } from "lucide-react";
import Image from "next/image";

import bakerPhoto from "@/assets/landing/boulanger-fournil.webp";
import { BrandMark } from "@/components/brand";
import { ReplySandbox } from "@/components/landing/reply-sandbox";

export function ReplySimulator() {
  return (
    <section
      id="demo"
      aria-labelledby="reply-simulator-title"
      className="landing-section reply-simulator grid scroll-mt-24 grid-cols-1 items-start gap-12 lg:grid-cols-12"
    >
      <div className="@container min-w-0 max-lg:mx-auto max-lg:w-full max-lg:max-w-2xl lg:col-span-5">
        <h2 id="reply-simulator-title" className="reply-simulator-heading">Chaque avis reçoit sa réponse.</h2>
        <div className="mt-5 max-w-[50ch] space-y-3.5 text-base leading-relaxed text-muted-foreground">
          <p>Dès qu’un avis arrive, Nestorio rédige la réponse tout seul, dans votre ton, avec votre signature et ce qu’il sait de votre établissement : votre carte, vos horaires, votre ambiance.</p>
          <p>Vous recevez le brouillon directement sur WhatsApp, de 1 à 5 étoiles : relisez-le en un coup d’œil et publiez en 1 tap entre deux services.</p>
          <p>Pour les avis négatifs, il ne se défend pas : il reconnaît, il explique, il invite à revenir.</p>
        </div>
        <div className="mt-7 pr-2.5 pb-2.5">
          <Image
            src={bakerPhoto}
            alt="Un boulanger façonne des pains au chocolat dans son fournil."
            className="landing-photo reply-simulator-shadow"
            sizes="(max-width: 600px) calc(100vw - 42px), (max-width: 720px) calc(100vw - 58px), (max-width: 1023px) 662px, (max-width: 1338px) 37vw, 483px"
            placeholder="blur"
          />
        </div>
      </div>

      <div className="grid min-w-0 gap-4 pr-2.5 pb-2.5 max-lg:mx-auto max-lg:w-full max-lg:max-w-2xl lg:col-span-7">
        <figure className="landing-frame bg-[#F5F3EB] p-5 dark:bg-muted">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="font-bold">Julien R.</span>
            <span className="text-xs text-muted-foreground">il y a 2 h · Google</span>
          </figcaption>
          <span role="img" aria-label="2 étoiles sur 5" className="mt-2 flex gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star key={star} aria-hidden="true" strokeWidth={1.5} className={star <= 2 ? "size-4 fill-primary text-ink" : "size-4 text-muted-foreground"} />
            ))}
          </span>
          <blockquote className="mt-3 text-sm leading-relaxed sm:text-base">
            « Pain au chocolat rassis à 8 h et accueil un peu froid quand je l’ai signalé. Dommage, c’était ma boulangerie du quartier. »
          </blockquote>
        </figure>

        <article className="landing-frame reply-simulator-shadow bg-white dark:bg-card" aria-labelledby="reply-example-title">
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-5 py-3.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5 text-sm">
              <BrandMark />
              <p id="reply-example-title">
                <strong className="font-semibold">Réponse préparée par Nestorio</strong>{" "}
                <span className="text-muted-foreground">· prête sur WhatsApp</span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
              <span aria-hidden="true" className="size-2 rounded-full border border-ink/35 bg-primary" />
              Simulation
            </span>
          </header>
          <ReplySandbox />
        </article>
      </div>
    </section>
  );
}
