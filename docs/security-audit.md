# Audit de sécurité — 11 décembre 2026

Corrections appliquées au dépôt local. Aucune migration distante ni rotation de clé n’a été exécutée. Les modifications déjà présentes dans l’espace de travail ont été conservées.

## Fuites et protections corrigées

| Constat | Correction / fichiers |
| --- | --- |
| Une clé Google Maps et des données réelles figuraient dans un export de page Trustpilot (`runtimeConfig.googleMapsApiKey`). Ce champ provient du site collecté ; aucune preuve qu’il s’agisse d’une clé du propriétaire du projet. | `scripts/sample-trustpilot.json` remplacé intégralement par une fixture fictive, sans configuration tierce. Les secrets applicatifs sont lus dans l’environnement. |
| `.env.example` était ignoré et les exports Apify locaux pouvaient être ajoutés au dépôt. | `.gitignore` exclut les environnements sauf `.env.example`, caches, logs, fichiers temporaires, exports/dumps et répertoires de données locales. Suppression de l’écriture automatique d’exports réels dans `src/app/api/sources/scrape/route.ts`. |
| Pas de barrière explicite contre l’import client de modules privilégiés. | `server-only` dans les clients Supabase serveur, l’autorisation admin, les modules LLM, le service dashboard et les scrapers. `next.config.ts` refuse les variables publiques autres que les deux Supabase autorisées et bloque une clé privilégiée placée dans la variable anon avant compilation. |
| `/api/workspace` interrogeait les données sans contrôle explicite de l’utilisateur. Les contrôles et erreurs variaient selon les routes. | `src/lib/api-security.ts` protège toutes les routes privées avec `auth.getUser()`, origine des mutations, JSON borné à 64 Kio, erreurs structurées et absence de cache. Contrôle du propriétaire ajouté à `src/app/api/workspace/route.ts` et `src/lib/services/dashboard.ts`. Les erreurs brutes de SDK/SQL ne sont plus renvoyées au navigateur. |
| Validation insuffisante des URL : protocoles, ports, suffixes trompeurs, chemins de redirection et URL issues d’une recherche. | Politique commune `src/lib/sources/url-policy.ts`, appliquée aux routes sources, aux scrapers et au script Trustpilot. HTTPS, hôtes exacts et chemins d’avis autorisés ; raccourcis Google et redirections directes refusés. Les requêtes Google ne peuvent plus devenir une URL arbitraire transmise à un acteur. |
| Tokens Apify et secret callback transportés dans les URL, donc susceptibles d’être journalisés. L’origine du callback dépendait de la requête entrante. | En-têtes `Authorization: Bearer`, contrôle constant du secret webhook (minimum 32 caractères), `APP_URL` configurée côté serveur et refus des redirections sur les appels authentifiés. `src/app/api/sources/route.ts`, `src/app/api/webhooks/reviews/route.ts`, modules de scraping et `scripts/test-webhook.ts`. |
| Webhook acceptant des lots/textes sans limite et réanalysant des avis déjà traités. | Lot de 50 avis maximum, corps de 512 Kio maximum, bornes sur notes/textes/identifiants, schéma strict et identifiants uniques. Pas d’écrasement d’avis existants ; seules les analyses manquantes sont retentées. Les données opaques `raw_data` ne sont pas persistées. |
| Appels externes facturables sans quota serveur durable ; démo publique déclenchant une génération au renouvellement du cache. | Quotas atomiques PostgreSQL par utilisateur et par opération ; absence de migration => refus en 503, dépassement => 429. Démo publique à réponses préparées dans `src/app/api/demo/reply/route.ts`. Limites de sortie/temps LLM et de durée/coût Apify. |
| Ingestion interactive utilisant `service_role` malgré la session utilisateur. | `src/app/api/sources/scrape/route.ts` utilise désormais le client de l’utilisateur et reste soumis à la RLS. Le mode mock est désactivé en production. |
| La policy des sources contrôlait seulement `sources.user_id`, permettant un rattachement à un projet tiers. Les anciennes policies inconnues pouvaient s’ajouter aux nouvelles avec un OR. | Migration `supabase/migrations/20261211141453_security_hardening.sql` : remplacement complet des policies des cinq tables applicatives, vérification du projet parent et de son propriétaire, RLS sur toute la chaîne projets → sources → avis → analyses. |
| Durcissements préventifs des privilèges SQL et de l’alias de propriétaire. | Même migration : `owner_id` canonique, cohérence avec `user_id`, profils en lecture seule pour les clients (rôles modifiés par l’API admin), révocation des privilèges publics et de TRUNCATE, fonctions privilégiées internes dans `private`, fonctions trigger non appelables par les clients. Les accès administrateurs intentionnels sont conservés. |
| 12 alertes npm initiales, dont une critique et une élevée. | Mises à jour compatibles du lockfile, versions Supabase exactes et dépendance `server-only`. Audit final : zéro vulnérabilité connue signalée. |
| En-têtes de protection absents. | `next.config.ts` : protection contre l’intégration en iframe, MIME sniffing, restriction de permissions, CSP de base et suppression de `X-Powered-By`. |

