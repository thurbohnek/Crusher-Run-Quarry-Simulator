#!/usr/bin/env bash
# Is Google's Unity Ads adapter really inside the built app? (1.4.16)   bash check_adapter.sh <path to App.app>
set -euo pipefail
n=$(otool -ov "$1/App" 2>/dev/null | grep -cE 'name +0x[0-9a-f]+ GADMediationAdapterUnity' || true)
[ "$n" -gt 0 ] || { echo "::error::The Unity Ads adapter is not in the app (GADMediationAdapterUnity). See -ObjC in prepare.sh."; exit 1; }
echo "::notice::Unity Ads adapter is in the app (program $(( $(stat -f %z "$1/App") / 1048576 )) MB)"
