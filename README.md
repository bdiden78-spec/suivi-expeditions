# LogiTrak 7.0.0

Gestion de fabrication, traçabilité et expéditions — Eurequat Algérie.

**Documentation mise à jour le 14 décembre 2026.**

LogiTrak accompagne le travail de l’usine de Tlemcen et la consultation depuis le siège d’Alger. Cette documentation décrit la version 7.0.0 avec les correctifs livrés jusqu’à cette date.

## Applications incluses

| Application | Version | Utilisation |
| --- | --- | --- |
| LogiTrak Web | 7.0.0 | Fabrication, stock, colisage et expéditions |
| LogiTrak Mobile | 0.7.0 | Application Android LogiTrak |
| PoinTrak | 1.4.9 | Pointage des employés |

Les deux applications Android sont disponibles depuis **Nos apps**, par téléchargement direct ou QR code. Les fenêtres de téléchargement présentent les informations et les boutons de la même manière.

## Fonctionnement technique

- Site composé de fichiers HTML, CSS et JavaScript, à publier sur un hébergement statique.
- Supabase pour l’authentification et la base de données PostgreSQL.
- Configuration de connexion dans `js/config.js`.
- Publication en HTTPS pour utiliser normalement l’installation du site et les téléchargements par QR code.
- L’archive publiée est prête à déposer sur l’hébergement : aucune compilation Node.js n’est nécessaire.

L’accès aux données dépend du compte, de son rôle, de son site et des règles de la base. La connexion Internet est nécessaire pour consulter et enregistrer les données à jour. L’installation du site sur un appareil ne remplace pas cette connexion.

## Installation et mise à jour

### Fichiers du site

1. Conserver une copie de la version actuellement publiée et de la base avant une mise à jour importante.
2. Utiliser l’archive complète `logitrak-v7.0.0-complet-95-fichiers.zip`, ou le correctif correspondant à une installation déjà à jour.
3. Décompresser l’archive et publier son contenu en conservant les noms et les dossiers. `index.html` doit se trouver à la racine du site.
4. Si une migration est nécessaire, l’exécuter dans Supabase avant de publier les fichiers qui en dépendent.
5. Actualiser les pages ouvertes avec **Ctrl+F5**. Pour le site installé comme application, le fermer puis le rouvrir si nécessaire.
6. Vérifier la connexion, le stock, les ordres de fabrication et les téléchargements Android.

Un correctif contient seulement les fichiers concernés. Il complète la version déjà installée ; il ne constitue pas forcément un site complet.

### Base de données

| Situation | Action |
| --- | --- |
| Base 6.3.2 avec toutes ses migrations déjà appliquées | Exécuter `v700-migration-depuis-v632.sql` |
| Base 7.0.0 sans la suppression définitive des OF inutilisés | Appliquer le complément manquant `v700-suppression-definitive-of-inutilises.sql` |
| Base 7.0.0 sans le rendement et le suivi de disponibilité des MO | Appliquer le complément manquant `v700-rendement-et-suivi-mo.sql` |
| Base 7.0.0 déjà à jour, mise à jour visuelle ou des APK | Aucune nouvelle migration SQL |

Le script complet depuis 6.3.2 inclut les catégories de machines, le suivi des OF, la suppression définitive et le complément rendement/MO. Il n’est pas nécessaire d’appliquer les compléments séparément après ce script complet.

Ces scripts sont des migrations d’une base existante. Ils ne constituent pas une installation de base Supabase vide. Les anciennes migrations doivent déjà être présentes.

Les fichiers SQL sont fournis séparément de l’archive du site. Ne pas lancer tous les scripts historiques à la suite sans tenir compte de la version déjà installée.

### Dossiers à conserver

| Élément | Contenu |
| --- | --- |
| Fichiers `.html` à la racine | Pages de l’application |
| `js/` | Logique, connexion et bibliothèques JavaScript |
| `css/` | Présentation des pages et fenêtres |
| `assets/` | Logos, icônes et ressources visuelles |
| `downloads/` | Applications Android et informations de version |
| `manifest.webmanifest`, `sw.js` et ressources associées | Installation du site et écran hors connexion |