## Historique Git et publication

- `git status`, `git ls-files` et `git log --all` : aucun `.env` suivi ou commité. Les secrets de `.env.local` restent locaux et ignorés.
- Un seul commit sur `main`. Aucun secret détecté dans les objets accessibles par les branches, tags et références distantes.
- L’ancien export sensible existe toutefois dans des **instantanés locaux `refs/codex/...` pointant sur des arbres Git**, qui n’apparaissent pas dans le journal des commits. Ils ne sont pas envoyés par un push normal de `main`. Ne pas publier ces références via `git push --mirror` ni partager une archive du répertoire `.git`.
- Le scan inclut les sources, scripts, mocks, commentaires, configurations et fichiers texte locaux, y compris les fichiers ignorés pertinents. Les dépendances et sorties compilées sont traitées séparément : `npm audit` et recherche des valeurs secrètes locales dans `.next/static` (aucune correspondance).

Aucun retrait de l’index ni réécriture de `main` n’est nécessaire aujourd’hui. Pour purger aussi les instantanés locaux contenant l’ancien export, les commandes exactes sont ci-dessous. **Elles suppriment les points de restauration concernés et expirent les reflogs ; elles n’ont pas été exécutées.**

```sh
sensitive_blob=e7a1a9710bb0885bad9693083ce4c810e16e3308
git for-each-ref --format='%(refname)' refs/codex |
while IFS= read -r snapshot_ref; do
  if git rev-list --objects "$snapshot_ref" | rg -q "^${sensitive_blob}( |$)"; then
    git update-ref -d "$snapshot_ref"
  fi
done
git reflog expire --expire=now --all
git gc --prune=now
```

Si un fichier d’environnement était suivi ultérieurement, retrait de l’index :

```sh
git rm --cached --ignore-unmatch -- .env .env.local
```

S’il était réellement commité, révoquer les clés concernées puis, dans une copie sauvegardée et avec `git-filter-repo` installé, retirer les fichiers d’environnement de tout l’historique :

```sh
git filter-repo --force --invert-paths --path .env --path-glob '.env.*' --path-glob '**/.env' --path-glob '**/.env.*'
```

Cette dernière commande retire aussi l’exemple, à recréer ensuite. Elle n’est pas nécessaire pour l’historique actuel ; une réécriture déjà publiée nécessite une coordination et un push forcé.

## Vérifications manuelles Supabase avant déploiement

