import Link from "next/link";
import { Footer } from "@/components/layout/Footer";
import {
  ArrowDownRight,
  ArrowRight,
  AudioLines,
  BellRing,
  Check,
  ChevronDown,
  CirclePlay,
  GitMerge,
  Layers3,
  MessageSquareText,
  Radar,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { MobileNavigation } from "@/components/landing/mobile-navigation";
import { Brand } from "@/components/brand";
import { ReviewSourcesCarousel } from "@/components/landing/review-sources-carousel";
import { PlatformLogo } from "@/components/platform-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { IndustryPreview } from "@/components/landing/industry-preview";
import { ReplySandbox } from "@/components/landing/reply-sandbox";
import { Pricing } from "@/components/landing/pricing";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import { EstablishmentSearch } from "@/components/landing/establishment-search";
import "./landing.css";

const links = [
  ["Fonctionnalités", "#fonctionnalites"],
  ["Démo live", "#demo"],
  ["Tarifs", "#tarifs"],
  ["FAQ", "#faq"],
];
const questions = [
  [
    "Faut-il être administrateur de ma fiche Google ?",
    "Vous pouvez retrouver un établissement et analyser ses avis publics à partir de son nom ou de son adresse. La publication d’une réponse se fait ensuite depuis votre propre compte sur la plateforme.",
  ],
  [
    "Comment les données des clients sont-elles utilisées ?",
    "Les avis importés et leurs analyses sont associés à votre espace. Les textes à analyser sont transmis au fournisseur IA. Vous pouvez supprimer les avis du projet depuis le fil d’avis. Votre organisation reste responsable de ses obligations RGPD et de ses durées de conservation.",
  ],
  [
    "À quelle fréquence les avis sont-ils synchronisés ?",
    "Une collecte est lancée à la connexion d’une source. Vous pouvez ensuite la relancer depuis Sources et y consulter la date du dernier passage.",
  ],
  [
    "Puis-je gérer plusieurs établissements ?",
    "Oui. Chaque établissement peut disposer de son projet, de ses sources et de ses consignes de réponse. Vous pouvez changer de projet depuis la navigation ou la palette de commandes.",
  ],
];
const comparison = [
  {
    title: "Avant",
    Icon: Layers3,
    items: [
      "Ouvrir chaque plateforme une à une",
      "Retrouver les plaintes au fil de l’eau",
      "Rédiger chaque réponse en partant de zéro",
    ],
  },
  {
    title: "Avec SReview",
    Icon: TrendingUp,
    items: [
      "Parcourir un fil commun par établissement",
      "Trier les irritants par fréquence et sévérité",
      "Personnaliser un brouillon déjà contextualisé",
    ],
  },
];
function NavigationLinks() {
  return links.map(([label, href]) => (
    <a key={href} href={href}>
      {label}
    </a>
  ));
}
export default function Home() {
  return (
    <>
      <SmoothScroll />
      <div className="landing">
      <header className="landing-masthead">
        <div className="landing-nav">
        <Link href="/" aria-label="SReview, accueil">
          <Brand />
        </Link>
        <nav aria-label="Navigation principale">
          <NavigationLinks />
        </nav>
        <div className="nav-actions">
          <ThemeToggle />
          <Link href="/login">Connexion</Link>
          <Link href="/signup" className="rp-primary">
            Créer un espace <ArrowRight size={14} />
          </Link>
          <MobileNavigation links={links} />
        </div>
        </div>
      </header>
      <main>
        <div className="hero-band">
          <section className="search-hero" aria-labelledby="establishment-search-title">
            <div className="search-hero-inner">
              <h1 id="establishment-search-title">
                Analysez la réputation de votre établissement.
              </h1>
              <EstablishmentSearch />
              <p>Gratuit · Sans inscription</p>
            </div>
          </section>
          <section>
            <div className="hero-inner">
              <div className="hero-copy">
                <span className="hero-label">
                  <AudioLines size={17} /> Intelligence des avis clients
                </span>
                <h2>
                  Repérez ce qui
                  <br />
                  vous coûte
                  <br />
                  <span>des étoiles.</span>
                </h2>
                <p>
                  Réunissez vos avis, identifiez ce qui fait baisser votre note et
                  répondez en quelques clics avec l’IA.
                </p>
                <div className="hero-actions">
                  <Link href="/signup" className="rp-primary">
                    Créer mon espace <ArrowRight size={17} />
                  </Link>
                  <a href="#demo" className="rp-secondary">
                    <CirclePlay size={17} /> Tester la démo
                  </a>
                </div>
              </div>
              <IndustryPreview />
            </div>
          </section>
        </div>
        <ReviewSourcesCarousel />
        <section id="fonctionnalites" className="landing-section">
          <div className="section-intro">
            <span className="section-label">
              <Radar size={16} /> Fonctionnalités
            </span>
            <h2>De l’avis dispersé à la décision.</h2>
            <p>Un même espace pour écouter, comprendre et agir.</p>
          </div>
          <div className="feature-grid">
            <article className="feature-wide">
              <GitMerge />
              <h3>Un seul fil pour vos sources</h3>
              <p>
                Rassemblez les avis Google et Trustpilot de chaque
                établissement. Le connecteur App Store est prévu.
              </p>
              <div className="mini-feed" aria-hidden>
                {[
                  "Google Business · Service en salle",
                  "Trustpilot · Commande en ligne",
                ].map((item, i) => (
                  <span key={item}>
                    <PlatformLogo
                      platform={i ? "trustpilot" : "google"}
                      className="size-4"
                    />
                    {item}
                    <b>{i ? 4 : 5} ★</b>
                  </span>
                ))}
              </div>
            </article>
            <article>
              <Sparkles />
              <h3>Les thèmes selon Gemini</h3>
              <p>
                Retrouvez les frustrations et les opportunités derrière les mots
                de vos clients.
              </p>
              <div className="mini-bars" aria-hidden>
                {[40, 60, 48, 75, 64, 90, 81, 98].map((n, i) => (
                  <i key={i} style={{ height: n + "%" }} />
                ))}
              </div>
            </article>
            <article>
              <BellRing />
              <h3>Les alertes critiques</h3>
              <p>
                Dès l’analyse d’un avis, repérez les retours urgents et leur
                niveau de sévérité.
              </p>
            </article>
            <article className="feature-wide">
              <MessageSquareText />
              <h3>La bonne réponse en un clic</h3>
              <p>
                Générez un brouillon au ton de votre établissement, ajustez-le
                puis copiez-le pour le publier.
              </p>
              <a href="#demo">
                Essayer le studio <ArrowDownRight size={15} />
              </a>
            </article>
          </div>
        </section>
        <ReplySandbox />
        <section className="landing-section">
          <div className="section-intro">
            <h2>Ce qui change au quotidien.</h2>
          </div>
          <div className="comparison">
            {comparison.map(({ title, Icon, items }, i) => {
              return (
                <article key={title}>
                  <h3>
                    <Icon size={20} />
                    {title}
                  </h3>
                  <ul>
                    {items.map((line) => (
                      <li key={line}>
                        {i ? <Check size={16} /> : <span aria-hidden>−</span>}
                        {line}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>
        <Pricing />
        <section id="faq" className="landing-section faq">
          <div className="section-intro">
            <h2>Questions fréquentes.</h2>
          </div>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question} name="faq">
                <summary>
                  {question}
                  <ChevronDown size={17} />
                </summary>
                <div>
                  <p>{answer}</p>
                </div>
              </details>
            ))}
          </div>
        </section>
        <section className="last-call">
          <div>
            <h2>Que disent vos clients aujourd’hui ?</h2>
            <p>Connectez votre première source pour le découvrir.</p>
          </div>
          <Link href="/signup" className="rp-primary">
            Créer mon espace <ArrowRight size={16} />
          </Link>
        </section>
      </main>

      </div>
      <Footer />
    </>
  );
}
