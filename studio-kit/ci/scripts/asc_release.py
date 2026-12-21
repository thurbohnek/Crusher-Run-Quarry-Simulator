# App Store Connect: prepare / submit a version from .github/asc/<VERSION>.json (see .github/workflows/asc-release.yml)
import os, time, json, jwt, requests
V = os.environ['VERSION']; STEP = os.environ.get('STEP', 'prepare')
CFG = json.load(open(os.path.join(os.environ.get('ASC_DIR', '.github/asc'), f'{V}.json')))
def _token():   # iat a minute back: a runner clock slightly ahead of Apple's gives 401 NOT_AUTHORIZED
    return jwt.encode({'iss': os.environ['ISSUER_ID'], 'iat': int(time.time()) - 60, 'exp': int(time.time()) + 1100, 'aud': 'appstoreconnect-v1'},
                      os.environ['KEY_P8'], algorithm='ES256', headers={'kid': os.environ['KEY_ID'], 'typ': 'JWT'})
H = {'Authorization': 'Bearer ' + _token(), 'Content-Type': 'application/json'}; B = 'https://api.appstoreconnect.apple.com'
LOG = []; ERR = []
_LAST = {'code': 0}
def _last_fail(): return _LAST['code'] >= 400
def log(s): LOG.append(s); print(s)
def req(m, p, body=None, ok=(200, 201, 204), **q):
    r = None
    for i in range(4):   # Apple's API sometimes times out: try again
        try:
            r = requests.request(m, B + p, headers=H, params=q, json=body, timeout=120)
            if r.status_code == 401 and i < 3:   # (9.12) Apple sometimes answers 401 for a valid key: new token, try again
                print('401 – new token, retry', m, p); H['Authorization'] = 'Bearer ' + _token(); time.sleep(5 * (i + 1)); continue
            break
        except requests.exceptions.RequestException as e:
            print('retry', m, p, e); time.sleep(10 * (i + 1))
    if r is None: ERR.append(f'{m} {p} -> no answer'); return None
    _LAST['code'] = r.status_code
    if r.status_code not in ok:
        msg = f'{m} {p} -> {r.status_code} {r.text[:400]}'; ERR.append(msg); print('ERR', msg); return None
    return r.json() if r.text else {}
def finish():
    out = LOG[:]
    chunks = []; cur = ''
    for s in out:
        if len(cur) + len(s) > 900: chunks.append(cur); cur = ''
        cur += ('' if not cur else ' | ') + s
    if cur: chunks.append(cur)
    for c in chunks[:7]: print('::notice::' + c)
    for e in ERR[:3]: print('::error::' + e)
    raise SystemExit(1 if ERR else 0)

app = req('GET', '/v1/apps', **{'filter[bundleId]': os.environ['BUNDLE_ID']})['data'][0]['id']
# 1. version
vs = req('GET', f'/v1/apps/{app}/appStoreVersions', **{'filter[versionString]': V, 'filter[platform]': 'IOS'})['data']
if vs: vid = vs[0]['id']; log(f'Version {V} exists ({vs[0]["attributes"]["appStoreState"]})')
else:
    r = req('POST', '/v1/appStoreVersions', {'data': {'type': 'appStoreVersions', 'attributes': {'platform': 'IOS', 'versionString': V, 'releaseType': 'AFTER_APPROVAL'},
                                                       'relationships': {'app': {'data': {'type': 'apps', 'id': app}}}}})
    if not r: finish()
    vid = r['data']['id']; log(f'Version {V} created (released automatically when approved)')
