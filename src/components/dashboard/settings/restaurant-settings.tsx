"use client";

import { isSupportedCountry, parsePhoneNumberFromString } from "libphonenumber-js/min";
import { Check, LoaderCircle, MessageCircle, Sparkles } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { assistantToneLabels, normalizeWhatsAppPhone } from "@/lib/restaurant-preferences";
import { assistantTones, type RestaurantPreferences, type RestaurantSettingsProps } from "@/types/settings";

import { WhatsAppPreview } from "./whatsapp-preview";

const sectionClass = "min-w-0 space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5";
const choiceClass = "block rounded-lg border border-border px-3 py-2.5 text-sm font-medium hover:bg-muted/50 peer-checked:border-brand peer-checked:bg-accent peer-checked:text-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-ring";

function SettingSwitch({ label, checked, onChange, description }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{description}</span>}
      </span>
      <input type="checkbox" role="switch" aria-label={label} className="peer sr-only" checked={checked}
        onChange={(event) => onChange(event.target.checked)} />
      <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-muted-foreground after:absolute after:start-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-background after:transition-transform peer-checked:bg-primary peer-checked:after:translate-x-5 peer-checked:after:bg-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring" />
    </label>
  );
}

export function RestaurantSettings({ projectId, initialPreferences, googleUrl, countries }: RestaurantSettingsProps) {
  const [preferences, setPreferences] = useState(initialPreferences);
  const [phone, setPhone] = useState(() => initialPreferences.whatsapp_phone
    ? parsePhoneNumberFromString(initialPreferences.whatsapp_phone)?.formatNational() ?? initialPreferences.whatsapp_phone
    : "");
  const phoneInput = useRef<HTMLInputElement>(null);
  const [phoneChecked, setPhoneChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const normalizedPhone = normalizeWhatsAppPhone(phone, preferences.whatsapp_country);
  const invalidPhone = !normalizedPhone && (preferences.whatsapp_enabled || phone.trim().length > 0);
  const phoneError = phoneChecked && invalidPhone;

  function update<K extends keyof RestaurantPreferences>(field: K, value: RestaurantPreferences[K]) {
    setPreferences((current) => ({ ...current, [field]: value }));
    setSaved(false);
    setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPhoneChecked(true);
    if (invalidPhone) {
      phoneInput.current?.focus();
      return;
    }

    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const response = await fetch("/api/settings/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...preferences, whatsapp_phone: normalizedPhone, project_id: projectId }),
      });
      const result = await response.json() as { success?: boolean; error?: { message?: string } };
      if (!response.ok || !result.success) throw new Error(result.error?.message ?? "Impossible d’enregistrer les réglages.");
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible d’enregistrer les réglages.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="min-w-0 space-y-4">
      <fieldset disabled={saving} className="min-w-0 space-y-4">
        <div className="grid items-start gap-4 md:grid-cols-2">
          <section aria-labelledby="whatsapp-settings-title" className={sectionClass}>
            <div className="flex items-start gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-success/10 text-success">
                <MessageCircle aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 id="whatsapp-settings-title" className="text-base">Alertes WhatsApp</h2>
                <p className="text-xs text-muted-foreground">Zéro-Connexion</p>
              </div>
            </div>

            <SettingSwitch label="Activer les notifications WhatsApp" checked={preferences.whatsapp_enabled}
              onChange={(value) => update("whatsapp_enabled", value)} />

            <div className="space-y-2">
              <label htmlFor="whatsapp-phone" className="block text-sm font-medium">Numéro WhatsApp</label>
              <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] md:grid-cols-[6.25rem_minmax(0,1fr)]">
                <select
                  aria-label="Indicatif téléphonique"
                  value={preferences.whatsapp_country}
                  onChange={(event) => {
                    const country = event.target.value;
                    if (isSupportedCountry(country)) update("whatsapp_country", country);
                  }}
                  className="h-11 min-w-0 w-full truncate rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring md:text-xs"
                >
                  {countries.map(({ code, name, dial }) => <option key={code} value={code}>{dial} {name}</option>)}
                </select>
                <Input
                  ref={phoneInput}
                  id="whatsapp-phone"
                  type="tel"
                  autoComplete="tel-national"
                  placeholder={preferences.whatsapp_country === "FR" ? "06 12 34 56 78" : "Votre numéro"}
                  value={phone}
                  maxLength={40}
                  aria-required={preferences.whatsapp_enabled}
                  aria-invalid={phoneError}
                  aria-describedby={phoneError ? "whatsapp-phone-error" : undefined}
                  onBlur={() => setPhoneChecked(true)}
                  onChange={(event) => {
                    setPhone(event.target.value);
                    setSaved(false);
                    setError("");
                  }}
                  className="h-11 text-base md:px-2"
                />
              </div>
              {phoneError && <p id="whatsapp-phone-error" role="alert" className="text-xs text-destructive">
                Saisissez un numéro WhatsApp valide pour l’indicatif choisi.
              </p>}
            </div>

            <fieldset className="min-w-0 space-y-2">
              <legend className="mb-2 text-sm font-medium">Déclenchement</legend>
              <label className="block cursor-pointer">
                <input type="radio" name="whatsapp-trigger" value="all" className="peer sr-only"
                  checked={preferences.whatsapp_trigger === "all"} onChange={() => update("whatsapp_trigger", "all")} />
                <span className={choiceClass}>
                  Tous les nouveaux avis
                  <span className="block text-xs font-medium text-brand">Recommandé</span>
                </span>
              </label>
              <label className="block cursor-pointer">
                <input type="radio" name="whatsapp-trigger" value="critical" className="peer sr-only"
                  checked={preferences.whatsapp_trigger === "critical"} onChange={() => update("whatsapp_trigger", "critical")} />
                <span className={choiceClass}>Uniquement les avis critiques (1 à 3 étoiles)</span>
              </label>
            </fieldset>

            <div className="border-t border-border pt-3">
              <SettingSwitch label="Mode Copie Express (2 bulles)" checked={preferences.whatsapp_two_bubbles}
                description="Envoie la réponse IA dans un message séparé pour la copier en un appui long sur WhatsApp."
                onChange={(value) => update("whatsapp_two_bubbles", value)} />
            </div>
          </section>

          <WhatsAppPreview preferences={preferences} googleUrl={googleUrl} destination={normalizedPhone} />
        </div>

        <section aria-labelledby="assistant-tone-title" className={sectionClass}>
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-brand">
              <Sparkles aria-hidden="true" className="size-5" />
            </span>
            <h2 id="assistant-tone-title" className="text-base">Ton de l’assistant IA</h2>
          </div>
          <div role="radiogroup" aria-labelledby="assistant-tone-title" className="grid gap-2 sm:grid-cols-3">
            {assistantTones.map((tone) => (
              <label key={tone} className="block cursor-pointer">
                <input type="radio" name="assistant-tone" value={tone} className="peer sr-only"
                  checked={preferences.ai_tone === tone} onChange={() => update("ai_tone", tone)} />
                <span className={`${choiceClass} flex min-h-11 items-center sm:h-full`}>{assistantToneLabels[tone]}</span>
              </label>
            ))}
          </div>
          <div className="space-y-2">
            <label htmlFor="assistant-signature" className="block text-sm font-medium">
              Signature <span className="font-normal text-muted-foreground">(facultatif)</span>
            </label>
            <Input id="assistant-signature" value={preferences.ai_signature} maxLength={120}
              placeholder="L’équipe du Bistrot" className="h-11 text-base"
              onChange={(event) => update("ai_signature", event.target.value)} />
          </div>
        </section>
      </fieldset>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        <p role="status" className="flex items-center gap-1.5 text-sm font-medium text-success">
          {saved && <><Check aria-hidden="true" className="size-4" /> Réglages enregistrés.</>}
        </p>
        <Button type="submit" className="min-h-12" disabled={saving}>
          {saving && <LoaderCircle aria-hidden="true" className="animate-spin" />}
          Enregistrer les réglages
        </Button>
      </div>
    </form>
  );
}
