# HSI (slagknuser): grunnlag for byggingen

## Fra en som kjører og vedlikeholder slike anlegg (melding til Ørjan 28.12.2026)
Han sier spillet er «super accurate», med to innvendinger: føreren sitter vanligvis i en **styrebu**, han står ikke ved knuseren, og **motoren og frekvensomformeren** står litt rart.

**Vanligst i et normalt skift (hele anlegget):** store steiner · metallalarmer · røket beltskjøt · oppbygging av masse under mater og belter. Toggle ryker sjelden, bare når metall går gjennom kjeften; smått metall går stort sett rett gjennom til magneten under. Det meste handler om å **stoppe og rette feilen**.

**HSI (han har skiftet slaglister, belter og hele rotorer):**
- Svært voldsom maskin.
- De indre slitplatene slites ganske fort.
- Slaglistene varer en stund, men må **snus etter så og så mange tonn**.
- Kommer det metall inn, **ryker en slaglist og hele knuseren rister kraftig**.

## Slik blir det i spillet (forslag, Ørjan har ikke sagt ja til alt)
1. Slaglister slites med tonn: snu dem (gratis, tar tid), deretter bytt. Bare når rotoren er stoppet, som kjeglens slitedeler (KNUSER-STANDARD, Slitedeler).
2. Slitplatene i huset er en egen sliteting som går fortere enn listene.
3. Metall inn = listen ryker, kraftig risting i bilde og lyd til han stopper og bytter. Magnet og detektor før knuseren er derfor viktigere her enn ved kjeften.
4. Tre størrelser med kjøp, salg og bruk, eget skift med egne tonn og penger, paneler som ikke dekker innløpet.

## Fra samme melding, for resten av anlegget
- «Fingers» på materen som slipper finstoffet forbi kjeften: **finnes** (stengene ved enden av materen, `src/sim.js`), men han la ikke merke til dem. Gjør dem tydeligere.
- Mulige nye hendelser: røket beltskjøt, og oppbygging under mater og belter som må renskes.
- Styrebu å sette føreren i, i stedet for ved knuseren.
- (Ørjan 29.12) Nattskift: i dag går skiftet 07–15 og overtid til 19.00. Flomlys som krav, bedre betalt, dyrere mannskap. Flomlysmastene tegnes ikke ved kjeglen.

## Status på grenen `hsi` (29.12.2026)
Ferdig, i `src/impactor.js` og `src/msim.js`, test `test/hsi_wear_test.js`:
- Slaglistene snus én gang, så nye. En ødelagt liste kan ikke snus. Fantes fra før: stål kan knekke en liste, og hele knuseren rister.
- Slitplatene i huset slites ca. 1,5 ganger så fort som listene. Er de tynne, blir spalten større og steinen grovere.
- Alle maskinene i `msim.js` må nå stoppes før slitedeler byttes, låst ute i 12,5 s (ca. 40 min), og spilleren starter selv.

- HSI-1010, HSI-1212 og HSI-1416 står i kjeglens plass (`up.cone` 3, 4 og 5): kjøp, eie flere, bytte, selge, haug, tonn, penger, rapport og Workshop følger med. Maskinen selv velges i `Stations.stand()`. Ca. 800 / 1 400 / 3 000 t per skift.
- Bare for beta-telefoner: `Career.hsiOpen()` (`Stations._beta` settes av `betaOn()` i `game.js`). Alle andre ser «Coming soon», også når koden ligger på `live`. I tester: `localStorage rc_hsi = 1`.
- Tester: `hsi_shift_test`, `hsi_wear_test`, `hsi_ui_test`.

Gjenstår før den kan gå til alle:
1. Ørjans prøve i betaen.
2. **Nye tekster er ikke oversatt** til de 8 språkene. Noen tekster sier fortsatt «cone» der det skal stå slagknuser.
3. Økonomien mot kjeglene er ikke prøvd over tid. Prisene er et forslag.
4. `bench_player.js`: tre punkter for HSI feiler (panelet, AUTO etter delebytte, slitte lister i prøven).
5. Se størrelsesforskjellen bedre (figur ved maskinen), flomlys ved kjegle og HSI, fart på telefon.
6. Den som har HSI fra betaen og går tilbake til en eldre `live`-versjon, får den tolket som en stor kjegle.