# step=testflight: give the build in <VERSION>.json to the external TestFlight groups (public links) and send it to
# Beta App Review, so a tester with an iPhone can install it (TestFlight purchases are sandbox: nothing is charged)
if STEP == 'testflight':
    bid = None
    for i in range(20):
        bs = req('GET', '/v1/builds', **{'filter[app]': app, 'filter[version]': CFG['build']})['data']
        if bs and bs[0]['attributes']['processingState'] == 'VALID': bid = bs[0]['id']; b0 = bs[0]; break
        time.sleep(45)
    if not bid: ERR.append(f'build {CFG["build"]} not processed yet'); finish()
    if b0['attributes'].get('usesNonExemptEncryption') is None:
        if req('PATCH', f'/v1/builds/{bid}', {'data': {'type': 'builds', 'id': bid, 'attributes': {'usesNonExemptEncryption': False}}}) is not None: log('Export compliance: no non-exempt encryption')
    wt = CFG.get('whatToTest') or CFG['whatsNew'].get('en-US')
    bl = (req('GET', f'/v1/builds/{bid}/betaBuildLocalizations') or {'data': []})['data']
    en = [x for x in bl if x['attributes']['locale'] == 'en-US']
    if en: req('PATCH', f'/v1/betaBuildLocalizations/{en[0]["id"]}', {'data': {'type': 'betaBuildLocalizations', 'id': en[0]['id'], 'attributes': {'whatsNew': wt}}})
    else: req('POST', '/v1/betaBuildLocalizations', {'data': {'type': 'betaBuildLocalizations', 'attributes': {'locale': 'en-US', 'whatsNew': wt}, 'relationships': {'build': {'data': {'type': 'builds', 'id': bid}}}}})
    log('What to Test set')
    for g in req('GET', '/v1/betaGroups', **{'filter[app]': app, 'limit': '50'})['data']:
        a = g['attributes']
        if a.get('isInternalGroup'): continue
        name = a.get('name'); link = f' – public link {a["publicLink"]}' if a.get('publicLinkEnabled') and a.get('publicLink') else ''
        inb = req('GET', f'/v1/betaGroups/{g["id"]}/relationships/builds', ok=(200, 404), limit='200') or {}
        if any(x.get('id') == bid for x in inb.get('data', [])): log(f'Build {CFG["build"]} already in group "{name}"' + link); continue
        # (8.12) Apple sometimes answers 404 "no resource of type builds" on the group side for a fresh build:
        # try the build side too, and wait a minute between tries (the build is often not ready for external testing yet)
        done = False
        for t in range(6):
            body = {'data': [{'type': 'builds', 'id': bid}]}
            if req('POST', f'/v1/betaGroups/{g["id"]}/relationships/builds', body, ok=(200, 201, 204, 404, 409, 422)) is not None and not _last_fail():
                done = True; break
            if req('POST', f'/v1/builds/{bid}/relationships/betaGroups', {'data': [{'type': 'betaGroups', 'id': g['id']}]}, ok=(200, 201, 204, 404, 409, 422)) is not None and not _last_fail():
                done = True; break
            log(f'group "{name}": Apple not ready for build {CFG["build"]} yet ({_LAST["code"]}) – try {t + 1}/6'); time.sleep(60)
        if done: log(f'Build {CFG["build"]} in group "{name}"' + link)
        else: ERR.append(f'could not add build {CFG["build"]} to group "{name}" (last answer {_LAST["code"]}) – add it in App Store Connect → TestFlight → {name} → Builds +')
    for x in req('GET', '/v1/builds', **{'filter[app]': app, 'filter[preReleaseVersion.version]': V, 'include': 'buildBetaDetail', 'limit': '10'}).get('included', []):
        if x['type'] == 'buildBetaDetails': log(f"build {x['id']}: external {x['attributes'].get('externalBuildState')}, internal {x['attributes'].get('internalBuildState')}")
    r = req('POST', '/v1/betaAppReviewSubmissions', {'data': {'type': 'betaAppReviewSubmissions', 'relationships': {'build': {'data': {'type': 'builds', 'id': bid}}}}}, ok=(200, 201, 409, 422))
    if r is not None:
        codes = [e.get('code', '') for e in r.get('errors', [])]
        if any('ANOTHER_BUILD_IN_REVIEW' in c for c in codes): log('Beta App Review: another build of this version is still in review – run step=testflight again when it is done')
        elif any('INVALID_QC_STATE' in c for c in codes): log('Beta App Review: build already submitted or reviewed (see states above)')
        elif codes: ERR.append('Beta App Review: ' + ', '.join(codes))
        else: log('Sent to Beta App Review' + (' (already sent)' if not r.get('data') else f' ({r["data"]["attributes"].get("betaReviewState")})'))
    finish()
# step=cancel: pull a version back out of Apple's review queue (WAITING_FOR_REVIEW) so screenshots/texts can be changed, then submit again
if STEP == 'cancel':
    subs = req('GET', '/v1/reviewSubmissions', **{'filter[app]': app, 'filter[platform]': 'IOS', 'filter[state]': 'WAITING_FOR_REVIEW,IN_REVIEW,UNRESOLVED_ISSUES'})['data']
    for sub in subs:
        r = req('PATCH', f'/v1/reviewSubmissions/{sub["id"]}', {'data': {'type': 'reviewSubmissions', 'id': sub['id'], 'attributes': {'canceled': True}}})
        if r is not None: log(f'Review submission {sub["id"]} canceled (was {sub["attributes"]["state"]})')
    if not subs: log('Nothing waiting for review')
    finish()
