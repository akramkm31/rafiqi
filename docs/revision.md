# Mettre en ligne l'assistant de révision, seul

La page `/revision` contient l'assistant et rien d'autre de My Rafiqi. On y entre avec un code d'accès. Les étudiants n'ont pas de compte.

## Avant d'inviter de vrais étudiants
- **Clé Gemini payante.** Dans Google AI Studio, active la facturation du projet et fixe un plafond de dépense. Avec l'offre gratuite, Google peut utiliser les cours et les réponses, et des personnes peuvent les lire.
- **Adultes seulement.** Google l'exige. La page demande de le confirmer, elle ne peut pas le vérifier : ne donne un code qu'à quelqu'un de 18 ans ou plus.
- **Loi 18-07.** Les cours et les réponses partent hors d'Algérie. Fais vérifier ce point par un juriste.
- **Relecture humaine.** Les textes en arabe, dont le message affiché en cas de détresse (`src/server/revision/course-safety.ts`), et le filtre de ce même fichier.

## Mise en ligne
1. Base de données MySQL : `npm run db:migrate` si ce n'est pas déjà fait. Elle compte les appels et la dépense ; sans elle la page reste fermée. Pas de nouvelle table.
2. Sur ton ordinateur, dans ton propre terminal : `npm run revision:codes`. Garde la clé dans un gestionnaire de mots de passe et la liste des codes en lieu sûr.
3. Variables du serveur :

| Variable | Valeur |
| --- | --- |
| `REVISION_EN_LIGNE` | `1` ouvre la page aux codes. Vide : fermée |
| `REVISION_SEULE` | `1` : toutes les pages du site mènent à `/revision`. Vide : le reste de My Rafiqi reste ouvert. **Ne la mets pas sur le site actuel si tu veux qu'il reste visible** |
| `REVISION_CODE_KEY`, `REVISION_CODES` | affichées par la commande |
| `REVISION_CODES_OFF` | numéros des codes coupés, par exemple `4,12` |
| `GEMINI_API_KEY` | la clé payante, sur le serveur seulement |
| `DATABASE_URL` | la base MySQL |
| `AI_REVISION_DAILY_BUDGET_USD`, `AI_REVISION_MONTHLY_BUDGET_USD` | conseillé : `3` et `40` (par défaut 1 et 15) |
| `AI_REVISION_DAILY_CALLS` | conseillé : `1500` (par défaut 500) |
| `AI_MAX_CONCURRENT` | conseillé : `10` (par défaut 5) |
| `AI_TUTOR_CODE_DAILY`, `AI_TUTOR_CODE_READINGS` | par code et par jour : 150 échanges et 40 lectures de fichiers par défaut. Une lecture prend jusqu'à 14 Mo : un gros dossier en compte plusieurs |

Le budget est à l'intérieur de `AI_DAILY_BUDGET_USD` (5) et `AI_MONTHLY_BUDGET_USD` (50), communs à toute l'IA de My Rafiqi.

4. Redémarre, ouvre `/revision` et entre avec un code. Essaie un vrai fichier de 10 à 14 Mo depuis un téléphone : l'hébergeur peut avoir sa propre limite de taille ou de durée.
5. Donne un code par étudiant, pas un code pour tous : la limite est par code.

## Un site séparé sur Hostinger (Laylat Al Ra'ad)
Le même code, sur sa propre adresse et avec sa propre base : My Rafiqi n'est pas touché.
1. hPanel > Sites web > ajouter un site Node.js sur un sous-domaine neuf. **Jamais sur `rafiqi.gosto.online`.**
2. Bases de données : une base MySQL neuve, puis `docs/revision.sql` dans phpMyAdmin > SQL (à la place de `db:migrate`).
3. Importer l'archive du projet. Node 22, construction `npm run build`, démarrage `npm start`.
4. Variables : celles du tableau, avec `REVISION_EN_LIGNE=1`, `REVISION_SEULE=1`, `AI_PROVIDER=gemini` et `RAFIQI_SITE_URL=https://<l'adresse>`.
   Ne copie **aucune** variable de My Rafiqi, surtout pas `RAFIQI_DATA_KEYS` : les deux sites peuvent partager le même dossier de données. Sans elle, ce site ne lit ni n'écrit aucune donnée d'étudiant (le journal affiche « storage: closed », c'est normal).

## Si quelque chose ne va pas
- **Arrêter tout de suite :** vide `REVISION_EN_LIGNE` et redémarre.
- **Un code circule :** ajoute son numéro à `REVISION_CODES_OFF` et redémarre. Sa session se ferme aussi.
- **Dépense :** la requête SQL du `README.md`, avec `kind = 'revision'`.
- **« Le tuteur a atteint son maximum » :** le budget ou le nombre d'appels du jour est épuisé.

## Ce que le serveur garde
Un compteur par numéro de code et par jour, et le coût de chaque appel sans code ni texte. Ni les cours, ni les réponses, ni l'accord de chaque étudiant : le cookie prouve seulement que l'entrée a demandé l'accord. Le planning, les fichiers, la progression et l'historique des discussions restent sur l'appareil de l'étudiant.

## Essayer sur cet ordinateur
`REVISION_EN_LIGNE=1 REVISION_CODE_KEY=<32 caractères ou plus> AI_PROVIDER=fake npm run dev`, puis `/revision`. Sans base de données, rien n'est compté : c'est possible seulement en développement.
