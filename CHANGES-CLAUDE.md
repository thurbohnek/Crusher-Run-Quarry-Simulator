# Endringer fra Claude-chatter (nyeste øverst)

## 2026-12-09 – reklamesjekk (spill 1.0.7, studio-kit 1.4.7)
- studio-kit 1.4.7 installert (`Studio.ads.busy`, live-oppdatering laster aldri på nytt bak en reklame).
- Sjekket i koden: videoen («double today's pay») finnes bare på skiftrapporten (`mode === 'report'`). Checkpoint, pausemeny og «Shift interrupted» virker bare i `mode === 'shift'`. Sjekkpunktet slettes i `closeDay` før rapporten vises. En video kan derfor ikke lage et avbrutt skift eller en pausemeny. Det er bekreftet med test: ingen `rc_shift` etter videoen, og ny oppstart går rett til kontoret.
- Etter fullført video kommer et tydelig kort («Pay doubled +$X», ny saldo). Før var det bare en toast. Beløpet er det samme som knappen lovet, og det betales én gang. Hvis videoen ikke blir sett ferdig, sier et kort at ingenting ble lagt til, og knappen kan prøves igjen.
- `Studio.goodMoment` etter et godt skift hoppes over hvis en video er i gang eller nettopp har vist (`adOn`/`Studio.ads.busy`).
- `Studio.hooks.audioReset` bygger nå lyden på nytt (`Sound.reset()`). Før vekket den bare den gamle AudioContext (`Sound.unlock()`), og den kan bli stum på iPhone etter en fullskjermsreklame. En bygging som allerede er i gang stoppes (`gen`).
- Testet med Playwright (iPhone 14, falsk video som skjuler siden, sender pagehide og hopper 70 s fram i tid), med fullført og avbrutt video. Kjørt i tillegg: `test/e2e_leave.js` (alle ok), `test/err.js`, `balance_test`, `guard_test` og `restart_test` (samme tall som før).
