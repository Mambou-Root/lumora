<p align="center"><img src="docs/logo.png" width="96" alt="Logo Lumora"></p>

<h1 align="center">Lumora</h1>

<p align="center"><b>Ton écran, tes sources.</b><br>
Lecteur IPTV et navigateur de streaming pour Android TV, box Android, téléphone et tablette.<br>
Android 6 minimum · Interface en français · Aucun contenu fourni</p>

<p align="center"><img src="docs/captures/apercu.png" alt="Aperçu de Lumora sur TV" width="860"></p>

## Présentation

Lumora lit **les sources que tu ajoutes toi-même** (abonnement IPTV, lien de playlist, sites web) dans une interface pensée comme les grandes plateformes de streaming : grandes affiches, rangées, reprise de lecture, guide des programmes.

Elle fonctionne aussi bien **à la télécommande** sur une TV que **au doigt** sur un téléphone, et reste utilisable sur les **connexions faibles**.

> Lumora ne fournit, n'héberge et ne recherche aucun contenu. Chaque utilisateur ajoute ses propres sources et reste responsable de leur légalité. Le Mode Beau ne contourne ni abonnement, ni paiement, ni verrou technique (DRM).

## Fonctionnalités

**IPTV**
- Sources **M3U**, **Xtream Codes** et **Stalker** (portail + adresse MAC de l'abonnement)
- TV en direct, films, séries, **guide TV (XMLTV)** et **replay**
- **La Régie** : chaînes rangées par catégories, que l'on peut garder, masquer, renommer, trier ou regrouper
- Aperçu de la chaîne sur TV, recherche de chaîne, chaîne précédente / suivante, dernière chaîne
- Changement de chaîne rapide : dernière image gardée à l'écran, chaînes voisines préparées, appuis rapides regroupés

**Lecture**
- Moteurs hls.js, mpegts.js, dash.js et lecteur natif Android, avec bascule automatique
- **Mode connexion faible** : démarrage en basse qualité, réserve adaptée au débit réel, version légère d'une chaîne (SD) choisie seule
- Sous-titres, pistes audio, qualité, image dans l'image, lecteur externe (VLC)
- Téléchargements reprenables depuis tes sources

**Navigateur**
- Sites ajoutés à l'accueil, filtre de publicités et de traqueurs
- **Mode Beau** : réaffiche la page d'un site dans le style de Lumora (désactivable site par site)
- Prise en charge des sites **mHub** (avec autorisation de l'utilisateur)

**Confort**
- Profils, favoris, « Ma liste », reprise de lecture
- **Téléphone comme télécommande** (QR code, même Wi-Fi), et télécommande web
- Reconnaissance automatique TV / téléphone, réglable à la main
- Deux interfaces dans l'APK : moderne pour les appareils à jour, compatible pour la WebView d'origine d'Android 6

## Captures

| Accueil (TV) | Chaînes par catégories | Lecture |
|---|---|---|
| <img src="docs/captures/06_accueil.png" width="280"> | <img src="docs/captures/44_chaines.png" width="280"> | <img src="docs/captures/21_zap.png" width="280"> |
| **Mode Beau** | **Guide TV** | **Téléphone** |
| <img src="docs/captures/30_beau.png" width="280"> | <img src="docs/captures/12_guide.png" width="280"> | <img src="docs/captures/50_tel.png" width="160"> |

## Installer

**Sur TV ou box Android**, avec l'app *Downloader* : tape le code **2134649**, puis installe.

| Code Downloader | Lien court |
|---|---|
| **2134649** | [aftv.news/2134649](http://aftv.news/2134649) |

Sans le code, tu peux aussi taper l'adresse directe :
```
https://github.com/Mambou-Root/lumora/raw/main/apk/Lumora.apk
```

**Sur téléphone ou tablette** : télécharge [Lumora.apk](apk/Lumora.apk) (version 1.1.3), ouvre-le et autorise « Installer des applications inconnues » si Android le demande.

Ensuite : crée un profil, puis ajoute ta source (lien M3U, Xtream ou Stalker).

**Mises à jour** : à partir de la 1.1.1, Lumora vérifie une fois par jour s'il existe une nouvelle version sur ce dépôt et te la propose. Tu confirmes, Android installe, et tes profils et sources sont conservés. La 1.1.0 n'a pas encore cette fonction : installe la 1.1.1 une fois à la main.

**Compatibilité** : Android 6.0 (API 23) et plus récent. Testé sur simulateur TV, téléphone et WebView d'Android 6 ; les retours sur de vrais appareils sont les bienvenus.

## Compiler soi-même

Sur Ubuntu 24.04, sans Android Studio :

```sh
sudo apt install android-sdk-platform-23 aapt apksigner dalvik-exchange zipalign openjdk-21-jdk-headless nodejs npm python3
mkdir ../npm && (cd ../npm && npm init -y && npm i esbuild typescript@5)
./build.sh
```

`build.sh` assemble l'interface (`bundle.sh`), compile le Java, puis signe l'APK. Au premier lancement, il crée une clé de signature dans `signature/` : **garde-la privée et sauvegarde-la**, sans elle tu ne pourras pas publier de mise à jour qui s'installe par-dessus. Ce dossier n'est jamais envoyé sur GitHub.

## Publier une nouvelle version

1. Augmente `versionCode` (et `versionName`) dans `AndroidManifest.xml`, puis `./build.sh`.
2. `python3 publier.py Lumora-X.Y.Z.apk "Nouveauté 1" "Nouveauté 2"` : copie l'APK dans `apk/`, calcule l'empreinte et écrit `version.json`.
3. `git add -A && git commit -m "Lumora X.Y.Z" && git push`. Les applications installées proposent la mise à jour dans la journée ; le code Downloader 2134649 donne aussi la nouvelle version.

## Tests

Les essais automatiques utilisent de fausses sources (M3U, Xtream, Stalker, mHub) et un faux site, sur ta machine :

```sh
sh test/medias.sh          # recrée les vidéos de test (ffmpeg)
pip install playwright      # navigateur de test
test/serveurs.sh            # démarre les faux serveurs (ports 9000 et 9001)
python3 test/t2.py          # exemple : zapping et reprise
```

`t7.py` et `t12.py vieux` simulent la WebView d'Android 6 ; `t10.py` et `t13.py` simulent une connexion 3G ; `t15.py` lit films, vidéos de site et chaînes en direct jusqu'au bout ; `t16.py` vérifie la modification et la suppression des sources et des sites ; `t17.py` simule 7 écrans TV (32" à 55" 4K, barre système, 16/10) ; `t18.py` vérifie qu'aucune source ne se resynchronise seule ; `t19.py` charge un compte Xtream de taille réelle (8 000 chaînes, 15 000 films) ; `t20.py` vérifie les mises à jour (proposition, « Plus tard », vérification à la main, échec, télécommande), `t21.py` vérifie que les boutons de l'affiche d'accueil restent entiers avec des titres et résumés longs, `t22.py` vérifie que les sources et le guide restent enregistrés (redémarrage et cache Android vidé = aucune connexion), et `test/java/MajTest.java` le téléchargement (reprise, empreinte).

## Organisation du code

| Dossier | Contenu |
|---|---|
| `src/app/lumora/tv/` | Cœur Android en Java : réseau, guide XMLTV, filtre de pubs, filtre DNS, lecteur natif, serveur de télécommande, pont mHub |
| `www/js/` | Interface : sources (`sources.js`), lecteur (`player.js`, `engine.js`), La Régie (`regie.js`, `cats.js`), navigateur (`browser.js`), télécommande (`remote.js`), compatibilité Android 6 (`old.js`), type d'appareil et contact (`support.js`) |
| `www/beau.js`, `www/cine.js` | Mode Beau et lecture sur la page d'un site |
| `test/` | Faux serveurs, faux site et essais automatiques |

## Feuille de route

- **1.2 (en réflexion)** : envoyer sa playlist à sa TV depuis un site web, avec le numéro et un code affichés par la TV. La playlist est chiffrée sur le téléphone avant l'envoi : seule la TV peut l'ouvrir. Hébergement gratuit (GitHub + Cloudflare).

## Support et auteur

- Conception et développement : **André Christ Bienvenu Mambou**, MTIACORE Congo (Brazzaville)
- LinkedIn : [andre-christ-bienvenu-mambou](https://www.linkedin.com/in/andre-christ-bienvenu-mambou-79aa5b365)
- Support : **sales.mtiacore@gmail.com**
- Un bug ou une idée ? Ouvre une [issue](../../issues).

## Licence

Lumora est un logiciel libre sous licence **GNU GPL v3** : tu peux l'utiliser, l'étudier, le modifier et le redistribuer, à condition que les versions modifiées restent libres sous la même licence. Voir [LICENSE](LICENSE).

### Composants tiers

hls.js, mpegts.js et jsQR (Apache 2.0) · dash.js (BSD-3) · qrcode-generator (MIT) · client mHub Addon Protocol (MIT, `www/js/mhub/`) · listes StevenBlack/hosts (MIT). Lumora n'est pas affiliée à mHub. Ce produit utilise l'API TMDB sans être approuvé ni certifié par TMDB.
