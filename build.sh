#!/bin/bash
# Compile et signe Lumora.apk. Ubuntu : apt install android-sdk-platform-23 aapt apksigner dalvik-exchange zipalign openjdk-21-jdk-headless
set -e; cd "$(dirname "$0")"; J=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}; ./bundle.sh
rm -rf build/cls build/apk build/assets; mkdir -p build/cls build/apk build/assets; cp -r build/www build/assets/; cp assets/hosts.bin assets/racines.pem build/assets/
javac -nowarn -source 8 -target 8 -bootclasspath "$J" -d build/cls src/app/lumora/tv/*.java 2>&1 | grep -E "error|erreur" && exit 1 || true
dalvik-exchange --dex --min-sdk-version=23 --output=build/apk/classes.dex build/cls
aapt package -f -M AndroidManifest.xml -S res -A build/assets -I "$J" -F build/u.apk
python3 pip_patch.py build/u.apk
(cd build/apk && aapt add ../u.apk classes.dex >/dev/null)
zipalign -f 4 build/u.apk build/a.apk
[ -f signature/lumora.jks ] || { mkdir -p signature; P=$(head -c 18 /dev/urandom | base64 | tr -d '/+='); echo "$P" > signature/mot-de-passe.txt; keytool -genkeypair -keystore signature/lumora.jks -storetype JKS -alias lumora -keyalg RSA -keysize 2048 -validity 12000 -storepass "$P" -keypass "$P" -dname "CN=Lumora" 2>/dev/null; }
V=$(grep -o 'versionName="[^"]*"' AndroidManifest.xml | cut -d'"' -f2)
apksigner sign --ks signature/lumora.jks --ks-pass file:signature/mot-de-passe.txt --out Lumora-$V.apk build/a.apk; ls -la Lumora-$V.apk
