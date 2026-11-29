# AdMob mediation on iOS: Google's Unity Ads adapter as a Swift package next to the AdMob plugin, plus Unity's
# SKAdNetwork ids in Info.plist (from Stable's prepare.sh, Nov 4). The ad sources are switched on in AdMob → Mediation.
#   python3 unity_mediation.py ios/App/CapApp-SPM/Package.swift ios/App/App/Info.plist
import json, sys, urllib.request, plistlib
pkgfile, plist = sys.argv[1], sys.argv[2]
s = open(pkgfile).read()
pkg = '        .package(url: "https://github.com/googleads/googleads-mobile-ios-mediation-unity.git", revision: "188967a5c062987496cd276b83dc25e84f87d9a6")   /* tag 4.21.000 = adapter 4.21.0.0 */,\n'
prod = '                .product(name: "UnityAdapterTarget", package: "googleads-mobile-ios-mediation-unity"),\n'
i = s.index('dependencies: [') + len('dependencies: [\n'); s = s[:i] + pkg + s[i:]
j = s.index('dependencies: [', i + len(pkg)) + len('dependencies: [\n'); s = s[:j] + prod + s[j:]
open(pkgfile, 'w').write(s); print('Unity adapter added to', pkgfile)
d = plistlib.load(open(plist, 'rb'))
have = {x['SKAdNetworkIdentifier'].lower() for x in d.get('SKAdNetworkItems', [])}
ids = ['4dzt52r2t5.skadnetwork']
try:
    j = json.load(urllib.request.urlopen('https://skan.mz.unity3d.com/v3/partner/skadnetworks.plist.json', timeout=20))
    def walk(x):
        if isinstance(x, str) and x.lower().endswith('.skadnetwork'): ids.append(x)
        elif isinstance(x, dict): [walk(v) for v in x.values()]
        elif isinstance(x, list): [walk(v) for v in x]
    walk(j)
except Exception as e:
    print('::warning::Unity SKAdNetwork list fetch failed:', e)
for i in ids:
    if i and i.lower() not in have:
        d.setdefault('SKAdNetworkItems', []).append({'SKAdNetworkIdentifier': i.lower()}); have.add(i.lower())
plistlib.dump(d, open(plist, 'wb')); print('SKAdNetwork ids now', len(d['SKAdNetworkItems']))
print('::notice::With Unity Ads mediation adapter 4.21.0')
