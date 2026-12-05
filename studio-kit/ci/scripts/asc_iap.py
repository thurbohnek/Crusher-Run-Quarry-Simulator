# App Store Connect: in-app purchases from .github/asc/iap.json (see ci/workflows/studio-asc-iap.yml).
# Creates or updates each product: type, reference name, review note, localizations (name + description),
# price (USD base price, Apple sets the other countries), availability (all countries except China mainland,
# like the apps) and the review screenshot. Safe to run again. New products are sent to Apple together with
# the next app version (first purchases cannot be reviewed on their own).
# iap.json: {"products":[{"id":"molten_income2x","type":"NON_CONSUMABLE","ref":"Double income","price":"4.99",
#   "reviewNote":"...","screenshot":".github/asc/iap/molten_income2x.png","loc":{"en-US":{"name":"...","desc":"..."}}}]}
import os, time, json, hashlib, jwt, requests
CFG = json.load(open(os.path.join(os.environ.get('ASC_DIR', '.github/asc'), 'iap.json')))
tok = jwt.encode({'iss': os.environ['ISSUER_ID'], 'iat': int(time.time()), 'exp': int(time.time()) + 1100, 'aud': 'appstoreconnect-v1'},
                 os.environ['KEY_P8'], algorithm='ES256', headers={'kid': os.environ['KEY_ID'], 'typ': 'JWT'})
H = {'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'}; B = 'https://api.appstoreconnect.apple.com'
LOG = []; ERR = []
def log(s): LOG.append(s); print(s)
def req(m, p, body=None, ok=(200, 201, 204), **q):
    r = None
    for i in range(4):
        try: r = requests.request(m, B + p, headers=H, params=q, json=body, timeout=120); break
        except requests.exceptions.RequestException as e: print('retry', m, p, e); time.sleep(10 * (i + 1))
    if r is None: ERR.append(f'{m} {p} -> no answer'); return None
    if r.status_code not in ok:
        msg = f'{m} {p} -> {r.status_code} {r.text[:400]}'; ERR.append(msg); print('ERR', msg); return None
    return r.json() if r.text else {}
def all_pages(p, **q):
    out = []; r = req('GET', p, limit='200', **q)
    while r:
        out += r.get('data', []); nxt = (r.get('links') or {}).get('next')
        if not nxt: break
        r = requests.get(nxt, headers=H, timeout=120).json()
    return out
def finish():
    chunks = []; cur = ''
    for s in LOG:
        if len(cur) + len(s) > 900: chunks.append(cur); cur = ''
        cur += ('' if not cur else ' | ') + s
    if cur: chunks.append(cur)
    for c in chunks[:7]: print('::notice::' + c)
    for e in ERR[:3]: print('::error::' + e)
    raise SystemExit(1 if ERR else 0)