L’archive complète livrée conserve 95 fichiers. Le présent README est fourni séparément.

## Comptes et accès

**Administrateur** : gestion des comptes, machines, fournisseurs, unités et autres listes ; création des ordres de fabrication ; corrections et opérations réservées à l’administration.

**Opérateur de Tlemcen** : préparation et validation des productions, avec les droits accordés à son compte. Certaines modifications sont limitées à 24 heures ; l’administrateur conserve les possibilités de correction prévues par l’application.

**Consultation / siège d’Alger** : écrans autorisés en lecture, notamment stock, réceptions, colisage, expéditions, traçabilité et statistiques. Les fonctions de fabrication et d’administration sont masquées pour le lecteur d’Alger. Un administrateur conserve ses droits complets, quel que soit son site.

Les adresses des pages avec ou sans `.html` sont prises en charge par le contrôle d’accès du siège d’Alger.

## Modules

| Module | Fonction principale |
| --- | --- |
| Accueil | Accès aux modules et indicateurs mensuels |
| Ordres de fabrication | Préparation administrative des MO et informations techniques |
| Production | Préparation, calcul et validation des fabrications |
| Matière première | Registre des matières et liens avec les MO et les lots |
| Plaques de découpe | Gabarits, rangées, gaps, cylindres et plaques correspondantes |
| Algérie Poste | Commandes et productions dédiées |
| Stock | Disponibilités par référence et détail des lots |
| Réception et retours | Entrées extérieures et retours clients |
| Colisage | Fiches par référence, conditionnement et bordereaux |
| Expéditions | Création et suivi des envois |
| Traçabilité | Consultation des MO, lots, matières et cartons |
| Statistiques | Production générale et classements par catégorie |
| Administration | Comptes, machines, postes et listes de référence |

Les outils complémentaires restent accessibles depuis **Outils**. Les cartes Gestion, Webmail et Pointage ont été retirées de l’accueil.

## Ordres de fabrication

L’administrateur crée l’ordre en reprenant le numéro MO de la gestion Dolibarr. Le formulaire contient les informations de commande, le client et son type — client final ou revendeur — ainsi que les données techniques adaptées au produit.

Les informations comprennent notamment la référence, la désignation, la quantité, l’unité, la matière, la laize, le mandrin, le conditionnement, le demandeur, le canal et la date de demande. La date prévue de livraison et le numéro de Job sont facultatifs. Les encres sont renseignées pour une étiquette imprimée.

La plaque est sélectionnée automatiquement lorsqu’une correspondance unique est connue. Si plusieurs plaques correspondent, le choix est limité à ces plaques. L’absence de plaque correspondante doit être traitée par l’administrateur.

Sans numéro MO, l’administrateur doit choisir explicitement **Provisoire**. Le numéro suit le format `OF-PROV-xxxx`. La numérotation est contrôlée par la base et un numéro utilisé ne doit pas être réattribué. Les productions issues d’ordres provisoires restent signalées à l’administration.

### MO associés

Deux ordres peuvent être associés. Lorsqu’un opérateur charge l’un des MO, une alerte indique l’autre MO associé. Le lien fonctionne dans les deux sens.

Chaque MO conserve son ordre, ses quantités et sa traçabilité. L’association sert à signaler le lien ; elle ne fusionne pas automatiquement les productions.

### Disponibilité et archivage

- Un MO déjà engagé dans une préparation ou une production n’est plus proposé pour un nouveau lancement.
- Une saisie manuelle de ce numéro affiche un avertissement ; l’opérateur doit reprendre la préparation existante.
- Un MO entièrement produit est archivé et peut être consulté avec **Afficher les ordres produits**.
- Les numéros au format `MOxxxx-0000` restent réutilisables comme MO standard ou de test.

