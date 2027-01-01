#!/usr/bin/env bash
# Builds the native iOS project from scratch on a Mac (GitHub Actions macOS runner). From Stable's ios-app/scripts/prepare.sh.
# Nothing native is committed: the project is generated in <game>/.studio/ios every time.
#
#   GAME=<game repo> BUILD_NUMBER=42 [WITH_PURCHASES=1] [WITH_ADS=1] bash studio-kit/apps/ios/scripts/prepare.sh
#
# Needs: <game>/dist/index.html (node studio-kit/build/studio-build.mjs), <game>/app-assets/ios/AppIcon-1024.png and
# splash-2732.png (python3 studio-kit/tools/app-icons.py), studio.config.json (ios.bundleId, name, urlScheme, admob.iosAppId).
set -euo pipefail
KIT=$(cd "$(dirname "$0")/../../.." && pwd)
GAME=${GAME:-$(pwd)}; GAME=$(cd "$GAME" && pwd)
. "$KIT/apps/common/cfg.sh"

BUNDLE=$(cfg ios.bundleId); NAME=$(cfg name); SCHEME=$(cfg urlScheme); BG=$(launch_bg)
FAMILY=$(cfg ios.deviceFamily '1,2'); PHONE_OR=$(cfg ios.phoneOrientations Portrait)
VERSION=${VERSION:-$(cfg version)}; BUILD_NUMBER=${BUILD_NUMBER:-1}
[ -n "$BUNDLE" ] || { echo "studio.config.json: ios.bundleId missing" >&2; exit 1; }
PAGE="$GAME/$(cfg app.page "$(cfg game.out dist/index.html)")"   # the page the kit build wrote (game.out in studio.config.json)
[ -f "$PAGE" ] || { echo "Missing $PAGE – run node studio-kit/build/studio-build.mjs first" >&2; exit 1; }
echo "iOS: $NAME $BUNDLE version $VERSION ($BUILD_NUMBER)"

WORK="$GAME/.studio/ios"; rm -rf "$WORK"; mkdir -p "$WORK"
cp "$KIT/apps/ios/package.json" "$WORK/"
cd "$WORK"
node -e 'const c={appId:process.argv[1],appName:process.argv[2],webDir:"www",backgroundColor:process.argv[3],
  ios:{contentInset:"never",backgroundColor:process.argv[3],scrollEnabled:false,allowsLinkPreview:false,limitsNavigationsToAppBoundDomains:false}};
  require("fs").writeFileSync("capacitor.config.json",JSON.stringify(c,null,2))' "$BUNDLE" "$NAME" "$BG"

# 1. Web content: the same single-file game as on the website.
mkdir -p www && cp "$PAGE" www/index.html
npm install --no-audit --no-fund
if [ -n "${WITH_PURCHASES:-}" ]; then echo "::notice::With purchases (RevenueCat)"; npm install --no-audit --no-fund @revenuecat/purchases-capacitor; fi
if [ -n "${WITH_ADS:-}" ]; then
  ADMOB_IOS_APP_ID="${ADMOB_IOS_APP_ID:-$(cfg admob.iosAppId)}"
  [ -n "$ADMOB_IOS_APP_ID" ] || { echo "WITH_ADS needs admob.iosAppId in studio.config.json (ca-app-pub-...~...)" >&2; exit 1; }
  echo "::notice::With AdMob ($ADMOB_IOS_APP_ID)"; npm install --no-audit --no-fund @capacitor-community/admob@^8
fi

# 2. Fresh native project.
npx cap add ios
npx cap sync ios
APP=ios/App/App; PLIST=$APP/Info.plist; PBX=ios/App/App.xcodeproj/project.pbxproj; PB=/usr/libexec/PlistBuddy