1. Sauvegarder la base puis appliquer la migration `20261211141453_security_hardening.sql` après les migrations existantes. Les anciennes migrations supposent un schéma de base déjà créé : elles ne constituent pas seules un bootstrap complet d’une base vide. Vérifier les propriétaires avant migration : `owner_id` devient canonique et `user_id` est réaligné.
2. Dans Table Editor / SQL Editor, vérifier RLS sur `projects`, `sources`, `reviews`, `analysis_results`, `profiles`. Vérifier les accès SELECT/INSERT/UPDATE/DELETE avec deux comptes distincts et la clé anon ; les requêtes vers le compte voisin doivent être refusées ou retourner zéro ligne. Vérifier aussi les buckets Storage et autres tables/vues éventuellement créés hors dépôt.
3. Dans les réglages Data API, exposer uniquement les schémas nécessaires, **jamais `private`**. Les profils ne doivent pas être modifiables depuis un client ; vérifier les rôles admin existants et l’absence de privilèges globaux supplémentaires. Exécuter Security Advisor et traiter ses alertes.
4. Dans Auth, activer la confirmation d’adresse, configurer les URL de redirection exactes de production, les limites d’authentification et le CAPTCHA. Désactiver les connexions anonymes si elles ne sont pas utilisées. Tester connexion, déconnexion et expiration de session.
5. Configurer les variables de `.env.example` dans l’hébergeur, avec seulement les deux variables Supabase publiques. Utiliser des secrets distincts par environnement. La clé trouvée dans l’export est un champ Google Maps tiers : ne pas la réutiliser ; la révoquer si elle vous appartient. Aucun secret applicatif commité n’a été identifié.
6. Configurer le worker externe pour authentifier les jobs puis appeler le callback avec `Authorization: Bearer <SCRAPING_WEBHOOK_SECRET>` ; les anciens `?token=` sont refusés. Configurer `APP_URL` et `SCRAPING_WEBHOOK_URL` en HTTPS. Générer le secret avec `openssl rand -hex 32`.
7. Vérifier les budgets et alertes des fournisseurs Gemini, Serper et Apify. Quotas par compte dans la migration : recherche 10/h et 30/j ; ingestion 3/h et 10/j ; création/dispatch 5/h et 20/j ; réponse IA 30/h et 100/j. Ils limitent un compte, pas une campagne de création de comptes. Les runs Apify ont un plafond de 120 s et 2 USD ; vérifier leur compatibilité avec les minimums tarifaires des acteurs choisis.

Requête utile dans le SQL Editor :

```sql
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

select c.relname, c.relrowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r';

select s.id from public.sources s
join public.projects p on p.id = s.project_id
where s.user_id is distinct from p.owner_id;
```

Les sources incohérentes historiques deviennent inaccessibles aux utilisateurs ordinaires ; examiner leur attribution dans le dashboard avant de les corriger.

## Vérifications exécutées

- `npm run lint` : réussi sans avertissement.
- `npm run test:security` : tests des URL, clés publiques, origine, taille des corps, webhook, démo et erreurs ; tests PostgreSQL/PGlite appliquant **toutes les migrations** sur un schéma hérité fictif, deux utilisateurs et un administrateur. Accès croisés, réaffectation des lignes, escalade de rôle, privilèges SQL, RPC et quotas vérifiés.
- `npm run build` : réussi, compilation et TypeScript sans erreur.
- Serveur de production local : 13 méthodes privées/webhook renvoient 401 JSON sans authentification ; démo 200, mutation intersite 403, en-têtes de sécurité présents.
- `npm audit` : zéro alerte connue. `git diff --check` : réussi. Exclusions Git et absence de secrets locaux dans les bundles navigateur vérifiées.

Les tests n’utilisent ni la base Supabase distante, ni les appels externes payants. Ils ne remplacent pas la validation des paramètres réellement déployés et du worker externe. Un lot webhook simultané peut encore lancer deux analyses manquantes concurrentes ; les quotas du fournisseur restent une protection complémentaire.

Références : [RLS Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security), [privilèges de colonnes](https://supabase.com/docs/guides/database/postgres/column-level-security), [fonctions SQL](https://supabase.com/docs/guides/database/functions), [authentification Apify](https://docs.apify.com/api/v2), [limites des runs Apify](https://docs.apify.com/api/v2/actors-runs-post). Guides Next.js de la version installée consultés dans `node_modules/next/dist/docs/`.
