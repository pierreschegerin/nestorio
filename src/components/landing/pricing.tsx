"use client";
import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";

const plans = [
  {
    name: "Starter",
    price: 25,
    description: "Pour suivre votre premier établissement.",
    features: [
      "Suivi d’un établissement",
      "Collecte des avis",
      "Tableau de bord de satisfaction",
    ],
  },
  {
    name: "Pro",
    price: 65,
    description: "Pour organiser le travail de votre équipe.",
    features: [
      "Fonctionnalités Starter",
      "Analyse des thèmes et des alertes",
      "Studio de réponse IA",
    ],
  },
  {
    name: "Multi-Établissements",
    price: 145,
    description: "Pour piloter plusieurs adresses.",
    features: [
      "Fonctionnalités Pro",
      "Espaces par établissement",
      "Navigation multi-projets",
    ],
  },
];
export function Pricing() {
  const [annual, setAnnual] = useState(false);
  return (
    <section id="tarifs" className="landing-section">
      <div className="pricing-head">
        <div className="section-intro">
          <h2>Un plan pour chaque équipe.</h2>
          <p>Tarifs indicatifs, hors taxes.</p>
        </div>
        <div className="choice-row">
          <button aria-pressed={!annual} onClick={() => setAnnual(false)}>
            Mensuel
          </button>
          <button aria-pressed={annual} onClick={() => setAnnual(true)}>
            Annuel · −20 %
          </button>
        </div>
      </div>
      <div className="prices">
        {plans.map((plan, i) => (
          <article key={plan.name} className={i === 1 ? "popular" : ""}>
            <h3>
              {plan.name}
              {i === 1 && <small>Populaire</small>}
            </h3>
            <p>{plan.description}</p>
            <strong key={String(annual)}>
              {annual ? plan.price * 0.8 : plan.price} € <small>/ mois</small>
            </strong>
            <p>
              {annual
                ? `${plan.price * 0.8 * 12} € facturés par an`
                : "Facturation mensuelle"}
            </p>
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}>
                  <Check size={15} />
                  {feature}
                </li>
              ))}
            </ul>
            <Link
              href="/signup"
              className={i === 1 ? "rp-primary" : "rp-secondary"}
            >
              Créer un espace
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
