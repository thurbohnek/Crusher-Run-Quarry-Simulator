# Standard for alle knusere

Alt Ørjan har bedt om eller funnet feil på, samlet 27.12.2026, slik at neste knuser oppfører seg likt fra første dag.
**En ny knuser legges ikke ut før hele listen nederst er grønn.** Kommer det et nytt ønske om én knuser, gjelder det alle: skriv det inn her samme dag.

Mønster i koden: `src/cone.js` + `src/cone_station.js` (maskin med eget panel), `src/hand.js` (verktøyene), `src/stations.js` og `docs/STATIONS.md` (rammen).

## 1. Grunnidéen
- Det er en simulator. Alt skal se ut og virke som ekte. Ingen juks: ingenting dukker opp fra et punkt, går gjennom noe annet eller henger i lufta.
- Kjernen er at ting setter seg fast, og at spilleren må følge med og løse det selv. Ny utrustning gjør det lettere, men tar det aldri helt bort.
- Hver knuser skal kunne overbelastes når man ikke følger med. Materen skal ikke være flaskehalsen.
- En knuser kjøres per skift. Steinen den spiser, er stein spilleren har laget før.

## 2. Stein og fysikk
- Hauger, lass og stein under maskinen er de ekte steinene, ikke et tegnet haugbilde.
- Lasset ligger synlig i kassen fra bilen kommer, sklir når kassen er bratt nok, og kassen går ned først når den er tom.
- En stein skal aldri hvile på ingenting. Når noe under den flyttes eller går i stykker, må den våkne og falle.
- **Ingen planlagte hendelser (Ørjan 29.12.2026, gjelder hele spillet):** ingen klokke og ingen terning bestemmer at en stein skal kile seg, og koden flytter eller låser aldri en stein på plass. Steinen kommer med lasset, fysikken avgjør resten. Koden får bare SE at noe har stoppet (`stillStep`: en stein som ikke har rørt seg på noen sekunder, der stein ikke skal ligge) og si fra. Den kan løsne av seg selv. Stål ligger i lasset med en sjanse per stein, og kommer ikke når det ikke mates. Målt og funnet at en maskin sjelden stopper? Da er det slik den er.
- **Kjegla får aldri store blokker** (Ørjan 29.12.2026): steinen har vært gjennom kjeftknuseren. Kjeften holder bare igjen det som er for TYKT, så lange, flate steiner kan følge med (`flatOf`, `ConeSim.FLAT`). Er de lengre enn åpningen er bred, kan de bli liggende på tvers. Stål, overfylling og for trang spalte stopper den som før. Store blokker hører til kjeften og rundknuseren.
- Ingen stein må kunne kile seg for godt der verktøyene ikke når. Kjør maskinen i minst 90 sekunder med de største steinene den får, på flere frø, og mål hvor lenge den tregeste står (`test/cone_block_test.js`).
- Antall steiner har et tak per størrelse, ikke bare tonn. En liten knuser skal ikke fylles av hundrevis av steiner.
- Steiner over kanten faller utenfor, blir liggende der og telles som søl.
- Lys og skygge på en stein skal være likt fra første bilde, og ikke hoppe når den snur seg.
- **En stein er den samme steinen hele tiden.** Når den får et slag, en sprekk eller deler seg, beholder den flater, mønster og kanter. Bare bruddflaten er ny, og delene passer sammen. Utseendet regnes derfor ut fra steinens opprinnelige koordinater (`r.tex`, `tox`, `toy`), aldri fra bitens egen form eller id. `test/stone_keep_test.js` måler det i piksler.

## 3. Lass og bil hører til knuseren
- Spillet velger bil og steinstørrelse etter knuseren som er i bruk (`truckFor`), blant det spilleren eier.
- Tip load viser turer × det bilen tar: «11 × 40 t», aldri en sum som ikke passer til bilen.

