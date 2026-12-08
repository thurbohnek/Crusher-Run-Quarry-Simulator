# (Nov 6) App Store screenshots and app preview video through the App Store Connect API.
#   STEP=list   : prints every version, its localizations and their screenshot / preview sets (read only).
#   STEP=upload : on the editable version VERSION, for every localization: replaces the screenshots of DISPLAY
#                 with .github/asc/media/screens/*.png (sorted by name) and the preview with .github/asc/media/preview.mp4.
import os, sys, time, glob, hashlib, json, jwt, requests
B = 'https://api.appstoreconnect.apple.com/v1'
tok = jwt.encode({'iss': os.environ['ISSUER_ID'], 'iat': int(time.time()), 'exp': int(time.time()) + 1150, 'aud': 'appstoreconnect-v1'},
                 os.environ['KEY_P8'], algorithm='ES256', headers={'kid': os.environ['KEY_ID'], 'typ': 'JWT'})
H = {'Authorization': 'Bearer ' + tok}
def req(m, p, **kw):
    r = requests.request(m, p if p.startswith('http') else B + p, headers=H, timeout=120, **kw)
    if r.status_code >= 300: print('::warning::%s %s -> %s %s' % (m, p, r.status_code, r.text[:400]))
    return r.json() if r.text else {}
def get(p, **q): return req('GET', p, params=q).get('data', [])
APP = get('/apps', **{'filter[bundleId]': os.environ['BUNDLE_ID']})[0]['id']
STEP = os.environ.get('STEP', 'list'); VERSION = os.environ.get('VERSION', ''); DISP = os.environ.get('DISPLAY') or 'APP_IPHONE_61'
vers = get('/apps/%s/appStoreVersions' % APP, **{'filter[platform]': 'IOS', 'limit': 5})
def sets(loc):
    s = get('/appStoreVersionLocalizations/%s/appScreenshotSets' % loc)
    p = get('/appStoreVersionLocalizations/%s/appPreviewSets' % loc)
    return s, p
if STEP == 'list':
    for v in vers:
        a = v['attributes']; out = []
        for l in get('/appStoreVersions/%s/appStoreVersionLocalizations' % v['id']):
            s, p = sets(l['id'])
            for x in s:
                for o in get('/appScreenshotSets/%s/appScreenshots' % x['id']):
                    ia = o['attributes'].get('imageAsset') or {}; print('::notice::%s %s %s %sx%s %s' % (a['versionString'], l['attributes']['locale'], o['attributes'].get('fileName'), ia.get('width'), ia.get('height'), (o['attributes'].get('assetDeliveryState') or {}).get('state')))
            cnt = lambda x, rel: '%s:%d' % (x['attributes'].get('screenshotDisplayType') or x['attributes'].get('previewType'),
                                            len(get('/%s/%s/%s' % ('appScreenshotSets' if rel == 's' else 'appPreviewSets', x['id'], 'appScreenshots' if rel == 's' else 'appPreviews'))))
            out.append('%s [shots %s] [previews %s]' % (l['attributes']['locale'], ', '.join(cnt(x, 's') for x in s), ', '.join(cnt(x, 'p') for x in p) or '-'))
        print('::notice::%s %s | %s' % (a['versionString'], a['appStoreState'], ' || '.join(out)))
    raise SystemExit(0)
def upload(kind, set_id, path, extra=None):
    data = open(path, 'rb').read(); name = os.path.basename(path)
    rel = 'appScreenshotSet' if kind == 'appScreenshots' else 'appPreviewSet'
    attrs = {'fileName': name, 'fileSize': len(data)}
    if extra: attrs.update(extra)
    if kind == 'appPreviews': attrs['mimeType'] = 'video/mp4'
    r = req('POST', '/' + kind, json={'data': {'type': kind, 'attributes': attrs, 'relationships': {rel: {'data': {'type': rel + 's', 'id': set_id}}}}})
    d = r['data']; 
    for op in d['attributes']['uploadOperations']:
        chunk = data[op['offset']:op['offset'] + op['length']]
        hh = {h['name']: h['value'] for h in op.get('requestHeaders', [])}
        rr = requests.request(op['method'], op['url'], headers=hh, data=chunk, timeout=300)
        if rr.status_code >= 300: print('::warning::upload part -> %s' % rr.status_code)
    body = {'data': {'type': kind, 'id': d['id'], 'attributes': {'uploaded': True, 'sourceFileChecksum': hashlib.md5(data).hexdigest()}}}
    req('PATCH', '/%s/%s' % (kind, d['id']), json=body); return d['id']
if STEP == 'age':
    for ai in get('/apps/%s/appInfos' % APP):
        a = ai['attributes']; d = req('GET', '/appInfos/%s/ageRatingDeclaration' % ai['id']).get('data') or {}
        print('::notice::appInfo %s state=%s rating=%s | %s' % (ai['id'], a.get('appStoreState') or a.get('state'), a.get('appStoreAgeRating'),
              ', '.join('%s=%s' % (k, v) for k, v in sorted((d.get('attributes') or {}).items()) if v not in (None, 'NONE', False))))
    raise SystemExit(0)
