# App Store Connect: the store listing of a (first) version from .github/asc/listing.json, without the web UI.
#   texts (description, keywords, promotional text, support/marketing URL), subtitle + privacy URL, categories,
#   copyright, content rights, age rating (every unanswered question = none/no, plus overrides), App Review contact,
#   attach the newest processed build. Nothing is sent to review (that is studio-asc-release.yml step=submit).
# listing.json: {"version":"1.0","locales":{"en-US":{"description","keywords","promotionalText","subtitle",
#   "supportUrl","marketingUrl","privacyPolicyUrl"}},"primaryCategory":"GAMES","primarySubcategoryOne":"GAMES_ARCADE",
#   "secondaryCategory":"GAMES"?,"copyright":"2026 Studio.grane","age":{"violenceCartoonOrFantasy":"INFREQUENT_OR_MILD"},
#   "review":{"contactFirstName","contactLastName","contactPhone","contactEmail","notes"}}
import os, time, json, jwt, requests
CFG = json.load(open(os.environ.get('LISTING', '.github/asc/listing.json')))
V = os.environ.get('VERSION') or CFG['version']   # (Dec 8) the version from the workflow input, so later versions get the store texts too
tok = jwt.encode({'iss': os.environ['ISSUER_ID'], 'iat': int(time.time()), 'exp': int(time.time()) + 1100, 'aud': 'appstoreconnect-v1'},
                 os.environ['KEY_P8'], algorithm='ES256', headers={'kid': os.environ['KEY_ID'], 'typ': 'JWT'})
H = {'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'}; B = 'https://api.appstoreconnect.apple.com'
LOG = []; ERR = []
def log(s): LOG.append(s); print(s)
def req(m, p, body=None, ok=(200, 201, 204), quiet=False, **q):
    r = None
    for i in range(4):
        try: r = requests.request(m, B + p, headers=H, params=q, json=body, timeout=120); break
        except requests.exceptions.RequestException as e: print('retry', m, p, e); time.sleep(10 * (i + 1))
    if r is None: ERR.append(f'{m} {p} -> no answer'); return None
    if r.status_code not in ok:
        msg = f'{m} {p} -> {r.status_code} {r.text[:500]}'
        if not quiet: ERR.append(msg)
        print('ERR', msg); return None
    return r.json() if r.text else {}
def patch(kind, id_, at, quiet=False):
    return req('PATCH', f'/v1/{kind}/{id_}', {'data': {'type': kind, 'id': id_, 'attributes': at}}, quiet=quiet)

app = req('GET', '/v1/apps', **{'filter[bundleId]': os.environ['BUNDLE_ID']})['data'][0]['id']
vs = req('GET', f'/v1/apps/{app}/appStoreVersions', **{'filter[versionString]': V, 'filter[platform]': 'IOS'})['data']
if not vs: print(f'::error::version {V} not found'); raise SystemExit(1)
vid = vs[0]['id']; log(f'Version {V}: {vs[0]["attributes"]["appStoreState"]}')

# 1. version texts per locale
locs = req('GET', f'/v1/appStoreVersions/{vid}/appStoreVersionLocalizations', limit='50')['data']
for lc, t in CFG['locales'].items():
    at = {k: t[k] for k in ['description', 'keywords', 'promotionalText', 'supportUrl', 'marketingUrl'] if t.get(k)}
    l = next((x for x in locs if x['attributes']['locale'] == lc), None)
    if l: ok = patch('appStoreVersionLocalizations', l['id'], at)
    else: ok = req('POST', '/v1/appStoreVersionLocalizations', {'data': {'type': 'appStoreVersionLocalizations', 'attributes': dict(at, locale=lc),
                   'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': vid}}}}})
    log(f'{lc} texts ' + ('set' if ok is not None else 'FAILED'))
