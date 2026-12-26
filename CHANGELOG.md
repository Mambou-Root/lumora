# Historique des versions

## 1.1.3 — 26 décembre 2026
- **Sources enregistrées pour de bon** : les listes IPTV (M3U, Xtream), le guide TV et les fiches des films sont gardés dans la mémoire permanente de l'app, et non plus dans le cache d'Android, que le système et les « nettoyeurs » de certaines TV vident (veille, manque de place). Au démarrage, Lumora ouvre la copie enregistrée sans aucune connexion. La mise à jour ne se fait que par le cercle de la source (ou « Actualiser »).
- Au démarrage, l'écran affiche « Ouverture de tes sources… — copie enregistrée sur cet appareil » au lieu de « Chargement », et le cercle ne tourne plus : il ne tourne que pendant une vraie synchronisation.
- Le guide TV n'est plus retéléchargé tout seul : il se met à jour avec le cercle de la source ; toutes les 6 h il est seulement relu depuis la copie.
- Les copies laissées par la 1.1.x dans le cache sont reprises sans retéléchargement. Supprimer une source efface sa copie.
- Téléphone : le cercle de synchronisation de l'écran Sources n'est plus étiré.

## 1.1.2 — 26 décembre 2026
- TV : sur l'affiche de l'accueil, les boutons « Lecture », « Ma liste » et « Infos » étaient coupés en bas quand le titre et le résumé du contenu étaient longs. Le résumé tient maintenant sur deux lignes, les titres longs sont un peu plus petits, et les boutons restent toujours entiers (testé du 32" au 55", et sur Android 6).
- Le préfixe de pays des listes IPTV (« FR| », « [FR] ») n'est plus affiché dans le titre de l'affiche.

## 1.1.1 — 25 décembre 2026
- **Mises à jour automatiques** : une fois par jour au plus, Lumora lit `version.json` sur GitHub et propose la nouvelle version (« Mettre à jour » / « Plus tard »). Le fichier est téléchargé avec reprise en cas de coupure, son empreinte SHA-256, son paquet, son numéro de version et sa signature sont vérifiés, puis l'installateur d'Android s'ouvre (Android 6 à 14). Réglages › À propos : « Rechercher une mise à jour » et interrupteur « Mises à jour automatiques ».
- Rien n'est installé sans l'accord de l'utilisateur ; une mise à jour signée avec une autre clé est refusée.
- Tous les correctifs de la 1.1.0 (grands écrans TV, synchronisation à la demande, direct, sources et sites).

## 1.1.0 — décembre 2026

**Correctifs du 25 décembre (grands écrans TV)**
- Accueil vide : le bloc central ne sort plus de l'écran
- La taille de l'interface suit la largeur et la hauteur de l'écran (TV avec barre système, formats non 16/9)
- Clavier à l'écran : plus de saisie en plein écran ; le champ en cours et les boutons restent visibles au-dessus du clavier
- Barres système cachées sur TV ; nouveau réglage « Marges de l'écran » pour les TV qui rognent les bords
- Couleur de profil choisie marquée d'une coche (plus de confusion avec la sélection de la télécommande)
- Sources : plus de resynchronisation automatique ; la copie enregistrée sert au démarrage, et un cercle sur la tuile de la source (accueil et écran Sources) lance la synchronisation ; date de dernière synchronisation affichée

**Correctifs du 22 décembre**
- TV : défilement de la liste des chaînes bloqué sur les box avec une ancienne WebView (avant Chrome 87)
- Android 6 : lecture HLS par le lecteur web réparée (fonctions des tableaux binaires ajoutées)
- Direct : une image figée (flux bloqué, horloge du direct remise à zéro) relance seule la chaîne ; démarrage des flux TS en direct plus rapide
- Sources et sites : modifier ou supprimer depuis l'écran Sources, l'écran Mes sites (bouton crayon) et les tuiles de l'accueil ; l'adresse d'un site peut être changée

**IPTV**
- La Régie : chaînes rangées par catégories, que l'on peut garder, masquer, personnaliser, trier, regrouper
- Aperçu de la chaîne sur TV et recherche de chaîne en TV en direct
- Téléphone : défilement corrigé, boutons chaîne précédente / suivante, balayage, liste des chaînes

**Lecture**
- Mode connexion faible (réserve adaptée au débit réel, version SD automatique)
- Changements de vidéo plus rapides : dernière image gardée, format mémorisé par source, chaînes voisines préparées, appuis rapides regroupés, adresse et moteur les plus rapides retenus

**Sites**
- Mode Beau corrigé (désactivation réelle, bouton Lire masqué), lecture sur la page du site
- Prise en charge des sites mHub

**Interface**
- Orbite et « Mes univers » pour revenir vite à l'accueil
- Deux interfaces : moderne (Chrome 80 et plus) et compatible Android 6
- Reconnaissance TV / téléphone, avec réglage « Type d'appareil »
- À propos : auteur, LinkedIn et support

## 1.0.0

Première version : sources M3U, Xtream et Stalker, guide et replay, lecteur, navigateur avec filtre de publicités, Mode Beau, téléphone comme télécommande.