# 3. Info.plist. iPad: all four orientations, resizable (Apple requires it; UIRequiresFullScreen is deprecated).
$PB -c "Set :CFBundleDisplayName $NAME" "$PLIST"
$PB -c "Delete :UISupportedInterfaceOrientations" "$PLIST"
$PB -c "Add :UISupportedInterfaceOrientations array" "$PLIST"
i=0; for o in ${PHONE_OR//,/ }; do $PB -c "Add :UISupportedInterfaceOrientations:$i string UIInterfaceOrientation$o" "$PLIST"; i=$((i+1)); done
$PB -c "Delete :UISupportedInterfaceOrientations~ipad" "$PLIST" || true
$PB -c "Add :UISupportedInterfaceOrientations~ipad array" "$PLIST"
for o in Portrait PortraitUpsideDown LandscapeLeft LandscapeRight; do $PB -c "Add :UISupportedInterfaceOrientations~ipad:0 string UIInterfaceOrientation$o" "$PLIST"; done
$PB -c "Delete :UIRequiredDeviceCapabilities" "$PLIST"
$PB -c "Add :UIRequiredDeviceCapabilities array" "$PLIST"
$PB -c "Add :UIRequiredDeviceCapabilities:0 string arm64" "$PLIST"
$PB -c "Delete :UIRequiresFullScreen" "$PLIST" || true
$PB -c "Add :UIStatusBarHidden bool true" "$PLIST"
$PB -c "Set :UIViewControllerBasedStatusBarAppearance false" "$PLIST"
$PB -c "Add :ITSAppUsesNonExemptEncryption bool false" "$PLIST"
# URL scheme <urlScheme>:// for deep links (App Store In-App Events need one)
if [ -n "$SCHEME" ]; then
  $PB -c "Add :CFBundleURLTypes array" "$PLIST" 2>/dev/null || true
  $PB -c "Add :CFBundleURLTypes:0 dict" "$PLIST"
  $PB -c "Add :CFBundleURLTypes:0:CFBundleURLName string $BUNDLE" "$PLIST"
  $PB -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$PLIST"
  $PB -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string $SCHEME" "$PLIST"
fi
if [ -n "${WITH_ADS:-}" ]; then
  $PB -c "Add :GADApplicationIdentifier string $ADMOB_IOS_APP_ID" "$PLIST"
  $PB -c "Add :NSUserTrackingUsageDescription string $(cfg ios.trackingText 'Your data will be used to show you more relevant ads. The game stays free either way.')" "$PLIST"
  $PB -c "Add :SKAdNetworkItems array" "$PLIST"
  $PB -c "Add :SKAdNetworkItems:0 dict" "$PLIST"
  $PB -c "Add :SKAdNetworkItems:0:SKAdNetworkIdentifier string cstr6suwn9.skadnetwork" "$PLIST"
fi

# 4. Build settings.
sed -i '' \
  -e "s/PRODUCT_BUNDLE_IDENTIFIER = [^;]*;/PRODUCT_BUNDLE_IDENTIFIER = $BUNDLE;/" \
  -e "s/TARGETED_DEVICE_FAMILY = [^;]*;/TARGETED_DEVICE_FAMILY = \"$FAMILY\";/" \
  -e "s/MARKETING_VERSION = [^;]*;/MARKETING_VERSION = $VERSION;/" \
  -e "s/CURRENT_PROJECT_VERSION = [^;]*;/CURRENT_PROJECT_VERSION = $BUILD_NUMBER;/" \
  "$PBX"

# 5. Icon and launch screen.
A="$GAME/app-assets/ios"
[ -f "$A/AppIcon-1024.png" ] || { echo "Missing app-assets/ios/AppIcon-1024.png – run python3 studio-kit/tools/app-icons.py" >&2; exit 1; }
cp "$A/AppIcon-1024.png" "$APP/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
for f in "$APP"/Assets.xcassets/Splash.imageset/*.png; do cp "$A/splash-2732.png" "$f"; done
# Studio.grane intro on: the launch screen is only its background colour, the intro takes over from there
if [ "$(cfg intro)" = "true" ]; then node "$KIT/tools/solid-png.mjs" '#0E1330' "$WORK/solid-splash.png" 64; for f in "$APP"/Assets.xcassets/Splash.imageset/*.png; do cp "$WORK/solid-splash.png" "$f"; done; fi

# 6. Privacy manifest (game-specific copy in app-assets/ios wins).
PM="$A/PrivacyInfo.xcprivacy"; [ -f "$PM" ] || PM="$KIT/apps/ios/native/PrivacyInfo.xcprivacy"
cp "$PM" "$APP/PrivacyInfo.xcprivacy"
gem list -i xcodeproj >/dev/null || gem install xcodeproj --no-document --user-install
ruby "$KIT/apps/ios/scripts/add_resource.rb" ios/App/App.xcodeproj App/PrivacyInfo.xcprivacy

# 7. AdMob mediation: Unity Ads adapter + Unity's SKAdNetwork ids.
if [ -n "${WITH_ADS:-}" ]; then
  python3 "$KIT/apps/ios/scripts/unity_mediation.py" ios/App/CapApp-SPM/Package.swift "$PLIST" || echo "::warning::Unity mediation not added"
  # (1.4.16) -ObjC: nothing in the app names the adapter class (the ads SDK looks it up by name), so without this flag the
  # linker leaves the adapter out and Unity never gets a bid request from iPhones (AdMob: 0 of 6,379, Dec 2026).
  sed -i '' -e "s/PRODUCT_BUNDLE_IDENTIFIER = $BUNDLE;/PRODUCT_BUNDLE_IDENTIFIER = $BUNDLE; OTHER_LDFLAGS = (\"\$(inherited)\", \"-ObjC\"); /" "$PBX"
  grep -q -- '-ObjC' "$PBX" || { echo "::error::-ObjC was not added to the Xcode project" >&2; exit 1; }
fi

# 8. Age signals (Apple DeclaredAgeRange) entitlement. The archive is built unsigned; ios.yml puts it in the signature.
cat > "$APP/App.entitlements" <<'ENT'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>com.apple.developer.declared-age-range</key><true/>
</dict></plist>
ENT
sed -i '' -e "s/PRODUCT_BUNDLE_IDENTIFIER = $BUNDLE;/PRODUCT_BUNDLE_IDENTIFIER = $BUNDLE; CODE_SIGN_ENTITLEMENTS = App\/App.entitlements;/" "$PBX"

echo "::notice::Native plugins: $(grep -o 'name: \"[A-Za-z]*\"' ios/App/CapApp-SPM/Package.swift | tr '\n' ' ')"
echo "iOS project ready: $WORK/ios/App/App.xcodeproj"
