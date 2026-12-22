#!/bin/bash
# Assemble l'interface dans build/www, en deux versions choisies au demarrage par index.html :
#  app.js / app.css   : moderne (WebView Chrome 80 et plus), plus legere et plus rapide
#  app5.js / app5.css : ES5 sans variables CSS, pour la WebView d'origine d'Android 6 (Chrome 44)
set -e; cd "$(dirname "$0")"; ES=${ESBUILD:-../npm/node_modules/.bin/esbuild}; rm -rf build/www; mkdir -p build/www/lib
$ES www/js/main.js --bundle --target=es2017 --define:globalThis=window --charset=utf8 --outfile=build/www/app.js --log-level=warning
$ES www/js/webremote.js --bundle --target=es2017 --define:globalThis=window --charset=utf8 --outfile=build/www/remote.js --log-level=warning
cp www/index.html www/app.css www/remote.html www/logo.svg www/beau.js www/cine.js www/mhub-host.js build/www/; cp www/app.css build/www/remote.css; cp www/lib/* build/www/lib/
cp build/www/app.js build/www/m.js; cp build/www/app.css build/www/m.css
node es5.js; mv build/www/app.js build/www/app5.js; mv build/www/app.css build/www/app5.css; mv build/www/m.js build/www/app.js; mv build/www/m.css build/www/app.css
for f in app5 remote; do $ES build/www/$f.js --minify --target=es5 --charset=utf8 --allow-overwrite --outfile=build/www/$f.js --log-level=warning; done
$ES build/www/app.js --minify --target=chrome80 --charset=utf8 --allow-overwrite --outfile=build/www/app.js --log-level=warning
# Cible explicite : sans elle, esbuild ecrit des raccourcis recents (inset...) que les vieilles WebView ignorent
$ES build/www/app.css --minify --loader:.css=css --target=chrome80 --charset=utf8 --allow-overwrite --outfile=build/www/app.css --log-level=warning
$ES build/www/app5.css --minify --loader:.css=css --target=chrome44 --charset=utf8 --allow-overwrite --outfile=build/www/app5.css --log-level=warning
