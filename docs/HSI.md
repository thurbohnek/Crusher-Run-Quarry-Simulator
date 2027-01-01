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

## Status 1.1.2027 (fortsatt låst: bare beta)

### Slik virker den
- **Ingen kode holder, dytter, flytter, merker eller stopper noe.** Steinen ligger der fysikken legger den. Maskinen stopper bare når den er pakket tett (rotoren under 16 % av farten i 2 s). Vibrasjonsstoppen er borte.
- **Feil rettet:** det maskinen laget, ble kjørt inn igjen med neste lass og talt om og om igjen (to tellere het `outKg`). På full mater ga det opptil seks ganger for mange tonn. Gjaldt også valse- og tannknuseren.
- **Tonn per skift** (mater 250 mm/s, 90 s, seks frø, største stein): HSI-1010 ca. 700, HSI-1212 ca. 1 250, HSI-1416 ca. 2 600. Med fri fart på materen litt mer. Full mater: rotoren taper fart innen et halvt minutt, spillet ber om mindre mating, og den kan pakkes tett etter 1–2 min, eller store steiner låser seg i innløpet.
- **Stål** ligger i lasset med en sjanse per stein (ca. ett per skift). Detektoren stopper bare materen, som ved kjeften. Spilleren tar stålet med kjettingen. Uten detektor må han se det selv. Skrur han materen opp mens den står for stål, slipper han det inn.
- Stein over kanten av materen faller til bakken og går opp med neste lass.

### Verktøyene: hva de er til her
| Verktøy | Bruk ved slagknuseren |
|---|---|
| Slegge / hammer | Blokk i innløpet. Én sprekk som vokser, som ved kjeften. Aldri ned i huset. |
| Kjetting | Dra en blokk ut av innløpet, og løfte stål av materen. Aldri ned i huset. |
| Spett | Bare når rotoren står: stein i innløpet og i huset. Sitter klumpen hardt under plata, må spalten åpnes først. |
| Clear | Hydraulikken trekker prallplatene helt tilbake, og rotoren dreies sakte til huset er tomt (4–5 s). Krever hydraulisk justering. |

Grunnlag: irske og britiske tilsynsråd sier hydraulisk hammer først, kjetting på for stor stein, spett bare på stoppet og låst maskin. Produsentens håndbok (CI-serien) tømmer maskinen og åpner huset hydraulisk etter at den er stoppet og låst, og låser rotoren før listene snus.

### Slitasje
- **Slaglister** snus én gang, så nye. **Slitplatene** går ca. 1,5 ganger så fort. Større maskin har tykkere deler (`life`). I myk stein ca. 5 % og 8 % per skift, i gneis og granitt regnet til omtrent det tredobbelte.
- **Slitte lister merkes:** ved samme mating går amperemeteret ned ca. 17–26 %, steinen blir grovere (98 → 65–73 % under 63 mm), og lyden blir dovere med ujevn takt.
- **Ødelagt liste:** hele maskinen rister til han stopper den. Kjører han videre, slites **rotoren**. Slitt rotor rister selv med hele lister, og stål knekker lister lettere. Nye lister: rotoren sveises opp samtidig (ca. en time i stedet for 40 min).
- Spillet sier fra ved 80 % og 95 %. Bytte bare på stoppet, tom og låst maskin, eller gratis i Workshop mellom skiftene.

### Økonomi (60 dager, `test/hsi_pays_test.js`, to frø)
- Med mannskap ved siden av kjeften: HSI-1010 +8 til +16 %, HSI-1212 +16 til +53 %, HSI-1416 +34 til +73 % over bare sikteverk. Litt under kjeglen i samme klasse, men billigere.
- HSI-1212 og HSI-1416 var for billige (tjent inn på en tredel av tida til kjeglen). Grunnprisene er nå 1,9 og 5,2 mill. (før 0,98 og 3,4). De tjenes inn på 50–75 % av tida til kjeglen.
- **Egne skift** (spar steinen, kjør selv) tjener mindre enn mannskapet, både ved slagknuseren og kjeglene. Gammelt forhold, ikke rørt.

### Gjenstår før den kan gå til alle
1. Ørjans prøve i betaen.
2. Fart på telefon (MÅL i appen).
3. `testStone` (gratis stein) følger betakanalen. Den blir altså borte av seg selv for vanlige spillere.
4. Den som har HSI fra betaen og går tilbake til en eldre `live`-versjon, får den tolket som en stor kjegle.

### Sjekklisten (docs/KNUSER-STANDARD.md)
| Punkt | HSI-1010 | HSI-1212 | HSI-1416 | Prøve |
|---|---|---|---|---|
| 90 s, seks frø, største stein | ja | ja | ja | `hsi_long_test` (tregeste stein 0,3–0,5 s; 2,2 s på full mater) |
| Slegge, spett, kjetting | ja | ja | ja | `hsi_stuck_test` (spett på 1212, hammer på 1416) |
| Ingenting går gjennom noe annet | ja | ja | ja | `hsi_stuck_test` |
| Riktig knapp blinker, meldingen hjelper | ja | ja | ja | `hsi_stuck_test`, bilder |
| Clear tømmer, Start virker | ja | ja | ja | `hsi_stuck_test` |
| Kan overbelastes, varsler først | ja | ja | ja | `hsi_shift_test` |
| Kjøp, eie flere, bytte, selge, lagre | ja | ja | ja | `hsi_shift_test`, `cones_test`, `hsi_ui_test` |
| Største lass uten søl | ja | ja | ja | `hsi_long_test` |
| New og Classic, 8 språk | ja | ja | ja | bilder (New 1010/1212, Classic 1416, tysk 320 px) |
| MÅL i appen | nei | nei | nei | må gjøres på telefon |

## VSI (sandknuser), 1.1.2027: ikke åpen for noen, heller ikke i betaen
- Borte: leirpropp, skorpe og blokk som koden la inn på klokke (de krasjet dessuten), våt stein på klokke, stål på klokke, automatisk mating, automatisk omstart, varmeteller og vibrasjonsstopp.
- All stein er under 45 mm. Slegge, spett og kjetting har ingenting å gjøre der og er tatt bort. Ekte handlinger: **Clear** (luka under rotoren åpnes) og **New tips** (lokket opp, tre nye spisser). Begge bare på stoppet og låst maskin.
- Slitasje på spissene: ca. 7 % per skift i myk stein. Steinsenga beskytter huset, så det er ingen ambolter å bytte (stein mot stein).
- `test/vsi_test.js`. Gjenstår: eget skift fra egne hauger (tonn, penger, lass), oversettelser, den kan ikke pakkes tett i tørt vær, og bilder på telefon.

## Sluppet til alle (Ørjan 1.1.2027)
- Slagknuserne i alle tre størrelser er åpne for alle (`src/career.js`). Hammermølle og firevalse styres nå av `fineOpen()`, sizer og rundknuser av `Stations.beta()`: fortsatt bare beta.
- **Nedbetaling med mannskap, 12 serier per tall** (før: 2 og 4 serier, som ga 93 og 474 dager for samme maskin; det var tilfeldigheter). Spennet er mellom to måter å velge spalte på:

| Kjeft | Kjegle 800 | HSI-1010 | HSI-1212 |
|---|---|---|---|
| PE-600 | 480–533 dager | 277–352 | 410–463 |
| PE-900 | 267–300 | 276–454 | 162–167 |
| PE-1200 | 61–64 | 53–57 | 51–53 |

Ved PE-900 er HSI-1212 den rette. HSI-1010 gir bare 8–14 000 mer per dag der.
