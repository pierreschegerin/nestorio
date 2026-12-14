"use client";

import { type FormEvent, useState } from "react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Brand } from "@/components/brand";
import { useRouter } from "next/navigation";
import { ArrowRight, Bookmark, LoaderCircle, LockKeyhole, Mail } from "lucide-react";

import { withAuditPlaceId } from "@/lib/audit/paths";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "login" | "signup";

interface AuthPageProps {
  initialMode: AuthMode;
  placeId?: string;
  establishmentName?: string;
  confirmationRetry?: boolean;
}

export function AuthPage({ initialMode: mode, placeId, establishmentName, confirmationRetry }: AuthPageProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState(establishmentName ?? "");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const login = withAuditPlaceId("/login", placeId);
  const signup = withAuditPlaceId("/signup", placeId);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const { data, error } =
        mode === "login"
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({
            email,
            password,
            options: {
              data: { company_name: companyName, audit_place_id: placeId },
              emailRedirectTo: placeId
                ? new URL(withAuditPlaceId("/auth/confirm", placeId), window.location.origin).href
                : undefined,
            },
          });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      if (data.session) {
        if (placeId) {
          window.location.replace(withAuditPlaceId("/dashboard", placeId));
        } else {
          router.replace("/dashboard");
          router.refresh();
        }
      } else {
        setSuccessMessage(
          placeId
            ? "Vérifiez votre boîte mail pour confirmer votre adresse et retrouver votre audit dans votre tableau de bord."
            : "Votre compte a été créé. Vérifiez votre boîte mail pour confirmer votre adresse.",
        );
      }
    } catch (error) {
      const isNetworkError = error instanceof TypeError && /fetch/i.test(error.message);
      setErrorMessage(
        isNetworkError
          ? "Impossible de joindre le service de connexion. Vérifiez l’URL du projet Supabase et votre connexion, puis réessayez."
          : "Une erreur est survenue. Veuillez réessayer.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center brand-paper overflow-hidden px-4 py-12 text-foreground">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <section className="relative grid w-full max-w-5xl overflow-hidden rounded-2xl border border-border bg-card md:min-h-[620px] md:grid-cols-[1fr_0.94fr]">
        <div className="relative hidden flex-col justify-between brand-night-panel overflow-hidden p-10 md:flex lg:p-12">
          <Link href="/" className="relative flex w-fit items-center gap-3" aria-label="Nestorio, accueil"><Brand /></Link>

          <div className="relative max-w-md py-12">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-on-ink/15 bg-on-ink/5 px-3 py-1.5 text-xs font-medium text-on-ink-muted">
              <span className="size-1.5 rounded-full bg-sun" />
              Votre réputation, en un seul endroit
            </div>
            <h1 className="text-on-ink text-4xl leading-tight font-semibold tracking-[-0.04em] lg:text-5xl">
              Les avis clients deviennent votre meilleur atout.
            </h1>
            <p className="mt-5 max-w-sm text-base leading-7 text-on-ink-muted">
              Suivez vos retours, comprenez vos clients et faites grandir votre activité avec confiance.
            </p>

            <div className="mt-10 rounded-xl border border-on-ink/15 bg-on-ink/5 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-on-ink-muted">Exemple · Note moyenne</p>
                  <p className="mt-1 text-2xl font-semibold">4,9 <span className="text-sun">★</span></p>
                </div>
              </div>
              <div className="mt-5 flex h-12 items-end gap-1.5" aria-hidden="true">
                {[35, 48, 42, 67, 54, 78, 61, 88, 72, 96, 80, 100, 87, 112, 95, 120].map(
                  (height, index) => (
                    <span
                      key={`${height}-${index}`}
                      className="flex-1 rounded-t-sm bg-[image:var(--pulse-gradient)]"
                      style={{ height: `${height / 2}px` }}
                    />
                  ),
                )}
              </div>
            </div>
          </div>

          <p className="relative text-xs text-on-ink-muted">© Nestorio. Tous droits réservés.</p>
        </div>

        <div className="flex items-center justify-center p-6 sm:p-10 lg:p-14">
          <div className="w-full max-w-sm">
            <Link href="/" className="mb-10 flex w-fit items-center gap-2.5 md:hidden"><Brand /></Link>

            <div>
              <p className="text-sm font-medium text-brand">Bienvenue sur Nestorio</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
                {mode === "login" ? "Ravi de vous revoir." : "Créez votre compte."}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {mode === "login"
                  ? "Connectez-vous pour retrouver votre espace de travail."
                  : "Quelques secondes suffisent pour commencer."}
              </p>
            </div>

            {placeId && (
              <p className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-muted p-3 text-sm text-foreground">
                <Bookmark aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{establishmentName ? <>Sauvegardez l’audit de <strong className="wrap-anywhere">{establishmentName}</strong> dans votre tableau de bord.</> : "Retrouvez cet audit dans votre tableau de bord après votre connexion."}</span>
              </p>
            )}
            {confirmationRetry && placeId && (
              <p className="mt-4 text-sm text-muted-foreground">Connectez-vous avec votre mot de passe pour reprendre la sauvegarde de votre audit.</p>
            )}

            <div className="mt-8 grid grid-cols-2 rounded-xl bg-muted p-1" role="tablist" aria-label="Authentification">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                onClick={() => router.push(login)}
                className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  mode === "login" ? "bg-accent text-accent-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Connexion
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => router.push(signup)}
                className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  mode === "signup" ? "bg-accent text-accent-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Inscription
              </button>
            </div>

            <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
              {mode === "signup" && <div><label htmlFor="company-name" className="mb-2 block text-sm font-medium text-foreground">Nom de l’entreprise</label><input id="company-name" required value={companyName} onChange={(event) => setCompanyName(event.target.value)} placeholder="Votre entreprise" className="h-12 w-full rounded-xl border border-input bg-card px-4 text-sm outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-4 focus:ring-ring/15" /></div>}
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-medium text-foreground">
                  Adresse e-mail
                </label>
                <div className="relative">
                  <Mail aria-hidden="true" className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="vous@entreprise.fr"
                    className="h-12 w-full rounded-xl border border-input bg-card pl-10 pr-4 text-sm outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-4 focus:ring-ring/15"
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="password" className="block text-sm font-medium text-foreground">
                    Mot de passe
                  </label>
                  {mode === "login" && (
                    <span className="text-xs text-muted-foreground">8 caractères minimum</span>
                  )}
                </div>
                <div className="relative">
                  <LockKeyhole aria-hidden="true" className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    minLength={8}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="••••••••••"
                    className="h-12 w-full rounded-xl border border-input bg-card pl-10 pr-4 text-sm outline-none transition placeholder:text-muted-foreground focus:border-ring focus:ring-4 focus:ring-ring/15"
                  />
                </div>
              </div>

              {errorMessage && (
                <p role="alert" className="rounded-lg border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
                  {errorMessage}
                </p>
              )}
              {successMessage && (
                <p role="status" className="rounded-lg border border-success/25 bg-success/10 px-3.5 py-3 text-sm text-success">
                  {successMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                  <>
                    {mode === "login" ? "Se connecter" : "Créer mon compte"}
                    <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-7 text-center text-xs leading-5 text-muted-foreground">
              <Link href="/#faq" className="underline underline-offset-4">Comment Nestorio utilise les avis clients</Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
