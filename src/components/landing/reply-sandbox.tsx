"use client";
import { useEffect, useRef, useState } from "react";
import { Sparkles, Star } from "lucide-react";
import { demoReviews, tones } from "@/lib/constants/demo";

export function ReplySandbox() {
  const [index, setIndex] = useState(0);
  const [tone, setTone] = useState<(typeof tones)[number]>("Empathique");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const controller = useRef<AbortController | null>(null);
  function stop() {
    controller.current?.abort();
    if (timer.current) clearInterval(timer.current);
  }
  useEffect(() => stop, []);
  function reset() {
    stop();
    setText("");
    setBusy(false);
    setSample(false);
  }
  async function generate() {
    reset();
    setBusy(true);
    const request = new AbortController();
    controller.current = request;
    let reply: string;
    try {
      const response = await fetch("/api/demo/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ index, tone }),
        signal: request.signal,
      });
      const data = await response.json();
      if (!response.ok || typeof data.reply !== "string") throw new Error();
      reply = data.reply;
    } catch {
      if (request.signal.aborted) return;
      setSample(true);
      const concern = demoReviews[index].concern;
      reply =
        tone === "Empathique"
          ? `Nous comprenons votre déception concernant ${concern}. Merci de nous en avoir parlé. Pouvez-vous nous contacter pour que nous reprenions ensemble ce qui s’est passé ?`
          : tone === "Professionnel"
            ? `Merci pour votre retour. Nous prenons au sérieux votre remarque concernant ${concern}. Nous vous invitons à contacter notre équipe pour examiner votre situation.`
            : `Merci de nous avoir signalé ${concern}. Nous aimerions regagner votre confiance. Notre équipe se tient à votre disposition pour échanger sur votre expérience.`;
    }
    if (request.signal.aborted) return;
    let length = 0;
    timer.current = setInterval(
      () => {
        length += 8;
        setText(reply.slice(0, length));
        if (length >= reply.length) {
          stop();
          setBusy(false);
        }
      },
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 16,
    );
  }
  return (
    <section id="demo" className="landing-section sandbox">
      <div className="section-intro">
        <span className="section-label">
          <Sparkles size={15} /> Studio de réponse
        </span>
        <h2>Essayez sur un avis difficile.</h2>
        <p>Choisissez un avis, puis donnez le ton de votre réponse.</p>
      </div>
      <div className="sandbox-grid">
        <div className="example-reviews">
          {demoReviews.map((review, i) => (
            <button
              key={review.author}
              onClick={() => {
                reset();
                setIndex(i);
              }}
              aria-pressed={index === i}
            >
              <span>
                <b>{review.author}</b>
                <small>{review.sector}</small>
                <small className="rating">
                  <Star size={12} />
                  {review.rating}/5
                </small>
              </span>
              <p>{review.content}</p>
            </button>
          ))}
        </div>
        <div className="answer-box">
          <h3>Votre réponse</h3>
          <div className="choice-row">
            {tones.map((item) => (
              <button
                key={item}
                aria-pressed={tone === item}
                onClick={() => {
                  reset();
                  setTone(item);
                }}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="reply-output" aria-busy={busy}>
            <p>
              {text ||
                (busy
                  ? "Rédaction en cours…"
                  : "Votre brouillon apparaîtra ici.")}
            </p>
          </div>
          {sample && (
            <small>Exemple de secours · Génération IA indisponible</small>
          )}
          <button className="rp-primary" disabled={busy} onClick={generate}>
            <Sparkles size={15} />
            {busy ? "Rédaction…" : "Générer une réponse"}
          </button>
        </div>
      </div>
    </section>
  );
}
