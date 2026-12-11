"use client";

import { type FormEvent, useId, useRef, useState } from "react";
import { CheckCircle2, LoaderCircle, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { detectReviewSourceUrl, reviewSourceLabels } from "@/lib/sources/review-source-url";
import type { DashboardSource, ManualSourceDialogProps } from "@/types/dashboard";
import type { ReviewSourcePlatform } from "@/types/source-ingestion";

const sourceLinks: Record<ManualSourceDialogProps["platform"], {
  name: string;
  reviewPlatform: ReviewSourcePlatform;
  examples: readonly string[];
}> = {
  google: {
    name: "Google Maps",
    reviewPlatform: "google_maps",
    examples: ["https://www.google.com/maps/place/…", "https://maps.app.goo.gl/…"],
  },
  tripadvisor: {
    name: "TripAdvisor",
    reviewPlatform: "tripadvisor",
    examples: ["https://www.tripadvisor.fr/Hotel_Review-g…-d…-Reviews-….html"],
  },
  appstore: {
    name: "App Store",
    reviewPlatform: "app_store",
    examples: ["https://apps.apple.com/fr/app/…/id123456"],
  },
  google_play: {
    name: "Google Play",
    reviewPlatform: "google_play",
    examples: ["https://play.google.com/store/apps/details?id=com.exemple.app"],
  },
  trustpilot: {
    name: reviewSourceLabels.trustpilot,
    reviewPlatform: "trustpilot",
    examples: ["https://fr.trustpilot.com/review/votre-site.fr"],
  },
};

export function ManualSourceDialog({ projectId, platform, onAdded }: ManualSourceDialogProps) {
  const { name, reviewPlatform, examples } = sourceLinks[platform];
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const addedSource = useRef<DashboardSource | null>(null);
  const inFlight = useRef(false);
  const [open, setOpen] = useState(false);
  const [targetUrl, setTargetUrl] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const detected = detectReviewSourceUrl(targetUrl);
  const matchesPlatform = detected?.platform === reviewPlatform;
  const invalid = !!targetUrl.trim() && !matchesPlatform;

  async function connectSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;

    const url = targetUrl.trim();
    if (!matchesPlatform) {
      inputRef.current?.focus();
      return;
    }

    inFlight.current = true;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/sources/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          target_url: url,
          platform: detected.platform,
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | { source?: DashboardSource; error?: { message?: string } }
        | null;
      if (!response.ok || !result?.source) {
        setError(result?.error?.message ?? "Impossible d’ajouter la source. Réessayez.");
        return;
      }

      addedSource.current = result.source;
      setOpen(false);
    } catch {
      setError("Impossible d’ajouter la source. Vérifiez votre connexion, puis réessayez.");
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen, details) => {
        if (inFlight.current) {
          details.cancel();
          return;
        }
        if (nextOpen) {
          setTargetUrl("");
          setError("");
        }
        setOpen(nextOpen);
      }}
      onOpenChangeComplete={(nextOpen) => {
        if (nextOpen || !addedSource.current) return;
        const source = addedSource.current;
        addedSource.current = null;
        onAdded(source);
      }}
    >
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Disponible · Ajouter un lien ${name}`}
            className="h-8 rounded-full bg-primary/10 px-2.5 text-xs text-primary hover:bg-primary/20 hover:text-primary @md:h-6"
          >
            <Plus aria-hidden="true" />
            Disponible
          </Button>
        }
      />
      <DialogContent initialFocus={inputRef}>
        <DialogHeader>
          <DialogTitle>Connecter {name}</DialogTitle>
          <DialogDescription>Collez le lien public de votre établissement ou de votre application.</DialogDescription>
        </DialogHeader>

        <form data-slot="manual-source-form" className="grid gap-4" onSubmit={connectSource}>
          <div className="grid gap-2">
            <label htmlFor={inputId} className="text-sm font-medium">Lien de la page d’avis</label>
            <Input
              ref={inputRef}
              id={inputId}
              type="url"
              required
              maxLength={2000}
              autoComplete="url"
              value={targetUrl}
              onChange={(event) => {
                setTargetUrl(event.target.value);
                setError("");
              }}
              placeholder={examples[0]}
              disabled={saving}
              aria-invalid={invalid || undefined}
              aria-describedby={error ? `${inputId}-detection ${inputId}-error` : `${inputId}-detection`}
              className="h-11"
            />
            <p id={`${inputId}-detection`} role="status" className={invalid ? "text-sm text-destructive" : "flex items-center gap-2 text-sm text-muted-foreground"}>
              {invalid && `Utilisez un lien HTTPS vers ${name}.`}
              {matchesPlatform && <><CheckCircle2 aria-hidden="true" className="size-4 text-success" />{reviewSourceLabels[detected.platform]} détecté.</>}
            </p>
            {error && <p id={`${inputId}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <ul data-slot="source-url-examples" aria-label="Exemples de liens" className="grid gap-1 text-xs text-muted-foreground">
            {examples.map((example) => <li key={example} className="break-all">{example}</li>)}
          </ul>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="h-11 rounded-full px-4" disabled={saving} onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" className="h-11 rounded-full px-4" disabled={saving || !matchesPlatform}>
              {saving && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
              {saving ? "Connexion…" : "Connecter la source"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
