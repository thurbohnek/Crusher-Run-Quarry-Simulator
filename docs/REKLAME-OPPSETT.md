# Reklame: oppsett og sjekkliste for alle spillene

Laget 29.12.2026 etter at spillere på iPhone ikke fikk bonusvideo («No ad to show»). Gjelder alle Studio.grane-spill.
**Til den felles chatten: ta sjekklisten inn i `OPPSKRIFT-NESTE-SPILL.md`.**

## Hva som var galt
1. **Appene var ikke koblet til butikkene i AdMob.** De ble laget før de lå i butikken, og «Fullfør oppsettet» ble aldri gjort. AdMob sier selv at reklamen er begrenset til appen er koblet til og gjennomgått. Gjaldt Crusher Run (iOS, Android), Molten Mill Idle (iOS, Android) og Quackpocalypse (Android).
2. **Unity Ads var bare satt opp for Stable.** Adapteren ligger i byggeskriptene i kitet for alle spill, men uten egen medieringsgruppe i AdMob spør appen bare Google.

Retningslinjesenteret viste «ingen brudd» og «alle appene er godkjent» hele tiden. Det viser altså IKKE dette problemet. Se etter den røde prikken på **Apper → Apper som skal bekreftes**.

Hvor mye av de manglende videoene som skyldes dette, er ikke målt.

## Sjekkliste når et spill er ute i en butikk (gjøres for hver plattform)
1. **AdMob → Apper → Apper som skal bekreftes → Fullfør oppsettet.**
   - Android: trykk først «Link til Google Play» → Connect.
   - Velg ALLTID **«Legg til … i en eksisterende AdMob-app»**. «Ny AdMob-app» er forhåndsvalgt og gir nye ID-er som spillet ikke bruker.
   - Sjekk at app-ID-en er den som står i `studio.config.json`.
   - Gjennomgangen tar vanligvis 2–3 dager. Reklamen er begrenset til da. Google sender e-post.
2. **Unity (cloud.unity.com):** nytt prosjekt → Monetization → Add app (butikklenke) → Create placement med Rewarded og Interstitial, uten Banner. Noter Game ID for hver plattform. Svaret på om spillet er rettet mot barn må stemme med målgruppen i Google Play.
3. **AdMob → Mediering → Medieringsgrupper → Opprett** (én per plattform og format): legg til annonseenheten, så Budgivning → Legg til annonsekilde → Unity Ads → Game ID og Placement ID. Ikke Sammenkjeding. Trykk Lagre nederst på siden også, og sjekk at gruppen står i lista (den siste Lagre er lett å glemme).
4. **AdMob → Apper → app-ads.txt:** skal være grønn for appen.
5. **AdMob → Personvern og meldinger → Europeiske forordninger:** meldingen skal gjelde appen, og «Legg til annonsekilder som annonsepartnere automatisk» skal være på.
6. Dagen etter: sjekk visninger i AdMob og Unity, og `ad-fail` i statistikken.

## Status 29.12.2026 (sett på Ørjans skjermbilder)
| Spill | Koblet til butikk | Unity for bonusvideo |
|---|---|---|
| Crusher Run iOS | ja, til gjennomgang | ja, Game ID 800564997, BP_Rewarded_iOS |
| Crusher Run Android | ja, til gjennomgang | ja, Game ID 800564999, BP_Rewarded_Android |
| Molten Mill Idle iOS | ja, til gjennomgang | ja, Game ID 800565062, BP_Rewarded_iOS |
| Molten Mill Idle Android | ja, til gjennomgang | ja, Game ID 800565064, BP_Rewarded_Android |
| Quackpocalypse Android | ja, til gjennomgang | nei |
| Quackpocalypse iOS | ikke koblet da vi så på det | nei |
| Dirtshot iOS / Android | ikke koblet da vi så på det | nei |
| Stable | iOS har gruppe og app-ads.txt | ja (fra før) |

app-ads.txt var grønn for alle åtte appene på lista. Samtykkemeldingen for Europa gjelder 10 apper (77 % sier ja) og finnes bare på engelsk.

## Gjenstår
- Quackpocalypse iOS og Dirtshot: koble til butikken. De sto ikke på «skal bekreftes», men sto uten butikk-ID i lista over eksisterende apper.
- Unity for Dirtshot og Quackpocalypse.
- Crusher Run og Molten Mill Idle: placements for fullskjermreklame er laget hos Unity, men ikke koblet i AdMob.
- Ikke sjekket: at Unity-adapteren faktisk er med i versjonen som ligger i butikkene nå.
- Mangler det fortsatt videoer etter gjennomgangen: en annonsør til (krever ny butikkversjon), eller hente videoen på forhånd (kitet, `40-ads.js`).
