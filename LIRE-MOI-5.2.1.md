# LogiTrak 5.2.1 — envois Algérie Poste fractionnés

## Mise à jour depuis 5.2.0

1. Exécuter sql/v521-envoi-fractions-ap.sql dans Supabase SQL Editor. Si le regroupement de fractions n’a jamais été installé, exécuter d’abord sql/logitrak-v5.1.2-regroupement-fractions-ap.sql.
2. Publier les fichiers du ZIP en conservant leurs dossiers.
3. Actualiser avec Ctrl + F5 ; accepter la mise à jour de l’application installée si proposée.

Ne pas réexécuter les anciens scripts de renumérotation. Les instructions et SQL de la 5.2.0 restent applicables uniquement si cette version n’a pas déjà été installée.

## Utilisation

Dans Nouvel envoi > Importer Algérie Poste, choisir une fraction. LogiTrak recherche les fractions adjacentes compatibles et affiche leurs APN°, le total d’ID et le nombre de cartons recalculé. Confirmer pour importer le colisage commun, ou décocher le regroupement pour importer la fraction sélectionnée seulement.
Le bouton Envoyer depuis Algérie Poste ouvre désormais le même choix avec la commande présélectionnée.

Les conditions restent : même UPW, même catégorie, même type d’identifiant et même poids par paquet ; dates espacées de 7 jours maximum ; plages réellement imprimées disponibles continues, sans trou ni chevauchement ; colisage H1 pour le regroupement. Les tirages totalement affectés sont exclus et les tirages partiellement affectés empêchent ce regroupement.
Les commandes et leurs APN° restent distincts. Le regroupement est conservé, comme celui réalisé dans Détail colisage. Aucun envoi existant n’est recalculé automatiquement.

Le nombre n’est pas fixé à 15 : en 3 exemplaires, H1 contient 14 paquets ; en 2 exemplaires, 20 paquets. Exemple testé : 3 fractions de 100000 ID en 3 exemplaires = 22 H1 au total, au lieu de 24 si les fractions sont conditionnées séparément.
Les fractions International et Intérieur et les plages éloignées visibles sur une même UPW ne sont pas réunies.

## Vérifications

Syntaxe de 52 scripts et ressources locales contrôlées. Simulations : import depuis la première ou dernière fraction, colisage commun de 300 paquets, maintien des plages et identifiants des tirages, exclusion d’un type différent et d’une rupture de plage.
La nouvelle migration SQL n’a pas été exécutée sur votre base depuis cette session ; vérifier l’import et l’enregistrement réels après son installation.

Pour une installation complète venant d’une version antérieure à 5.2.0, suivre aussi LIRE-MOI-5.2.0.md. Les correctifs de production, lots et PoinTrak 1.4.0 sont conservés. La messagerie annulée n’est pas incluse.

Correction import AP : parcours de la collection de lignes corrigé. Si une commande AP est déjà sélectionnée et que le formulaire n’a pas encore d’articles, Enregistrer termine l’import (avec confirmation du regroupement) avant de sauvegarder. Un double clic sur Enregistrer est ignoré pendant le traitement. Aucun SQL supplémentaire pour ce correctif.

Complément droits des commandes AP : exécuter également sql/v521-droits-commandes-ap.sql. Le créateur peut corriger sa commande même après 24 h ; les autres opérateurs ne peuvent pas la modifier. Seul l’administrateur peut la supprimer. APN immuable ; quantité minimale égale au total déjà produit et en cours. Les droits des autres sections et des impressions restent inchangés.

Validation automatique : exécuter sql/v521-validation-24h-creation.sql comme postgres. Le script active pg_cron et installe le travail logitrak-auto-validation-24h, exécuté chaque minute. Le délai est calculé sur expeditions.created_at + 24 heures, jamais sur date_envoi. L’heure de création est fixée par la base et conservée lors des modifications. Les envois déjà en attente depuis plus de 24 h seront concernés dès le prochain passage. Les envois invalides ne sont pas forcés et apparaissent dans Suivi & alertes pour l’administrateur. Un administrateur peut toujours modifier un envoi validé.
Si un ancien travail personnalisé de validation à 8 h existe déjà dans Supabase > Cron, le désactiver pour éviter deux règles concurrentes. Le nouveau script ne supprime aucun travail indépendant déjà présent.
La planification prend effet après exécution sur votre Supabase ; elle n’a pas été activée depuis cette session.

Correction validation automatique (alias) : si la colonne raison_blocage affiche « column reference l.expedition_id is ambiguous », exécuter sql/v521-correction-validation-alias.sql comme postgres. Il remplace uniquement le contrôle défectueux puis relance les envois échus. La table finale affiche le statut courant et les éventuelles erreurs de stock restantes. Aucun fichier de l’interface n’est à remplacer pour ce correctif serveur.