## 4. Verktøy: likt overalt
| Verktøy | Regel |
|---|---|
| Slegge | Slår på det spilleren peker på: blokker som stikker opp av åpningen, også når maskinen går, **og store blokker på materen når materen står på 0**. Går materen, sier spillet «Set Feeder to 0 first». Aldri ned i en maskin som går. |
| Hydraulisk hammer | Tar over for sleggen når den er kjøpt. |
| Spett | Bare når maskinen står. Løsner stein, ikke stål. |
| Kjetting | Bare når maskinen står, unntatt stein som stikker opp av åpningen. **Stein og stål dras fysisk opp gjennom det som ligger over.** Steinene må vike, og det kan stoppe helt. Slå aldri av kollisjonene (`mask = 0`). **Når det ikke er plass til kjetting rundt steinen (for dypt, eller noe ligger over), bores det inn en løftebolt der spilleren peker, og kroken tar i den** (stein fra 20 cm, maskinen står; Ørjan 1.1.2027). Steinen henger i bolten og svinger med sin egen vekt. |

- Det teller som ute først når det henger fritt, ikke når kjettingen tar tak.
- **Sleggen lager én sprekk der spilleren slår. Den blir lenger for hvert slag, og når den når andre siden, deler steinen seg i to langs den.** Aldri mange biter på én gang, og aldri en ferdig sprekk som ikke vokser. Delene er den samme steinen med samme vekt. En stor halvdel kan deles igjen.

## 5. Når noe er galt, skal spilleren se hva han må gjøre
- Knappen som løser problemet **blinker**. Ligger den skjult bak en annen (More), blinker den ytterste til den åpnes, og så den riktige. Klassen heter `now`.
- Finnes ikke knappen fordi delen ikke er kjøpt, blinker ingenting. Da sier meldingen hvilket verktøy som skal brukes.
- Meldingen sier handlingen, ikke bare feilen: «Tap More, then Clear. Then Start.»
- Meldingen må ikke dekke knappen den snakker om.
- Varsle før det går galt: kammeret for fullt, motoren for tung, stor blokk på vei (bare kjeften og rundknuseren får store blokker).
- Clear må tømme maskinen helt, også det største som kan kile seg. Etterpå sier spillet hva neste steg er.
- Samme melding kommer ikke igjen og igjen. Den forsvinner når den ikke lenger stemmer.

### Slitedeler (28.12.2026)
- **Slitedeler byttes aldri på en maskin som går.** Den må være stoppet, tom og låst ute. Går den, eller er det stein i kammeret, sier knappen hva som må gjøres først.
- Bytte midt i skiftet tar ca. 40 minutter av skiftet (12,5 s spilletid, som toggle-plata). Panelet viser hvor lenge det er igjen, og Start og Clear er sperret så lenge.
- Mellom skiftene byttes de i Workshop uten tapt tid. Spillet sier fra i god tid, så det lønner seg å planlegge.

## 6. Stål, magnet og detektor
- Stål i maskinen er et eget problem: motoren stanser, og stålet må ut med kjettingen.
- Magnet og metalldetektor forklarer hva de gjør, hva de ikke kan gjøre, og viser når de tar noe.

