# LogiTrak Mobile — distribution APK

Structure prête ; aucun APK n’a encore été fourni, modifié ou généré. Le nom de l’application est LogiTrak Mobile et le visuel réutilise le favicon LogiTrak.

## Adresses prévues après publication
- Page publique : https://logitrak.eureuquattlm.workers.dev/logitrak-mobile.html
- APK à adresse fixe, utilisée par le QR : https://logitrak.eureuquattlm.workers.dev/downloads/logitrak-mobile.apk
- Métadonnées de mise à jour : https://logitrak.eureuquattlm.workers.dev/downloads/logitrak-mobile-version.json

Les chemins sont calculés à partir du dossier de l’application : un autre domaine ou un sous-dossier fonctionne aussi. La page de téléchargement ne demande pas de connexion ; les données de l’usine restent protégées par la connexion normale de LogiTrak.

## Fichiers préparés
- logitrak-mobile.html : page de téléchargement publique et état de disponibilité.
- js/nos-apps.js : bouton commun Nos apps avec logo Android et choix PoinTrak / LogiTrak Mobile.
- js/logitrak-mobile-download.js : fenêtre de téléchargement, page autonome, lecture de la version et QR code.
- downloads/logitrak-mobile-version.json : contrat de version compatible dans ses noms de champs avec PoinTrak : packageName, versionCode, versionName, apk, notes. Le champ available permet de désactiver la distribution sans proposer un téléchargement cassé.
- js/vendor/qrcode.js et assets/logitrak-favicon-192.png : ressources existantes réutilisées.

## État initial
available = false ; packageName et versionName = null ; versionCode = 0. Ce zéro est un marqueur d’attente, pas la version d’un APK réel. Aucun faux fichier APK vide n’est inclus. Le bouton informe que l’APK attend sa publication et ne propose pas d’installation.

## Quand le premier APK sera fourni
1. Relever dans l’APK son package Android, son versionName et son versionCode réels.
2. Copier l’APK signé dans downloads/logitrak-mobile-VERSION.apk.
3. Copier exactement le même fichier sous downloads/logitrak-mobile.apk pour garder l’adresse du QR stable.
4. Vérifier que les deux fichiers sont accessibles publiquement en HTTPS. Puis renseigner les données réelles dans le JSON, avec apk = nom du fichier versionné et available = true.
5. Publier les APK avant le JSON. Le panneau vérifie que les deux fichiers existent avant de proposer le téléchargement.

Ne pas mélanger les fichiers avec PoinTrak. Les versions et les packages des deux applications sont indépendants.

## Pour les mises à jour suivantes
Garder le package et la clé de signature Android ; augmenter le versionCode à chaque version. Publier un nouvel APK versionné, actualiser l’alias fixe puis le JSON. Le champ apk contient seulement un nom de fichier, sans URL extérieure ni chemin.
Servir le JSON avec Cache-Control: no-store et application/json ; servir les APK avec application/vnd.android.package-archive. Ne pas rediriger ces fichiers vers une page de connexion ou le HTML de l’application. Si l’hébergeur met des fichiers en cache, purger le JSON et l’alias APK à chaque publication.

## Vérification depuis l’application Android
Le futur développeur Android doit intégrer la lecture de downloads/logitrak-mobile-version.json. Ignorer le document si available n’est pas true ; vérifier le packageName et comparer le versionCode publié à celui de l’application installée. Si le code distant est supérieur, proposer une mise à jour avec les notes et l’APK versionné résolu relativement au dossier downloads.
La présence du JSON ne crée pas à elle seule une notification dans l’APK : cette vérification doit être programmée dans LogiTrak Mobile. L’installation de la mise à jour reste confirmée par l’utilisateur Android.

## Mise à jour du site
Aucun nouveau script SQL ni changement de base n’est nécessaire pour cette structure. PoinTrak 1.4.2 reste inclus et inchangé. Les tests locaux couvrent l’état d’attente, les chemins en sous-dossier, le QR réel, la présence des deux APK, et le refus des métadonnées invalides. Aucune publication sur le serveur n’a été effectuée.
