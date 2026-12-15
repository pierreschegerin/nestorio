import type { Metadata } from "next";
import {
  ArrowRight,
  CalendarCheck,
  ChevronDown,
  MapPin,
  MessageCircle,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import counterPhoto from "@/assets/landing/commerce-comptoir.webp";
import restaurantPhoto from "@/assets/landing/restaurant-service.webp";
import waitressPhoto from "@/assets/landing/serveuse-restaurant.webp";
import { EstablishmentSearch } from "@/components/landing/establishment-search";
import { Pricing } from "@/components/landing/pricing";
import { ReplySimulator } from "@/components/landing/reply-simulator";
import { SiteHeader } from "@/components/landing/site-header";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import { Badge } from "@/components/ui/badge";
import { footerConfig } from "@/config/footer";
import { auditSectionId } from "@/config/site";
import "./landing.css";

export const metadata: Metadata = {
  title: "Nestorio — Audit gratuit et réponses aux avis Google",
  description:
    "Analysez gratuitement votre fiche Google, comparez-la aux établissements voisins et gagnez du temps sur vos réponses avec Nestorio.",
};

const steps = [
  {
    title: "Connectez votre fiche en 2 min",
    description: "Recherchez votre établissement, sélectionnez sa fiche Google et importez vos avis dans votre espace.",
    Icon: MapPin,
  },
  {
    title: "Recevez chaque avis et sa réponse sur WhatsApp",
    description: "Le mode WhatsApp prévu réunira chaque nouvel avis et une réponse préparée au ton de votre établissement.",
    Icon: MessageCircle,
  },
  {
    title: "Validez en 1 tap et collectez plus d’avis via QR Code",
    description: "La validation en 1 tap est prévue dans WhatsApp. Le QR Code à imprimer est déjà disponible pour inviter vos clients à partager leur expérience.",
    Icon: QrCode,
  },
];

const benefits = [
  {
    title: "Une collecte conforme aux règles Google",
    description: "Le même lien d’avis pour tous vos clients, quelle que soit leur expérience, sans avantage en échange.",
    Icon: ShieldCheck,
  },
  {
    title: "Vos avis dans WhatsApp",
    description: "À terme, l’essentiel tiendra dans une conversation. Votre équipe pourra relire les brouillons depuis son téléphone.",
    Icon: MessageCircle,
  },
  {
    title: "Kit QR Code comptoir inclus",
    description: "Téléchargez un support à imprimer et posez-le au comptoir ou sur les tables.",
    Icon: QrCode,
  },
  {
    title: "Sans engagement de durée",
    description: "L’offre prévue est mensuelle. Vous pourrez choisir de poursuivre d’un mois à l’autre.",
    Icon: CalendarCheck,
  },
];

function HowItWorks() {
  return (
    <section id="fonctionnalites" className="landing-section scroll-mt-24" aria-labelledby="how-it-works-title">
      <div className="section-intro">
        <h2 id="how-it-works-title">Comment ça marche en 3 étapes</h2>
      </div>
      <ol className="grid gap-5 md:grid-cols-3 md:gap-8">
        {steps.map(({ title, description, Icon }, index) => (
          <li key={title} className="landing-rule grid content-start gap-2 border-t pt-4 md:pt-5">
            <div className="mb-1 flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-lg bg-primary text-sm font-semibold tabular-nums text-primary-foreground" aria-hidden="true">0{index + 1}</span>
              <Icon className="size-5 text-brand" aria-hidden="true" />
            </div>
            <h3 className="font-semibold leading-snug">{title}</h3>
            <p className="max-w-[43ch] text-sm leading-relaxed text-muted-foreground">{description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function WhyNestorio() {
  return (
    <section className="landing-section" aria-labelledby="why-nestorio-title">
      <div className="landing-benefits">
        <h2 id="why-nestorio-title">Pourquoi Nestorio</h2>
        <div className="landing-benefits-photo landing-offset">
          <Image
            src={counterPhoto}
            alt="Un commerçant sourit à une cliente qui présente son téléphone au comptoir."
            className="landing-photo"
            sizes="(max-width: 600px) calc(100vw - 74px), (max-width: 860px) calc(100vw - 110px), (max-width: 1340px) 38vw, 475px"
            placeholder="blur"
          />
        </div>
        <ul className="landing-benefits-list">
          {benefits.map(({ title, description, Icon }) => (
            <li key={title} className="landing-rule grid content-start gap-1.5 border-t pt-3.5">
              <span className="mb-0.5 grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                <Icon className="size-[17px]" aria-hidden="true" />
              </span>
              <h3 className="font-semibold leading-snug">{title}</h3>
              <p className="max-w-[42ch] text-sm leading-relaxed text-muted-foreground">{description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const questions = [
  {
    question: "Comment fonctionne la réponse en 1 tap ?",
    answer: "Le parcours prévu vous permettra de relire la suggestion dans WhatsApp, puis de la valider d’un appui. Aujourd’hui, vous pouvez personnaliser et copier le brouillon dans Nestorio, puis publier la réponse depuis votre fiche Google.",
  },
  {
    question: "La collecte d’avis respecte-t-elle les règles de Google ?",
    answer: <>Oui. Le QR Code donne à tous vos clients le même accès au formulaire Google, sans tri selon leur satisfaction ni récompense. <Link href="/blog/review-gating-filtrage-avis-google" className="text-brand underline underline-offset-4">Comprendre les règles sur le filtrage d’avis.</Link></>,
  },
  {
    question: "Comment fonctionne le QR Code ?",
    answer: "Imprimez votre affiche Nestorio et placez-la sur une table ou au comptoir. En scannant le code, vos clients ouvrent le formulaire Google de votre établissement et peuvent y laisser la note et le commentaire de leur choix.",
  },
  {
    question: "Comment pourrai-je résilier ?",
    answer: <>L’abonnement prévu est mensuel et sans engagement de durée. Pour toute question sur l’offre ou sa résiliation, écrivez à <a href={`mailto:${footerConfig.email}`} className="text-brand underline underline-offset-4">{footerConfig.email}</a>.</>,
  },
  {
    question: "Quel compte WhatsApp pourrai-je utiliser ?",
    answer: "Le mode alertes est prévu pour un numéro actif sur WhatsApp Messenger ou WhatsApp Business. Vous pouvez déjà choisir votre numéro et prévisualiser les messages dans les réglages Nestorio.",
  },
];

function FrequentlyAskedQuestions() {
  return (
    <section id="faq" className="landing-section faq scroll-mt-24" aria-labelledby="faq-title">
      <div className="section-intro">
        <h2 id="faq-title">Questions fréquentes</h2>
      </div>
      <div className="faq-questions landing-rule border-t">
        {questions.map(({ question, answer }) => (
          <details key={question} name="faq">
            <summary className="rounded-sm">
              {question}
              <span className="faq-toggle" aria-hidden="true">
                <ChevronDown size={17} />
              </span>
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
      <div className="faq-photo landing-offset">
        <Image
          src={waitressPhoto}
          alt="Une serveuse tient un carnet de commandes dans un restaurant."
          className="landing-photo"
          sizes="(max-width: 580px) calc(100vw - 42px), (max-width: 800px) 535px, (max-width: 1340px) 36vw, 445px"
          placeholder="blur"
        />
      </div>
    </section>
  );
}

function FinalCallToAction() {
  return (
    <section className="last-call" aria-labelledby="last-call-title">
      <div>
        <h2 id="last-call-title">Prêt à répondre à vos avis Google en 10 secondes&nbsp;?</h2>
        <p>Essayez Nestorio gratuitement, sans engagement.</p>
      </div>
      <Link href="/signup" className="rp-primary">
        Essai gratuit <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <SmoothScroll />
      <div className="landing landing-home flex-1">
        <SiteHeader />
        <main className="pb-10 sm:pb-14">
          <section className="search-hero" aria-labelledby={auditSectionId}>
            <EstablishmentSearch
              examplePlaceId="ChIJdQn7zN5x5kcRhKnVo8EDJS0"
              photo={
                <div className="search-hero-photo landing-offset">
                  <Image
                    src={restaurantPhoto}
                    alt="Un serveur prend la commande de clients attablés dans un restaurant."
                    className="landing-photo"
                    sizes="(max-width: 600px) calc(100vw - 46px), (max-width: 668px) calc(100vw - 62px), (max-width: 860px) 605px, (max-width: 1340px) 49vw, 625px"
                    placeholder="blur"
                    fetchPriority="high"
                    loading="eager"
                  />
                </div>
              }
            >
              <Badge variant="outline" className="h-auto whitespace-normal border-border bg-card px-3 py-1 text-card-foreground">
                <MapPin aria-hidden="true" /> Pour les restaurants, cafés et commerces locaux
              </Badge>
              <h1 id={auditSectionId} className="scroll-mt-24">
                Vos avis Google, sans y passer la soirée.
              </h1>
              <p>
                Auditez gratuitement votre fiche Google et gagnez du temps avec des réponses prêtes à relire.
                Les alertes WhatsApp sont prévues pour suivre vos avis entre deux services.
              </p>
            </EstablishmentSearch>
          </section>
          <ReplySimulator />
          <HowItWorks />
          <WhyNestorio />
          <Pricing />
          <FrequentlyAskedQuestions />
          <FinalCallToAction />
        </main>
      </div>
    </>
  );
}