## 7. Kjøp, eie, bruke og selge
- Alle størrelser vises fra dag 1. Spilleren kan spare og hoppe over størrelser.
- **Matingen er alltid spillerens (Ørjan 29.12: «Auto blir alt for lett»).** AUTO er bare sjåføren som kommer med lass. Ingenting setter ned eller stopper materen, starter maskinen eller plukker stål for ham. Full mating skal gi overlast innen 20–45 s, og litt under skal gå trygt.
- **Varm motor (Ørjan 1.1.2027: «det må være uforsiktig kjøring som gjør at noe slik inntreffer»):** motoren husker utløsningene (`Sim.MOTOR`, `motorTrip`, `motorStep`). Tømmer han ikke, blir den for varm ved andre utløsning innen et drøyt minutt; tømmer han hver gang, ved den tredje. Da må den kjøle i 15 minutter på spillklokka (5 sekunder for spilleren). Vanlig stopp og start, én enkelt utløsning, stål og slitte deler skal aldri gi dette, og de tre første skiftene er fri. Målt: på trinn 3 løser ingen av kjeftene ut; på 5 etter 23–55 s. Bare kjeften har det foreløpig; de andre knuserne venter til Ørjan har prøvd den. **Overse haugen (Ørjan sa ja 2.1.2027):** på mating 4 slår en stor haug som får ligge i ca. 25 s (skifttid) ut motoren; slegge, hammer, spett og kjetting starter tida på nytt (`tended`, `heapWait`). På 3 og lavere aldri: der er haugen like høy, og da hadde alle blitt straffet. En blokk som setter seg fast, varmer ikke motoren før man starter igjen uten å fjerne den. På PE-1200 og PE-1500 skjer det i praksis bare på 5.
- To priser: bare knuseren, eller fullt utstyrt. En ny knuser kommer ikke med automatisk mating.
- Å eie en større hindrer aldri at man kjøper eller bruker en mindre. Hver har «Use this one» og «Sell it» med beløp og én bekreftelse.
- Hver knuser husker sine egne innstillinger, slitasje, deler og bestillinger.
- Brukt verdi er 60 % i god stand og ned til 35 % utslitt. Beløpet står på knappen.
- Ingen oppgradering av lagringen må ta noe fra spilleren. Det han har betalt for, er hans.
- En knuser som ikke er klar, står under «Coming soon» uten pris og knapp. Den som alt eier den, beholder den. Ingen tekst må råde til å kjøpe noe som ikke er til salgs.
- Bestillinger som ikke lenger kan gjøres etter bytte eller salg, varsles.

## 8. Skjerm og utseende
- Ingenting ligger under bakkenivå, og ingenting i forgrunnen dekker åpningen eller båndet. Sjekk bånd, svinghjul, stolper og regn mot hverandre.
- Paneler, priser og meldinger dekker ikke det spilleren må se eller trykke på, stående og liggende.
- Størrelsen må kunne leses av bildet: se «Størrelse» under.
- Både New og Classic skal virke, og kunne byttes midt i skiftet.
- All tekst på engelsk først, så alle språk (`node test/i18n_new.js <kode> --check`). Ingen henvisning til Norge eller stålverket.

### Størrelse
En spiller skal se om knuseren er liten eller stor uten å lese tall. Bruk ting alle kjenner, i riktig målestokk. Løsningen (27.12.2026, `src/figure_draw.js`):
- En operatør på 1,8 m står på bakken ved siden av maskinen, og hele ham er med i vanlig visning (ny knuser: gi ham plass i `MAN_…` og i utsnittet). Aldri foran åpningen eller panelene.
- Mannen kan slås av i Settings → Graphics (`rc_man`). Han er bare pynt, så ingenting i spillet må avhenge av ham.
- Stiger har 300 mm mellom trinnene og rekkverk er 1 m, i ekte millimeter (`sim.mmpx`). Ikke tegn slike ting i faste piksler.
- `test/size_test.js` måler høyden hans i bildet ved alle maskiner.

## 9. Fart på telefon
- I Android-appen er skjulte lerret prosessormalt (`SOFT`). Kopier aldri mellom skjulte lerret på grafikkbrikken; det frøs appen.
- Under 32 MB lerret kopiert til skjermen per bilde. Steiner over 96 px har eget lerret, og bare ett lysark males per bilde.
- Mål i appen med MÅL. Krav: minst 52 bilder/s, helst 55+. Målt 27.12: PE-400/600 56–57, PE-900 52, PE-1200 55, PE-1500 57, kjegle 60.
- Hver maskin bygges på forhånd i ledig tid, så den åpner uten hakk.

