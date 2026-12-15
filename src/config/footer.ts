import { auditHref } from "@/config/site";
import type { FooterSection } from "@/types/footer";

export const footerConfig = {
  name: "Nestorio",
  baseline:
    "Répondez à vos avis Google et collectez-en plus grâce à votre QR Code en salle. La validation en un clic sur WhatsApp est à venir.",
  email: "contact@reviewpulse.fr",
  copyrightYear: 2026,
  status: "À votre écoute",
  language: {
    code: "FR",
    label: "Français — seule langue disponible",
    href: "/",
  },
  // Renseigner uniquement les profils officiels vérifiés.
  socials: [
    { label: "LinkedIn", href: null as string | null },
    { label: "X / Twitter", href: null as string | null },
  ],
  // Ne pas activer ces affirmations avant vérification de toute la chaîne de traitement.
  trust: { euHostingVerified: false, gdprReviewed: false },
  cookiePreferences: {
    cookieName: "reviewpulse_cookie_preferences",
    maxAgeDays: 180,
  },
  sections: [
    {
      title: "Produit",
      links: [
        { label: "Fonctionnement", href: "/#fonctionnalites" },
        { label: "Simulateur", href: "/#demo" },
        { label: "Tarif", href: "/#tarifs" },
        { label: "Audit gratuit", href: auditHref },
        { label: "Nouveautés / Changelog", href: "/changelog" },
      ],
    },
    {
      title: "Ressources & aide",
      links: [
        { label: "FAQ", href: "/#faq" },
        { label: "Blog", href: "/blog" },
        { label: "Guide de démarrage", href: "/guide-demarrage" },
        { label: "Support & centre d’aide", href: "/aide" },
        {
          label: "Sécurité & protection des données",
          href: "/confidentialite#securite",
        },
      ],
    },
    {
      title: "Légal & conformité",
      links: [
        { label: "Mentions légales", href: "/mentions-legales" },
        { label: "CGU / CGV", href: "/cgu-cgv" },
        { label: "Confidentialité — RGPD", href: "/confidentialite" },
        { label: "Traitement des données — DPA", href: "/dpa" },
      ],
    },
  ] satisfies FooterSection[],
};

// Champs à compléter avant publication des documents contractuels.
export const legalIdentity = {
  publisher:
    "[À compléter : dénomination sociale ou nom et prénom de l’entrepreneur]",
  legalForm: "[À compléter : forme juridique et capital social, ou mention EI]",
  address: "[À compléter : adresse du siège social]",
  registration: "[À compléter : SIREN, RCS et ville / RNE selon le statut]",
  vat: "[À compléter : numéro de TVA intracommunautaire, si applicable]",
  phone: "[À compléter : téléphone de contact]",
  publicationDirector: "[À compléter : nom du directeur de la publication]",
  host: "[À compléter : raison sociale de l’hébergeur]",
  hostAddress: "[À compléter : adresse et téléphone de l’hébergeur]",
  dataLocation:
    "[À confirmer : pays d’hébergement, sauvegardes et accès des prestataires]",
  updatedAt: "11 décembre 2026",
};