# step=release: press "Release" for a version Apple has approved (Ørjan, Nov 2: Claude may release once approved)
if STEP == 'release':
    st = req('GET', f'/v1/appStoreVersions/{vid}')['data']['attributes']['appStoreState']
    if st == 'PENDING_DEVELOPER_RELEASE':
        if req('POST', '/v1/appStoreVersionReleaseRequests', {'data': {'type': 'appStoreVersionReleaseRequests',
               'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': vid}}}}}) is not None:
            log(f'RELEASED: version {V} is going out on the App Store')
    else: log(f'Not released: version {V} is {st} (needs PENDING_DEVELOPER_RELEASE)')
    finish()
# 2. What's New + keywords
locs = req('GET', f'/v1/appStoreVersions/{vid}/appStoreVersionLocalizations', limit='50')['data']
done = []
for l in locs:
    lc = l['attributes']['locale']; at = {}
    wn = CFG['whatsNew'].get(lc) or CFG['whatsNew'].get(lc.split('-')[0]) or (CFG['whatsNew'].get('no') if lc.startswith(('no', 'nb')) else None)
    if wn: at['whatsNew'] = wn
    if lc in CFG.get('keywords', {}): at['keywords'] = CFG['keywords'][lc]
    if not at: log(f'No text for {lc}!'); ERR.append(f'missing What\'s New for {lc}'); continue
    if req('PATCH', f'/v1/appStoreVersionLocalizations/{l["id"]}', {'data': {'type': 'appStoreVersionLocalizations', 'id': l['id'], 'attributes': at}}) is not None: done.append(lc)
log(f"What's New set: {','.join(done)}" + (' + keywords' if CFG.get('keywords') else ''))
# 3. build
bid = None
for i in range(20):
    bs = req('GET', '/v1/builds', **{'filter[app]': app, 'filter[version]': CFG['build'], 'filter[preReleaseVersion.version]': V})['data']
    if bs and bs[0]['attributes']['processingState'] == 'VALID': bid = bs[0]['id']; break
    log(f'Build {CFG["build"]}: ' + (bs[0]['attributes']['processingState'] if bs else 'not found yet')) if i == 0 else None
    time.sleep(45)
cur = (req('GET', f'/v1/appStoreVersions/{vid}/build', ok=(200, 404)) or {}).get('data') or {}
if bid and cur.get('id') == bid: log(f'Build {CFG["build"]} already attached')
elif bid:
    if req('PATCH', f'/v1/appStoreVersions/{vid}/relationships/build', {'data': {'type': 'builds', 'id': bid}}) is not None: log(f'Build {CFG["build"]} attached')
else: ERR.append(f'build {CFG["build"]} not processed yet')
# 4. App Review details: copy from the previous version when missing
rd = req('GET', f'/v1/appStoreVersions/{vid}/appStoreReviewDetail', ok=(200, 404))
if not rd or not rd.get('data'):
    prev = [v for v in req('GET', f'/v1/apps/{app}/appStoreVersions', **{'filter[platform]': 'IOS', 'limit': '10'})['data'] if v['id'] != vid]
    src = None
    for v in prev:
        x = req('GET', f'/v1/appStoreVersions/{v["id"]}/appStoreReviewDetail', ok=(200, 404))
        if x and x.get('data'): src = x['data']['attributes']; break
    if src:
        at = {k: src.get(k) for k in ['contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail', 'notes']}; at['demoAccountRequired'] = False
        if req('POST', '/v1/appStoreReviewDetails', {'data': {'type': 'appStoreReviewDetails', 'attributes': at, 'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': vid}}}}}): log('Review details copied from the last version')
else:
    a = rd['data']['attributes']
    if a.get('demoAccountRequired'):
        req('PATCH', f'/v1/appStoreReviewDetails/{rd["data"]["id"]}', {'data': {'type': 'appStoreReviewDetails', 'id': rd['data']['id'], 'attributes': {'demoAccountRequired': False}}}); log('Sign-in required turned off')
    log('Review details present')
# 5. in-app events: deep links
evs = req('GET', f'/v1/apps/{app}/appEvents', limit='50') or {'data': []}
EV = []
for e in evs['data']:
    nm = e['attributes'].get('referenceName'); dl = CFG.get('events', {}).get(nm)
    if dl is None: continue
    if e['attributes'].get('deepLink') != dl:
        req('PATCH', f'/v1/appEvents/{e["id"]}', {'data': {'type': 'appEvents', 'id': e['id'], 'attributes': {'deepLink': dl}}})
    EV.append(e['id']); log(f'Event "{nm}": deep link {dl}, state {e["attributes"].get("eventState")}')
