# LogiTrak 5.3.4 — Nos apps

Depuis la 5.3.3 : remplacer les fichiers de l’application et recharger avec Ctrl + F5. Aucun nouveau SQL.
Si vous venez directement de la 5.3.0 et n’avez jamais exécuté la migration 5.3.1, exécuter uniquement sql/v531-production.sql avant de publier les fichiers. Ne pas rejouer les scripts historiques.

L’en-tête affiche désormais un seul bouton Nos apps, accompagné du logo Android de la bibliothèque d’icônes déjà utilisée. Il remplace les deux boutons PoinTrak et LogiTrak Mobile.
Le bouton ouvre un choix entre PoinTrak (pointage des employés) et LogiTrak Mobile. Chaque choix ouvre la fenêtre de téléchargement et son QR code. PoinTrak 1.4.2 est inchangé. LogiTrak Mobile attend son APK : aucun faux téléchargement n’est proposé.
La page publique logitrak-mobile.html et les chemins de distribution Android préparés en 5.3.3 restent identiques. Les versions des APK sont indépendantes de la version du site.

Fichiers principaux de cette modification : js/nav.js, js/nos-apps.js, js/pointrak-download.js, js/logitrak-mobile-download.js et css/style.css. Les pages ont également reçu les références de version 5.3.4.
Les scripts de téléchargement se chargent au choix de l’application et ne créent plus de boutons individuels dans l’en-tête. La page autonome LogiTrak Mobile reste accessible sans ouvrir le menu.

Vérifications locales : un seul bouton, deux choix nommés, ouverture du bon téléchargement, QR PoinTrak, APK LogiTrak en attente, chargement unique de chaque module et validation des scripts/ressources. Les protections contre une fiche de version invalide ou un APK absent restent testées. Pas de publication sur le serveur ni modification de la base depuis cette session.