# 2. copyright
if CFG.get('copyright') and patch('appStoreVersions', vid, {'copyright': CFG['copyright']}) is not None: log('copyright set')
# 3. app info: subtitle, privacy URL, categories, age rating
ai = next(a for a in req('GET', f'/v1/apps/{app}/appInfos')['data'] if a['attributes'].get('appStoreState') not in ('READY_FOR_SALE', 'READY_FOR_DISTRIBUTION'))
ails = req('GET', f'/v1/appInfos/{ai["id"]}/appInfoLocalizations', limit='50')['data']
for lc, t in CFG['locales'].items():
    at = {k: t[k] for k in ['subtitle', 'privacyPolicyUrl'] if t.get(k)}
    if t.get('name') and lc != 'en-US': at['name'] = t['name']   # store name per language (en-US name is the app's own name)
    l = next((x for x in ails if x['attributes']['locale'] == lc), None)
    if l and at: log(f'{lc} subtitle/privacy ' + ('set' if patch('appInfoLocalizations', l['id'], at) is not None else 'FAILED'))
    elif not l and at.get('name'):
        r = req('POST', '/v1/appInfoLocalizations', {'data': {'type': 'appInfoLocalizations', 'attributes': dict(at, locale=lc),
                'relationships': {'appInfo': {'data': {'type': 'appInfos', 'id': ai['id']}}}}})
        log(f'{lc} app info ' + ('created' if r is not None else 'FAILED'))
rel = {}
for k in ['primaryCategory', 'primarySubcategoryOne', 'primarySubcategoryTwo', 'secondaryCategory', 'secondarySubcategoryOne']:
    if CFG.get(k): rel[k] = {'data': {'type': 'appCategories', 'id': CFG[k]}}
if rel:
    r = req('PATCH', f'/v1/appInfos/{ai["id"]}', {'data': {'type': 'appInfos', 'id': ai['id'], 'relationships': rel}})
    log('categories ' + ('set' if r is not None else 'FAILED'))
    if r is None:
        subs = req('GET', '/v1/appCategories/GAMES/subcategories', limit='50') or {'data': []}
        log('valid GAMES subcategories: ' + ','.join(x['id'] for x in subs['data']))
d = req('GET', f'/v1/appInfos/{ai["id"]}/ageRatingDeclaration')['data']
over = CFG.get('age', {}); skip = {'kidsAgeBand', 'koreaAgeRatingOverride', 'ageRatingOverrideV2', 'developerAgeRatingInfoUrl', 'ageRatingOverride'}
at = {k: ('NONE' if v is None else v) for k, v in d['attributes'].items() if k not in skip and not any(x in k.lower() for x in ('grac', 'korea', 'override', 'url', 'kidsageband'))}
at.update(over)
import re as _re
for _ in range(40):
    r = requests.patch(B + f'/v1/ageRatingDeclarations/{d["id"]}', headers=H, json={'data': {'type': 'ageRatingDeclarations', 'id': d['id'], 'attributes': at}}, timeout=120)
    if r.status_code in (200, 201): log('age rating saved'); break
    errs = r.json().get('errors', [])
    changed = False
    for e in errs:
        det = e.get('detail', ''); m = _re.search(r"attribute '(\w+)'", det)
        if not m: continue
        k = m.group(1)
        if 'Expected a BOOLEAN' in det: at[k] = False; changed = True
        elif 'Expected a STRING' in det: at[k] = 'NONE'; changed = True
        elif 'must provide a value' in det and k not in at: at[k] = 'NONE'; changed = True
        elif 'must provide a value' in det: at[k] = 'NONE'; changed = True
    if not changed: ERR.append('age rating: ' + r.text[:600]); break
d = req('GET', f'/v1/appInfos/{ai["id"]}/ageRatingDeclaration')['data']['attributes']
log('age rating: ' + ', '.join(f'{k}={v}' for k, v in d.items() if v not in (None, 'NONE', False)) or 'age rating: all none')
# 4. content rights (fonts etc. are licensed for use; no third-party content that needs rights)
if req('PATCH', f'/v1/apps/{app}', {'data': {'type': 'apps', 'id': app, 'attributes': {'contentRightsDeclaration': CFG.get('contentRights', 'DOES_NOT_USE_THIRD_PARTY_CONTENT')}}}) is not None: log('content rights set')
# 5. App Review contact
if CFG.get('review'):
    at = dict(CFG['review'], demoAccountRequired=False)
    rd = req('GET', f'/v1/appStoreVersions/{vid}/appStoreReviewDetail', ok=(200, 404))
    if rd and rd.get('data'): ok = patch('appStoreReviewDetails', rd['data']['id'], at)
    else: ok = req('POST', '/v1/appStoreReviewDetails', {'data': {'type': 'appStoreReviewDetails', 'attributes': at, 'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': vid}}}}})
    log('review contact ' + ('set' if ok is not None else 'FAILED'))
