# Google Play Developer API for a Studio.grane game (PACKAGE from studio.config.json), so Claude can do Android releases without Play Console.
# Needs repo secret PLAY_SA_JSON: the JSON key of a Google Cloud service account that is invited in Play Console
# (Users and permissions) with release rights. See .github/workflows/play.yml.
#   ACTION=status  : what is on each track (internal, alpha = closed test, production) + listing languages
#   ACTION=upload  : upload AAB (AAB=path) to TRACK with release notes (NOTES_FILE json {lang: text}); STATUS completed|draft
#   ACTION=promote : copy the newest release on FROM_TRACK to TRACK (e.g. alpha -> production), optional ROLLOUT 0.2 = 20 %
#   ACTION=tablet  : replace the 7" and 10" tablet screenshots in every listing language with TABLET_DIR/*.jpg|png (sorted)
#   ACTION=images  : replace the phone screenshots (phone-N.png) and feature graphic (feature-*.png) from IMAGES_DIR (store/play)
#   ACTION=readlisting : save the current store texts of every language to out/listing-now.json (artifact)
#   ACTION=listing : update store texts from LISTING_FILE json {lang: {title, shortDescription, fullDescription}}
import os, json, sys
from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

PKG = os.environ['PACKAGE']
A = os.environ.get('ACTION', 'status')
raw = os.environ.get('PLAY_SA_JSON', '')
if not raw.strip():
    print('::error::Secret PLAY_SA_JSON is missing (service account key from Google Cloud)'); sys.exit(1)
cred = service_account.Credentials.from_service_account_info(json.loads(raw), scopes=['https://www.googleapis.com/auth/androidpublisher'])
api = build('androidpublisher', 'v3', credentials=cred, cache_discovery=False).edits()
def note(s): print('::notice::' + s.replace('\n', ' | '))

def notes_from(path):
    if not path or not os.path.exists(path): return []
    return [{'language': k, 'text': v[:500]} for k, v in json.load(open(path)).items()]

eid = api.insert(packageName=PKG, body={}).execute()['id']
commit = False
if A == 'status':
    for t in api.tracks().list(packageName=PKG, editId=eid).execute().get('tracks', []):
        rs = t.get('releases', [])
        note(f"{t['track']}: " + ('; '.join(f"{r.get('name', '')} codes {','.join(r.get('versionCodes', []))} {r.get('status')}"
                                          + (f" {int(float(r['userFraction']) * 100)}%" if r.get('userFraction') else '') for r in rs) or 'empty'))
    ls = api.listings().list(packageName=PKG, editId=eid).execute().get('listings', [])
    note('Listing languages: ' + ','.join(l['language'] for l in ls))
elif A == 'upload':
    track = os.environ['TRACK']
    b = api.bundles().upload(packageName=PKG, editId=eid, media_body=MediaFileUpload(os.environ['AAB'], mimetype='application/octet-stream', resumable=True)).execute()
    vc = str(b['versionCode']); note(f'Uploaded AAB, versionCode {vc}')
    rel = {'versionCodes': [vc], 'status': os.environ.get('STATUS', 'completed'), 'releaseNotes': notes_from(os.environ.get('NOTES_FILE'))}
    if os.environ.get('RELEASE_NAME'): rel['name'] = os.environ['RELEASE_NAME']
    api.tracks().update(packageName=PKG, editId=eid, track=track, body={'track': track, 'releases': [rel]}).execute()
    note(f'Release on track {track} ({rel["status"]})'); commit = True