# 6. submit
if STEP == 'submit' and not ERR:
    subs = req('GET', '/v1/reviewSubmissions', **{'filter[app]': app, 'filter[platform]': 'IOS', 'filter[state]': 'READY_FOR_REVIEW'})['data']
    sid = subs[0]['id'] if subs else req('POST', '/v1/reviewSubmissions', {'data': {'type': 'reviewSubmissions', 'attributes': {'platform': 'IOS'}, 'relationships': {'app': {'data': {'type': 'apps', 'id': app}}}}})['data']['id']
    have = req('GET', f'/v1/reviewSubmissions/{sid}/items', limit='50', include='appStoreVersion,appEvent') or {'data': []}
    hv = json.dumps(have)
    if vid not in hv:
        req('POST', '/v1/reviewSubmissionItems', {'data': {'type': 'reviewSubmissionItems', 'relationships': {'reviewSubmission': {'data': {'type': 'reviewSubmissions', 'id': sid}}, 'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': vid}}}}})
    # First in-app purchases must go to review together with an app version: "iaps": ["product_id", ...] in <VERSION>.json.
    # (21.12) The purchase's own version is added to the SAME review draft (reviewSubmissionItems). Before, the script used
    # inAppPurchaseSubmissions, took Apple's 409 (refused) for OK and logged "submitted" - no purchase was ever sent.
    # Now: if a listed purchase is not in the draft, nothing is submitted.
    for pid in CFG.get('iaps', []):
        got = (req('GET', f'/v1/apps/{app}/inAppPurchasesV2', **{'filter[productId]': pid}) or {'data': []})['data']
        if not got: ERR.append(f'IAP {pid} not found'); continue
        iid = got[0]['id']; st = got[0]['attributes'].get('state')
        if st in ('APPROVED', 'WAITING_FOR_REVIEW', 'IN_REVIEW'): log(f'IAP {pid}: already {st}'); continue
        ivs = (req('GET', f'/v2/inAppPurchases/{iid}/versions', limit='20') or {'data': []})['data']
        iv = next((x for x in ivs if x['attributes'].get('state') in ('PREPARE_FOR_SUBMISSION', 'READY_FOR_REVIEW')), None)
        log(f'IAP {pid}: state {st}, versions ' + (','.join(str(x['attributes'].get('state')) for x in ivs) or 'none'))
        if not iv: ERR.append(f'IAP {pid}: no version that can be submitted'); continue
        its = json.dumps(req('GET', f'/v1/reviewSubmissions/{sid}/items', limit='50', include='inAppPurchaseVersion') or {})
        if iv['id'] not in its:
            r = req('POST', '/v1/reviewSubmissionItems', {'data': {'type': 'reviewSubmissionItems', 'relationships': {'reviewSubmission': {'data': {'type': 'reviewSubmissions', 'id': sid}}, 'inAppPurchaseVersion': {'data': {'type': 'inAppPurchaseVersions', 'id': iv['id']}}}}})
            if r is None: continue
        now = None
        for t in range(8):   # Apple updates the state a little later
            now = (req('GET', f'/v1/inAppPurchaseVersions/{iv["id"]}') or {}).get('data', {}).get('attributes', {}).get('state')
            if now == 'READY_FOR_REVIEW': break
            time.sleep(8)
        its = json.dumps(req('GET', f'/v1/reviewSubmissions/{sid}/items', limit='50', include='appStoreVersion,inAppPurchaseVersion') or {})
        if iv['id'] in its and vid in its: log(f'IAP {pid} is in the review draft with the version (state {now})')
        else: ERR.append(f'IAP {pid}: not in the review draft (version state {now}, purchase in draft {iv["id"] in its}, app version in draft {vid in its})')
    for eid in EV:
        if eid not in hv:
            req('POST', '/v1/reviewSubmissionItems', {'data': {'type': 'reviewSubmissionItems', 'relationships': {'reviewSubmission': {'data': {'type': 'reviewSubmissions', 'id': sid}}, 'appEvent': {'data': {'type': 'appEvents', 'id': eid}}}}})
    if not ERR:
        r = req('PATCH', f'/v1/reviewSubmissions/{sid}', {'data': {'type': 'reviewSubmissions', 'id': sid, 'attributes': {'submitted': True}}})
        if r: log(f'SUBMITTED for review: version {V} + {len(EV)} event(s), state {r["data"]["attributes"].get("state")}')
        for pid in CFG.get('iaps', []):   # what Apple says afterwards, not what we hoped for
            g = (req('GET', f'/v1/apps/{app}/inAppPurchasesV2', **{'filter[productId]': pid}) or {'data': []})['data']
            st = g[0]['attributes'].get('state') if g else 'not found'
            log(f'IAP {pid} after submit: {st}')
            if st not in ('WAITING_FOR_REVIEW', 'IN_REVIEW', 'APPROVED'): ERR.append(f'IAP {pid} was NOT sent to review (state {st})')
elif STEP == 'submit': log('Not submitted because of the errors below')
finish()
