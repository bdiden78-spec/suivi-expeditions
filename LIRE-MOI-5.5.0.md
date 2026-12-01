# LogiTrak 5.5.0

## Mise à jour depuis 5.4.0
1. Exécuter dans Supabase SQL Editor le fichier sql/v550-pvc-statistiques.sql en entier.
2. Publier tous les fichiers de cette archive en conservant les dossiers, y compris downloads.
3. Recharger avec Ctrl + F5 ; la signature doit indiquer v5.5.0.

Un seul script est nécessaire pour cette mise à jour. Ne pas exécuter les anciens scripts de sql/historique. La base doit déjà avoir la migration des comptes/sites 5.4.0. Le script ajoute les caractéristiques PVC et adapte la reprise ; il ne vide aucune table et ne renumérote aucun document. Il peut être réexécuté. Les droits Tlemcen/Alger sont conservés.

## Cartes PVC
Deux cases indépendantes : RFID et Imprimée. Sans case cochée : carte simple. Les deux peuvent être cochées ensemble. RFID ouvre le champ obligatoire de référence d’inlay. Les choix sont enregistrés dans le lot, affichés en badges et restaurés à la modification. La reprise conserve ces caractéristiques ; leur correction passe par la modification du lot selon les droits existants. Le nombre de cartes par paquet reste déduit de la référence lorsqu’elle le précise.
Les anciennes cartes sont initialisées une seule fois selon la référence, l’inlay et la désignation déjà enregistrés. Cette initialisation ne modifie pas leurs quantités. Pour un ancien lot RFID sans inlay renseigné, compléter cette donnée avant de le modifier ou reprendre.

## Statistiques générales
L’anneau mensuel est conservé. Deux anneaux supplémentaires affichent la production par année (année courante par défaut, choix d’une année précédente) et le cumul depuis la première production jusqu’à aujourd’hui. Le cumul reste indépendant de l’année sélectionnée. Chaque couleur donne au survol la catégorie, la quantité et le pourcentage.
Comme l’anneau mensuel, ces deux graphiques concernent la production générale hors Algérie Poste. Les dates futures sont exclues ; les ajouts de reprise sont répartis selon leur date de fabrication, sans compter deux fois le cumul. Les quantités représentent les unités déclarées de chaque catégorie, pas un poids ou un nombre commun de bobines.

## Liste des productions
Les quatre productions créées le plus récemment apparaissent en tête. Les autres sont regroupées dans cet ordre : Étiquettes, Étiquettes RFID, Rubans TTR, Cartes PVC, Autres. Chaque groupe a un titre, une icône, une couleur et son nombre de productions. Aucun lot n’est répété. Recherche et filtre de disponibilité continuent de s’appliquer avant ce classement. Dans chaque groupe, les créations récentes passent d’abord ; si la date de création manque, la date de production est utilisée.

## Plaques de découpe
Tri croissant ou décroissant par numéro de plaque, gabarit (largeur puis hauteur) ou cylindre. La colonne Année de fabrication est déduite automatiquement des deux premiers chiffres pour les numéros entièrement numériques : 1805390011 donne 2018 (convention 20xx). Aucun jour ni mois n’est inventé. Les numéros non numériques affichent un tiret. Ce calcul est effectué à l’affichage et ne modifie pas les plaques enregistrées.

## Nos apps
PoinTrak utilise uniquement son emblème coloré, sans le mot-symbole. Les deux icônes sont présentées dans des cadres identiques. Chaque fenêtre de téléchargement présente un petit logo et le nom de l’application, avec son QR code et son bouton de téléchargement depuis le site publié en HTTPS.
LogiTrak Mobile 0.5.1 fourni est intégré sans modifier sa signature ni reconstruire l’APK. versionCode 4, applicationId dz.eurequat.logitrak.mobile. PoinTrak 1.4.2 reste inchangé. La version du site (5.5.0) est distincte de celle de l’APK (0.5.1).

## Vérifications
Syntaxe des scripts et ressources locales ; formulaires de production, options PVC et reprise ; comptes/sites et droits ; statistiques et détails au survol ; choix des applications, QR codes et intégrité binaire des APK. La migration et sa réexécution ont été testées dans un PostgreSQL local avec un schéma représentatif.
Aucune modification n’a été appliquée à votre base réelle ou à votre serveur pendant cette préparation. Le rendu dans le navigateur réel et l’installation sur téléphone restent à vérifier après publication.
