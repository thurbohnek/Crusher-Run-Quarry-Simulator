#!/usr/bin/env bash
# Builds the native Android project from scratch (GitHub Actions, ubuntu). From Stable's android-app/scripts/prepare.sh.
# Nothing native is committed: the project is generated in <game>/.studio/android every time.
#
#   GAME=<game repo> VERSION_CODE=1 VERSION_NAME=1.0 [WITH_PURCHASES=1] [WITH_ADS=1] bash studio-kit/apps/android/scripts/prepare.sh
#
# Needs: <game>/dist/index.html, <game>/app-assets/android/res (python3 studio-kit/tools/app-icons.py),
# studio.config.json (android.package, name, background, admob.androidAppId).
set -euo pipefail
KIT=$(cd "$(dirname "$0")/../../.." && pwd)
GAME=${GAME:-$(pwd)}; GAME=$(cd "$GAME" && pwd)
. "$KIT/apps/common/cfg.sh"
VC=${VERSION_CODE:?set VERSION_CODE}; VN=${VERSION_NAME:-$(cfg version)}
PKG=$(cfg android.package); NAME=$(cfg name); BG=$(launch_bg); OR=$(cfg android.orientation portrait)
[ -n "$PKG" ] || { echo "studio.config.json: android.package missing" >&2; exit 1; }
PAGE="$GAME/$(cfg app.page "$(cfg game.out dist/index.html)")"   # the page the kit build wrote (game.out in studio.config.json)
[ -f "$PAGE" ] || { echo "Missing $PAGE – run node studio-kit/build/studio-build.mjs first" >&2; exit 1; }
echo "Android: $NAME $PKG $VN ($VC)"

WORK="$GAME/.studio/android"; rm -rf "$WORK"; mkdir -p "$WORK/www"
cp "$KIT/apps/android/package.json" "$WORK/"
cd "$WORK"
cp "$PAGE" www/index.html
# The game is served by the app itself at https://localhost (its own storage); newer builds come from site.live (runtime/50-live-update.js).
node -e 'const c={appId:process.argv[1],appName:process.argv[2],webDir:"www",backgroundColor:process.argv[3],
  server:{androidScheme:"https"},android:{backgroundColor:process.argv[3],appendUserAgent:"StudioGraneApp",webContentsDebuggingEnabled:false,allowMixedContent:false},
  loggingBehavior:"production"};require("fs").writeFileSync("capacitor.config.json",JSON.stringify(c,null,2))' "$PKG" "$NAME" "$BG"

npm install --no-audit --no-fund
if [ -n "${WITH_PURCHASES:-}" ]; then echo "::notice::With purchases (RevenueCat)"; npm install --no-audit --no-fund @revenuecat/purchases-capacitor; fi
if [ -n "${WITH_ADS:-}" ]; then
  ADMOB_ANDROID_APP_ID="${ADMOB_ANDROID_APP_ID:-$(cfg admob.androidAppId)}"; export ADMOB_ANDROID_APP_ID
  [ -n "$ADMOB_ANDROID_APP_ID" ] || { echo "WITH_ADS needs admob.androidAppId in studio.config.json" >&2; exit 1; }
  echo "::notice::With AdMob ($ADMOB_ANDROID_APP_ID)"; npm install --no-audit --no-fund @capacitor-community/admob@^8
fi

npx cap add android
npx cap sync android
APP=android/app; MAIN=$APP/src/main

# Package id and version.
sed -i -E "s/applicationId \"[^\"]+\"/applicationId \"$PKG\"/; s/versionCode [0-9]+/versionCode $VC/; s/versionName \"[^\"]+\"/versionName \"$VN\"/" $APP/build.gradle
grep -nE "applicationId|versionCode|versionName" $APP/build.gradle || true

# Orientation on phones (Android 16 ignores it on screens >= 600 dp, so the game must work both ways on tablets anyway).
if [ "$OR" != "any" ]; then sed -i -E "s#(<activity[^>]*android:name=\"\.MainActivity\")#\1 android:screenOrientation=\"$OR\"#" $MAIN/AndroidManifest.xml; fi
# Vibration (navigator.vibrate needs the permission inside the WebView).
grep -q "android.permission.VIBRATE" $MAIN/AndroidManifest.xml || sed -i -E 's#(<application)#<uses-permission android:name="android.permission.VIBRATE" />\n    \1#' $MAIN/AndroidManifest.xml

if [ -n "${WITH_ADS:-}" ]; then
  perl -0pi -e 's#(\n\s*<activity)#\n        <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="$ENV{ADMOB_ANDROID_APP_ID}"/>$1#' $MAIN/AndroidManifest.xml
  grep -q "com.google.android.gms.permission.AD_ID" $MAIN/AndroidManifest.xml || sed -i -E 's#(<application)#<uses-permission android:name="com.google.android.gms.permission.AD_ID" />\n    \1#' $MAIN/AndroidManifest.xml
  UNITY_ADAPTER="${UNITY_ADAPTER:-4.+}"; export UNITY_ADAPTER
  perl -0pi -e 's#(\ndependencies \{)#$1\n    implementation "com.google.ads.mediation:unity:$ENV{UNITY_ADAPTER}"#' $APP/build.gradle
  echo "::notice::With Unity Ads mediation adapter ($UNITY_ADAPTER)"
fi

# Full screen activity, icons, splash.
JDIR=$MAIN/java/$(echo "$PKG" | tr . /); mkdir -p "$JDIR"
find $MAIN/java -name MainActivity.java -delete
sed "s/__PACKAGE__/$PKG/" "$KIT/apps/android/native/MainActivity.java.tmpl" > "$JDIR/MainActivity.java"
R="$GAME/app-assets/android/res"
[ -d "$R" ] || { echo "Missing app-assets/android/res – run python3 studio-kit/tools/app-icons.py" >&2; exit 1; }
cp -r "$R/." $MAIN/res/
[ -f "$GAME/app-assets/android/splash.png" ] && find $MAIN/res -name 'splash.png' -exec cp "$GAME/app-assets/android/splash.png" {} \;
# Studio.grane intro on: the launch screen is only its background colour, the intro takes over from there
if [ "$(cfg intro)" = "true" ]; then node "$KIT/tools/solid-png.mjs" '#0E1330' "$WORK/solid-splash.png" 64; find $MAIN/res -name 'splash.png' -exec cp "$WORK/solid-splash.png" {} \;; fi
echo "Android project ready: $WORK/android"
