#!/usr/bin/env bash
# Crusher Run · © 2026 Studio.grane. Builds the native Android project from scratch (GitHub Actions, ubuntu).
# Needs ../../rock-crusher.html (node build.js in the repo root first). Nothing under app/android/android is committed.
#   VERSION_CODE=1 VERSION_NAME=0.1 bash scripts/prepare.sh
# Based on Stable's android-app (thurbohnek/stable-src); swap for the shared studio kit when it is ready.
set -euo pipefail
cd "$(dirname "$0")/.."
VC=${VERSION_CODE:?set VERSION_CODE}
VN=${VERSION_NAME:?set VERSION_NAME}
PKG=app.grane.crusherrun
echo "Crusher Run Android: $VN ($VC), $PKG"

# 1. The game is built into the app (one self-contained HTML file, fonts included): fully offline.
rm -rf www && mkdir -p www
[ -f ../../rock-crusher.html ] || { echo "Missing rock-crusher.html - run node build.js first" >&2; exit 1; }
cp ../../rock-crusher.html www/index.html

# 1b. Money (studio kit runtime/40-ads.js, 45-iap.js): the plugins only when asked; the game shows nothing until the
#     server switches store_android / ads_android are on (studio_flags). Same steps as studio-kit/apps/android.
CFG=../../studio.config.json
if [ -n "${WITH_PURCHASES:-}" ]; then echo "::notice::With purchases (RevenueCat)"; npm install --no-audit --no-fund @revenuecat/purchases-capacitor; fi
if [ -n "${WITH_ADS:-}" ]; then
  ADMOB_ANDROID_APP_ID="${ADMOB_ANDROID_APP_ID:-$(node -p "require('$CFG').admob.androidAppId||''")}"; export ADMOB_ANDROID_APP_ID
  [ -n "$ADMOB_ANDROID_APP_ID" ] || { echo "WITH_ADS needs admob.androidAppId in studio.config.json" >&2; exit 1; }
  echo "::notice::With AdMob ($ADMOB_ANDROID_APP_ID)"; npm install --no-audit --no-fund @capacitor-community/admob@^8
fi

# 2. Fresh native project.
rm -rf android
npx cap add android
npx cap sync android
APP=android/app
MAIN=$APP/src/main

# 3. Package id and version.
sed -i -E "s/applicationId \"[^\"]+\"/applicationId \"$PKG\"/; s/versionCode [0-9]+/versionCode $VC/; s/versionName \"[^\"]+\"/versionName \"$VN\"/" $APP/build.gradle
grep -nE "applicationId|versionCode|versionName|targetSdk|compileSdk" $APP/build.gradle android/variables.gradle || true

# 4. Portrait only (the game is one 9:16 board). Android 16 ignores this on screens >= 600 dp; the game letterboxes there.
sed -i -E 's#(<activity[^>]*android:name="\.MainActivity")#\1 android:screenOrientation="portrait"#' $MAIN/AndroidManifest.xml
# 4b. Vibration (navigator.vibrate needs the permission in a WebView).
grep -q "android.permission.VIBRATE" $MAIN/AndroidManifest.xml || \
  sed -i -E 's#(<application)#<uses-permission android:name="android.permission.VIBRATE" />\n    \1#' $MAIN/AndroidManifest.xml
if [ -n "${WITH_ADS:-}" ]; then
  perl -0pi -e 's#(\n\s*<activity)#\n        <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="$ENV{ADMOB_ANDROID_APP_ID}"/>$1#' $MAIN/AndroidManifest.xml
  grep -q "com.google.android.gms.permission.AD_ID" $MAIN/AndroidManifest.xml || sed -i -E 's#(<application)#<uses-permission android:name="com.google.android.gms.permission.AD_ID" />\n    \1#' $MAIN/AndroidManifest.xml
  UNITY_ADAPTER="${UNITY_ADAPTER:-4.+}"; export UNITY_ADAPTER
  perl -0pi -e 's#(\ndependencies \{)#$1\n    implementation "com.google.ads.mediation:unity:$ENV{UNITY_ADAPTER}"#' $APP/build.gradle
  echo "::notice::With Unity Ads mediation adapter ($UNITY_ADAPTER)"
fi
grep -n "MainActivity\|uses-permission" $MAIN/AndroidManifest.xml

# 5. Full screen activity, icons, splash.
cp MainActivity.java $MAIN/java/app/grane/crusherrun/MainActivity.java
cp -r res/. $MAIN/res/
find $MAIN/res -name 'splash.png' -exec cp splash.png {} \;
echo "Android project ready"
