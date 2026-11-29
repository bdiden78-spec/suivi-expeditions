# LogiTrak 5.3.0 — version complète

## Mise à jour depuis la version 5.2.1

1. Conserver une sauvegarde des fichiers et de la base actuelle.
2. Dans Supabase SQL Editor, avec le rôle postgres, exécuter uniquement le fichier sql/v530-mise-a-jour.sql, en entier.
3. Publier les fichiers de cette archive en conservant leur arborescence et remplacer ceux de LogiTrak.
4. Recharger avec Ctrl + F5 ; pour l’application installée, accepter la mise à jour si elle est proposée.

Il n’y a qu’un seul SQL de mise à jour à exécuter. Le dossier sql/historique contient les anciens scripts pour référence : ne pas les rejouer, notamment ceux de renumérotation APN et des envois. La migration 5.3.0 ne renumérote pas les documents existants.

## 1. Colisage au moment de l’envoi

La fabrication reste une quantité disponible en stock. Les paramètres habituels de la référence servent de suggestion ; ils ne constituent plus des cartons affectés dès la production.
Dans Nouvel envoi, importer les quantités voulues puis ouvrir « Ajuster les cartons de l’envoi ». Choisir H1 ou H2, le poids par unité et le contenu réel de chaque carton. Exemple : 50 bobines, saisir « 18, 16, 16 » pour obtenir trois H2. Le total doit correspondre exactement à la quantité à envoyer. Le poids est recalculé. Le nombre de bobines habituel par carton n’est pas une limite imposée à ce choix.
Une fiche de colisage n’est plus obligatoire avant la fabrication ou l’import d’un stock dans l’envoi ; les informations manquantes peuvent être renseignées à l’expédition. Les contrôles des quantités disponibles sont conservés.

## 2. Cartons mixtes Algérie Poste

Dans Algérie Poste > Expédition, cliquer sur « Composer un carton mixte AP · H1 / H2 ». Choisir le client, le carton et les tirages disponibles.
National et International, deux et trois exemplaires, plusieurs APN et plages différentes peuvent partager un carton. Le client destinataire doit être identique. Les plages n’ont pas besoin de se suivre : ce sont des cartons mixtes, pas des commandes fusionnées.
La saisie International comporte une option « International · 2 exemplaires » pour ce conditionnement.
Chaque tirage sélectionné est pris en entier (habituellement un paquet de 1000 ID, ou le dernier paquet incomplet). Les tirages déjà partiellement affectés ne sont pas repris dans ce sélecteur afin de ne pas décaler leur traçabilité.
Le poids provient du type et du poids du paquet, avec la tare H1/H2. La limite usine de 15 kg par carton mixte composé est conservée. H2 permet plus de paquets dans cette limite.
Dans Nouvel envoi, « Importer un carton mixte AP » charge le carton complet. Un seul carton est compté, tout en conservant APN, plages, opérateurs et imprimantes. Le contenu est réservé pour éviter une seconde affectation. Pour changer le client ou le type d’un tirage déjà en carton, défaire d’abord ce carton.

## 3. Reprise d’une production

Le cumul déjà produit reste affiché séparément de la quantité à ajouter. Si aucun produit de l’OF/référence/client/unité n’est affecté à un envoi, la reprise est ajoutée au même cumul. Les anciennes lignes de production libres de ce même ensemble sont regroupées, avec leurs lots et leurs dates de fabrication conservés.
Les cartons encore en stock sont maintenus et leurs affectations sont rattachées au cumul.
S’il existe déjà une quantité affectée à un envoi, une nouvelle ligne de reprise est conservée pour ne pas modifier les quantités expédiées/réservées. Le formulaire indique le déjà produit, le déjà expédié validé, le réservé aux envois en préparation et le reste en stock.
Les statistiques répartissent les ajouts selon leur date de fabrication, sans compter deux fois le cumul. Les anciens numéros de lot libres sont conservés comme historique.

## 4. Drops

- Étiquettes classiques : calcul uniquement avec une plaque sélectionnée et enregistrée, selon son nombre de rangées.
- Étiquettes RFID : une bobine par drop.
- Rubans TTR : deux champs facultatifs, laize du jumbo et nombre de bobines filles par drop. Le calcul se fait seulement si ce dernier est renseigné.
Le calcul du lot porte sur la quantité produite ; le résultat est arrondi au supérieur. Sans données de calcul, le nombre n’est pas inventé et la pastille n’est pas affichée. Les anciens défauts automatiques de 1 bobine/drop ne sont pas présentés comme une saisie manuelle TTR.

## 5. Cartons mixtes non expédiés après 8 heures

Le délai commence à la composition, selon l’heure du serveur. Toutes les minutes, Supabase vérifie les cartons de stock et les défait s’ils ont au moins 8 heures ET ne sont rattachés à aucun envoi. Aucun produit ni tirage n’est supprimé : seule l’affectation au carton disparaît et le contenu redevient disponible.
Les cartons d’un envoi en préparation ou validé ne sont pas défaits. Les cartons anciens déjà en stock depuis plus de 8 heures seront concernés dès le prochain passage du traitement. Leur stock reste conservé.
La validation automatique des envois après 24 heures de création réelle reste inchangée, de même que les droits de l’administrateur.

## Signature et PoinTrak

La signature garde ses carreaux inclinés, dans l’ordre vert, rouge, blanc, avec une fine bordure bleu ciel #38BDF8 sur les trois. Le kit réutilisable se trouve dans extras/signature-boumediene : version web autonome et éléments Android natifs pour PoinTrak/StokTrak. L’intégration native doit se faire dans leur projet source ; l’APK n’a pas été modifié.
Le dossier downloads contient PoinTrak 1.4.2 (versionCode 13), l’APK à lien fixe, l’APK versionné et la fiche JSON fournis. Aucun changement de signature de l’APK.

## Vérifications effectuées

Les migrations et les fonctions de stock ont été exécutées dans PostgreSQL local de test, sur un schéma représentant la 5.2.1, avec le journal de modifications actif. Cas validés :
- 6 paquets International + 8 National : un H1 et poids correct ;
- mélange National/International en deux et trois exemplaires ;
- H2 de 18 paquets ; refus d’un autre client et d’une double réservation ;
- conservation d’un carton affecté à un envoi après 8 heures, décomposition d’un carton libre ;
- reprise 120 + 80 = 200 fusionnée ; reprise séparée après un envoi de 50 ;
- maintien et rattachement des cartons existants lors d’un regroupement de stocks ;
- réexécution des migrations sans remise à zéro.
Les scripts JavaScript et ressources locales ont été contrôlés. Les calculs du colisage 18+16+16, des cinq cas de drops et des statistiques de reprise ont été simulés.
Le planificateur Cron est simulé dans le test local ; les fonctions d’expiration sont exécutées réellement. Aucun changement n’a été appliqué à votre Supabase depuis cette session. Vérifier les parcours réels après publication.

La messagerie annulée n’est pas incluse.