if STEP == 'setage':
    # (Nov 7) Ørjan: contests = INFREQUENT (weekly tournament / leaderboards with in-game prizes only). Needs an editable appInfo.
    want = {'contests': os.environ.get('CONTESTS') or 'INFREQUENT_OR_MILD'}
    want.update(json.loads(os.environ.get('AGE_SET') or '{}'))   # e.g. {"advertising": true} (Dec 7: games with ads)
    for ai in get('/apps/%s/appInfos' % APP):
        st = ai['attributes'].get('appStoreState') or ai['attributes'].get('state')
        if st in ('READY_FOR_SALE', 'READY_FOR_DISTRIBUTION'): continue
        d = req('GET', '/appInfos/%s/ageRatingDeclaration' % ai['id']).get('data')
        if not d: continue
        r = req('PATCH', '/ageRatingDeclarations/%s' % d['id'], json={'data': {'type': 'ageRatingDeclarations', 'id': d['id'], 'attributes': want}})
        print('::notice::appInfo %s (%s): set %s -> %s' % (ai['id'], st, want, bool(r.get('data'))))
    raise SystemExit(0)
if STEP == 'order':
    v = next(x for x in vers if x['attributes']['versionString'] == VERSION)
    for l in get('/appStoreVersions/%s/appStoreVersionLocalizations' % v['id']):
        if l['attributes']['locale'] != 'en-US': continue
        for x in sets(l['id'])[0]:
            rel = req('GET', '/appScreenshotSets/%s/relationships/appScreenshots' % x['id']).get('data', [])
            names = {o['id']: o['attributes'].get('fileName') for o in get('/appScreenshotSets/%s/appScreenshots' % x['id'])}
            print('::notice::order before: ' + ', '.join(names.get(r['id'], '?') for r in rel))
            want = sorted(names, key=lambda i: names[i])
            req('PATCH', '/appScreenshotSets/%s/relationships/appScreenshots' % x['id'], json={'data': [{'type': 'appScreenshots', 'id': i} for i in want]})
            rel = req('GET', '/appScreenshotSets/%s/relationships/appScreenshots' % x['id']).get('data', [])
            print('::notice::order after: ' + ', '.join(names.get(r['id'], '?') for r in rel))
    raise SystemExit(0)
if STEP == 'upload':
    v = next((x for x in vers if x['attributes']['versionString'] == VERSION), None)
    if not v: print('::error::version %s not found' % VERSION); raise SystemExit(1)
    shots = sorted(glob.glob(os.environ.get('SCREENS') or '.github/asc/media/screens/*.png')); prev = '.github/asc/media/preview.mp4' if os.environ.get('PREVIEW', '1') != '0' else '/nonexistent'
    for l in get('/appStoreVersions/%s/appStoreVersionLocalizations' % v['id']):
        loc = l['attributes']['locale']
        if loc not in (os.environ.get('LOCALES') or 'en-US').split(','): continue
        s, p = sets(l['id'])
        if shots:
            ss = next((x for x in s if x['attributes']['screenshotDisplayType'] == DISP), None)
            if not ss: ss = req('POST', '/appScreenshotSets', json={'data': {'type': 'appScreenshotSets', 'attributes': {'screenshotDisplayType': DISP},
                                 'relationships': {'appStoreVersionLocalization': {'data': {'type': 'appStoreVersionLocalizations', 'id': l['id']}}}}})['data']
            for o in get('/appScreenshotSets/%s/appScreenshots' % ss['id']): req('DELETE', '/appScreenshots/' + o['id'])
            for f in shots: upload('appScreenshots', ss['id'], f); time.sleep(3)
        if os.path.exists(prev):
            pt = DISP.replace('APP_', '')
            ps = next((x for x in p if x['attributes']['previewType'] == pt), None)
            if not ps: ps = req('POST', '/appPreviewSets', json={'data': {'type': 'appPreviewSets', 'attributes': {'previewType': pt},
                                 'relationships': {'appStoreVersionLocalization': {'data': {'type': 'appStoreVersionLocalizations', 'id': l['id']}}}}})['data']
            for o in get('/appPreviewSets/%s/appPreviews' % ps['id']): req('DELETE', '/appPreviews/' + o['id'])
            upload('appPreviews', ps['id'], prev, {'previewFrameTimeCode': os.environ.get('FRAME') or '00:00:05:00'})
        print('::notice::%s: %d screenshots%s' % (loc, len(shots), ' + preview' if os.path.exists(prev) else ''))
    time.sleep(60)
    for l in get('/appStoreVersions/%s/appStoreVersionLocalizations' % v['id']):
        s, p = sets(l['id'])
        for x in p:
            for o in get('/appPreviewSets/%s/appPreviews' % x['id']): print('::notice::%s preview state %s' % (l['attributes']['locale'], (o['attributes'].get('assetDeliveryState') or {}).get('state')))
        for x in s:
            st = [((o['attributes'].get('assetDeliveryState') or {}).get('state'), o['attributes'].get('fileName'), (o['attributes'].get('assetDeliveryState') or {}).get('errors')) for o in get('/appScreenshotSets/%s/appScreenshots' % x['id'])]
            print('::notice::%s %s %s' % (l['attributes']['locale'], x['attributes']['screenshotDisplayType'], st))
