# Signature Boumediene — kit réutilisable

Texte : Designed by Boumediene © 2026 • version • Tous droits réservés.
Carreaux inclinés à coins arrondis : vert #006233, rouge #D21034, blanc #FFFFFF.
Contour identique sur les trois : bleu ciel #38BDF8, 1 pixel sur le web.
La couleur du texte suit celle du projet. Aucune police externe ni dépendance réseau.

## Site web / WebView

Copier web/signature-boumediene.js dans le projet puis ajouter :

<script src="signature-boumediene.js"></script>
<boumediene-signature app="PoinTrak" version="1.4.2" year="2026"></boumediene-signature>

Adapter seulement app, version et year. Sans version, aucun numéro n’est affiché ; sans year, l’année actuelle est utilisée. Ouvrir web/exemples.html pour voir les exemples clair et sombre. Le composant respecte la préférence de réduction des animations.

## Projet Android natif

Copier les fichiers de android/res dans les dossiers res correspondants. Inclure le layout :

<include layout="@layout/signature_boumediene" />

Renseigner le TextView signature_version avec la version du projet (par exemple « v1.4.2 » pour PoinTrak). Les textes utilisent la couleur secondaire du thème Android, donc s’adaptent au clair/sombre. L’année est à adapter dans le XML.

Le kit ne modifie pas un APK déjà signé : il doit être intégré au projet Android avant compilation. La 1.4.2 fournie reste inchangée.
