"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { footerConfig } from "@/config/footer";

export function CookiePreferences() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function save() {
    try {
      const { cookieName, maxAgeDays } = footerConfig.cookiePreferences;
      const value = "v1-necessary-only";
      document.cookie = `${cookieName}=${value}; Max-Age=${maxAgeDays * 86400}; Path=/; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
      if (!document.cookie.split("; ").includes(`${cookieName}=${value}`)) {
        throw new Error("Cookie preferences could not be saved");
      }
      setError("");
      setMessage(
        "Préférences enregistrées : seuls les stockages nécessaires sont utilisés.",
      );
      setOpen(false);
    } catch {
      setError(
        "Votre navigateur bloque l’enregistrement. Aucun traceur facultatif n’est activé. Vous pouvez fermer cette fenêtre et réessayer ultérieurement.",
      );
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        setError("");
      }}
    >
      <DialogTrigger className="inline-flex min-h-11 items-center rounded-sm py-2 text-left text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
        Gestion des cookies
      </DialogTrigger>
      <span role="status" className="sr-only">
        {message}
      </span>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
        data-lenis-prevent
      >
        <div className="flex flex-col gap-6">
          <div className="pr-6">
            <DialogTitle>Vos préférences cookies</DialogTitle>
            <DialogDescription>
              Gardez la maîtrise des informations stockées sur votre appareil.
            </DialogDescription>
          </div>
          <div className="flex flex-col gap-4 text-sm leading-6">
            <section
              className="flex flex-col gap-2 rounded-lg border border-border p-4"
              aria-labelledby="necessary-cookies"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id="necessary-cookies" className="text-sm">
                  Stockages nécessaires
                </h3>
                <span className="text-xs text-muted-foreground">
                  Toujours actifs
                </span>
              </div>
              <p className="text-muted-foreground">
                Ils permettent l’authentification, la sécurité, le choix du
                thème et la mémorisation de ces préférences. Ils ne servent pas
                à la publicité.
              </p>
            </section>
            <section
              aria-labelledby="optional-cookies"
              className="flex flex-col gap-2"
            >
              <h3 id="optional-cookies" className="text-sm">
                Mesure d’audience & publicité
              </h3>
              <p className="text-muted-foreground">
                Aucun traceur facultatif n’est actuellement utilisé. Il n’y a
                donc aucune autorisation facultative à donner ou à retirer.
              </p>
            </section>
            <p className="text-muted-foreground">
              Votre confirmation est conservée sur ce navigateur pendant{" "}
              {footerConfig.cookiePreferences.maxAgeDays} jours. Vous pouvez
              rouvrir cette fenêtre depuis le pied de page.
            </p>
            <Link
              href="/confidentialite#cookies"
              className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
            >
              Lire la politique de confidentialité
            </Link>
          </div>
          {error && (
            <p role="alert" className="text-sm leading-6 text-destructive">
              {error}
            </p>
          )}
          <Button type="button" className="min-h-11 w-full" onClick={save}>
            Enregistrer mes préférences
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
