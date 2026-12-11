"use client";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CircleAlert,
  HeartPulse,
  MapPin,
  Pause,
  Play,
  ShoppingBag,
  Sparkles,
  Utensils,
} from "lucide-react";

import { PlatformLogo } from "@/components/platform-logo";
import type { PreviewSector } from "@/types/landing";

const chapters = ["Collecte", "Analyse", "Réponse"] as const;

const sectors: PreviewSector[] = [
  {
    label: "Restauration",
    Icon: Utensils,
    venue: "Maison Alba",
    area: "Lyon",
    score: "4,6",
    gain: "+0,4",
    count: 284,
    alerts: 3,
    theme: "Accueil chaleureux",
    alert: "Attente en salle",
    reviews: ["Un accueil chaleureux, on reviendra !", "Un peu trop d’attente en salle."],
    reply: "Merci pour votre retour. Nous revoyons l’organisation du service aux heures de pointe pour réduire l’attente en salle.",
    values: [39, 40, 37, 48, 44, 55, 53, 64, 59, 68, 70, 83],
  },
  {
    label: "Magasin",
    Icon: ShoppingBag,
    venue: "Atelier Nord",
    area: "Lille",
    score: "4,3",
    gain: "+0,2",
    count: 176,
    alerts: 5,
    theme: "Conseil en boutique",
    alert: "Ruptures de stock",
    reviews: ["De très bons conseils en boutique.", "Mon article était en rupture."],
    reply: "Merci de nous l’avoir signalé. Nous allons vérifier le réassort de cet article et serons ravis de vous prévenir de son retour.",
    values: [42, 48, 46, 54, 49, 60, 55, 59, 65, 57, 64, 70],
  },
  {
    label: "Clinique",
    Icon: HeartPulse,
    venue: "Clinique du Parc",
    area: "Nantes",
    score: "4,8",
    gain: "+0,5",
    count: 132,
    alerts: 2,
    theme: "Écoute des praticiens",
    alert: "Délais de rendez-vous",
    reviews: [
      "L’équipe a vraiment pris le temps de m’écouter.",
      "Difficile de trouver un rendez-vous.",
    ],
    reply: "Merci d’avoir partagé votre expérience. Nous travaillons à rendre les créneaux disponibles plus faciles à repérer.",
    values: [32, 40, 39, 53, 51, 59, 70, 62, 75, 74, 84, 89],
  },
];

function ReviewAnalysis({ sector }: { sector: PreviewSector }) {
  const points = sector.values.map((v, i) => [8 + i * 36, 104 - v]);
  const path = points.reduce((d, [x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = points[i - 1];
    return `${d} C${px + 18},${py} ${x - 18},${y} ${x},${y}`;
  }, "");
  return (
    <>
      <div className="pulse-chart">
        <div>
          <span>Évolution de la note</span>
          <small>
            <ArrowUpRight size={13} />
            {sector.gain} sur 30 jours
          </small>
        </div>
        <svg
          viewBox="0 0 412 102"
          role="img"
          aria-label={`Note en hausse de ${sector.gain} sur 30 jours`}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="preview-line">
              <stop stopColor="#aa8cff" />
              <stop offset=".55" stopColor="#ef85bb" />
              <stop offset="1" stopColor="var(--pulse-coral)" />
            </linearGradient>
            <linearGradient id="preview-fill" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="var(--pulse-rose)" stopOpacity=".25" />
              <stop offset="1" stopColor="var(--pulse-rose)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[23, 52, 81].map((y) => (
            <path
              key={y}
              d={`M0,${y}h412`}
              stroke="#fff"
              strokeOpacity=".13"
              strokeDasharray="3 5"
            />
          ))}
          <path d={`${path} L404,102 H8 Z`} fill="url(#preview-fill)" />
          <path
            className="preview-chart-line"
            pathLength={1}
            d={path}
            fill="none"
            stroke="url(#preview-line)"
            strokeWidth="3"
          />
          <circle
            cx="404"
            cy={points.at(-1)?.[1]}
            r="4"
            fill="var(--ink)"
            stroke="var(--pulse-coral)"
            strokeWidth="3"
          />
        </svg>
        <div className="chart-axis">
          <span>J − 30</span>
          <span>Aujourd’hui</span>
        </div>
      </div>
      <div className="signal-rows">
        <div>
          <span className="signal-icon good">
            <Sparkles size={15} />
          </span>
          <span>
            <small>Point fort</small>
            {sector.theme}
          </span>
        </div>
        <div>
          <span className="signal-icon warn">
            <CircleAlert size={15} />
          </span>
          <span>
            <small>À surveiller</small>
            {sector.alert}
          </span>
        </div>
      </div>
    </>
  );
}

