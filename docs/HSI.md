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

## Status på grenen `hsi` (29.12.2026)
Ferdig, i `src/impactor.js` og `src/msim.js`, test `test/hsi_wear_test.js`:
- Slaglistene snus én gang, så nye. En ødelagt liste kan ikke snus. Fantes fra før: stål kan knekke en liste, og hele knuseren rister.
- Slitplatene i huset slites ca. 1,5 ganger så fort som listene. Er de tynne, blir spalten større og steinen grovere.
- Alle maskinene i `msim.js` må nå stoppes før slitedeler byttes, låst ute i 12,5 s (ca. 40 min), og spilleren starter selv.

Gjenstår, i denne rekkefølgen:
1. Eget skift for HSI: `at: 'hsi'` ved siden av `'cone'` i `career.js` og `game.js` (haug å knuse fra, tonn, penger, rapport), slitedeler i Workshop.
2. Tre størrelser (HSI-1010, HSI-1212, HSI-1416, forslag 640k / 980k / 3,4M) med kjøp, salg og bruk som kjeglene.
3. Utsnitt og paneler: fem knapper nå, ingenting må dekke innløpet.
4. Bryter så den er åpen i betaen og «Coming soon» hos spillerne, 8 språk, alle testene.