else:   # contact typed in App Store Connect by hand (kept out of public repos); just make sure no demo login is asked for
    rd = req('GET', f'/v1/appStoreVersions/{vid}/appStoreReviewDetail', ok=(200, 404), quiet=True)
    if rd and rd.get('data') and rd['data']['attributes'].get('demoAccountRequired') is not False:
        log('sign-in not required ' + ('set' if patch('appStoreReviewDetails', rd['data']['id'], {'demoAccountRequired': False}) is not None else 'FAILED'))
# 6a. free price (US base, all territories follow) and availability in every territory, if not set yet
ps = req('GET', f'/v1/apps/{app}/appPriceSchedule', ok=(200, 404), quiet=True)
have_price = False
if ps and ps.get('data'):
    mp = req('GET', f'/v1/appPriceSchedules/{ps["data"]["id"]}/manualPrices', ok=(200, 404), quiet=True) or {}
    have_price = bool(mp.get('data'))
if not have_price:
    pts = req('GET', f'/v1/apps/{app}/appPricePoints', **{'filter[territory]': 'USA', 'limit': '200'})['data']
    free = next((p for p in pts if float(p['attributes'].get('customerPrice') or 0) == 0), None)
    if free:
        body = {'data': {'type': 'appPriceSchedules', 'relationships': {'app': {'data': {'type': 'apps', 'id': app}},
                 'baseTerritory': {'data': {'type': 'territories', 'id': 'USA'}},
                 'manualPrices': {'data': [{'type': 'appPrices', 'id': '${price}'}]}}},
                'included': [{'type': 'appPrices', 'id': '${price}', 'attributes': {'startDate': None},
                              'relationships': {'appPricePoint': {'data': {'type': 'appPricePoints', 'id': free['id']}}}}]}
        log('price: free ' + ('set' if req('POST', '/v1/appPriceSchedules', body) is not None else 'FAILED'))
    else: ERR.append('free price point not found')
else: log('price already set')
# China mainland needs a Security Assessment + AIGC filing before review, so it is left out unless listing.json says otherwise
EXCL = set(CFG.get('excludeTerritories', ['CHN']))
av = req('GET', f'/v1/apps/{app}/appAvailabilityV2', ok=(200, 404), quiet=True)
if not (av and av.get('data')):
    terr = []; url = '/v1/territories'; q = {'limit': '200'}
    t = req('GET', url, **q); terr = [x['id'] for x in t['data'] if x['id'] not in EXCL]
    inc = [{'type': 'territoryAvailabilities', 'id': f'${{t{i}}}', 'attributes': {'available': True}, 'relationships': {'territory': {'data': {'type': 'territories', 'id': tid}}}} for i, tid in enumerate(terr)]
    body = {'data': {'type': 'appAvailabilities', 'attributes': {'availableInNewTerritories': True}, 'relationships': {'app': {'data': {'type': 'apps', 'id': app}},
             'territoryAvailabilities': {'data': [{'type': 'territoryAvailabilities', 'id': x['id']} for x in inc]}}}, 'included': inc}
    log(f'availability: {len(terr)} territories ' + ('set' if req('POST', '/v2/appAvailabilities', body) is not None else 'FAILED'))
else:
    log('availability already set')
    tas = req('GET', f'/v2/appAvailabilities/{av["data"]["id"]}/territoryAvailabilities', include='territory', limit='200') or {'data': []}
    for x in tas['data']:
        tid = x['relationships']['territory']['data']['id']
        if tid in EXCL and x['attributes'].get('available'):
            log(f'{tid} removed ' + ('ok' if patch('territoryAvailabilities', x['id'], {'available': False}) is not None else 'FAILED'))
# 6. newest processed build of this version
bs = req('GET', '/v1/builds', **{'filter[app]': app, 'filter[preReleaseVersion.version]': V, 'filter[processingState]': 'VALID', 'sort': '-uploadedDate', 'limit': '5'})['data']
if bs:
    b = bs[0]
    if not b['attributes'].get('usesNonExemptEncryption') is False:
        patch('builds', b['id'], {'usesNonExemptEncryption': False}, quiet=True)
    if req('PATCH', f'/v1/appStoreVersions/{vid}/relationships/build', {'data': {'type': 'builds', 'id': b['id']}}) is not None: log(f'build {b["attributes"]["version"]} attached')
else: ERR.append('no processed build for ' + V)
for c in [' | '.join(LOG)[i:i + 900] for i in range(0, len(' | '.join(LOG)), 900)][:7]: print('::notice::' + c)
for e in ERR[:4]: print('::error::' + e[:900])
raise SystemExit(1 if ERR else 0)