## 10. Feil vi har gjort før
- **Stein der ingen når den (HSI, 29.12):** ingen stein får stå fast på beltet under knuseren eller utenpå huset. Kjør en lang prøve med store stein, vid og smal spalte, stopp og start.
- **Stein som svever (HSI, 29.12):** stein som sitter fast, må ligge på eller mellom noe, og holdes der også når maskinen står og blir slått på. Prøv spett, slegge og kjetting på en stoppet maskin i en test.
- Endret fysikk i en felles fil og glemte at andre maskiner låner metoden (`newBody`: kjeglen krasjet). Kjør testene til alle maskiner etter endring i `sim.js`, `hand.js`, `phys.js`.
- Målte bare i nettleser, og appen gikk i 2 bilder/s. Nettlesertall gjelder ikke for appen.
- Prøvde feil bare med pene, små steiner. Prøv alltid med fullt kammer, største stein og flere frø.
- `node build.js | head` avbryter byggingen. Skriv utskriften til fil.

## Sjekkliste før en knuser åpnes
Hver linje skal ha en test eller et bilde.

- [ ] 90 s med de største steinene maskinen får, 6 frø per størrelse: ingen står fast der verktøyene ikke når
- [ ] Slegge i åpningen, slegge på materen, spett, kjetting: alle virker, med og uten hydraulikk
- [ ] Kjetting i fullt kammer: stål og stein går ikke gjennom andre steiner
- [ ] Hvert problem (blokk, plate, stål, utløst motor, slitte deler): riktig knapp blinker, meldingen sier hva man gjør, og det løser problemet
- [ ] Clear tømmer helt. Start virker etterpå
- [ ] Kan overbelastes, og varsler først
- [ ] Bar og fullt utstyrt: pris, deler, låste knapper
- [ ] Eie flere, bytte, selge, lagre, laste, gammel lagring
- [ ] Riktig bil og riktig tall på Tip load
- [ ] Meldinger og paneler dekker ingenting, 384 og 320 px, stående og liggende
- [ ] New og Classic, alle språk
- [ ] MÅL i appen: 52+
- [ ] Alle andre maskiners tester er fortsatt grønne

## Føreren og styrebua (Ørjan 29.12.2026)
På store knusere sitter føreren i en styrebu bak maskinen og ser ned i åpningen. Ved små står han på bakken med radiostyring. Han er alltid 1,8 m, så størrelsen på knuseren synes. Hodet skal være under topplinja, og han skal være fri av panelene (`BOOTH` i `src/figure_draw.js`, `test/size_test.js`).

