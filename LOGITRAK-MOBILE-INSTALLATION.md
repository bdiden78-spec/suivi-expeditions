# LogiTrak Mobile 0.5.1 — intégration à LogiTrak 5.5.0

Le bouton Nos apps ouvre le choix PoinTrak / LogiTrak Mobile. L’APK signé fourni est présent, à l’identique, sous deux noms : downloads/logitrak-mobile.apk et downloads/logitrak-mobile-0.5.1.apk.

Adresses après publication :
- Page publique : https://logitrak.eureuquattlm.workers.dev/logitrak-mobile.html
- APK fixe du QR : https://logitrak.eureuquattlm.workers.dev/downloads/logitrak-mobile.apk
- Version : https://logitrak.eureuquattlm.workers.dev/downloads/logitrak-mobile-version.json
- Interface mobile web : https://logitrak.eureuquattlm.workers.dev/mobile.html

Version : 0.5.1 ; versionCode : 4 ; applicationId : dz.eurequat.logitrak.mobile ; Android minimum déclaré : 26 (Android 8).
SHA256 : 14b85bcd60aec3097c3e272d8da8aada41048c264c1f73e5266c4846e6d6ca8d
Taille : 2171612 octets.
Aucun changement binaire, signature ou recompilation de l’APK. Les clés privées de signature restent hors de cette livraison.

Le fichier JSON est compatible avec le vérificateur déjà intégré à l’APK (applicationId, versionCode, versionName, apkUrl, notes) et le panneau web (available, packageName, apk). Il conserve également sha256, size et minAndroid. Le prochain APK devra garder l’applicationId et la clé de signature, augmenter versionCode au-delà de 4 et actualiser les versions dans son code Android.
Publier d’abord le nouvel APK versionné et sa copie fixe, puis le JSON avec le SHA256 et la taille corrects. Servir le JSON sans cache et avec le type application/json ; les APK avec application/vnd.android.package-archive. Vérifier leur accès public HTTPS sans redirection de connexion.
La mise à jour est proposée si le versionCode distant dépasse celui de l’APK installé ; Android demande confirmation de l’installation. Aucune installation silencieuse. Tester ce parcours sur téléphone ; la vérification du hash a été faite sur les fichiers fournis, pas sur un téléchargement depuis votre serveur.

Les comptes Alger non administrateurs sont enregistrés comme visionnaires : leurs écritures métier sont refusées dans la base. Les nouveaux libellés de site et restrictions visuelles ont été ajoutés au site web ; l’APK fourni conserve ses écrans embarqués jusqu’à une prochaine reconstruction par son développeur.
La partie mobile web et le transfert de brouillon vers envois.html sont inclus, en conservant la navigation récente Nos apps et les fonctions de stock/colisage 5.5.0.