elif A == 'promote':
    src, dst = os.environ['FROM_TRACK'], os.environ['TRACK']
    rs = api.tracks().get(packageName=PKG, editId=eid, track=src).execute().get('releases', [])
    if not rs: print(f'::error::Nothing on {src}'); sys.exit(1)
    r = max(rs, key=lambda x: max(int(c) for c in x.get('versionCodes', ['0'])))
    rel = {k: r[k] for k in ('versionCodes', 'releaseNotes', 'name') if k in r}
    fr = os.environ.get('ROLLOUT', '')
    if fr and float(fr) < 1: rel.update(status='inProgress', userFraction=float(fr))
    else: rel['status'] = 'completed'
    api.tracks().update(packageName=PKG, editId=eid, track=dst, body={'track': dst, 'releases': [rel]}).execute()
    note(f"Promoted {','.join(rel['versionCodes'])} from {src} to {dst} ({rel['status']})"); commit = True
elif A == 'listing':
    for lang, at in json.load(open(os.environ['LISTING_FILE'])).items():
        api.listings().patch(packageName=PKG, editId=eid, language=lang, body=at).execute(); note(f'Listing {lang} updated')
    commit = True
elif A == 'readlisting':
    os.makedirs('out', exist_ok=True)
    L = api.listings().list(packageName=PKG, editId=eid).execute().get('listings', [])
    json.dump({l['language']: {k: l.get(k, '') for k in ('title', 'shortDescription', 'fullDescription')} for l in L}, open('out/listing-now.json', 'w'), ensure_ascii=False, indent=1)
    note(f'{len(L)} listings saved to artifact listing-now')
    print('LISTING-JSON ' + json.dumps({l['language']: {k: l.get(k, '') for k in ('title', 'shortDescription', 'fullDescription')} for l in L}, ensure_ascii=False))
elif A == 'tablet':
    d = os.environ.get('TABLET_DIR', '.github/play/tablet')
    files = sorted(os.path.join(d, f) for f in os.listdir(d) if f.lower().endswith(('.jpg', '.jpeg', '.png')))[:8]
    langs = [l['language'] for l in api.listings().list(packageName=PKG, editId=eid).execute().get('listings', [])]
    for lang in langs:
        for kind in ('sevenInchScreenshots', 'tenInchScreenshots'):
            api.images().deleteall(packageName=PKG, editId=eid, language=lang, imageType=kind).execute()
            for f in files:
                api.images().upload(packageName=PKG, editId=eid, language=lang, imageType=kind,
                                    media_body=MediaFileUpload(f, mimetype='image/png' if f.endswith('.png') else 'image/jpeg')).execute()
        note(f'{lang}: {len(files)} tablet screenshots (7" and 10")')
    commit = True
elif A == 'images':   # (23.12) phone screenshots (phone-1.png ...) and the feature graphic, every listing language
    d = os.environ.get('IMAGES_DIR', 'store/play'); import re
    ph = sorted((f for f in os.listdir(d) if re.match(r'phone-\d+\.(png|jpe?g)$', f)), key=lambda f: int(re.findall(r'\d+', f)[0]))[:8]
    ft = [f for f in os.listdir(d) if f.startswith('feature-')][:1]
    mt = lambda f: 'image/png' if f.endswith('.png') else 'image/jpeg'
    for lang in [l['language'] for l in api.listings().list(packageName=PKG, editId=eid).execute().get('listings', [])]:
        for kind, files in (('phoneScreenshots', ph), ('featureGraphic', ft)):
            if not files: continue
            api.images().deleteall(packageName=PKG, editId=eid, language=lang, imageType=kind).execute()
            for f in files: api.images().upload(packageName=PKG, editId=eid, language=lang, imageType=kind, media_body=MediaFileUpload(os.path.join(d, f), mimetype=mt(f))).execute()
        note(f'{lang}: {len(ph)} phone screenshots, {len(ft)} feature graphic')
    commit = True
if commit:
    try:
        api.commit(packageName=PKG, editId=eid).execute(); note('Saved in Google Play')
    except Exception as e:
        # Apps with changes that must go through review together sometimes need changesNotSentForReview
        if 'changesNotSentForReview' in str(e):
            api.commit(packageName=PKG, editId=eid, changesNotSentForReview=True).execute(); note('Saved in Google Play (send for review in Publishing overview)')
        else: raise
