#!/bin/bash
# on a Mac: builds the small app, runs it on an iPhone simulator ($1 = part of its name) and leaves log.txt and pictures in $2
set -e
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$2; mkdir -p "$OUT"; APP=$OUT/CR.app; rm -rf "$APP"; mkdir -p "$APP"
SDK=$(xcrun --sdk iphonesimulator --show-sdk-path)
xcrun swiftc -O -parse-as-library -sdk "$SDK" -target "$(uname -m | sed s/aarch64/arm64/)-apple-ios17.0-simulator" "$HERE/main.swift" -o "$APP/CR"
cp "$HERE/drive.js" jobs.json new.html old.html "$APP/"
cat > "$APP/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>CFBundleExecutable</key><string>CR</string><key>CFBundleIdentifier</key><string>app.grane.crtest</string><key>CFBundleName</key><string>CR</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleVersion</key><string>1</string><key>CFBundleShortVersionString</key><string>1</string><key>LSRequiresIPhoneOS</key><true/><key>UILaunchScreen</key><dict/><key>UISupportedInterfaceOrientations</key><array><string>UIInterfaceOrientationPortrait</string></array><key>MinimumOSVersion</key><string>17.0</string></dict></plist>
P
codesign -s - --force "$APP" || true
U=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices'];p=[(k,x) for k,v in d.items() if 'iOS' in k for x in v if x['name'].startswith('iPhone')]
b=[q for q in p if '$1' in q[1]['name']] or p
print(b[-1][1]['udid'],b[-1][1]['name'],b[-1][0].split('.')[-1])")
echo "PHONE $U" | tee "$OUT/log.txt"; U=${U%% *}
xcrun simctl boot "$U"; xcrun simctl bootstatus "$U" -b > /dev/null; sleep 20; xcrun simctl install "$U" "$APP"
( xcrun simctl launch --console-pty --terminate-running-process "$U" app.grane.crtest 2>&1 || true ) | while IFS= read -r L; do
  L=${L%$'\r'}; case "$L" in *CR\|*) ;; *) continue;; esac; L=${L#*CR|}; echo "$L" | tee -a "$OUT/log.txt"
  case "$L" in
    *" SHOT "*) xcrun simctl io "$U" screenshot "$OUT/$(echo "$L" | sed 's/ SHOT /-/; s/ /_/g').png" > /dev/null 2>&1 < /dev/null || true;;
    *GOAWAY) (sleep 1; xcrun simctl launch "$U" com.apple.Preferences; sleep 4; xcrun simctl launch "$U" app.grane.crtest) > /dev/null 2>&1 < /dev/null & ;;
    END) xcrun simctl terminate "$U" app.grane.crtest < /dev/null || true; break;;
  esac
done
rm -rf "$APP"; xcrun simctl shutdown "$U" || true
