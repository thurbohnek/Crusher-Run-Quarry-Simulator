# HSI (slagknuser): grunnlag for byggingen

## Fra en som kjører og vedlikeholder slike anlegg (melding til Ørjan 28.12.2026)
Han sier spillet er «super accurate», med to innvendinger: føreren sitter vanligvis i en **styrebu**, han står ikke ved knuseren, og **motoren og frekvensomformeren** står litt rart.

**Vanligst i et normalt skift (hele anlegget):** store steiner · metallalarmer · røket beltskjøt · oppbygging av masse under mater og belter. Toggle ryker sjelden, bare når metall går gjennom kjeften; smått metall går stort sett rett gjennom til magneten under. Det meste handler om å **stoppe og rette feilen**.

**HSI (han har skiftet slaglister, belter og hele rotorer):**
- Svært voldsom maskin.
- De indre slitplatene slites ganske fort.
- Slaglistene varer en stund, men må **snus etter så og så mange tonn**.
- Kommer det metall inn, **ryker en slaglist og hele knuseren rister kraftig**.

### Svar på de nye spørsmålene (29.12.2026, 17.52)
- **Levetid:** ca. 200 000–400 000 tonn før listene snus, og nær en million tonn før de byttes. En hel sesong hos dem, men i en sprø stein.
- **Mykere stein** er, etter hans erfaring, vanskeligere for denne knuseren og sliter listene mer. (Avklart 23.41, se under: han mener seig kalkstein.)
- **Slik merkes slitasjen:** bakkemannen går runder og lytter etter ujevn lyd. Føreren ser at **strømmen (A) svarer annerledes på matingen**. Risting er uvanlig.
- **Risting** kommer når metall har gått gjennom (magneten sviktet) og en liste har mistet en bit: da er rotoren ute av balanse.
- **Rotoren slites også.** En slitt rotor gjør at listene ryker for tidlig, og gir kraftig risting.
- **Frekvensomformeren** står i et MCC-rom (motor control center) med alle brytere og omformere, ikke ved maskinen.
- **Motoren** står på en plattform ved siden av knuseren. Kileremmene er på baksiden, skjult derfra (bilde sendt til Ørjan).
- Han er mest gravemaskinfører, men har gjort alle jobbene i bruddet. Har også erfaring med **kjegleknuser** og vil teste den.

### Hvilken «mykere» stein? (29.12.2026, 23.41)
- De knuser mest **kalkstein**, og den er ulik fra pall til pall. **Nedre pall:** hard og sprø. **Øvre pall:** mykere, men **seig** («takes more abuse»). Det er den seige som er vanskelig for knuseren og sliter listene mest.
- Altså: ikke hardheten, men **seigheten** avgjør i denne knuseren. En sprø stein ryker på første slag, en seig må slås flere ganger.
- **Bruk:** hard og sprø stein går til betong, den mykere og seige til asfaltvei.
- **Ja fra ham (30.12, 00.25):** vi kan lage kalkstein med øvre og nedre pall etter bruddet hans. Steinen fra **nedre pall selger for mer, særlig når den er vasket**.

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