L’administrateur peut supprimer un ordre de la liste. La suppression définitive est réservée à l’administrateur et uniquement à un ordre jamais utilisé. Une utilisation dans une préparation ensuite supprimée compte également comme une utilisation.

## Préparer et valider une production

1. Cliquer sur **Nouvelle production** et choisir la catégorie, ou charger un MO préparé.
2. Vérifier les informations préremplies depuis l’ordre et les fiches de référence.
3. Ajouter la matière disponible : numéro, désignation, laize, longueur et nombre de bobines identiques si nécessaire.
4. Donner le numéro de lot de départ pour les catégories calculées automatiquement.
5. Calculer les lots et la répartition des cartons, puis enregistrer ou imprimer la préparation.
6. À la fin de la fabrication, renseigner la quantité réellement fabriquée et choisir une validation partielle ou totale.
7. Compléter les numéros de lots matière de chaque bobine mère utilisée avant la validation.

**Une préparation enregistrée n’ajoute pas de stock. Seule la quantité validée est comptabilisée.** Une quantité déjà produite peut être validée comme production partielle avant son expédition.

Les machines proposées correspondent à la catégorie du produit et à leur état de service. L’administrateur attribue les catégories à chaque machine ; les imprimantes Algérie Poste sont distinguées des machines de production.

### Matières et lots

Le registre des matières conserve la désignation et les liens avec les MO et les lots. Un même numéro matière peut être utilisé plusieurs fois en conservant sa désignation. La longueur disponible pour le travail est saisie dans la préparation.

Les bobines entamées sont à utiliser en priorité. Leur ordre d’utilisation peut être corrigé avant validation. Le calcul indique le besoin restant, les insuffisances et les bobines complètes ajoutées inutilement.

| Produit | Gestion des lots |
| --- | --- |
| Étiquettes | Calcul automatique, avec raccords possibles entre bobines mères |
| Étiquettes RFID | Lots saisis manuellement |
| Rubans TTR | Calcul par drops complets, sans raccord entre jumbos |
| Cartes PVC | Lots saisis manuellement |

Pour une bobine finie d’étiquettes contenant un raccord, le lot retenu est celui de la bobine mère ayant apporté la plus grande quantité. En cas d’égalité, le nouveau lot est retenu.

Pour les rubans TTR, le calcul respecte le nombre de rubans par drop, une chute de laize d’au moins 20 mm et une réserve de 100 m en fin de jumbo.

### Rendement des étiquettes

Le nombre d’étiquettes par m² utilise le nombre de rangées de la plaque, la hauteur de l’étiquette, le gap d’avancement et la laize réelle de matière.

Le résultat affiché est **tronqué à l’entier inférieur**. Les calculs de consommation conservent leur précision. Le gap entre rangées et les marges latérales servent à vérifier la compatibilité de la laize ; ces deux informations ne sont pas imprimées sur l’OF.

## Traçabilité, stock et colisage

La traçabilité présente les MO par validation récente. Un clic sur un MO affiche ses lots du premier au dernier, avec référence, quantité et date. Un clic sur un lot ouvre ses détails, les matières et le colisage associé.

La consultation prend en charge les différentes années. Les numéros de lot, MO, références et dates restent lisibles sur une ligne.

Le stock et le colisage utilisent les mêmes noms de catégorie, le même ordre, les mêmes couleurs et les mêmes icônes. Les filtres sont **Étiquettes**, **RFID**, **Rubans TTR**, **Cartes PVC** et **Tags**. Les catégories non distinguées dans les en-têtes du stock sont regroupées sous **Autres**.

La fiche de colisage définit le conditionnement d’une référence. Les lots déjà validés conservent leur propre copie des paramètres. La répartition indique les plages de cartons et les quantités de chaque lot contenues dans un carton, y compris les cartons mixtes.

## Impression des ordres

La fiche imprimée contient le logo Eurequat, la mention de création par LogiTrak et le pictogramme du produit. Elle sépare les parties **Commande** et **Matière et outils** dans une présentation à deux colonnes.