## Knusingen (Ørjan, 30.12.2026)
- En stein sprekker ikke fordi den lander på en annen stein. Den gnis og klemmes sund: flere slag øverst, og det meste ryker nede i kjeften.
- Ingen eksplosjon av biter. Det drysser, steinen får en sprekk, så deler den seg, og bitene synker videre ned.
- Sprekken er ikke pynt: én sprekk langs trykket (`workCrack`). Den vokser bare, forsvinner aldri, og går den tvers over, deler steinen seg akkurat der (`crackCells`). Gjelder kjeft og kon; de andre knuserne skal bruke det samme når de blir ferdige.
- Slitte slitedeler skal merkes: flere slag, mer strøm og færre tonn.
- **Men sent (Ørjan 1.1.2027):** et sett skal slites nesten helt ut før man må bytte. Kjeften: nesten ingen forskjell til to tredeler er slitt, ca. 15 % færre tonn ved 75 %, og så brått mye mindre (`SHARP`, `DULL`, `BLUNT` i `src/machine.js`). Halvslitte tenner skal aldri gi mer enn nye.
- Nye slitedeler skal stå der fra første bilde i skiftet, ikke males inn etterpå.
- Tenner tegnes slik at en ser hva de gjør, men en stein skal ikke bli liggende på dem: på ekte plater går rillene samme vei som steinen (`setTooth`).
- Platene i kjeften (Ørjan valgte «Tenner + Henger», 30.12.2026): stor stein henger på tennene, liten sklir ned i rillene mellom dem. Tennene slites helt bort, og platen selv blir tynnere hele tiden, mest der det knuses mest. Slitasjen skal kunne ses, og spalten åpner seg av den.
- Ingen stein skal dukke opp fra intet eller bli flyttet av koden, og ingen stein skal bli til kopier (Ørjan 30.12.2026). Det som faller utenfor, faller til bakken og blir hentet med neste lass. Steinen som kommer ut av knuseren, er den samme som drar opp båndet. `test/no_spawn_test.js`.
- En stein som har stått stille en stund, får bare rådet i tekstlinja. Koden holder den aldri fast, stopper aldri materen for den og sparker den aldri løs (Ørjan 31.12.2026). `test/hsi_free_test.js`.
- Ingen ring, strek eller skilt på en stein som sitter fast, på noen knuser: det ses (Ørjan 31.12.2026). Rådet i tekstlinja og verktøyknappen er nok.
- En slagknuser stopper bare når den er pakket tett: for mye stein tar farten fra rotoren til den nesten står. Ingen varmeteller stopper en rotor som går, og koden velger eller flytter ingen stein når den stopper (Ørjan 31.12.2026).
- Målerne og kontrollene (Settings, Controls; Ørjan 31.12.2026): «Automatic» er standard. Kjeften: ved siden av, og på rad under når bildet er langt unna. Kjegle og slagknuser: på rad under hele maskinen, og over siden når spilleren går nærmere. Ellers fast på siden eller fast under, og venstre eller høyre side.
- En kjegle holder seg nesten full på fjerde av fem trinn på materen, uten frekvensomformer, og kan fortsatt overfylles på fullt. `test/cone_full_test.js`.
- Når slitasjen åpner spalten, skal spilleren få vite det før eller idet produktet skifter, og kunne rette det med ett trykk. `test/gap_told_test.js`.
- Et verktøy vises bare ved en maskin der det har noe å gjøre. Der steinen alltid er liten (VSI), er det ingen slegge, spett eller kjetting. Det ekte arbeidet (åpne huset, tømme sjakta) har egen knapp (1.1.2027).
- Mål alltid massebalansen over flere lass: det som går inn, skal være det som kommer ut og det som ligger i maskinen. En maskin som arver fra `Sim`, må ikke bruke navn `sim.js` bruker til noe annet (`outKg`: slagknuseren spiste sitt eget produkt om igjen, 1.1.2027).
- En maskin som rister, stopper ikke av seg selv. Ristingen sliter rotoren til spilleren stopper den.

## Hva som kommer ut (Ørjan, 1.1.2027)
Det som kommer ut, skal følge tabellene fra produsentene. Mål med en lang kjøring ved laveste, midterste og høyeste innstilling.

| Maskin | Skal være omtrent | Målt 1.1.2027 |
|---|---|---|
| Kjeft, gyratory | 75–90 % under åpen spalte, rundt halvparten under halve spalten, 20–30 % under en firedel | 90–99 %, 50–70 %, 18–39 % |
| Konus | 75–85 % under spalten, 10–20 % under 4 mm | 83–94 %, 13–19 %. Ved trangeste spalte 58–70 % |
| Impact crusher | Osborn, hard stein, 33 m/s, 38 mm: 28 % under 4,75, 63 % under 16, 88 % under 32, 100 % under 63 mm | 22–28, 60–66, 85–88, 99–100 % |
| Hammerknuser, firevalse | alt under rist eller spalte og litt til, flest korn like under | som ventet |

- Knust stein gir korn i **alle** størrelser, ikke bare støv: bruk `Rocks.chipShare` og `Rocks.chipMm`.
- Ingenting kommer ut større enn haugen det ble matet fra.

## Ingen stein flyttes av koden (Ørjan, 1.1.2027)
- Lasset er ekte legemer fra bilen kommer, og de sklir ut av seg selv.
- Stein som faller utenfor, ligger på bakken og går opp med neste lass, eller er tapt. Den settes aldri tilbake oppå eller inni maskinen.
- Grus som går gjennom risten foran kjeften, bruker tiden fallet tar bak frontplata.
- Sjekk ved å følge hver stein fra steg til steg: den skal aldri flytte seg lenger enn farten tilsier.

