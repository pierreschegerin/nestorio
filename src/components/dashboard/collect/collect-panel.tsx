"use client";

import { Check, Clipboard, Download, Printer, ScanLine } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { CollectPanelProps } from "@/types/collect";

import { ReviewPoster } from "./review-poster";

async function posterPng(poster: SVGSVGElement) {
  const svg = new XMLSerializer().serializeToString(poster);
  const source = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image();
    image.src = source;
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = poster.viewBox.baseVal.width * 3;
    canvas.height = poster.viewBox.baseVal.height * 3;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Export graphique indisponible.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Export graphique indisponible."));
      }, "image/png");
    });
  } finally {
    URL.revokeObjectURL(source);
  }
}

export function CollectPanel({ restaurantName, reviewUrl, hasPlaceId, missingPlaceHint }: CollectPanelProps) {
  const poster = useRef<SVGSVGElement>(null);
  const [copyStatus, setCopyStatus] = useState<"copied" | "error" | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  async function copyReviewLink() {
    try {
      await navigator.clipboard.writeText(reviewUrl);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }

  async function downloadPoster() {
    if (!poster.current) return;
    setExporting(true);
    setExportError(false);
    try {
      const file = await posterPng(poster.current);
      const fileUrl = URL.createObjectURL(file);
      const name = restaurantName.normalize("NFD").replace(/\p{Diacritic}/gu, "")
        .toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 70).replace(/^-|-$/g, "");
      const link = document.createElement("a");
      link.href = fileUrl;
      link.download = name ? `affiche-avis-google-${name}.png` : "affiche-avis-google.png";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 30_000);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="grid min-w-0 content-start items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      {hasPlaceId && (
        <div className="grid justify-items-center rounded-xl border border-border bg-card p-3 lg:hidden">
          <QRCodeSVG
            aria-label={`QR Code d’avis Google pour ${restaurantName}`}
            value={reviewUrl}
            size={192}
            level="M"
            marginSize={4}
            bgColor="var(--palette-paper)"
            fgColor="var(--palette-charcoal)"
            className="block h-auto w-full max-w-48 rounded-lg"
          />
        </div>
      )}
      <section aria-labelledby="collect-poster-title" className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-card p-4 sm:p-5 lg:row-span-2">
        <div>
          <h2 id="collect-poster-title" className="text-base">Chevalet ou autocollant</h2>
          {hasPlaceId ? (
            <p className="mt-1 text-sm text-muted-foreground">Aperçu de l’affiche au format A6.</p>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">QR Code de démonstration. {missingPlaceHint}</p>
          )}
        </div>
        <div className="grid justify-items-center rounded-lg border border-border bg-muted/50 p-3 sm:p-5">
          <ReviewPoster restaurantName={restaurantName} reviewUrl={reviewUrl} posterRef={poster} isPreview={!hasPlaceId} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button
            type="button"
            className="min-h-12 whitespace-normal"
            disabled={!hasPlaceId}
            onClick={() => window.print()}
          >
            <Printer aria-hidden="true" />
            Imprimer / Enregistrer en PDF
          </Button>
          <Button
            type="button"
            className="min-h-12"
            variant="outline"
            disabled={!hasPlaceId || exporting}
            onClick={downloadPoster}
          >
            <Download aria-hidden="true" />
            {exporting ? "Préparation du PNG…" : "Télécharger le PNG"}
          </Button>
        </div>
        {exportError && <p role="alert" className="text-sm text-destructive">Le téléchargement a échoué. Réessayez ou utilisez l’impression.</p>}
      </section>

      <section aria-labelledby="collect-link-title" className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:p-5">
        <h2 id="collect-link-title" className="text-base">Lien direct d’avis Google</h2>
        <div className="min-w-0 rounded-lg border border-border bg-background px-3 py-2.5 text-sm wrap-anywhere">
          {hasPlaceId ? (
            <a href={reviewUrl} target="_blank" rel="noopener noreferrer" className="text-brand underline-offset-4 hover:underline">
              {reviewUrl}
            </a>
          ) : (
            <code className="text-muted-foreground">{reviewUrl}</code>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button type="button" className="min-h-11" variant="outline" disabled={!hasPlaceId} onClick={copyReviewLink}>
            {copyStatus === "copied" ? <Check aria-hidden="true" /> : <Clipboard aria-hidden="true" />}
            Copier le lien
          </Button>
          <div role="status" className="text-sm text-muted-foreground">
            {copyStatus === "copied" && <span className="text-success">Lien copié.</span>}
            {copyStatus === "error" && "Sélectionnez le lien pour le copier manuellement."}
          </div>
        </div>
      </section>

      <section aria-labelledby="collect-scans-title" className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 sm:p-5">
        <ScanLine aria-hidden="true" className="size-5 shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <h2 id="collect-scans-title" className="text-sm">Scans du QR code ce mois-ci</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Compteur non connecté</p>
        </div>
        <p className="text-2xl font-semibold tabular-nums">0</p>
      </section>
    </div>
  );
}
