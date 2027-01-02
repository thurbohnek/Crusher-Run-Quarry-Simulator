# Studio.grane studio-kit

Felles byggeklosser for alle Studio.grane-spill, hentet ut fra Stable Stack (`thurbohnek/stable-src`, 28.11.2026).
Stable selv er ikke endret og bruker fortsatt sine egne filer. Nye spill (først Molten Mill Idle) bruker kitet.

Kode og kommentarer i kitet er på engelsk, som i Stable. Denne fila er på norsk.

## Hva som er med

| Mappe | Hva | Fra Stable |
| --- | --- | --- |
| `runtime/` | JavaScript som bygges inn i spillsiden, ett globalt objekt `Studio` | 1040, 1770, 2009, 1120, 2020, 1999, 2040, 2042, 2060, 2065 |
| `build/studio-build.mjs` | Tar spillets egen HTML-fil og legger inn kitet, config og meta-tagger → `dist/index.html` (+ `--demo`, `--release`) | build.mjs |
| `apps/ios`, `apps/android` | Capacitor-appene, lages på nytt ved hvert bygg (ingenting native i git) | ios-app/, android-app/ |
| `ci/workflows/` | GitHub-workflows: iOS-bygg + TestFlight, Android-bygg, Google Play, App Store-versjon, -media, -status | ios.yml, android-app.yml, play.yml, asc-*.yml |
| `ci/scripts/` | Python-skriptene workflowene bruker (Play- og App Store Connect-API) | .github/play, .github/asc |
| `supabase/` | Felles tabeller `studio_*` (med `game`-kolonne) + edge function `studio-iap-grant`. **Alle nye spill bruker Stables Supabase-prosjekt `aagsijugicoyvrjpbwfk` (Ørjan 29.11).** | saves, game_flags, purchases, iap-grant |
| `site/` | Maler for personvern, vilkår og slett data | site/stable/*.html |
| `tools/` | `install.mjs` (legg kitet inn i et spill), `app-icons.py`, `site-pages.mjs`, `check-release.mjs` | – |
| `tests/` | 63 automatiske sjekker i nettleser med falsk Supabase og falsk Capacitor (`npm test`) | – |

### Runtime (`Studio.*`)

- **Studio.grane-intro** `Studio.intro` (fra 1.1.0): Stable Stacks logointro (treet tegnes gren for gren, ring og partikler, bokstavene «studio.grane» hopper inn, prikken spretter, glans over ordet; «TAP TO SKIP»). Slås på med `"intro": true` i `studio.config.json`. Fontene (Unbounded 800 og Baloo 2 700, bare bokstavene som brukes, SIL OFL – `runtime/fonts/`) ligger inne i siden, ingenting hentes fra nett. Bakgrunn #0E1330, og appenes oppstartsskjerm får samme farge (ren #0E1330 uten ikon), så det ikke blinker. Ca. 3,1 s etter at siden er lastet (på en treg telefon venter animasjonen på `load`, maks 15 s); trykk eller Android-tilbake hopper over, og trykket når ikke spillet. Spillet kan vente på `Studio.intro.done` (Promise) eller `Studio.on('introDone', …)`. Vises ikke etter kitets egne omstarter (live-oppdatering, gjenoppretting), ikke i automatiske tester (`navigator.webdriver`, så spillenes Playwright-tester ikke blokkeres – `window.STUDIO_INTRO=1` eller `?intro=1` tvinger den fram), og `?nointro` hopper over. **Spillene skal ikke ha egen Studio.grane-intro** (Ørjan 29.11).
- **Bare app, ikke nett** (fra 1.3.3, Ørjan 7.12.2026): `"webPlay": false` i `studio.config.json` → i en vanlig nettleser viser siden spillnavn + «Download on the App Store» (`ios.appStoreId`) og Google Play (`android.package`; `"playLive": false` viser «coming soon» til appen er i produksjon) + lenke til personvern (`site.privacy`, standard `privacy.html`). Resten av siden stoppes før spillkoden, og konto/sky/statistikk/live sender ingenting. Spillbart som før i appene, på file:, localhost, med `Studio.dev(true)` og med **`?test`** bak adressen (1.3.4: slår spillet på i den nettleseren for godt; `?test=0` slår av) – så Ørjan kan teste uten iPhone. Samme prinsipp som Stables app-port. Alle fire nye spill har det fra 7.12.
- **Personvern EU (1.4.0, 8.12.2026):** (1) Anonym statistikk sendes først når spilleren har svart **Ja** på «Help us make the game better? Share anonymous play stats» – spurt én gang på første gode øyeblikk (`Studio.goodMoment` etter ≥1 min spilt, aldri etter tap) eller etter 4 min spill i en rolig stund; like knapper Ja/Nei, kan endres i Settings, ingenting i spillet avhenger av svaret. Spillerkoden lagres først etter Ja. `"statsAsk": false` slår spørsmålet av (ikke for EU-spill); feedback-only-spill med egen statistikk setter `"statsAsk": true` og sjekker `Studio.stats.enabled()`. (2) AdMob: Googles samtykke (UMP) hentes **før** SDK-et starter; `canRequestAds:false` = ingen annonseforespørsler; avslag i skjemaet gir ikke-personlig/begrenset reklame (ikke reklamefritt); under 18: TFUA, ikke skjema, npa. `Studio.ads.privacy()` virker også når samtykke manglet. Se prosjektdoc `claude/PERSONVERN-EU.md`. (3) **«How you compare» (1.4.1):** `Studio.ui.compare()` (fra spillets meny) viser egne tall for alle (lokalt; `total` = sekunder spilt totalt sendes i beat fra 1.4.2) og, for dem som deler, hvor spilleren ligger blant andre spillere («ahead of 66% of players») for nøklene spillet gir i `hooks.compareMetrics = () => [{key:'play',label:'Time played',value:sek}, …]` (nøklene må finnes i `statsInfo`, eller `play`). Beregnes av RPC `studio_percentile(game, metric, value)` – bare ett tall, null under 20 spillere, ingen rader. Bare for dem som deler statistikk (det er bygget på den delte statistikken); egen statistikk lokalt skal alle ha. Ingen belønning i spillet for å si ja.
- **Svar til spillere** `Studio.replies` (fra 1.4.17, modul `replies`, sammen med `stats`): meldingen får en tilfeldig kode som ligger på telefonen. Svar med `select public.studio_reply(<id>, 'Thank you …')`; spilleren ser det én gang, neste gang spillet kan vise det. Spill der `hooks.isPlaying()` nesten alltid er sann, må sette `hooks.canShowReply`. Skal kortet komme midt i spillet, svarer `canShowReply` ja også da, og kitet setter spillet på pause: `hooks.replyHold(true/false)`, ellers `hooks.pause`/`resume` (fra 1.4.20). De 30 siste meldingene, spillerens og våre, ligger på telefonen og vises som en chat i meldingsboksen (fra 1.4.19). Tekster: `Studio.ui.replyTexts = {title, ok, again, hint}` og `feedbackTexts.reply`. SQL: `supabase/migrations/2027-01-02-replies.sql`.
- **Anonym statistikk og feedback** `Studio.stats` / `Studio.ui.feedback()` (fra 1.2.0, modul `stats`): rader i den felles tabellen `studio_events` (samme som Dirtshot): `start`, `beat` hvert minutt (synlig tid og spilltid via `hooks.isPlaying`), `hide`, `error`, og spillets egne `Studio.stats.event(kind, data)`. `Studio.hooks.statsInfo = () => ({...})` legger fremgang ved. Spilleren kan slå av med `Studio.stats.setEnabled(false)` (spillet viser bryteren «Share anonymous play stats»). «Send feedback»-boksen sender teksten som `feedback` (også når statistikk er av). Av i automatiske tester og på localhost/file: utenfor appene (`window.STUDIO_STATS=1` tvinger). `"stats": "feedback-only"` = bare feedback (spill med egen statistikk). Lese (bare SQL): `studio_daily`, `studio_player_days` (dager per spiller – til produksjonssøknaden hos Google), `studio_feedback`. **Krever** `supabase` i config og at personvernsiden og Datasikkerhet/App Privacy nevner anonym statistikk.
- **Konto og skylagring** `Studio.cloud`: anonym innlogging, lagring av alle nøkler med spillets prefiks (f.eks. `molten.`) til `studio_saves`, gjenopprettingskode, `restore(code)`, `deleteMyData()`. Med alle Stable-fiksene (token som aldri ble fornyet 10.11, to fornyelser samtidig, slettet konto, henging).
- **Innloggings-kopi som fil** i appene, så tømt WebView-lagring ikke gir ny konto (Stable 2060).
- **Brytere** `Studio.flag('ads_android')` fra `studio_flags`; admin (`studio_admins`) ser alt som på.
- **Aldersstøtte** `Studio.age()` (krav fra januar 2027): under 18 = ikke-personlig reklame, ingen samtykkeskjema, ingen ATT.
- **Reklame** `Studio.ads.rewarded() / interstitial() / privacy() / askTracking()`: AdMob, «General», testannonser på utviklertelefon, aldri midt i en runde, maks 3 s venting, lyden bygges på nytt etter reklame.
- **Kjøp** `Studio.iap.buy(id) / price(id) / restore()`: RevenueCat + `studio-iap-grant`, hver transaksjon gis én gang, 10 s sperre mot dobbelttrykk. `price(id)` er `null` når produktet ikke finnes – skjul det i butikken.
- **Live-oppdatering** i iPhone- og Android-appen fra `site.live` (bare samme spill, ikke eldre, ikke en som trenger plugins appen mangler).
- **Skjermer** `Studio.screen.zoom()` (én zoomfaktor for nettbrett), `scaleLayer(el)`, «Open your phone to play» på Z Flip-ytterskjermen.
- **App** deep links (`moltenmill://shop`, `?open=shop`), Android tilbakeknapp, `legal('privacy')`, `rate()`.
- **Skjerm for gjenopprettingskode** `Studio.ui.cloud()` (tekster kan oversettes med `Studio.ui.texts`).

Spillet kobler seg på med `Studio.hooks` (sett dem i spillets kode):

```js
Studio.hooks.isPlaying = () => state === 'play';      // ingen reklame/omstart midt i en runde
Studio.hooks.pause = () => pauseGame();
Studio.hooks.resume = () => resumeGame();
Studio.hooks.canReload = () => onMenu();              // når en stille oppdatering kan starte siden på nytt
Studio.hooks.grant = id => giveProduct(id);           // et kjøp (kalles én gang per transaksjon)
Studio.hooks.owned = id => setOwned(id);              // engangskjøp gjenopprettet på ny telefon
Studio.hooks.back = () => closeTopPopup();            // Android tilbake: true = håndtert
Studio.hooks.deepLink = route => openScreen(route);
Studio.hooks.audioReset = () => rebuildAudio();       // etter fullskjermreklame (iPhone)
Studio.app.gameReady();                               // når menyen er oppe (deep links venter på dette)
```

**Bare deler av kitet:** `"modules": ["intro"]` i `studio.config.json` tar bare med `core` + de oppgitte delene (navnene er filnavnene uten nummer: `intro`, `stats`, `replies`, `cloud`, `login-backup`, `flags`, `age`, `ads`, `iap`, `live-update`, `screen`, `app`, `cloud-ui`). Brukes av spill som går over til kitet gradvis. Uten `modules` er alt med.

**Egen app-side (`app.page`, 1.2.3):** hvis appene skal bruke en annen side enn nettversjonen (f.eks. spillets eget app-bygg som bygger inn fontene), sett `"app": {"buildCmd": "node app/build.mjs", "page": "app/dist/index.html"}`. Kitets bygg kjører `app.buildCmd` etter at kitet er lagt inn, `--release`-sjekken sjekker app-siden, og iOS-/Android-skriptene pakker app-siden.

**Bygge inn i samme fil:** `game.html` og `game.out` kan være samme fil (f.eks. `index.html` i et spill som er én fil og vises rett fra GitHub Pages). Kitets deler står mellom `<!--studio-kit:start-->` og `<!--studio-kit:end-->` og byttes ut ved neste bygg, så det blir aldri to kopier. Ikke rediger mellom merkene.

Alt er av til det slås på: uten config, uten bryter eller uten plugin i appen gjør modulene ingenting.

## Slik brukes kitet i et nytt spill

1. **Legg kitet inn** (Claude gjør dette): `node studio-kit/tools/install.mjs <spill-repo>` (`--no-workflows` for et spill som foreløpig bygger appene med egne workflows og bare bruker deler av kitet) kopierer kitet til `<spill>/studio-kit/`, workflowene til `.github/workflows/studio-*.yml` og lager `studio.config.json`. Spill-repoet får sin egen kopi, så et offentlig spill-repo (som Molten Mill) trenger ikke tilgang til det private kit-repoet. Kjør igjen når kitet er oppdatert.
2. **Fyll inn `studio.config.json`** (se `studio.config.example.json`): id, navn, prefiks, bundle-ID/pakke, URL-skjema, nettside, AdMob-ID-er, RevenueCat-nøkler, produkter. Alt i fila er offentlig.
3. **Koble spillet til hooks** (over), bygg med `node studio-kit/build/studio-build.mjs`.
4. **Ikon:** legg `app-assets/icon-1024.png` i spillet og kjør `python3 studio-kit/tools/app-icons.py`.
5. **Server (felles prosjekt `aagsijugicoyvrjpbwfk`):** `supabase/studio-schema.sql` kjøres én gang for alle spill (SQL Editor; Claudes verktøy får ikke kjøre DDL der), så `insert into public.studio_games(game, name, play_package, products, consumables) values (...)`. Kjøp: deploy `studio-iap-grant` og legg secret `RC_SECRET_<SPILL>`.
6. **Sider:** `node studio-kit/tools/site-pages.mjs <mappe>` – malene er Stables tekster; skriptet lister linjene som må skrives om for spillet før publisering.
7. **Før innsending:** `node studio-kit/build/studio-build.mjs --release` stopper hvis `admob.test` er på, versjon/ID-er mangler, Google Fonts lastes, eller What's New mangler et språk.

### Dette må Ørjan gjøre én gang per spill-repo

GitHub-secrets i spill-repoet (Settings → Secrets and variables → Actions), samme verdier som i stable-src:
`ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`, `PLAY_SA_JSON`, `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`.
Claude kan ikke sette secrets. I tillegg: opprette appen hos Apple og Google, invitere tjenestekontoen `claude-play` i Play Console, App Privacy-skjemaet, aldersgrense hos Google, RevenueCat- og AdMob-oppsett (se `claude/OPPSKRIFT-NESTE-SPILL.md`).

### Workflows (i spill-repoet)

| Workflow | Hva |
| --- | --- |
| `studio-ios.yml` «iOS app» | Simulator-bygg + skjermbilder; `upload` sender til TestFlight. Byggnummer = run number. Xcode 27 (variabel `XCODE_MAJOR=26` tvinger 26). |
| `studio-android.yml` «Android app» | .aab + .apk (signert), emulatortest. Oppgi alltid `run_id` ved opplasting. |
| `studio-play.yml` «Google Play» | status / upload / promote / listing / readlisting / tablet |
| `studio-asc-release.yml` | ny App Store-versjon fra `.github/asc/<versjon>.json` (prepare / submit / release) |
| `studio-asc-media.yml` | skjermbilder, video, aldersgrense |
| `studio-asc-status.yml` | TestFlight, review-status, kjøp, testgrupper |

Start fra chatten: `echo '{"ref":"main","inputs":{…}}' | gh api -X POST repos/thurbohnek/<spill>/actions/workflows/<fil>.yml/dispatches --input -`.

## Ikke med ennå (kommer når et spill trenger det)

Navnekontroll og topplister/ukesturnering, «Hva er nytt»-vindu, filmverktøyet (`stable-src/promo/`), varsler via ntfy, App Store-statistikk og AdMob-rapport. De ligger fortsatt i stable-src og flyttes hit når de trengs.

## Utvikle kitet

`npm test` (trenger Playwright og Chromium). Endringer i kitet: oppdater versjonen i `package.json`, kjør testene, push, og kjør `tools/install.mjs` på nytt i spillene.

© 2026 Studio.grane. All rights reserved.
