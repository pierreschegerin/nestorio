"use client";

import { Star } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useLayoutEffect, useRef, type Ref } from "react";

import "./review-poster.css";

const segmenter = new Intl.Segmenter("fr", { granularity: "grapheme" });

function nameLines(name: string) {
  const letters = Array.from(segmenter.segment(name.trim().replace(/\s+/gu, " ")), ({ segment }) => segment);
  const lineLength = Math.max(24, Math.ceil(letters.length / 3) + 1);
  const lines: string[] = [];

  while (letters.length > lineLength) {
    let end = letters.slice(0, lineLength + 1).lastIndexOf(" ");
    if (end < lineLength / 2) end = lineLength;
    lines.push(letters.splice(0, end).join(""));
    if (letters[0] === " ") letters.shift();
  }
  lines.push(letters.join(""));
  return lines;
}

export function ReviewPoster({
  restaurantName,
  reviewUrl,
  posterRef,
  isPreview,
}: {
  restaurantName: string;
  reviewUrl: string;
  posterRef: Ref<SVGSVGElement>;
  isPreview: boolean;
}) {
  const name = useRef<SVGGElement>(null);
  const lines = nameLines(restaurantName);
  const lineHeight = Math.min(24, 64 / Math.max(1, lines.length - 1));
  const fontSize = lines.length > 1 ? lineHeight - 2 : 30;

  useLayoutEffect(() => {
    const group = name.current;
    if (!group) return;
    group.style.fontSize = `${fontSize}px`;
    const longest = Math.max(...Array.from(group.querySelectorAll("text"), (line) => line.getComputedTextLength()));
    if (longest > 328) group.style.fontSize = `${fontSize * 328 / longest}px`;
  }, [restaurantName, fontSize]);

  return (
    <svg
      ref={posterRef}
      xmlns="http://www.w3.org/2000/svg"
      className="review-collect-poster"
      viewBox="0 0 420 592"
      width={420}
      height={592}
      role="img"
      aria-label={`Affiche de collecte d’avis pour ${restaurantName}`}
      color="var(--palette-charcoal, #18181B)"
    >
      <rect width="420" height="592" fill="var(--palette-paper, #FAF8F5)" />
      <rect x="14" y="14" width="392" height="564" rx="19" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="2" />
      <path d="M167 45h28m30 0h28" stroke="currentColor" strokeWidth="2" />
      <path d="m210 40 5 5-5 5-5-5Z" fill="var(--palette-sun, #FFD23F)" stroke="currentColor" />

      <g ref={name} fill="currentColor" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontSize={fontSize} fontWeight="700">
        {lines.map((line, index) => (
          <text key={index} x="210" y={102 + (index - (lines.length - 1) / 2) * lineHeight}>{line}</text>
        ))}
      </g>

      <g aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <Star key={index} x={133 + index * 32} y={147} size={26} fill="var(--palette-sun, #FFD23F)" stroke="currentColor" />
        ))}
      </g>

      <text x="210" y="220" textAnchor="middle" fill="currentColor" fontFamily="Georgia, serif" fontSize="34" fontWeight="700">
        Votre avis compte !
      </text>
      <text x="210" y="253" textAnchor="middle" fill="currentColor" fontFamily="Arial, Helvetica, sans-serif" fontSize="17">
        Scannez pour nous noter en 15 secondes
      </text>

      <rect x="92" y="287" width="236" height="236" rx="15" fill="var(--palette-paper, #FAF8F5)" stroke="currentColor" strokeOpacity=".3" />
      <QRCodeSVG value={reviewUrl} x="102" y="297" size={216} marginSize={4} level="M" bgColor="var(--palette-paper, #FAF8F5)" fgColor="currentColor" aria-hidden="true" />

      <text x="210" y="551" textAnchor="middle" fill="currentColor" fontFamily="Arial, Helvetica, sans-serif" fontSize="15" fontWeight="700">
        {isPreview ? "Aperçu de démonstration" : "Avis Google"}
      </text>
    </svg>
  );
}
