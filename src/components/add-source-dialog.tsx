"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type SourcePlatform = "trustpilot" | "google" | "pagesjaunes" | "avis_verifies";

interface AddSourceDialogProps {
  projectId: string;
}

interface ApiErrorResponse {
  error?: string | { message?: string };
  message?: string;
}

interface IngestionEvent {
  type: "progress" | "complete" | "error";
  phase?: "scraping" | "analysis";
  completed?: number;
  total?: number;
  message?: string;
  imported?: number;
  analyzed?: number;
}

const SUCCESS_MESSAGE_KEY = "reviewpulse:source-import-success";

export function AddSourceDialog({ projectId }: AddSourceDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [targetUrl, setTargetUrl] = useState("");
  const [platform, setPlatform] = useState<SourcePlatform>("trustpilot");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progressMessage, setProgressMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const ingestionResponse = await fetch("/api/sources/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({
          project_id: projectId,
          sources: [{
            connector_id: platform === "google" ? "google_maps" : platform,
            name: platform === "google" ? "Google Business" : platform === "trustpilot" ? "Trustpilot" : platform === "pagesjaunes" ? "Pages Jaunes" : "Avis Vérifiés",
            target_url: targetUrl,
            query: targetUrl,
          }],
        }),
      });
      if (!ingestionResponse.ok || !ingestionResponse.body) {
        const body = (await ingestionResponse.json().catch(() => null)) as ApiErrorResponse | null;
        const message = typeof body?.error === "string" ? body.error : body?.error?.message;
        throw new Error(message ?? "Impossible de lancer l’analyse automatique.");
      }

      const reader = ingestionResponse.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let imported: number | null = null;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const messages = buffer.split("\n\n");
        buffer = messages.pop() ?? "";
        for (const message of messages) {
          const line = message.split("\n").find((entry) => entry.startsWith("data: "));
          if (!line) continue;
          const event = JSON.parse(line.slice(6)) as IngestionEvent;
          if (event.type === "progress") {
            setProgressMessage(event.message ?? "Import en cours...");
          } else if (event.type === "error") {
            throw new Error(event.message ?? "L’analyse automatique a échoué.");
          } else if (event.type === "complete") {
            imported = event.analyzed ?? event.imported ?? 0;
          }
        }
      }
      if (imported === null) throw new Error("La connexion s’est terminée avant la fin de l’analyse.");

      setOpen(false);
      setTargetUrl("");
      window.sessionStorage.setItem(SUCCESS_MESSAGE_KEY, `${imported} avis importés et analysés !`);
      router.push(`/dashboard?projectId=${encodeURIComponent(projectId)}&sourceImport=success`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Une erreur réseau est survenue. Veuillez réessayer.");
    } finally {
      setIsSubmitting(false);
      setProgressMessage(null);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) setErrorMessage(null);
      }}
    >
      <DialogTrigger
        render={<Button type="button"><Plus aria-hidden="true" /> Ajouter une source</Button>}
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ajouter une source d’avis</DialogTitle>
          <DialogDescription>
            Indiquez la plateforme et l’URL de la page à suivre.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="source-platform" className="block text-sm font-medium text-foreground">
              Plateforme
            </label>
            <select
              id="source-platform"
              name="platform"
              value={platform}
              onChange={(event) => setPlatform(event.target.value as SourcePlatform)}
              className="h-11 w-full rounded-lg border border-border bg-card px-3 text-sm outline-none focus:border-ring focus:ring-4 focus:ring-ring/15"
            >
              <option value="trustpilot">Trustpilot</option>
              <option value="google">Google Business</option>
              <option value="pagesjaunes">Pages Jaunes</option>
              <option value="avis_verifies">Avis Vérifiés</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="target-url" className="block text-sm font-medium text-foreground">
              URL de la page d’avis
            </label>
            <input
              id="target-url"
              name="target_url"
              type="url"
              required
              value={targetUrl}
              onChange={(event) => setTargetUrl(event.target.value)}
              placeholder={platform === "google" ? "https://www.google.com/maps/place/..." : platform === "trustpilot" ? "https://fr.trustpilot.com/review/..." : platform === "pagesjaunes" ? "https://www.pagesjaunes.fr/pros/..." : "https://www.avis-verifies.com/avis-clients/..."}
              className="h-11 w-full rounded-lg border border-border bg-card px-3 text-sm outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-4 focus:ring-ring/15"
            />
            <p className="text-xs text-muted-foreground">
              Collez l’URL publique de votre page d’avis sur la plateforme choisie.
            </p>
          </div>

          {errorMessage && (
            <p role="alert" className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
              {errorMessage}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
              Annuler
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
              {isSubmitting ? "Analyse en cours…" : "Lancer l’analyse automatique"}
            </Button>
          </div>
          {isSubmitting && progressMessage && (
            <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-primary">
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />{progressMessage}
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
