# Endringer fra Claude-chatter (nyeste øverst)

## 2026-12-12 – Android-appen fikk aldri live-oppdateringer (kit 1.4.10, Android vc11)
- Ørjans Android-telefon viser «version 1.0.5» i Settings. Live-siden er 1.0.7, så Android-appen har kjørt sin innebygde side hele tiden.
- **Årsak:** Crusher-Android har `server.hostname` studio.grane.app, beholdt for å ta vare på lagringene. Da besvarer appen selv alle forespørsler til studio.grane.app med sine egne filer, så den når aldri nettsiden. iPhone-appen bruker sitt eget adresseskjema og er ikke rammet.
- **Rettelse:** Kit 1.4.10 har `site.livePageAndroid`, og Crusher henter nå siden fra `raw.githubusercontent.com/thurbohnek/Stable/main/site/crusher/index.html`. Det er samme fil som Games live publiserer. Den har CORS * og 5 min cache.
- Rettelsen må inn i selve appen, så den krever et nytt Android-bygg. **Android vc11 (1.0.6)**, run 48953556646, ble lastet opp til Lukket testing – Alpha 12.12 kl. 10.25 og sendt til gjennomgang hos Google. **Neste versionCode er 12.**

## 2026-12-12 – lyd i bakgrunnen, runde 2 (Android) + `gv` i statistikken
- Ørjan: lyden gikk fortsatt på Android. Statistikken viser at `hide` (visibilitychange) kommer på telefonen hans. Det er likevel ukjent om den nye siden faktisk kjørte, fordi app-versjonen (1.0.6) ikke sier noe om live-bygget.
- `sleep()` setter nå utgangen (`out.gain`) til 0 før `suspend()`, og `wake()` setter den tilbake.
- **Nytt felt `gv`** i statsInfo (`'2026-12-12b'`) viser hvilket live-bygg som kjører. Bytt det ved neste utgivelse.

## 2026-12-12 – ingen lyd når appen er lagt bort (main + live)
- Ørjan: lyden fra spillet hørtes etter at appen var lagt bort. `src/audio.js` setter nå AudioContext på pause (`suspend`) ved `visibilitychange` (skjult), `pagehide` og Capacitor App `pause`. Den vekkes igjen ved synlig/`resume` eller ved første trykk. Før ble bare spillet satt på pause i et skift (kitets `pause`-hook), mens lyden fortsatte, også på kontoret.
- Testet i Playwright: running → suspended når skjult → running når synlig, ingen feil. e2e_leave er grønn. test/e2e.js feiler også uten endringen (coach-boksen dekker en knapp), og det er ikke rettet her.

## 2026-12-09 – reklamesjekk (spill 1.0.7, studio-kit 1.4.7)
- studio-kit 1.4.7 installert (`Studio.ads.busy`, live-oppdatering laster aldri på nytt bak en reklame).
- Sjekket i koden: videoen («double today's pay») finnes bare på skiftrapporten (`mode === 'report'`). Checkpoint, pausemeny og «Shift interrupted» virker bare i `mode === 'shift'`. Sjekkpunktet slettes i `closeDay` før rapporten vises. En video kan derfor ikke lage et avbrutt skift eller en pausemeny. Det er bekreftet med test: ingen `rc_shift` etter videoen, og ny oppstart går rett til kontoret.
- Etter fullført video kommer et tydelig kort («Pay doubled +$X», ny saldo). Før var det bare en toast. Beløpet er det samme som knappen lovet, og det betales én gang. Hvis videoen ikke blir sett ferdig, sier et kort at ingenting ble lagt til, og knappen kan prøves igjen.
- `Studio.goodMoment` etter et godt skift hoppes over hvis en video er i gang eller nettopp har vist (`adOn`/`Studio.ads.busy`).
- `Studio.hooks.audioReset` bygger nå lyden på nytt (`Sound.reset()`). Før vekket den bare den gamle AudioContext (`Sound.unlock()`), og den kan bli stum på iPhone etter en fullskjermsreklame. En bygging som allerede er i gang stoppes (`gen`).
- Testet med Playwright (iPhone 14, falsk video som skjuler siden, sender pagehide og hopper 70 s fram i tid), med fullført og avbrutt video. Kjørt i tillegg: `test/e2e_leave.js` (alle ok), `test/err.js`, `balance_test`, `guard_test` og `restart_test` (samme tall som før).
