export const CATEGORY_LABELS = {
  product_quality: "Qualité du produit",
  product_range: "Choix de produits",
  product_conformity: "Conformité du produit",
  product_durability: "Durabilité du produit",
  price_value: "Rapport qualité-prix",
  billing_errors: "Erreurs de facturation",
  refund_cancellation: "Remboursement et annulation",
  promotions: "Promotions",
  staff_attitude: "Attitude du personnel",
  responsiveness: "Réactivité du service client",
  problem_resolution: "Résolution des problèmes",
  communication: "Communication",
  delivery_delay: "Délais de livraison",
  delivery_condition: "État de la livraison",
  tracking: "Suivi de commande",
  click_collect_pickup: "Retrait et click & collect",
  website_app_ux: "Expérience du site et de l’application",
  ordering_payment: "Commande et paiement",
  store_ambiance_cleanliness: "Ambiance et propreté du magasin",
  wait_time_queue: "Temps d’attente",
  reliability_bugs: "Fiabilité et bugs",
  security_privacy: "Sécurité et confidentialité",
  transparency_honesty: "Transparence et honnêteté",
  brand_image: "Image de marque",
  loyalty_recommendation: "Fidélité et recommandation",
  other_uncategorized: "Autre sujet",
} as const;

export type CanonicalCategoryId = keyof typeof CATEGORY_LABELS;

export function getCategoryLabel(categoryId: string): string {
  return CATEGORY_LABELS[categoryId as CanonicalCategoryId] ?? categoryId;
}