function ReviewCollection({ sector }: { sector: PreviewSector }) {
  return (
    <div className="preview-story">
      <strong>Vos derniers avis au même endroit</strong>
      <ul className="preview-review-list">
        {sector.reviews.map((review, i) => (
          <li key={review}>
            <PlatformLogo
              platform={i === 0 ? "google" : "trustpilot"}
              decorative={false}
            />
            <span>{review}</span>
            <b aria-label={i === 0 ? "5 étoiles" : "3 étoiles"}>
              {i === 0 ? 5 : 3} <span aria-hidden>★</span>
            </b>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReviewReply({ sector }: { sector: PreviewSector }) {
  return (
    <div className="preview-story">
      <strong>Un brouillon prêt à personnaliser</strong>
      <blockquote>{sector.reviews[1]}</blockquote>
      <div className="preview-draft">
        <span>
          <Sparkles size={13} aria-hidden /> Brouillon IA
        </span>
        <p>{sector.reply}</p>
      </div>
    </div>
  );
}

const scenes = [ReviewCollection, ReviewAnalysis, ReviewReply];

export function IndustryPreview() {
  const previewRef = useRef<HTMLElement>(null);
  const [sectorIndex, setSectorIndex] = useState(0);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(false);
  const sector = sectors[sectorIndex];

  useEffect(() => {
    const preview = previewRef.current;
    if (!preview || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.intersectionRatio >= 0.55 && !document.hidden),
      { threshold: 0.55 },
    );
    const updateVisibility = () => {
      if (document.hidden) {
        setInView(false);
      } else {
        observer.unobserve(preview);
        observer.observe(preview);
      }
    };

    observer.observe(preview);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  return (
    <section
      className="preview"
      aria-label="Aperçu interactif par secteur"
      data-slot="industry-preview"
      data-playing={playing && inView}
      ref={previewRef}
    >
      <div className="preview-top">
        <span>
          <Activity size={16} aria-hidden /> Observatoire des avis
        </span>
        <small>
          <i aria-hidden /> Démo interactive
        </small>
      </div>
      <div className="sector-tabs" role="group" aria-label="Secteur d’activité">
        {sectors.map(({ label, Icon }, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={i === sectorIndex}
            onClick={() => {
              setSectorIndex(i);
              setPlaying(false);
            }}
          >
            <Icon size={14} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <div className="preview-workspace">
        <strong>{sector.venue}</strong>
        <span>
          <MapPin size={12} />
          {sector.area}
        </span>
      </div>
      <div className="preview-kpis">
        <div>
          <small>Satisfaction</small>
          <strong>
            {sector.score}
            <em>/5</em>
          </strong>
        </div>
        <div>
          <small>Avis analysés</small>
          <strong>{sector.count}</strong>
        </div>
        <div>
          <small>Alertes actives</small>
          <strong>
            {sector.alerts}
            <i />
          </strong>
        </div>
      </div>
      <div className="preview-scenes" aria-live={playing ? "off" : "polite"}>
        {scenes.map((Scene, i) => (
          <div
            className="preview-scene"
            key={`${sectorIndex}-${chapters[i]}`}
            aria-hidden={i !== chapterIndex}
          >
            <Scene sector={sector} />
          </div>
        ))}
      </div>
      <div className="preview-controls" role="group" aria-label="Chapitres de la démonstration">
        {chapters.map((chapter, i) => (
          <button
            key={chapter}
            className="preview-chapter"
            type="button"
            aria-current={i === chapterIndex ? "step" : undefined}
            onClick={() => {
              setChapterIndex(i);
              setPlaying(false);
            }}
          >
            {chapter}
            <span className="preview-track" aria-hidden>
              {i === chapterIndex && (
                <span
                  className="preview-progress"
                  onAnimationEnd={() => {
                    setChapterIndex((current) => (current + 1) % chapters.length);
                  }}
                />
              )}
            </span>
          </button>
        ))}
        <button
          className="preview-playback"
          type="button"
          aria-label={playing ? "Mettre la démonstration en pause" : "Reprendre la démonstration"}
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
        </button>
      </div>
    </section>
  );
}