Elle comprend les informations techniques utiles, le rendement, le nombre de caisses et, lorsque les données le permettent, le poids brut d’un carton plein. Les espaces de début et fin de fabrication sont destinés à être complétés au stylo avant le cadre **Observation :**.

La mention **Validé par** et la signature LogiTrak figurent en bas de page.

Dans la fenêtre d’impression du navigateur, désactiver **En-têtes et pieds de page** pour retirer la date, le titre et l’adresse ajoutés automatiquement par le navigateur.

## Indicateurs et rappels

L’accueil permet de choisir le mois et l’année. Il présente les envois, les ordres créés, les UPW distinctes ayant eu une production et les MO par catégorie. La section **Derniers envois** est retirée.

Les statistiques regroupent les classements par catégorie. Les classements clients excluent le client **STOCK**. Le classement Algérie Poste utilise les catégories produites.

Les OF non entièrement produits après dix jours déclenchent un rappel quotidien. Pour une livraison prévue, des rappels sont émis chaque semaine, puis chaque jour à partir de J−7 et après l’échéance tant que la production reste incomplète.

Ces rappels apparaissent dans LogiTrak pendant son utilisation. Ils ne constituent pas des notifications push ou des e-mails lorsque le navigateur est fermé. Leur lecture est enregistrée par utilisateur.

## Téléchargements Android

Conserver ces six fichiers dans `downloads/` :

```text
logitrak-mobile.apk
logitrak-mobile-0.7.0.apk
logitrak-mobile-version.json
pointrak.apk
pointrak-1.4.9.apk
pointrak-version.json
```

Les APK sans numéro de version sont les liens fixes de téléchargement. Les APK versionnés sont également utilisés. Les fichiers JSON décrivent la version disponible, sa taille et son empreinte SHA-256.

Les anciennes versions `logitrak-mobile-0.6.0.apk`, `pointrak-1.4.3.apk` et `pointrak-1.4.4.apk` peuvent être retirées de l’hébergement. Conserver les six fichiers listés ci-dessus.

Lors d’un changement d’APK, mettre à jour ensemble l’alias, le fichier versionné et son JSON, ainsi que les liens de téléchargement concernés. PoinTrak 1.4.9 utilise le même certificat de signature que la version 1.4.4.

## Vérifications après publication

- Se connecter avec un administrateur et un compte siège d’Alger.
- Vérifier que Stock et Réception et retours restent stables et que les droits sont respectés.
- Ouvrir un OF, charger une préparation et contrôler les informations préremplies.
- Vérifier la traçabilité et le contenu des cartons d’un lot validé.
- Contrôler les filtres et la recherche dans Stock et Colisage.
- Vérifier l’aperçu d’impression d’un OF.
- Ouvrir Nos apps et vérifier les versions PoinTrak 1.4.9 et LogiTrak Mobile 0.7.0.

Les contrôles réalisés pendant la préparation des fichiers utilisent une base locale ou simulée. Ils ne remplacent pas la vérification de la configuration et des migrations sur le site publié.

## Dépannage rapide

| Problème | Vérification |
| --- | --- |
| Ancien affichage ou ancienne fenêtre de téléchargement | Remplacer tous les fichiers du correctif, puis Ctrl+F5 |
| Message demandant une migration déjà exécutée | Vérifier le projet Supabase utilisé et relever l’erreur exacte ; ne pas enchaîner les anciens scripts au hasard |
| Machine absente de la liste de production | Contrôler sa catégorie et son état dans Administration |
| MO absent du choix de lancement | Vérifier s’il est déjà en préparation, partiellement produit ou archivé |
| Téléchargement APK impossible | Vérifier la présence des six fichiers et la correspondance avec les JSON |
| Adresse ou date indésirable à l’impression | Désactiver les en-têtes et pieds de page du navigateur |

---

**LogiTrak · Designed by Boumediene © 2026**
