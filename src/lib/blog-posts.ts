import type { BlogPost } from "@/types/blog";

const googleReviewPolicy = {
  label: "Règles de Google Maps sur l’engagement artificiel",
  href: "https://support.google.com/contributionpolicy/answer/7400114?hl=fr",
};

export const blogPosts: readonly BlogPost[] = [
  {
    slug: "repondre-avis-negatif-google-restaurant",
    title: "Comment répondre à un avis négatif sur Google quand on est restaurateur (avec exemples)",
    seoTitle: "Répondre à un avis Google négatif en restauration | Nestorio",
    description: "Une méthode en quatre étapes et trois réponses types pour gérer un avis Google négatif sur votre restaurant, de l’attente en salle à l’erreur d’addition.",
    publishedAt: "2026-12-12",
    intro: "Une table a attendu son plat, puis un avis une étoile apparaît sur votre fiche Google. Votre réponse sera lue par cette personne et par les futurs clients qui hésitent à réserver. En quelques lignes, vous pouvez montrer que vous avez compris le problème et expliquer ce que l’équipe peut faire concrètement.",
    sections: [
      {
        id: "verifier-le-contexte",
        title: "Vérifiez ce qui s’est passé avant d’écrire",
        blocks: [
          { kind: "paragraph", text: "Repérez les éléments précis de l’avis, comme le créneau du service, le plat ou le motif du reproche. Demandez à la personne qui tenait la salle ce dont elle se souvient et consultez vos bons ou réservations si nécessaire. Même sans retrouver la table, vous pouvez reconnaître la difficulté décrite et demander les détails en privé." },
          { kind: "paragraph", text: "Gardez les noms, numéros de réservation et détails de paiement hors de la réponse publique. Si l’avis vous met en colère, rédigez un brouillon et faites-le relire par quelqu’un de l’équipe avant de publier." },
        ],
      },
      {
        id: "structure-de-reponse",
        title: "Rédigez une réponse courte en quatre étapes",
        blocks: [
          { kind: "list", items: [
            "Remerciez le client d’avoir pris le temps de décrire sa visite.",
            "Reformulez le problème précis. Une attente entre deux plats mérite une réponse différente d’un désaccord sur le prix.",
            "Reconnaissez la gêne et proposez une action que l’équipe peut réellement mener.",
            "Signez au nom de l’établissement. Donnez un canal privé si des détails sont nécessaires.",
          ] },
          { kind: "paragraph", text: "Sur une fiche d’établissement validée, ouvrez la liste des avis et choisissez Répondre sous le commentaire concerné. La réponse approuvée par Google apparaît publiquement sous l’avis. Relisez-la sur mobile pour vérifier qu’elle se comprend dès les premières lignes." },
        ],
      },
      {
        id: "exemples",
        title: "Trois exemples à adapter à votre restaurant",
        blocks: [
          { kind: "paragraph", text: "Attente entre l’entrée et le plat. Une réponse crédible reconnaît l’attente et le manque d’information. Indiquez une action précise que vous pouvez tenir." },
          { kind: "quote", text: "Merci pour votre retour. Nous sommes désolés de l’attente entre l’entrée et le plat samedi soir et du manque d’information à votre table. Nous allons revoir le déroulement du service avec l’équipe et rappeler à quel moment prévenir les tables d’un retard. L’équipe du restaurant." },
          { kind: "paragraph", text: "Plat servi froid. Si la critique concerne la température, reprenez ce détail et demandez le créneau en privé pour en parler avec la cuisine." },
          { kind: "quote", text: "Merci de nous avoir signalé que votre plat est arrivé froid. Nous vous présentons nos excuses. Pour retrouver le service concerné, pouvez-vous nous indiquer la date et l’heure de votre visite par e-mail ? Nous pourrons ainsi vérifier ce qui s’est passé avec l’équipe de cuisine." },
          { kind: "paragraph", text: "Erreur sur l’addition. Proposez un moyen simple de transmettre le ticket par un canal privé afin que l’équipe puisse vérifier les lignes et corriger une éventuelle erreur." },
          { kind: "quote", text: "Merci de nous avoir alertés au sujet de l’addition. Envoyez-nous une photo du ticket via l’adresse de contact de notre fiche, en masquant les informations de paiement. Nous vérifierons la ligne signalée et vous répondrons directement." },
        ],
      },
      {
        id: "signaler-ou-repondre",
        title: "Quand signaler un avis et quoi faire ensuite",
        blocks: [
          { kind: "paragraph", text: "Un mauvais avis qui décrit une visite reste un retour client. Réservez le signalement aux contenus susceptibles d’enfreindre les règles Google, par exemple un avis hors sujet, du spam ou la divulgation de données personnelles. Suivez l’état du signalement depuis l’outil Google de gestion des avis." },
          { kind: "paragraph", text: "Faites ensuite le point avec l’équipe sur le reproche. Si plusieurs messages évoquent l’attente au déjeuner, observez à quel moment les bons s’accumulent et fixez un seuil à partir duquel la salle doit prévenir les clients. Au bout de quelques services, vérifiez si le problème revient dans les nouveaux avis." },
        ],
      },
    ],
    sources: [
      { label: "Gérer les avis client et y répondre", href: "https://support.google.com/business/answer/3474050?hl=fr" },
      { label: "Signaler un avis inapproprié", href: "https://support.google.com/business/answer/4596773?hl=fr" },
    ],
  },
  {
    slug: "review-gating-filtrage-avis-google",
    title: "Filtrage d’avis (Review Gating) : pourquoi Google sanctionne cette pratique et comment faire autrement",
    seoTitle: "Review gating et avis Google : règles et alternatives | Nestorio",
    description: "Reconnaissez le filtrage d’avis Google, comprenez les restrictions possibles sur votre fiche et remplacez les demandes sélectives par un parcours ouvert à tous.",
    publishedAt: "2026-12-12",
    intro: "Un QR Code invite le client à noter son repas. S’il choisit quatre ou cinq étoiles, il voit le lien Google. S’il choisit une note plus basse, il est dirigé vers un formulaire privé. Cette sélection selon la satisfaction s’appelle le review gating, ou filtrage d’avis. Elle peut exposer la fiche d’établissement à des restrictions.",
    sections: [
      {
        id: "reconnaitre-le-filtrage",
        title: "Comment reconnaître le filtrage d’avis",
        blocks: [
          { kind: "paragraph", text: "Le filtrage peut être automatisé par un questionnaire, mais il existe aussi sans logiciel. Il suffit que l’équipe réserve la demande d’avis aux tables qui ont fait un compliment, ou qu’un outil d’e-mailing envoie le lien Google uniquement aux clients qui se déclarent satisfaits. Dans les deux cas, la sélection favorise les retours positifs avant même la publication." },
          { kind: "paragraph", text: "Un questionnaire privé reste utile pour traiter des problèmes de service. Si vous proposez aussi de laisser un avis public, donnez à tous les clients le même accès au lien Google, quel que soit leur retour privé. Testez le parcours avec une note haute et une note basse pour vérifier qu’il en est bien ainsi." },
        ],
      },
      {
        id: "regles-et-restrictions",
        title: "Ce que Google interdit et ce que risque votre fiche",
        blocks: [
          { kind: "paragraph", text: "Google interdit de solliciter sélectivement les avis positifs et de décourager les avis négatifs. Les cadeaux, remises et autres avantages en échange d’un avis relèvent aussi de l’engagement artificiel. Cela vaut également pour un avantage offert en échange du retrait ou de la modification d’un avis." },
          { kind: "paragraph", text: "Google peut supprimer les avis contraires à son règlement et appliquer des restrictions à la fiche. Parmi les mesures possibles figurent le blocage temporaire des nouveaux avis, le retrait temporaire des avis existants ou l’affichage d’un avertissement public. En cas de restriction, Google prévoit une procédure d’appel pour fournir le contexte et demander un réexamen." },
        ],
      },
      {
        id: "parcours-conforme",
        title: "Un parcours de collecte ouvert à tous les clients",
        blocks: [
          { kind: "list", items: [
            "Récupérez le lien officiel de votre fiche Google et ouvrez-le sur un téléphone pour vérifier l’établissement affiché.",
            "Placez le même QR Code et le même texte sur toutes les tables. Si vous utilisez un e-mail post-visite, appliquez la même règle d’envoi à tous les clients qui le reçoivent.",
            "Employez une formule ouverte, par exemple « Si vous le souhaitez, partagez votre expérience sur Google. » Laissez chacun choisir la note, les mots et le moment.",
            "Présentez un canal privé de contact accessible à tous pour les questions d’addition, de réservation ou de service.",
          ] },
          { kind: "paragraph", text: "Le personnel peut signaler l’existence du QR Code en terminant le service. Laissez le client poursuivre sa journée et décider librement du moment où il souhaite rédiger son retour." },
        ],
      },
      {
        id: "corriger-la-collecte",
        title: "Vérifiez les invitations déjà en circulation",
        blocks: [
          { kind: "paragraph", text: "Scannez vos anciens supports de table et vérifiez les liens dans les tickets, les e-mails et les SMS. Remplacez les pages intermédiaires qui réservent Google à certaines notes. Désactivez les relances conditionnées par un score de satisfaction et retirez les supports qui promettent une contrepartie." },
          { kind: "paragraph", text: "Relisez ensuite la consigne donnée à l’équipe. Une formulation claire suffit à garder le cap pendant le service. Tous les clients peuvent partager leur expérience et chaque retour utile peut être examiné lors du briefing, quelle que soit sa note." },
        ],
      },
    ],
    sources: [
      googleReviewPolicy,
      { label: "Restrictions appliquées aux fiches d’établissement", href: "https://support.google.com/business/answer/14114287?hl=fr" },
    ],
  },
  {
    slug: "qr-code-avis-google-restaurant",
    title: "Comment obtenir plus d’avis Google dans son restaurant grâce au QR Code de table",
    seoTitle: "QR Code avis Google pour restaurant : guide de table | Nestorio",
    description: "Créez un QR Code Google pour vos tables, testez-le sur mobile et proposez-le à vos clients au bon moment, avec une invitation simple et sans pression.",
    publishedAt: "2026-12-12",
    intro: "Un client qui veut recommander votre restaurant doit souvent en retrouver le nom sur Google Maps. Un QR Code placé sur la table raccourcit ce trajet en ouvrant directement le formulaire d’avis de la bonne fiche. Le résultat dépend du lien, du support imprimé et du moment choisi pour le présenter.",
    sections: [
      {
        id: "creer-le-code",
        title: "Créez le QR Code de la bonne fiche Google",
        blocks: [
          { kind: "list", items: [
            "Sur un ordinateur, ouvrez votre fiche d’établissement Google avec le compte qui la gère.",
            "Choisissez Voir les avis, puis Recevoir plus d’avis pour ouvrir les options de partage.",
            "Enregistrez l’image du QR Code ou copiez le lien officiel pour l’ajouter à votre propre support.",
            "Scannez le code avec un téléphone. Vérifiez le nom et l’adresse affichés, surtout si plusieurs restaurants portent la même enseigne.",
          ] },
          { kind: "paragraph", text: "Conservez le lien d’origine avec vos fichiers d’impression. Si quelqu’un signale que le code ouvre la fiche d’un autre établissement, vous pourrez localiser le problème rapidement et réimprimer le bon support." },
        ],
      },
      {
        id: "choisir-le-support",
        title: "Placez le QR Code là où il se scanne facilement",
        blocks: [
          { kind: "paragraph", text: "Sur une table, commencez par un petit chevalet stable. Au comptoir, choisissez un emplacement visible sans bloquer le terminal de paiement. Un porte-addition convient aussi si le support permanent encombre la table. Imprimez le code avec un contraste marqué et une marge claire autour des carrés. Évitez les plis, les reflets et les éléments qui recouvrent le motif." },
          { kind: "paragraph", text: "Testez un exemplaire à sa taille finale, sous la lumière du service. Essayez depuis la position réelle du client, assis ou debout. Ajoutez un libellé explicite pour distinguer l’invitation à laisser un avis du QR Code du menu. Par exemple, « Partagez votre expérience sur Google, quand vous le souhaitez. »" },
        ],
      },
      {
        id: "inviter-au-bon-moment",
        title: "Proposez le code à la fin du repas",
        blocks: [
          { kind: "paragraph", text: "Présentez-le quand vous remerciez les clients ou leur remettez l’addition. Une phrase suffit. « Si vous souhaitez partager votre expérience, le QR Code vous ouvre notre fiche Google. » L’invitation doit rester la même pour toutes les tables et le client doit pouvoir choisir librement sa note." },
          { kind: "paragraph", text: "Laissez chacun rédiger son avis au moment qui lui convient. Une remise, un dessert offert ou une participation à un tirage en échange du commentaire contrevient aux règles de Google. Vérifiez aussi que le code mène au formulaire pour tout le monde, sans questionnaire qui réserve le lien aux personnes satisfaites." },
        ],
      },
      {
        id: "mesurer-et-ajuster",
        title: "Faites un essai sur quatre semaines",
        blocks: [
          { kind: "paragraph", text: "Relevez le nombre d’avis au départ, puis comptez les nouveaux avis semaine par semaine. Notez le nombre de couverts si vous le suivez déjà, ainsi que les changements de fréquentation et les événements qui pourraient peser sur le résultat. Un simple tableau avec la semaine, les couverts, les nouveaux avis et l’emplacement du support suffit." },
          { kind: "paragraph", text: "Si le support passe inaperçu, testez un emplacement plus visible ou un libellé plus clair, un changement à la fois. Comparez des semaines de fréquentation proche et gardez en tête que certains avis arrivent via Google Maps ou un autre canal. Utilisez les commentaires pour repérer les sujets qui reviennent en salle et faites un point avec l’équipe." },
        ],
      },
    ],
    sources: [
      { label: "Créer un lien ou un QR Code pour demander des avis", href: "https://support.google.com/business/answer/16816815?hl=fr" },
      googleReviewPolicy,
    ],
  },
];

const formatDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });

export function getBlogPostDetails(post: BlogPost) {
  const blockTexts = post.sections.flatMap(({ title, blocks }) => [
    title,
    ...blocks.flatMap((block) => block.kind === "list" ? block.items : [block.text]),
  ]);
  const wordCount = [post.intro, ...blockTexts].join(" ").trim().split(/\s+/u).length;
  return {
    date: formatDate.format(new Date(post.publishedAt)),
    readTime: `${Math.ceil(wordCount / 200)} min de lecture`,
  };
}
