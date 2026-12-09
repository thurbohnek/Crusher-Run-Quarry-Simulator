# Crusher Run – regler for Claude-chatter (Studio.grane, fra 9.12.2026)

Denne fila leses av alle Claude-chatter som jobber i repoet. Svar Ørjan på norsk bokmål.

## Status og dokumenter
- Full status, versjoner og beslutninger ligger i claude.ai-prosjektet **«Stable»** (`claude/STATUS-9-DES.md`, `claude/OPPSKRIFT-NESTE-SPILL.md`, `claude/<SPILL>.md`). En chat som ikke er i prosjektet ser dem ikke – da gjelder reglene under, og Ørjan kan lime inn det som trengs.
- Skriv hva du har gjort i `CHANGES-CLAUDE.md` i dette repoet (nyeste øverst, dato + kort liste). Den felles chatten flytter det inn i prosjektdokumentene.

## Arbeidsflyt
1. `git pull --rebase` på `main` før hver endring – flere chatter pusher samtidig.
2. Appene (iPhone/Android) henter spillet fra **studio.grane.app/crusher/** uten ny butikkversjon (studio-kit live-update).
   - Grenen **`live`** = det alle spillere får. Push den bare når endringen er testet: `git push origin HEAD:live`.
   - **`main`** = beta (`site/crusher/beta/`).
   - Etter push til `live`: siden må kopieres til nettsiden med workflowen **«Games live»** i `thurbohnek/Stable` (Actions → Games live → Run). Har ikke chatten tilgang, si fra til Ørjan eller den felles chatten.
3. Bygg: `npm install` i `studio-kit/` (én gang, så kit-koden blir komprimert som i app-byggene), så `node build.js (index.html = rock-crusher.html)`. Live-siden er **`index.html`** og skal ligge i git.
4. Kjør spillets tester før push.

## Ikke rør
- `"version"` i `studio.config.json` (appversjonen i butikkene, nå 1.0.6). Spillets egen versjon kan økes som før.
- `.github/asc/`, `.github/workflows/studio-*.yml`, `studio-kit/` – app-bygg, innsending til App Store/Google Play og kitet (`thurbohnek/studio-kit`) eies av den felles chatten.
- `thurbohnek/stable-src` (bare les).

## Krever ny butikkversjon (si fra til den felles chatten)
Nye native plugins, ikon, nye kjøp/produkter, tillatelser, appnavn. Alt annet kan gå ut via `live`.

## Spillregler
- Bare engelsk i spillet, ingen referanser til Norge eller stålverket.
- Utviklerverktøy bare på file:/localhost eller med `Studio.dev(true)`.
- Statistikk sendes bare etter at spilleren har sagt ja (studio-kit 1.4).
- Ikke påstå hvordan koden virker uten å ha lest den.