app = req('GET', '/v1/apps', **{'filter[bundleId]': os.environ['BUNDLE_ID']})['data'][0]['id']
existing = {p['attributes']['productId']: p for p in all_pages(f'/v1/apps/{app}/inAppPurchasesV2')}
terr = None
for P in CFG['products']:
    pid = P['id']
    if pid in existing:
        iid = existing[pid]['id']
        req('PATCH', f'/v2/inAppPurchases/{iid}', {'data': {'type': 'inAppPurchases', 'id': iid,
            'attributes': {'name': P['ref'], 'reviewNote': P.get('reviewNote', '')}}})
        log(f'{pid}: exists ({existing[pid]["attributes"].get("state")})')
    else:
        r = req('POST', '/v2/inAppPurchases', {'data': {'type': 'inAppPurchases', 'attributes': {
            'name': P['ref'], 'productId': pid, 'inAppPurchaseType': P.get('type', 'NON_CONSUMABLE'),
            'reviewNote': P.get('reviewNote', ''), 'familySharable': False},
            'relationships': {'app': {'data': {'type': 'apps', 'id': app}}}}})
        if not r: continue
        iid = r['data']['id']; log(f'{pid}: created')
    # localizations
    have = {l['attributes']['locale']: l for l in all_pages(f'/v2/inAppPurchases/{iid}/inAppPurchaseLocalizations')}
    for loc, t in P['loc'].items():
        a = {'name': t['name'], 'description': t['desc']}
        if loc in have: req('PATCH', f'/v1/inAppPurchaseLocalizations/{have[loc]["id"]}', {'data': {'type': 'inAppPurchaseLocalizations', 'id': have[loc]['id'], 'attributes': a}})
        else: req('POST', '/v1/inAppPurchaseLocalizations', {'data': {'type': 'inAppPurchaseLocalizations', 'attributes': dict(a, locale=loc),
                  'relationships': {'inAppPurchaseV2': {'data': {'type': 'inAppPurchases', 'id': iid}}}}})
    log(f'{pid}: {len(P["loc"])} languages')
    # price (USD base; Apple sets equalized prices elsewhere)
    sch = req('GET', f'/v2/inAppPurchases/{iid}/iapPriceSchedule', ok=(200, 404))
    has_price = False
    if sch and sch.get('data'):
        mp = req('GET', f'/v1/inAppPurchasePriceSchedules/{sch["data"]["id"]}/manualPrices', ok=(200, 404))
        has_price = bool(mp and mp.get('data'))
    if not has_price:
        pts = all_pages(f'/v2/inAppPurchases/{iid}/pricePoints', **{'filter[territory]': 'USA'})
        pt = next((x for x in pts if x['attributes']['customerPrice'] in (P['price'], P['price'] + '0')), None)
        if not pt: ERR.append(f'{pid}: no USD price point {P["price"]}')
        else:
            r = req('POST', '/v1/inAppPurchasePriceSchedules', {'data': {'type': 'inAppPurchasePriceSchedules', 'relationships': {
                'inAppPurchase': {'data': {'type': 'inAppPurchases', 'id': iid}},
                'baseTerritory': {'data': {'type': 'territories', 'id': 'USA'}},
                'manualPrices': {'data': [{'type': 'inAppPurchasePrices', 'id': '${p0}'}]}}},
                'included': [{'type': 'inAppPurchasePrices', 'id': '${p0}', 'attributes': {'startDate': None},
                              'relationships': {'inAppPurchasePricePoint': {'data': {'type': 'inAppPurchasePricePoints', 'id': pt['id']}}}}]})
            if r is not None: log(f'{pid}: price USD {P["price"]}')
    else: log(f'{pid}: price already set')
    # availability: like the apps, everywhere except China mainland
    av = req('GET', f'/v2/inAppPurchases/{iid}/inAppPurchaseAvailability', ok=(200, 404))
    if not (av and av.get('data')):
        if terr is None: terr = [t['id'] for t in all_pages('/v1/territories') if t['id'] != 'CHN']
        r = req('POST', '/v1/inAppPurchaseAvailabilities', {'data': {'type': 'inAppPurchaseAvailabilities',
            'attributes': {'availableInNewTerritories': True}, 'relationships': {
            'inAppPurchase': {'data': {'type': 'inAppPurchases', 'id': iid}},
            'availableTerritories': {'data': [{'type': 'territories', 'id': t} for t in terr]}}}})
        if r is not None: log(f'{pid}: available in {len(terr)} countries')
    # review screenshot (what the buyer sees before paying)
    shot = P.get('screenshot')
    if shot and os.path.exists(shot):
        cur = req('GET', f'/v2/inAppPurchases/{iid}/appStoreReviewScreenshot', ok=(200, 404))
        if cur and cur.get('data'): req('DELETE', f'/v1/inAppPurchaseAppStoreReviewScreenshots/{cur["data"]["id"]}')
        data = open(shot, 'rb').read()
        r = req('POST', '/v1/inAppPurchaseAppStoreReviewScreenshots', {'data': {'type': 'inAppPurchaseAppStoreReviewScreenshots',
            'attributes': {'fileName': os.path.basename(shot), 'fileSize': len(data)},
            'relationships': {'inAppPurchaseV2': {'data': {'type': 'inAppPurchases', 'id': iid}}}}})
        if r:
            d = r['data']
            for op in d['attributes']['uploadOperations']:
                hh = {h['name']: h['value'] for h in op.get('requestHeaders', [])}
                requests.request(op['method'], op['url'], headers=hh, data=data[op['offset']:op['offset'] + op['length']], timeout=300)
            req('PATCH', f'/v1/inAppPurchaseAppStoreReviewScreenshots/{d["id"]}', {'data': {'type': 'inAppPurchaseAppStoreReviewScreenshots', 'id': d['id'],
                'attributes': {'uploaded': True, 'sourceFileChecksum': hashlib.md5(data).hexdigest()}}})
            log(f'{pid}: review screenshot uploaded')
    st = req('GET', f'/v2/inAppPurchases/{iid}')
    if st: log(f'{pid}: state {st["data"]["attributes"].get("state")}')
finish()
