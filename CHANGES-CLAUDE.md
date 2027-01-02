# Endringer fra Claude-chatter (nyeste øverst)

## 2.1.2027 – nye butikkbilder og filmer med ny grafikk (felles chat, etter Ørjans ja)
- App Store: 7 skjermbilder og ny App Preview (`.github/asc/media`). Google Play: 7 telefonbilder og toppbilde (`store/play`), ny film til YouTube (`store/play/youtube-promo.mp4`).
- `studio-kit/ci/scripts/play.py` er hentet fra kitet (ny handling `images`). Ingenting i spillet er endret.

## 2.1.2027 kl. 12.50 – SLUPPET til alle spillere (felles chat, etter Ørjans ja)
- `live` = `70c4fd714bff06b1920a58930a983ffadbe4e9c5` (før: `d489781`). GV `2027-01-02k`, nyhetskort `2027-01-02d`, kit 1.4.20, appversjon 1.0.8 uendret.
- «Games live» kjørt, Stable `ab5eca0`. `site/crusher/index.html` = blob `dc0de376…`, Cloudflare Pages grønn.
- Kjørt før slipp på denne utgaven: `replies_test`, `news_test`, `menus_back_test`, `man_button_test`, `qa_save`. Seks lagringer fra forrige live ga samme dag, penger og knuser.

## 2.1.2027 – operatøren kan slås av i pausemenyen, og What's new til slippet (main/beta – klar til `live` når Ørjan sier det)
- Ny knapp «👷 Operator on / off» under Sound i pausemenyen, samme valg som i Settings. Ny `test/man_button_test.js`.
- Nyhetskort `2027-01-02d` med seks punkter på ni språk. Øverst: chatten, og at spillet står stille når vi svarer. Punktet om operatøren har et bilde av pausemenyen, laget av menyens egne knapper (`NEWS_PIC`).
- `GV` `2027-01-02k`.

## 2.1.2027 – «Chat with Studio.grane», og svaret kommer midt i spillet, studio-kit 1.4.20 (felles chat, bare main/beta – IKKE live)
- «Send feedback» heter nå «Chat with Studio.grane» og ligger øverst i Settings (Ørjans ønske).
- Et svar kommer som kort midt på skjermen også mens man spiller, og spillet står stille bak (`hooks.canShowReply`, `hooks.replyHold`/`pause`). Spillet spør hvert minutt det første døgnet etter en melding, ellers hvert tiende.

## 2.1.2027 – Send feedback er en chat, studio-kit 1.4.19 (felles chat, bare main/beta – IKKE live)
- Spillerens meldinger til høyre, våre svar til venstre, skrivefeltet nederst. Erstatter knappen «Replies from Studio.grane» fra 1.4.18. Boksen blir stående etter Send, og lukkes med ✕.
- De 30 siste meldingene ligger på telefonen. Et svar som kommer mens boksen er åpen, legger seg rett i chatten.

## 2.1.2027 – svarene kan leses igjen, studio-kit 1.4.18 (felles chat, bare main/beta – IKKE live)
- De 10 siste svarene ligger på telefonen. Kortet sier «You can read this again under Send feedback», og meldingsboksen har knappen «Replies from Studio.grane» når det finnes svar.
- Databasen for svar er lagt inn 2.1, og et ekte svar er sett på Ørjans telefon (Crusher beta).

## 2.1.2027 – morgenlasset passer til sprengningsplanen, og nytt nyhetskort (bare beta til slipp)
- Feil meldt av en spiller: lasset kl. 07:00 tok de største steinene først og droppet resten, og stein fra dagen før ble laget på nytt med tilfeldige størrelser. Nå er det et rettferdig utvalg av lasset, og steinene fra i går er de samme (`save.carryS`, `Sim.leftStones()`, `preload`). Ny `test/morning_test.js`.
- Samme spiller: store steiner mistet bare kantene. Målt på PE-400 med 30 % slitte tenner: 12 s i `live` (`d489781`), 2 s her. Rettet av tann-endringen 1.1.
- Nyhetskort `2027-01-02c`: studioet kan svare i spillet, varm motor, tenner, morgenlasset, roligere lyd. Ingen matertrinn. `GV` `2027-01-02i`.
- Databasedelen for svar er lagt inn (sjekket i Supabase 2.1. ca. kl. 11:25).

## 2.1.2027 – svar til spillere: prøvd i spillet (spillchatten, bare test, spillet er uendret)
- Ny `test/replies_test.js`: hele veien fra tilbakemelding til kort i det ferdige bygget, på engelsk og tysk, med etterlignet server. Mangler databasedelen, vises ingenting, og spillet går som før.
- Databasedelen var ikke lagt inn kl. 03:10 (sjekket i Supabase). Den må på plass før `main` slippes til `live`.
- `26d18b8` er siste versjon uten svarfunksjonen, hvis resten skal ut først.

## 2.1.2027 – svar til spillere, studio-kit 1.4.17 (felles chat, bare main/beta – IKKE live)
- «Send feedback» sender med en tilfeldig kode som også ligger på telefonen. Studio.grane kan svare på den, og spilleren ser svaret én gang i spillet («Reply from Studio.grane», OK / Write back). Ny modul `replies` i `studio.config.json`.
- Kortet kommer bare når `canReload()` sier ja: aldri i et skift (heller ikke på pause) eller over rapporten. Tekstene er på alle ni språk. `GV` er `2027-01-02f`. `test/i18n_test.js` stopper på linje 49 (navn på firma), også uten disse endringene: for spillchatten.
- Personvernsiden har fått et punkt om koden. Testet i nettleser med etterlignet server på 360×640: sendt, vist, lukket, ikke vist igjen.
- **Må ikke til `live` før databasedelen er lagt inn** (`studio-kit/supabase/migrations/2027-01-02-replies.sql`) og Ørjan har prøvd på beta.

## 2.1.2027 – klart til slipp: varm motor også på mating 4, og nyhetskort (bare beta til Ørjan sier ja)
- Mating 4: en stor haug over kjeften som får ligge i ca. 25 s, slår ut motoren. Verktøy starter tida på nytt. Mating 3 er trygt. En blokk som kiler seg fast, varmer ikke motoren før man starter uten å fjerne den.
- Nyhetskort `2027-01-02b` med fem punkter på ni språk. Punktet om tilbakemelding gjelder alle problemer, ikke bare treghet. Det lover ikke svar før svarfunksjonen i kitet er ute. Gårsdagens står under «1 January 2027».

## 2.1.2027 – versjonen vises i pausemenyen (bare beta)
- Nederst i pausemenyen står `beta 2027-01-02b`. Øk bokstaven i `GV` øverst i `src/game.js` ved hvert push, så Ørjan ser om telefonen har fått den nye.
- Varm motor er prøvd på den publiserte betasiden med vanlige trykk (PE-400, mating 5, 1×): slår ut etter 50 s, for varm etter 94 s uten tømming, og 156 s med tømming hver gang.

## 1.1.2027 – Head Start-pakken, og fart i tilbakemeldingene (bare beta)
- **Head Start** (`crusher_headstart` og `crusher_headstart_up` for dem som har Double Pay): PE-900, sikteverk, dumper 25 t og Double Pay. Kort øverst i Shop → Crushers fra dag 4, valg ved nytt firma, tilbud annenhver dag. Helt skjult til butikken oppgir en pris. Kjeften fra pakken har ingen innbytteverdi (`gift` i `career.js`). Test: `head_start_test.js` (butikken er etterlignet). Produktene må lages av den felles chatten og legges i `products.oneTime`.
- **Tilbakemelding om treghet** (iPhone, iOS 18, PE-1200, 35 min økt): ikke funnet igjen. Gammel og ny versjon koster det samme i kjeft, kjegle, sol, regn, snø, frost, nær og fjern, og 16 skift på rad gir ingen opphoping. Derfor følger fart, tegnetid, tempo, oppløsning, 1×/2× og maskin nå med i tilbakemeldinger og i statistikken (`fpsInfo`). `gv` er satt til `2027-01-02a`.

## 1.1.2027 – full mating overlaster kjeften raskere (bare beta)
- Ørjan filmet 83 sekunder på PE-400 med mating 5 og en diger haug over kjeften uten at motoren slo ut. Regelen ventet 22 s (skifttid) med varsel og økte lasten sakte. Nå 9 s, og lasten øker fortere og høyere (`Sim.PRESS`, `heapStep`). Målt: PE-400 etter 23 s, PE-600 28, PE-900 26, PE-1200 33, PE-1500 55 (før 40–80). Ekte tid er omtrent det dobbelte på de små kjeftene på 1×. Mating 3 og 4: ingen utløsning.
- **Før `live`:** gjelder alle som kjører på 5, også nye spillere. Bør prøves av Ørjan først.
- `jaw_now_test.js` har tre feil om meldinger som dekker steinen på liggende skjerm. De var der fra før.

## 1.1.2027 – tennene varer lenger, nye plater synes med én gang (bare beta)
- Slitte tenner knuste for dårlig for tidlig: PE-900 mistet en tredel av tonnene ved 36 % slitt og over halvparten ved 50 %. Et nytt firma starter på 34 %. Nå er det nesten ingen forskjell til to tredeler er slitt. Målt på PE-900, tre skift: nye 2 850 t, 36 % 2 960 t, 75 % ca. 2 430 t, 95 % 500–1 000 t. Den gamle regelen ligger fortsatt i `live`.
- Nye plater: bildet av de gamle sto i halvannet sekund etter skiftstart. Nå males de nye før første bilde (`freshPlates` i `render.js`). Bilder: `test/new_plates_shot.js`.
- Varm motor virker fra første skift i betaen, så den kan prøves i et nytt firma. Andre får fortsatt tre skift fri.
- Mus og tastatur er ute av teksten på alle ni språk.

## 1.1.2027 – varm motor på kjeften (bare beta, ikke sluppet)
- Motoren husker når overlastreléet slår ut. Starter man igjen uten å tømme, blir den varm («Motor is hot»), og neste utløsning stopper den i 15 minutter på spillklokka. Tømmer man hver gang, skjer det først ved den tredje. Regler og unntak står i `docs/KNUSER-STANDARD.md`.
- Nytt: røyk fra motoren, tekst på Start-knappen og øverst, råd i rapporten, et punkt i håndboka, statistikk `motor-hot`. Ni språk.
- Tester: `motor_heat_test.js`, `motor_heat_ui_test.js`. 40 hele skift på alle fem kjeftene: 15 av 15 uten tømming ble for varme, 0 av 25 av de andre.
- `jaw_clear_test.js` har to feil (PE-400, og en helle på tvers). De samme to feiler i `live` også; ikke sett på ennå.

## 1.1.2027 – roligere bakgrunnslyd (Ørjan: «Høy susing er ikke bra. Særlig når man ikke er å knuser»)
- **Ute til alle:** `live` = `d4897817b72c3d3d020336c9f2e82214aa7e5c0e`, sjekket på GitHub.
- Regnet var hvit støy, 10–12 dB over alt annet når knuseren sto. Nå er det enkeltdråper (`rainLoop` i `audio.js`): det som suser over 2 kHz, er 19 dB lavere. Vinden er en tredel svakere.
- Regn og vind fortsatte i pausen og på kontoret, og vinden sto for høyt før første skift. Nå blir det stille der (`Sound.rest`).
- Nyhetskortet er ikke endret, og det har samme nummer, så ingen får det på nytt.

## 1.1.2027 – sluppet til alle: `live` = `13d1e7c58f1f0c05535eba4bc37affc4f2676fbe`
- Sjekket på GitHub etter push. «Games live» er kjørt, og `site/crusher/index.html` i Stable er lik bygget her (blob `ab34047`).
- Med i slippet: alt fra 31.12 og 1.1 under, med slagknuseren åpen. Forrige `live` var `abf74a0`.

## 1.1.2027 – slagknuseren åpnes for alle (Ørjan sa ja 16.47)
- Slagknuserne (HSI-1010, 1212 og 1416) er til salgs for alle spillere, ikke bare i betaen. Hammermølle, firevalse, sizer og rundknuser er fortsatt «Coming soon».
- Nyhetskortet begynner med den nye maskinen, på alle ni språk. Punktet om dumperlasset ved kjeglen er tatt ut for å holde seks punkter.
- Nedbetalingstida er målt på nytt med 12 serier (`docs/HSI.md`): prisene er ikke endret.
- `i18n_test.js` stopper på et skjermelement som ikke finnes lenger. Det gjorde den også før denne endringen; testen må oppdateres.

## 1.1.2027 – plinget ved tømming er borte (beta)
- Når en knuser tømmes, høres dove dunk i stedet for et metallpling, både når det starter og når den er tom (`audio.js`, `clearing` og `cleared`).

## 1.1.2027 – klart for alle, venter på ja fra Ørjan (ikke live)
- Nyhetskort `2027-01-02`, oversatt til 8 språk. Appversjon 1.0.8 og studio-kit 1.4.16 er beholdt.
- Sjekket mot live (`abf74a0`): gamle lagringer åpner, og lånegrense, innbytte og maskinverdi er uendret. Inntekten per skift er stort sett lik eller litt høyere. PE-400 er målt særskilt (5 frø, 6 spalter): prisen per tonn er lik eller høyere ved alle.

## 1.1.2027 – ekte lyder (beta)
- 31 lyder laget med ElevenLabs (`src/sounds.js`, ca. 600 KB): stein som sprekker, stein mot stål, slegge, hydraulikkhammer, kjetting, lass som tippes, mater, belte, diesel, bor, motorstart og -stopp, og gangen i alle knuserne. De gamle lydene spiller til de nye er klare, og blir stående hvis noe ikke kan dekodes.
- Målt på kjeft, gyratory og konus: ingen klipping, høyst 2 dB høyere enn før. Ikke lyttet til, og ikke prøvd på ekte telefon.

## 1.1.2027 – appversjon 1.0.8 og kit 1.4.16 (felles chat, bare `main`)
- `version` i `studio.config.json` er 1.0.8, fordi det bygges en ny iPhone-app 1.0.8. **Siden på `live` må også være 1.0.8 før den appen slippes**, ellers henter den ikke oppdateringer. Følger med neste gang `main` går til `live`.
- Kit 1.4.16: iPhone-byggene tar med Unity-adapteret (`-ObjC`), og bygget stopper hvis det mangler. Ingenting endres i spillet.

## 1.1.2027 – hele anlegget kan ses fra alle maskiner (beta)
- **Show all → Whole plant → Close-up.** Fra konus, slagknuser, hammerknuser, firevalse, sizer og gyratory kan man nå zoome ut til hele bruddet, med knappen eller to fingre. Maskinen jobber videre imens, og et verktøy tar en tilbake (`staPlant`, `sim.yardId`, `test/whole_plant_test.js`).
- Rettet: et lagret bakgrunnsbilde kunne mangle når man kom tilbake til det (`keepScene`).

## 1.1.2027 – ekte stein overalt, riktig siktekurve, halv pris, prøvetid (beta)
- **Halv pris** (listepris) på PE-600, sikteverket, early, autogrease, vfd, lights, dust og detector. Det som alt er kjøpt, beholder verdien i lån, innbytte og salg (`was`, `s.dear`, `healCut`).
- **Prøvetid:** en knuser kan leveres tilbake etter ett skift for 5 % av prisen, gratis før første skift. Den gamle maskinen fra innbyttet kommer tilbake. Én gang per maskin (`trialOf`, `giveBack`, `test/trial_test.js`).
- **Gyratory:** tippested også på høyre side. Bilen velger siden med minst stein. Bommen til hydraulikkhammeren står bak.
- **Konus:** dumperlasset er ekte stein som sklir ut. Er siloen full, blir resten liggende i skuffa til det er plass.
- **Ingen stein settes tilbake av koden** i konus, gyratory, sizer, hammerknuser, firevalse og kjeft. Det som faller utenfor, blir liggende.
- **Siktekurve:** impact crusher ga for grovt (bare 49 % under 16 mm; tabellen sier 63 %). Alle knusere gir nå korn i alle størrelser, også 4–32 mm, som nesten manglet. Impact crusher kan ikke lenger gi «Shot rock» av 63/120.

## 1.1.2027 – løftebolt når kjettingen ikke får plass (beta)
- Kjetting på en stein som ligger for dypt, eller som har stein over seg: det bores et hull der spilleren peker (4 s), en bolt med øye settes i, og kroken tar i den (`hand.js`, `liftStart`, `boltAt`). Maskinen må stå, og steinen må være minst 20 cm.
- Steinen henger i bolten og svinger med sin egen vekt. Den må fortsatt dytte seg fri av steinene rundt; sitter den fast, slipper kroken etter 5 s uten bevegelse, som før.
- Gjelder kjeftknuser, gyratory, konus og impact crusher. Regelen står i `docs/KNUSER-STANDARD.md`.

## 1.1.2027 – gyratory tipper på ekte, og én maskin er valgt (beta)
- **Gyratory:** lasset var flyttet av kode og steinene satt inn under lemmen. Nå er hver stein i planet et ekte legeme, planet tipper, og de samme steinene sklir ut (`loadBodies`, `tipStep`). Bakkanten holder igjen til planet er bratt nok. Mest stein havner på siden mot lastebilen.
- **Snø og regn** faller ikke lenger inne i gyratory, sizer, impact crusher, hammerknuser og firevalse.
- **Startknappen** sier navnet på maskinen («Start shift · Gyratory 1070»), ikke «Jaw».
- **Butikken:** listen bytter ikke plass ved trykk. Bare maskinen som kjøres neste skift er merket («Next shift»). «Use this one» velger den også for dagen.

## 1.1.2027 – lyden stilt etter opptak av ekte knusere (beta)
- Målt mot Ørjans videoer av en ekte kjeft og kjegle (opptakene er ikke brukt i spillet). Bånd, mater og motor lå som et jevnt teppe over slagene; de er skrudd ned. Kjeften slår nå med stille mellom slagene og ulik styrke per slag, med mest lyd ved 120–500 Hz. Kjeglen er lysere. Tester: `sound_*_test`.

## 1.1.2027 – testfirma med alt (bare beta-telefoner)
- TEST-knappen har «ALT KJØPT»: alle sju maskinene ved fjellveggen og alle åtte i andre trinn. Penger og steinhaugene 32/63, 63/120 og 120/216 fylles opp hver gang spillet lagrer. «Dag 1» har også uendelig penger. Eget firma legges til side og kommer tilbake urørt. `tools/betatest.js`, `tools/testcompanies.cjs`, test `test/beta_company_test.js`.

## 1.1.2027 (morgen): De nye knuserne flettet inn (bare beta; låst for vanlige spillere)
- **HSI-1010/1212/1416 og VSI** (`docs/HSI.md`): produktet ble talt på nytt for hvert lass, rettet. Ingen kode holder eller flytter stein. Slitasje på slaglister, foringer og rotor. Hvert verktøy har sin jobb.
- **Gyratory 1070 og Sizer 950** (`docs/PRIMARY.md`): står i kjeftens plass, én maskin per skift, kjeften beholdes. Kortet sier hva som mangler før kjøp.
- **Hammerknuser HM-1200 og firevalse DR-4×660** (`docs/FINE.md`): står i kjeglens plass, spiser 32/63 og 63/120.
- Alt ligger i den nye butikken og verkstedet. Rapporten sa alltid «ran empty 100%» for hammerknuser og firevalse; rettet.
- Kjente feil fra før, like i `live` `abf74a0`: `cone_run_test` (7: full mater velter ikke lenger kjeglen), `jaw_clear_test` (1), `jaw_now_test` (3: en melding dekker knuseren).
- **Sizer**: hadde samme dobbelttelling som HSI. Akslene regnes nå som 1,4 m (før 0,85), så den gir ca. 3 300 t per skift ved vanlig mating (220 mm/s). Å prøve: renner trakten over, må han reversere flere ganger for å tømme den.
- Ikke målt: fps på ekte telefon.

## 1.1.2027 (natt): Tips av, simulatorvisning, og måleren sier sannheten (bare beta)
- **Settings → «Tips during the shift»**: av betyr bare advarsler, ordrenytt og svar på egne trykk. Lagres på telefonen (`rc_notips`).
- **Settings → «Simulator view»**: bare knuseren, kontrollene og pauseknappen. Ingen klokke, penger, ordre eller meldinger (`rc_simview`, klassen `simv` på `#wrap`).
- **«Fits order» sto der selv om det kom ut 0/250**: den regnet bare på spalten. Nå må også det som faktisk kommer ut passe; ellers står det «Too coarse now».
- **Tomt lass** ga grushaugen en plassering som ikke var et tall, og steiner gled gjennom kjeften i ca. tre sekunder. Rettet i `sim.js` og `phys.js`.
- Nye menyer (fem faner), ryddet HUD og pausemeny, ny lyd, synlig magnet: se commitene 31.12–1.1 og `docs/UI-STANDARD.md`.
- Test: `test/sim_view_test.js`.

## 1.1.2027: Sluppet til alle (Ørjan 00:48: «Men push dette»)
- Alt i betaen fra 31.12 til og med `e258d96`, og rettelsen av sikteverket. Nytt «What's new»-kort (`NEWS_ID` 2027-01-01) på ni språk.
- Ikke med: ryddet pausemeny, lagerknapp under «Show all», nye menyer og HUD, ny lyd og de nye knuserne. De ligger i betaen eller på vei dit.

## 31.12.2026 (sent): Sikteverket lønner seg
- **Sikteverket**: steinen over 120 mm ble solgt som sprengstein, så på PE-600 til PE-1500 tjente man mindre på å sikte enn på å selge alt i én haug. Nå er 120–250 mm et eget produkt, «Rock fill 120/250» (bare den lange økonomien), og ordrene på siktet stein betaler litt bedre på de tre minste kjeftene (`PREM`). Målt over 60 dager: sikteverk +10 til +20 %, med kjegle +19 til +64 % mot uten. Sen økonomi med kjegle på PE-1500 er som før. `test/screen_pays_test.js`.

## 31.12.2026 (kveld): Auto er en egen knapp (bare beta)
- «Auto» lå som et merke oppå «Tip load» og ble tatt for pynt. Nå er det en egen knapp ved siden av, med en bryter som står på eller av, ved kjeften, kjeglen og de andre maskinene med verktøy. Ett trykk sier hva som skjer. Er styringen ikke kjøpt, står det en lås og prisen.
- Tasten A slår Auto av og på også ved kjeglen (før tippet den et lass der).
- Test: `test/auto_switch_test.js`.

## 31.12.2026 (kveld): Alt i én haug, lageret i skiftet og feil funnet i gjennomgang (bare beta)
- **Alt i én haug** (ønske fra spiller): den som har sikteverk, kan på kontoret velge «All in one pile» for en dag ved kjeften og lage 0/63 til 0/250 igjen. Ingenting går til kjeglen den dagen. Gjelder prognose, ordrer, marked, kostnader og haugen i skiftet. Valget lagres per brudd (`bypass`). Målt (60 dager, 3 frø, robot): 4–60 % mindre inntekt enn å sikte. `test/bypass_test.js`.
- **Lageret i skiftet** (ønske fra spiller): trykk på «Delivered today», eller Pause → Stockpile. Viser lager, dagens tonn og hva ordrene mangler. `stockBook` i `career.js`, `test/stock_ui_test.js`.
- **HSI kjøpt og en dag ved kjeften** ga strømregning som ikke var et tall, og pengene og lagringen gikk tapt. Rettet, med prøve i `test/hsi_stone_test.js`. Bare beta hadde feilen (HSI er låst for andre).
- **Spalten**: slitasje på 2 mm får ikke lenger skylden når motoren slår ut, og det meldes ikke i skiftet når han har stilt tilbake samme morgen.
- **«Cone crusher disappears» (29.12)**: tegnefeil i `pileColor` (`04c78be`), rettet samme natt i `cdf9dc3`, som er med i `live` `0bb93da`. Ingen slike feil logget etter 29.12 00:32 UTC.
- Å se på: på PE-900 og større tjener et brudd helt uten sikteverk mer enn et med bare sikteverk (rundt 319 000 mot 181 000 per skift på PE-900). Gammel ubalanse, ikke rørt.

## 31.12.2026 – kontrollvalg, full kjegle, spalten som åpner seg, krasj kl. 19:00 (beta; IKKE på live)
- **Krasj «null is not an object (evaluating 'st.sim')»:** kom ikke fra `frameBody` (de feilene merkes med w: frame, disse var umerket). Spilleren holdt fingeren på materens glidebryter da skiftet gikk ut 19:00; maskinen ble lukket, og neste fingerbevegelse kalte `staUi` uten maskin. Gjenskapt på live 0bb93da. Rettet i `staUi`, `set` og ved at bryteren slippes når maskinen lukkes. Resten av bildet hoppes også over når skiftet nettopp er slutt. Test: `cone_overtime_test`.
- **Settings, Controls** (Ørjan 14.50): Automatic, On the side, Under the crusher, og venstre eller høyre side. `panel()` i `src/game.js`, lagres på telefonen (`rc_panel`, `rc_hand`).
- **Full kjegle** (spiller 31.12): ingen av de fem trinnene på den enkle materen holdt kjeglen nesten full; trinn 3 ga ca. 70 %, trinn 4 rant over på den minste. Nå knuser en full kjegle mer (stein mot stein), så trinn 4 holder 80–90 %. Fullt kan fortsatt overbelaste. Nytt råd: «Not full yet». Test: `cone_full_test`.
- **0/120 som blir 0/250** (spansk spiller 31.12): platene slites og åpner spalten ca. 2 mm per skift på PE-600, og varselet kom først ved 5 mm. Nå: fra 2 mm en rad ved Start med «Set back to 75 mm», og melding i skiftet når produktet blir grovere av det. Test: `gap_told_test`.


## 31.12.2026 – kontrollene under knuseren, også i nærbilde (Ørjan 04.49; beta)
- Målere og kontroller lå over høyre side av maskinen i nærbilde. Nå står de på rad over verktøyene hele tiden (`.prow` i `src/shell.html`), på kjeft, kjegle og slagknuser. Maskinen får hele bredden.
- Kameraet kan flyttes lenger ned: `staClamp` (kjegle, slagknuser) og `camBase` (kjeft). På korte telefoner løftes kjeftbildet så utløpet er synlig. Målestreken står over raden.
- Veiledningen om amperemeteret sier «Beside it» i stedet for «Below it», alle språk.
- Spillermelding 31.12 (iPhone): vil ha ekte knuserlyd, full kjegle, vindu med hva som er på lager, og en knapp for bare kjeft så 0–250 kan selges igjen. Sjekket: med sikteverk selges alt siktet, så 0/250 kan ikke lages da (`src/career.js`). Ikke gjort noe med ennå.


## 31.12.2026 – ingen ringer, og slagknuseren stopper bare når den er tett (Ørjan 02.06; bare beta)
- Ringen rundt en stein som sitter fast, er borte på slagknuseren, og den gule streken og skiltet på kjegleknuseren og gyratory. Fingeren og ringen på stål på materen er også borte. Rådet i tekstlinja står.
- Slagknuseren: varmetelleren som slo av motoren mens rotoren gikk for fullt og knuste godt, er borte. Nå mister rotoren fart når den får for mye, og den stopper først når den nesten står (under 16 % av farten i 2 s, `packT` i `src/impactor.js`).
- Målt over 150 s: mater 220 og 280 går hele tiden på alle tre størrelser. 420 pakker den tett etter 54–102 s. Den starter igjen og tømmer seg på 6–22 s. Noen ganger låser store steiner seg i innløpet på full mater i stedet (HSI-1416, 2 av 5 forsøk): ekte propp, tre til fem slag med slegga får den løs.
- Uten hydraulikk flyttet koden den største steinen inn mot rotoren og holdt den der til den ble løsnet (`overAt`). Borte.


## 31.12.2026 – slagknuseren: ingen stein holdes fast av koden (Ørjan 01.28, video; bare beta)
- En stein som sto stille i 5 s ved innløpet, ble frosset der (`stick` fra `stillStep` i `src/msim.js`), og materen stoppet. Nå får den bare ringen og rådet (`mark`), og ringen går bort når steinen flytter seg. Materen går videre.
- Materens kunstige spark på steiner som hadde låst seg (`flow`), er også fjernet.
- Målt på HSI-1010/1212/1416, 450 s hver: 0–2 steiner står stille over 5 s, og de løsner selv (lengst 17 s). Produksjonen er som før.
- Kjegleknuseren var alt slik (`free`). Sizer, valseknuser og hammermølle («coming soon») har fortsatt steiner som koden setter fast; det må bort før de slippes.
- Test: `hsi_free_test`.


## 31.12.2026 – slagknuseren har alltid stein i betaen (Ørjan 00.00; bare beta)
- Den som har en HSI og betakanalen på, har alltid minst tre skift stein i hver haug HSI-en tar (`testStone` i `src/career.js`), så den kan prøves uten å kjøre kjeften først. Lageret i lagringen røres ikke, så det er ingenting ekstra å selge av den steinen. Kjeglene og vanlige spillere er som før. Må bort eller bli stående bak betaen når HSI slippes.
- Test: `hsi_stone_test`.


## 30.12.2026 – sluppet til alle (Ørjan 21.27: «Push til live»)
- Alt fra betaen er med, unntatt HSI, som er låst uten betakanalen: ny knusing, plater som slites, ingen steiner fra intet, samme stein på båndet, spaltehjelp, turer og leksjoner, styrebu, ingen planlagte hendelser, «What's new»-kort.
- Til den felles chatten: opplæringen er nå ute, så 18NakedCowboyz kan få nytt svar. Samsun52 skal ikke besvares.


## 30.12.2026 – nettsiden: Google Play-knapp (felles chat, live `de7c0f5` + main)
- `android.playLive` er nå true i `studio.config.json`: siden på studio.grane.app lenker til Google Play i stedet for «Android: coming soon». Ingenting endres i selve spillet eller appene.
## 30.12.2026 – ingen steiner fra intet, og samme stein på båndet (Ørjan 19.52 og 20.07; beta)
- **Steiner dukket opp i åpningen:** Når haugen var for høy, trillet steiner over kanten bak kjeften, og koden flyttet dem rett inn i åpningen (`src/sim.js`, også på live siden før). Nå faller de til bakken bak føreren (`outside`), blir liggende og går opp igjen med neste lastebil, inntil 40 i ett lass i stedet for like mange nye. Det samme gjelder stein som havner under eller bak materen, og grus. Ingen ekstra kostnad: `fedT` teller steinen én gang.
- **Samme stein på båndet:** Hver stein ble til 6–11 grå kopier på stigebåndet. Nå drar steinen selv opp (`rider`, `stackMove`), med samme bilde, størrelse og stilling, fra der den lå. Haugen vokser med like mange tonn som før. Under kjeften blir bare stein under 700 px² til grus (før 1400).
- Tegning: alle steinene klargjøres én gang per bilde (`prepSim`).
- Ny test: `no_spawn_test` (før: 181 hopp på PE-600 med overfylt mater, nå 0). `draw_calls_test`: to av 24 oppsett (PE-900, New, langt unna) ligger litt over grensen for skjult tegning i det øyeblikket et lass kommer.

## 30.12.2026 – «What's new» klart til neste utgivelse (beta; IKKE på live før Ørjan sier ja)
- Kortet (`NEWS_ID` 2026-12-30): stein som brekker som ekte, plater som slites, hjelp med spalten, turer og leksjoner, styrebu. Alle ni språk. De to forrige nyhetene står under «December 2026».
- HSI er låst for vanlige spillere (sjekket: `Stations.beta()` og `Career.hsiOpen()` er false uten betakanalen).


## 30.12.2026 – platene i kjeften: Ørjans valg (beta)
- «Tenner + Henger» er nå den eneste platen, for alle kjeftene. Stein over 1,6 tannbredder henger på tennene (`BIG`), mindre stein sklir i rillene (`VALLEY`) og tegnes bak tennene på den bevegelige kjeften. Når kjeften trekkes tilbake for å tømmes (Clear), henger ingenting.
- Tennene slites helt bort, og platen blir tynnere (`thin` i `src/machine.js`), også for steinen. `wornGap` regner med begge, så «Worn open to X mm» og spaltehjelpen stemmer.
- Platene varer 20 % lenger og koster 20 % mer (`PLATE_K` 3 → 2,5; 6 000 / 13 200 / 31 200 / 56 400 / 92 400), for spalten åpner seg fortere. Pris per tonn er lik.
- PE-400, 70 s: nye plater 139 t, 60 % slitt 85 t. PE-600 229 t (228 før).
- KJEFT-panelet, de andre platene, `tools/platetest.js` og `plate_test` er fjernet.
- En stein som deler seg et annet sted enn i sprekken, beholder ikke lenger sprekken.


## 30.12.2026 – ett panel for å prøve plater i kjeften (bare beta-telefon)
- Knappen KJEFT åpner et panel (`tools/platetest.js`) i stedet for PLATE og SLITASJE. Tre valg hver for seg: plate (som i dag / tenner / glatt), grep (sklir / griper / henger) og slitasje (min egen, eller en skyver fra ny til utslitt).
- «Tenner» og «glatt»: tennene slites helt bort, og platen selv blir tynnere hele tiden, også for steinen (`plateEro`, `thins`). «Griper»: tuppene går inn i steinen og tegnes over den (`BITE`).
- Velger Ørjan en av disse, må spaltehjelpen regne med det platen taper (`wornGap`), og platenes levetid og pris ses på.
- `plate_test` prøver alle 27 kombinasjonene.
- Merk: betasidene pakkes nå av «Games live», så hashen til `index.html` er ikke lenger lik repoet. Sjekk innholdet i stedet.


## 30.12.2026 – plate nummer 4 å prøve i kjeften (bare beta-telefon)
- PLATE-knappen har fått «4 Tenner, platen tynnes»: tennene blir stående, men blir flate og blanke, og platen bak tegnes tynnere der den er slitt (`EATEN`, `eatenH` i `src/machine.js`; `front` i `plate` i `src/look_machine.js`). Steinen møter det samme som med plate 1, så tonn og spalte er like.


## 30.12.2026 – tastatursnarveier ut av Handbook (beta)
- Spillet er for telefon og nettbrett (Ørjan). Linja «Keyboard» i Handbook er borte. Snarveiene virker fortsatt med et tastatur, og oversettelsene ligger igjen til en eventuell PC-versjon.


## 30.12.2026 – bedre opplæring for dem som vil (beta)
- Bakgrunn: anmeldelsene fra CAC 35 og 18NakedCowboyz i App Store. IKKE på live ennå. Når det er på live: si fra til den felles chatten med hash, så 18NakedCowboyz får nytt svar.
- To turer på kontoret, `src/game.js` `tourCheck`/`tourStart`/`tourSteps`: «Your screening plant» (6 steg) og «Your secondary crusher» (6–8 steg). De bruker spillerens egne ordrer og tall: før og nå per skift, ordren han ikke lenger kan lage og hva den koster å avbestille, hva en ordre trenger, spalten.
- Tilbys én gang på et kort: rett etter kjøpet, eller neste gang på kontoret for dem som alt eier maskinen. «No thanks» og «Skip» huskes (`save.tut.tour_sikt`, `tour_sec`). Turene ligger alltid i Handbook. Ingenting er nytt for en ny spiller før han kjøper sikteverket.
- Sju leksjoner med bilde i Handbook (`src/learn.js`), med ✓ på dem som er lest: spalte, mating og amperemeter, plater, sikteverk, kjegle, flisighet, ordrer og frister. Tall for spillerens eget anlegg der det finnes. Også fra tittelskjermen og pausemenyen (klokka står).
- «Show the tips again» viser turene på nytt; hakene for leste leksjoner blir.
- Statistikk `tutorial`, `step`: `sikt-offer`, `sikt-no`, `sikt`, `sikt-skip` (+ `n` = steget han gikk fra), `sikt-done`, det samme med `sec`, `lesson-<id>`, og nå også `office-done/-skip` og `shift-done/-skip`.
- Alle 8 språk. Test: `learn_test` (sjekker også at det som sies stemmer med reglene i koden; `node test/learn_test.js <mappe> <språk>`).


## 30.12.2026 – tre slags plater å prøve i kjeften (bare beta-telefon)
- Knappene PLATE og SLITASJE (`tools/platetest.js`) bytter mens kjeften går: 1 tenner som nå, 2 tennene biter (stein over 1,6 × tannavstanden henger på tennene, mindre stein sklir mellom rillene og bak dem), 3 glatt plate sett fra siden, som blir tynnere der den slites. Slitasje: mine / halvslitt / utslitt.
- Bare det som vises og kjennes: platene i lagringen røres ikke, og spillerne har plate 1. Ørjan velger hvilken som skal bli i spillet, så fjernes de andre.
- `src/machine.js` `PL`, `updateTeeth`; `src/look_machine.js` `evenFace`; `Shape.only` i `src/phys.js`. Test `plate_test`.


## 30.12.2026 – steinen sklir nedover kjeften (beta)
- På ekte plater går rillene nedover, så ingenting kan bli liggende på en tann (Ørjan). Tennene tegnes som før, men steinen sklir nå på en jevn flate litt innenfor tuppene (`SKIN`, `setTooth` i `src/machine.js`; `art` = tannen som tegnes, `lv` = flata steinen møter).
- Full kjeft med mating av: PE-1200 tømmer seg på ca. 2,4 s (før 6,7 s). PE-400 og PE-600 omtrent som før.
- PE-400, 70 s, 10 kjøringer: nye plater 130 t (131 før knuseendringen), halvslitte 112 t, nesten utslitte 80 t.


## 30.12.2026 – steinen klemmes sund, og slitte plater knuser tregere (beta)
- Kjeften: en stein ryker ikke lenger i det den er i klem (før 0,02 s). Platene må presse den sammen en viss vei. Høyt oppe tar det flere slag, nede i det trange går det med en gang. Ligger det flere steiner i rekka mellom platene, får hver bare en del av slaget. (`YTOP`, `YLOW`, `ROW` i `src/machine.js`.)
- Det drysser litt av steinen for hvert slag, og den får en sprekk før den ryker. Færre biter øverst (høyst 3), og de spretter mye mindre.
- Sprekkene: før ble to tegnet tvers over for hver runde, uten at steinen delte seg der, og de eldste ble borte. Nå har steinen én sprekk som vokser litt for hvert bitt, går tvers over når den gir seg, og steinen deler seg langs den. Kjeft og kon. Test `crack_split_test`.
- Slitte plater: må presse mye lenger før steinen ryker (`BLUNT`). Før ga utslitte plater MER stein, fordi flate tenner tar mindre plass. Målt på PE-400, 70 s, 14 kjøringer: nye 109 t, halvslitte 101 t, nesten utslitte 86 t.
- PE-400 gir ca. 15 % færre tonn enn før med nye plater, PE-600 ca. 5 %. PE-900 og oppover er som før, og der merkes slitasjen mest på strømmen.


## 29.12.2026 – Lettere å skjønne spalten (CSS) (Ørjan 23.53; bare beta)
- Workshop: «Gap (CSS): sets the stone size». Under glidebryteren står hva hver ordre trenger (`Career.gapNeeds`), med ✓ eller ✕ og en knapp som stiller spalten. Med flere ordrer foreslås én innstilling som passer alle. Grønt felt over bryteren: der den første ordren er fornøyd.
- I skiftet står «Gap 100 mm» i stedet for «CSS», og under «Order: 90 mm» (rødt) eller «✓ Fits order» (grønt).
- Alle ni språk. Test: `gap_need_test`.

## 29.12.2026 – Steinen faller inn i sikta, ikke foran den (Ørjan 22.46; bare beta)
- Med sikteverk ble steinen fra båndet tegnet foran den gule kassa. Nå blir den borte bak sideveggen (`clipScreen` i `src/render.js`), kommer ut under og lander på 63/120-haugen. Ut av de to rennene renner det finere stein så lenge det kommer noe på båndet. Bare tegning, ingen tall er endret.

## 29.12.2026 – Styrebu: føreren sitter i den på de store knuserne (Ørjan 21.05; bare beta)
- PE-900, PE-1200, PE-1500, Cone 1200, Cone 1800 og alle tre HSI-ene: styrebu bak knuseren i riktig størrelse, mannen (1,8 m) ser ned i åpningen. HSI-en hadde ingen mann før.
- PE-400, PE-600 og Cone 800: han står på bakken som før.
- `BOOTH`, `boothOf`, `drawBooth` i `src/figure_draw.js`. Bryteren i Settings tar bort både ham og bua. Test: `size_test`.

## 29.12.2026 – Notert: nye svar om HSI fra en som kjører den (`docs/HSI.md`). Ingen endring i spillet.

## 29.12.2026 – Slitasje på kjeften som synes og merkes (Ørjan 17.27; bare beta)
- **Synes** (utseendet New, `src/look_machine.js`): nye plater er brune med skarpe tenner. Halvslitte er blankslipt, avrundet, ripete, med stål som er dratt nedover. Utslitte er flate og blanke med furer.
- **Merkes** (`src/machine.js`): spalten åpner seg så mye som tennene slites nederst, også fra skift til skift (`save.gap0`, `Machine.opened`), til den settes tilbake. Slitte tenner glir mer (friksjon 0,50 → 0,38) og trenger inntil 33 % mer arbeid (`dullness`, gradvis).
- Workshop viser «Worn open to X mm» med knappen «Set back to Y mm» (gratis). Har kjeften sylindre, stilles den av seg selv hver morgen. Gamle lagringer får ikke noe hopp.
- Platene slites 3 ganger så fort og koster en tredel (`PLATE_K`). Prisen per tonn er den samme.
- Tester: `jaw_wear_test` (ny), `look_shot.js wear0|wear5|wear10` (kjør én om gangen).

## 29.12.2026 – Ingen planlagte hendelser: stein kiler seg bare når fysikken gjør det (Ørjan 16.30; bare beta)
- Kjegla: klokka som sendte en slab og låste den på plass, er borte. Lange, flate steiner (2 % i lagdelt fjell, 1 % ellers) ligger i lasset. De kan legge seg på tvers, bli knust eller gå gjennom, og kan løsne av seg selv. Koden ser bare etter om en har stoppet (`stillStep`).
- HSI: samme. Klokka (`jamDue`) er slått av for alle maskiner på `MachineSim`.
- Stål i kjegla og HSI-en følger matingen, ikke tiden.
- Kjeften hadde ingen planlagte kiler fra før. `wedgeIn` og problemene i `Stations.tick` finnes i koden, men ingenting starter dem (`plant` blir aldri satt).
- Målt med testspiller (8 skift per variant): 0–2 slabs på 20 minutter, inntekten er som før (±4 %, kjegle 1200 uten deler −8 %).
- Regelen står i `docs/KNUSER-STANDARD.md`.

## 29.12.2026 – HSI: tegnefeil når rotoren traff stål (bare beta)
- Statistikken viste «Cannot read properties of undefined (reading '0')». Støvet fra stål brukte en farge som stål ikke har (`src/bench_draw.js`). HSI-en finnes bare i betaen.
- Test: `test/sta_monkey_test.js` spiller tilfeldig ved kjegla og HSI-en og viser alle feil.

## 29.12.2026 – Kjegla: ingen store blokker, sjeldnere plater (Ørjan 07.46; bare beta)
- Store blokker er tatt bort fra mateteren og trakta til kjegla, også varselet «A big block is coming». Kjeften er ikke rørt.
- Den avlange steinen («slab») kommer omtrent hvert 4. minutt uten deler og hvert 8.–10. med alle (`ConeSim.GAP`). Hydraulikken gir halvparten av forskjellen (`GAPW`). Bare én er på vei om gangen: før kunne to–tre komme etter hverandre.
- Stål, overfylling og for trang spalte stopper kjegla som før. Gamle «block»-problemer i et lagret spill blir til en slab.
- Hjelpeteksten er ny på alle ni språk, og tekster som ikke brukes lenger, er slettet.
- Målt med en testspiller, 14 skift per variant (10 før endringen): verdien av steinen fra et eget skift ved kjegla går opp 7–14 % uten deler og 7–10 % med alle. Mannskapets inntekt er regnet for seg og er den samme.
- Tester: `cone_block_test`, `cone_chain_test`, `cone_more_test`, `cone_run_test`.

## 29.12.2026 – HSI: matingen er manuell (Ørjan 04.34; bare beta)
- AUTO er bare sjåføren, som ved kjeglen. Materen stopper ikke lenger selv når rotoren mister fart, og stål på materen plukkes ikke vekk av seg selv: tar han det ikke innen 7 s, går det inn og kan knekke en slaglist.
- Stein koster motoren mer. Full mating (420 mm/s) slår ut motoren etter ca. 25–35 s, rundt 300 går trygt. Skrevet inn i KNUSER-STANDARD.

## 29.12.2026 – HSI: stein kilt fast på beltet og på taket (Ørjans video 04.28; bare beta)
- Store stein kilte seg mellom beltet og kanten av huset, der ingen verktøy når, og alt bygde seg opp bak. Det som ligger på beltet, stopper ikke lenger mot huset.
- En endeplate i trakten hindrer at stein lander på taket. Meldingen for slegga ber ikke lenger om å stoppe en maskin som står.
- Test: `test/hsi_soak_test.js`.

## 29.12.2026 – HSI: stein som satt fast, svevde (Ørjans video 03.59; bare beta)
- En stein som sitter fast, holdes nå på plass også når maskinen står og han slår på den. Før mistet den festet uten tyngdekraft. En blokk i innløpet ligger på kanten av materen, ikke i lufta.
- Spettet kan brukes på all stein når maskinen står. Gjelder alle maskinene i `msim.js`. Rotoren bremses og står etter ca. 6 s.
- Test: `test/hsi_stuck_test.js` (blokk og klump, spett, slegge og kjetting).

## 29.12.2026 – HSI (slagknuser) i betaen (bare `main`, bare beta-telefoner)
- Tre størrelser å kjøpe, eie og kjøre selv, med eget skift fra haugene. Slaglister som snus én gang, slitplater i huset, deler byttes bare når maskinen står. Andre spillere ser fortsatt «Coming soon».
- Status og det som gjenstår: `docs/HSI.md`. Ikke oversatt ennå.

## 29.12.2026 – grunnlag for HSI notert (ingen kode endret)
- Svar fra en som kjører slike anlegg, og hva det betyr for spillet: `docs/HSI.md`.

## 29.12.2026 – til alle spillere (Ørjans ja 02.06)
- På `live`: kjeglen forsvinner ikke lenger, trykk på ordrelinja viser alle ordrene, og et nytt What's new-kort (`NEWS_ID` 2026-12-29).
- Rulle tilbake: legg innholdet i c7dd218 på `live` og kjør Games live (da er kjeglefeilen tilbake).

## 29.12.2026 – kjeglen forsvant (tilbakemelding fra iPhone 00.15; bare `main`, venter på Ørjans ja)
- Når haugen under kjeglens bånd kom i bildet, stoppet tegningen midtveis, så kjeglen forsvant. Kom med haugfargen i `04c78be` (28.12 ca. 21.20) og gjelder alle som kjører kjegle, begge utseender. Fem spillere hadde feilen i statistikken (`s.stats.totalT`). Skift, tonn og penger er ikke berørt.
- Årsak: `pileColor` leste steintypen i bruddet fra `sim.save`, men maskinene etter kjeften har bare et stedfortreder-save. Tegnekode skal spørre med `rockOf(sim)`.
- Test: `test/cone_heap_test.js` kjører kjeglen til haugen er full, i begge utseender. **Kjør den før hver utgivelse som rører tegningen.**

## 29.12.2026 – se alle ordrene under skiftet (ønske fra en spiller, Ørjan 00.41; bare `main`)
- Ordrelinja øverst viste bare ordren som fylles nå. Den viser nå «+3» når det er flere, og et trykk på linja åpner alle: kunde, vare, tonn, frist og hvor langt de er kommet. Et trykk til lukker.
- Test: `test/order_list_test.js`. Ny tekst i alle 8 språk.
- Husk den i `NEWS` ved neste utgivelse.

## 29.12.2026 – reklame: feil i AdMob-oppsettet funnet og rettet av Ørjan (ingen kode endret)
- Crusher Run, Molten Mill Idle (iOS og Android) og Quackpocalypse (Android) var ikke koblet til butikkene i AdMob, så Google kunne begrense reklamen. Koblet nå, til gjennomgang hos Google (vanligvis 2–3 dager).
- Unity Ads var bare satt opp for Stable. Crusher Run og Molten Mill Idle har nå egne grupper for bonusvideo på iPhone og Android.
- **Til den felles chatten:** sjekkliste for alle spill, status og det som gjenstår (Dirtshot, Quackpocalypse iOS, Unity for Dirtshot og Quackpocalypse) står i `docs/REKLAME-OPPSETT.md`. Ta den inn i oppskriften for neste spill.
- Ønsker fra spillere, ikke laget: styre utlastingen selv (Android, ukrainsk), PC-versjon med samme lagring (iPhone, tysk).

## 28.12.2026 – spilleren får vite hvorfor det ikke kom noen video; til alle (Ørjans ja 22.03)
- Kortet sier om telefonen ikke nådde Google (nett, VPN, reklameblokkering), om Google ikke hadde noen video, eller om den ikke kunne lastes. På `live` sammen med letingen og bonusen uten video.
- Ønske fra en tysk iPhone-spiller: spille på PC med samme lagring. Ikke laget.

## 28.12.2026 – ingen video, bonus likevel (Ørjan 21.58; bare `main`)
- Finnes det ingen bonusvideo, leter spillet tre ganger (ca. 10 s). Kommer det fortsatt ingen, får spilleren bonusen uten video, opptil 3 ganger om dagen (`GIFTS`). Gjelder skiftbonus og «while you were away». Statistikk: `ad` med `what: 'gift'`.

## 28.12.2026 – «No video is ready»: årsaken i statistikken (video fra iPhone-testeren; bare `main`)
- Googles svar når en bonusvideo ikke kommer, sendes nå som `ad-fail` (c: 3 = ingen reklame å vise, 2 = nettverk, 1 = ugyldig forespørsel eller for mange). Knappen teller ned 20 s før neste forsøk.
- Til den felles chatten: kitet (`40-ads.js`) henter videoen først når spilleren trykker. Henter det den på forhånd, kan knappen skjules når det ikke finnes noen video.

## 28.12.2026 – What's new-kortet til alle (Ørjans ja 21.32)
- `2d7ed90` lagt på `live`.

## 28.12.2026 – What's new-kort for kveldens utgivelse (Ørjan 21.22; bare `main`)
- Kortet dukker opp én gang på kontoret hos dem som har hatt kortet om språk og utseende. Nye oppdateringer: legg en ny del øverst i `NEWS` og bytt `NEWS_ID`.

## 28.12.2026 – til alle spillere (Ørjans ja 21.15)
- `588c305` lagt på `live`: større tekst, skilt på haugene med tonn, ekte stein på båndet, og lyden på iPhone etter en tur ut av appen (ikke prøvd på ekte iPhone).
- Rulle tilbake: legg innholdet i 2d38446 på `live` og kjør Games live.

## 28.12.2026 – bare knust stein på båndet, mindre haug (Ørjans video 20.18; bare `main`)
- De tegnede firkantene er borte. Hver stein som kommer ut av knuseren, går nå opp båndet som 6–11 biter av seg selv, med hver sin del av tonnene. Haugen vokser bare når de lander.
- Haugen tegnes i egen målestokk: et helt skift med full fart (cap × 8 t) gir 80 t tegnet haug, så den vokser hele skiftet. Skiltet viser de virkelige tonnene.
- Rettet: litt finstoff (ca. 2 %) forsvant fra haugen når det var mange korn. Telleren og pengene var riktige.

## 28.12.2026 – haugen vokser av steinen på båndet (Ørjans video 19.45; bare `main`)
- Én stein i knuseren står for ca. 200, så båndet var nesten tomt mens haugen vokste av seg selv. Nå går det vekta har målt, ut som en jevn strøm på båndet (`sim.flow`) og faller ned på haugen. Haug og skilt viser det som har landet, høyst 5 sekunder etter telleren.
- Haugen skifter ikke farge lenger: bergarten i bruddet teller med fra start.

## 28.12.2026 – haugene viser mengden som er knust (Ørjan 19.21; bare `main`)
- Haugen lå en halvtime etter tonnene, fordi den først vokste når steinen landet. Nå regnes steinen på båndet med, og båndet går 2,5 m/s. Med sikteverk får hovedhaugen bare sin del (over 63 mm), ikke alt.
- Haugen når toppen av båndet ved ca. 150 t og blir ikke høyere. Skiltet viser derfor også tonnene, f.eks. «0/90 · 250 t». Ny test: `pile_test`.

## 28.12.2026 – skilt på haugen også uten sikteverk (Ørjan 19.07; bare `main`)
- Haugen under båndet får skilt med det knuseren lager nå (0/63, 0/90, 0/120 eller 0/250). Før kom skiltene først med sikteverket.
- «AUTO» på Tip load dekker ikke lenger ikonet.

## 28.12.2026 – lyden etter en tur ut av appen (tilbakemelding, iPhone; bare `main`)
- På iPhone bygges lyden på nytt ved første trykk etter at spilleren kommer tilbake, som etter reklame. De ferdige lydene gjenbrukes, så det tar ingen tid. På andre telefoner skjer det bare hvis lyden står stille. Ny test: `sound_back_test`. Ikke prøvd på en ekte iPhone.

## 28.12.2026 – større tekst i hele spillet (Ørjan 18.03; bare `main`)
- Alle tekster er målt på 390 og 320 px brede telefoner. Minste etikett var 9–10 px, nå 12 (11,5 på de aller smaleste telefonene). Vanlig tekst er minst 14 og knapper minst 13,5. Målestokken er 13.
- Sjekket på engelsk, tysk, russisk og fransk at teksten får plass. Regel: ny tekst i `shell.html` skal ha `max(12px, …)` eller mer.
- `2d38446` (skilt, slitedeler, lydfeil) lagt på `live` med Ørjans ja kl. 18.03.

## 28.12.2026 – feil ved slegge i kjegla (fra spillerstatistikken; bare `main`)
- «The provided value is non-finite»: et slag på en stein i kjegla sendte lyden uten vekt, og bildet ble hoppet over. Rettet i kjegla, og lydkoden hopper nå over en lyd med ugyldige tall i stedet for å stoppe bildet. Ny test: `sound_nan_test`.

## 28.12.2026 – større skilt ved haugene (tilbakemelding fra en iPhone-spiller; bare `main`)
- Skiltene ved haugene og maskinene hadde bokstaver på ca. 5 px. Nå er de 14 px på alle skjermer og står i ulik høyde, så de ikke dekker hverandre.
- Ønske fra en Android-spiller (ukrainsk): få styre utlastingen selv. Ikke laget, venter på Ørjan.

## 28.12.2026 – foringer byttes ikke lenger på en kjegle som går (Ørjan 09.06; bare `main`)
- Før: «New liners» byttet med ett trykk mens kjegla gikk. Nå må den være stoppet og tom. Byttet tar ca. 40 minutter av skiftet, med Start og Clear sperret, og panelet viser tiden som er igjen.
- Workshop har fått «Cone liners»: bytte mellom skiftene uten tapt tid. Prisen er som før, per tonn.
- Regelen gjelder alle knusere og står i `docs/KNUSER-STANDARD.md`.

## 28.12.2026 – reklamerettelsen (kit 1.4.15) til alle spillere (Ørjans ja 04.19)
- `a876485` lagt på `live`. Hendelsesnavnene er sjekket mot kildekoden til AdMob-pluginen (9.1.2, iOS og Android). Pluginen gir aldri bonus etter at reklamen er lukket, så rekkefølgen er trygg. Hvilken pluginversjon appene er bygget med, er ikke sjekket.
- Tester: ad_long, visible_kit, stone_keep, size, first_light og shop er grønne.

## 28.12.2026 – reklamevideo uten bonus på iPhone (felles chat, studio-kit 1.4.15; bare `main`)
- Ørjans bilde kl. 03.18: «No bonus this time. The video did not load». Spillet ga opp etter 60 s, også når videoen bare var lang. Nå 330 s, og kitet har egne grenser (15 s lasting, 4 min visning).
- Kitet venter til reklamen er **lukket**. Før svarte det når den åpnet (fullskjerm) eller når bonusen var tjent (video), så spillet gikk videre bak reklamen og lyden ble startet for tidlig.
- Lukkes videoen for tidlig, sier spillet det. Før kunne det stå «No video is ready».

## 28.12.2026 – ny versjon til alle spillere (Ørjans ja 01.41)
- Hele `main` er flettet til `live`: kjegleknusere, flere kjeftknusere, ny grafikk, språk, ekte tipping, stein som sprekker riktig. Hash: se siste commit på `live`.
- Sjekket først: iPhone-simulator (17 Pro Max og 16e) 21 av 21 runder uten feil på cda9936; Android-appen 60 bilder/s med alt på (Ørjans MÅL).
- Rulle tilbake: legg innholdet i 2f3da2d på `live` og kjør Games live.

## 28.12.2026 – klargjøring til alle (bare `main`)
- Gamle selskaper prøvd fra `live` (2f3da2d) til denne: fire ulike lagringer, penger, dag, lån, omdømme, ordrer, lager og maskiner like etterpå. Den som har den store kjeglen, får også de mindre han har betalt.
- Statistikken (bare med samtykke) sender nå `look` og `gl` (grafikk og språk i bruk) med start/beat, `look` sier hvor det ble byttet, og `look-card` hva som ble valgt på kortet. `gv` = 2026-12-28a.
- Double Pay: Settings sier at ingen reklame kommer av seg selv, og at bonusvideoen er frivillig. What's new nevner mannen.

## 28.12.2026 – steinen forblir den samme steinen, ny mann med av/på (Ørjan 00.11 og 00.21; bare `main`)
- New: en stein som får et slag eller deler seg, beholder flater, mønster og kanter. Bare bruddet er nytt. Før ble utseendet regnet ut på nytt for hver bit, så delene så ut som nye steiner. Ny test `stone_keep_test`: avvik 1–2 av 255 (18–26 før).
- Mannen ved knuseren er tegnet på nytt, og kan slås av i Settings → Graphics.
- Den bevegelige kjeften ble tegnet i forrige knusers farge de første sekundene. Rettet.
- Lange stopp regnes ikke lenger som «for mange piksler» når spillet velger oppløsning (quality_test).
- Slått sammen: størrelsesfiguren (w-sz) og småfeilene (w-rest).

## 27.12.2026 – sleggen på kjegleknuseren: én sprekk som vokser, så i to (Ørjan 23.21; bare `main`)
- Første slag lager én sprekk der han slår. Den blir lenger for hvert slag, og når den når andre siden, deler steinen seg i to langs den. Gjelder blokker på materen, i åpningen og løse steiner. En stor halvdel kan deles igjen.
- Før kom det ferdige sprekker ved 30 og 64 %, og så sju biter på én gang. Det var min feil fra tidligere i kveld.
- cone_block_test måler det: 4–5 gode slag på materen, 5–8 på en som sitter fast, én sprekk, to deler, samme vekt.
## 27.12.2026 – Størrelsen på knuserne synes i bildet (gren w-sz, ikke ute)
- En operatør på 1,8 m står på bakken ved alle fem kjefteknusere og alle tre kjegler, i New og Classic (`src/figure_draw.js`). Bare pynt: ingen fysikk, ingen trykk.
- Stiger med 300 mm mellom trinnene til plattformen og ved kjeglens mater; betongblokkene bak kjeglen er 1,2 × 0,6 m uansett maskin.
- Vanlig visning er ca. 15 % lenger ute og flyttet til venstre, så han er med i bildet. Skiltene på rammen er flyttet, og panelene står litt lavere på PE-400.
- Skiftet begynner med hele maskinen i bildet og går inn til vanlig visning (1–2 s, lengst når knuseren er en annen enn sist). Et trykk skynder på; av med redusert bevegelse; ikke etter pause.
- Tester: `test/size_test.js` måler ham i bildet, `test/intro_test.js` starten av skiftet.
## 28.12.2026 – kjeftene følger standarden, og kjente feil før utgivelse (gren `w-rest`, ikke pushet)
- Clear tømmer kjeften helt, også for blokker bredere enn åpningen: mannskapet slår dem i stykker mens kjeven står åpen. Haugen på materen blir liggende. Etter Start venter materen til svinghjulet er oppe i fart.
- Riktig knapp blinker ved kjeften: Clear når motoren er løst ut, Start etterpå, Sledge når en blokk ligger over, − når det er for mye stein, Chain når stål kan nås. Meldingene sier hva man trykker.
- Sleggen når store blokker på materen når den står på 0, og hele åpningen på de store kjeftene (før nådde den ikke midten fra PE-900 og opp).
- Blokken som ligger over åpningen når man kommer tilbake fra en annen maskin, svevde opptil 110 px over stålet. Nå hviler den på kanten og materen.
- Dumperne står etter størrelse, prislappen dekker ikke Tip load, regn og snø faller ikke inne i knusekammeret, uskarpe trær bak kjeglen i Classic er borte, kjeglens meldinger dekker ikke panelene.
- Nye tester: jaw_clear, jaw_now, jaw_sledge, jaw_chain. Nye tekster på åtte språk. Ikke prøvd på telefon.

## 27.12.2026 – kjegleknuseren: blinkende knapper, slegge på materen, ekte kjetting (bare `main`)
- More blinker når Clear er det som hjelper (stein fast eller motor løst ut), og Clear blinker når raden er åpen. Meldingen sier hvor man trykker, og ligger over raden i stedet for på knappene. Uten hydraulikk finnes ikke Clear, og da blinker ingenting.
- En stor blokk på materen kan slås i stykker med sleggen før den faller ned. Materen må stå på 0, og spillet sier fra når en blokk kommer.
- Feil rettet: på Cone 1200 kunne en blokk kile seg mellom materen og styreplata i over ett minutt (målt 95 s, nå høyst 11 s). Plata henger nå i et hengsel.
- Kjettingen drar stål og stein opp gjennom steinene som ligger over; før gikk de rett gjennom. Stålet teller som ute når det henger fritt. Kjeften var alt slik.
- Nye tester: cone_more, cone_block, cone_chain. cone_run (84), cone_draw, cone_shift, cone_money grønne. Alle nye tekster på åtte språk. Ikke prøvd på telefon.

## 27.12.2026 – flere kjegleknusere, og impact/VSI er «Coming soon» (Ørjan ba om det kl. 20.31; bare `main`)
- Kjegleknusere: spilleren kan eie alle tre størrelsene, velge hvilken som er i bruk og selge de andre (35–60 % av prisen etter slitte foringer). Hver har egne deler, innstillinger og slitasje (`up.cones`). En ny kjegle kjøpes til full pris og bytter ikke ut den gamle.
- Gamle lagringer: en større kjegle tok plassen til den mindre uten innbytte. De mindre han betalte for, er hans igjen.
- Impact crusher og VSI er ikke til salgs, men står under «Coming soon». Den som har dem fra før, beholder dem. Tekster som rådet til å kjøpe dem er endret på alle åtte språk.
- Ny test `test/cones_test.js`; shop_test, shop_ui_test, estate_test og econ6_test følger de nye reglene.
- fit_test, i18n_test tr kjørt helt ut på d0574c3: grønne. Målt av Ørjan i appen: kjegleknuser 60 bilder/s, PE-1500 57.

## 27.12.2026 – tallet på Tip load, og jevnere bilde på PE-900 (bare `main`)
- Tip load viste f.eks. «457 t / load» på en 40-tonner, fordi ett tipp står for mange turer. Nå: «11 × 40 t» (turer × det bilen tar; traktoren 15 t). Alle åtte språk.
- Oppløsningen går ett lite steg ned (2 → 1,75) når mer enn 12 % av bildene kommer for sent i ti sekunder og det er grafikkbrikken som ikke rekker. Før så spillet bare på snittet. MÅL låser oppløsningen mens den måler.
- Målt av Ørjan i appen, før denne endringen: PE-900 52 bilder/s (16 % sene), PE-1200 55 (10 %) med tipping. 27 MB.

## 27.12.2026 – brukte knusere er verdt mer, og kan selges (Ørjan ba om det kl. 19.55; bare `main`)
- Innbytte: 60 % av prisen i god stand ned til 35 % utslitt (lager, plater, reimer), med hydraulikk og belter medregnet. Før alltid 32 %. PE-400 er uendret, så starten av spillet går i samme tempo.
- En knuser som står kan selges under Equipment («Sell it» + bekreftelse). Spilleren får se tilstanden, og beskjed hvis en bestilling bare kan gjøres med den eller ekstralinjene taper på det. Den i bruk kan ikke selges.
- Knappen for innbytte viser hva man får. Kjøpt på nytt etter salg regnes med dagens pris. Tekster på alle åtte språk.
- econ6_test: sammenligningen med gammel kode ser bort fra innbyttesummen, resten må fortsatt være likt.
- Målt av Ørjan i appen (3cd910a eller nyere): 56 bilder/s med tipping, 57 med 60-tonneren, 25–27 MB.

## 27.12.2026 kl. 16.40 – knuseren bestemmer utstyret, ekte tipping, gjennomspilling
- Ørjan (video 9378): «Spillet bør vite hva som hører til hvilke knuser», og lasset spawnet fra et punkt. Tre agenter: sw-tip, sw-match, sw-play.
- **Dumper etter kjeft** (`truckFor`, machine.js): traktor PE-400 (25 t hvis det er alt han eier), 25 t PE-600, 40 t PE-900, 60 t PE-1200/1500. Hver kjeft husker egen sprengning, mating, snitt, restlass og forespørsler. Ekstralinjer, kjegle og marked følger den største kjeften han eier. Butikken sier fra når utstyr ikke passer. `fit_test.js`.
- **Tippingen er ekte:** steinene er fysiske legemer i kassen, kommer i topp over kanten, sklir ved 26–37°, renner ut over lemmen, og kassen går ned når den er tom. `tip_test.js`. Tonnene er uendret.
- **Gjennomspilling:** vaskeanlegget sto under knuseren, scalpings-haugen dekket ramma, steiner hang i lufta når kjeften sto, Clear tømte ikke PE-400, meldinger kom for sent og dekket knapper m.m. `hang_test.js`.
- Funnet ved sammenslåing: kjeglen krasjet (`newBody`), rettet. Ett blankt bilde når oppløsningen byttes, rettet.
- `live` fikk samtidig tyrkisk og magneten på den gamle versjonen (`8126103`).
- Ikke målt på telefon ennå.

## 27.12.2026 – gjennomspilling med kritisk blikk (gren `sw-play`, ikke pushet)
- Vaskeanlegget sto rett foran og under knuseren: det blå røret fylte nærbildet på PE-400/600. Står nå helt til venstre, og hjullasteren til høyre når man har det. Skiltene ved kjøreveien flyttet fram fra bak tanken.
- Haugen med avgrov (FILL 0/63) begravde rammen på PE-400 og nådde materen. Den holder seg nå under renna og inntil rammen.
- Når knuseren sto, falt steiner i sakte film og kunne bli hengende i lufta (7 av 520 i prøven). Bare en stein som har ligget i ro, holdes nå. Ny `hang_test.js`.
- Clear tømte sjelden kammeret på PE-400: klokka løp så fort at kjeften var åpen i et halvt sekund. Den står nå åpen til det er tomt, høyst 4 s.
- «Tripped», «Clearing» og «Start the crusher» vises med en gang, ikke bak tipsene. Meldinger på kontoret ligger over knappene. «▲ High» får plass. Teksten på tegningen i håndboka følger kjeften.
- `rest_test` feiler på antall steiner (162 mot 130). Det gjorde den også på b5198c4. `i18n_test` ble ikke ferdig innen 9 minutter; 46 ok og ingen feil til da.
## 27.12.2026 – lasset på dumperen er ekte stein (grenen sw-tip, ikke pushet)
- Ørjan: «lastebilen har ingen ekte stein på seg; når den tipper, kommer steinen fra et punkt». Nå er lasset ekte steiner i planet. De ligger i topp over kanten når bilen kommer, sklir når planet er bratt nok, og er samme stein hele veien ned på materen. Fingrusen renner over bakkanten sammen med dem. Planet går først ned når det er tomt (tipp 6–9 s, før 6,0).
- Bakkanten står høyere over materen (0,7–1,5 m, før 0,23), og planet går til 57–60 grader (før 49–52), ellers stoppet haugen på materen lasset. Er materen full og stanset, venter bilen med planet oppe.
- Bakplata på materen er en egen kropp (`Machine.backPlate`), også for slagmølle, valser og sizer. Ny `tip_test.js`. `heap_test`: PE-1500 stopper senere når den overfylles (111 s, før 85 s), så tidsgrensen i testen er 140 s.

## 27.12.2026 kl. 12.45 – tak på antall steiner i et lass
- Ørjans video 9377 (c74a26e): dumper nummer to tippet fortsatt flere hundre steiner på PE-400. Lasset var begrenset i tonn, ikke i antall. `Sim.truckLoad`: høyst ca. 55 steiner på PE-400, 110 på PE-600, 240 på de større; neste dumper venter til det er 60/130/240 igjen. Spilt på serveren med hans utstyr: toppen 274 → 147, med fin sprengning 399 → 118. Alle kjefter kan fortsatt overbelastes.

## 27.12.2026 kl. 12.30 – for mange steiner på små kjefter, og haugen faller til ro
- Ørjans MÅL på PE-400 med 60 t dumper: 44 bilder/s, fysikk 6–18 ms, enkeltbilder 60 ms. Gjenskapt: ett lass ga 700–1250 steiner.
- Lasset er tilpasset kjeften (`Sim.buckets`): PE-400 og PE-600 får bare det trakta tar, og neste dumper venter til det er plass (80/150/240 steiner). «Driver started early» er også begrenset. Alle kjefter kan fortsatt overbelastes med materen på fullt (`heap_test`).
- Når knuseren står, faller haugen til ro og koster nesten ingenting (11 → 0,1 ms på serveren). En avrundingsfeil i kjevens fart holdt hele haugen våken. Av mens spett eller kjetting er i bruk. Ny `rest_test.js`.
- Gammel feil: en stein på rampen bak materen telte som full mater, så ingen dumper kom mer og knuseren gikk tom. Den skyves nå inn på materen.
- Trafoanlegget står klar av motorfundamentet også.

## 27.12.2026 kl. 11.20 – lyset på steinene kom for sent, og gjerdet bak svinghjulet
- Målt i appen (eceaf48): PE-1500 57 bilder/s, 27 MB.
- Ørjans videoer 9368/9369: steinene var flate de første 7–14 sekundene, så fikk alle lys på én gang med et hakk på 51–149 ms. Lysbildene ble malt først når et ferdig lysbilde ble kopiert; hadde ingen stein et, sto alle i kø til noe lå på båndet (tidlig lader, tomt bånd). Nå males de før første stein. Ny test `first_light_test.js` (0 av 16 før).
- Trafoanlegget står alltid helt til venstre for knuseren. På PE-400 sto gjerdet bak svinghjulet og så ut som blasse striper i himmelen.

## 27.12.2026 kl. 11.00 – bytte inn eller beholde begge
- Når man kjøper en større kjeft, er det to knapper: «Trade in the …» (pris med innbytte, som før) og «Keep both» (full pris). Innbyttet gjelder kjeften som er i bruk. Kjøp av en mindre: full pris, den store blir stående. Oppdatert `jaws_test.js`; to nye tekster på åtte språk.

## 27.12.2026 kl. 10.45 – flere kjefter, roligere steiner, båndet foran trafoen, mindre minne i appen
- Målt av Ørjan i Android-appen (f4c0ca5, full oppløsning): PE-400 55, PE-900 51 (43 MB), kjegle 1800 58 bilder/s (24 MB). Under 32 MB går det altså jevnt.
- I appen (`SOFT`) får steiner over 96 punkter hvert sitt lerret i riktig størrelse. Serveren, tyngste bilde: PE-400 42 → 33 MB, PE-900 → 29 MB. Ikke målt i appen ennå.
- Flere kjefter (`save.jaws`): en mindre kjeft kjøpes til full pris, den store blir stående, og man velger i Equipment («Use this one»). Hver har egne plater, remmer, lager, åpning og hydraulikk. Første kjøp av en større går i innbytte som før. Følger bruddet (SITE). Ny test `jaws_test.js`. Fire nye tekster på alle åtte språk (ikke lest av morsmålsbrukere).
- New: lyset på steinflatene i 24 trinn i stedet for 5 (hoppet når steinen snudde seg), og skyggen bak steinene er tynn og svak.
- Transportbåndet tegnes foran trafoen og masta (begge utseender).

## 27.12.2026 kl. 10.10 – TEST-knapp med penger, bare på en telefon på betakanalen
- Seks testfirmaer (PE-400 dag 1 med 20 milliarder, PE-900, PE-1500, kjegle 800/1200/1800). Eget firma legges i `crtest.keep` og kommer tilbake med «Tilbake til mitt eget firma», eller av seg selv når telefonen går tilbake til vanlig versjon. Sikkerhetskopien i skyen står stille imens. Prøvd på serveren fram og tilbake.
- Firmaene er flyttet fra `tools/testpage.cjs` til `tools/testcompanies.cjs`; knappen er `tools/betatest.js`.

## 27.12.2026 kl. 09.45 – MÅLT I APPEN: 2 → 52 bilder/s, og finpuss
- Ørjans MÅL i Android-appen (9f5cdf6, PE-400, New, full oppløsning 768×1664): 52 bilder/s, lengste bilde 33 ms (før: 2 bilder/s, 525 ms). FINN FEIL: 60 bilder/s, men i laveste oppløsning (288×624), som spillet husket fra da det hakket.
- `Q_VER` 2 → 3: husket oppløsning glemmes én gang, så bildet blir skarpt igjen.
- I appen (`SOFT`): lysarkene er 512×256, og steiner som bare har snudd seg litt males om ett ark per bilde. På serveren: skrevet om 3,7 → 2,0 MB per bilde, kilder 21 → 17 MB. Ikke målt i appen ennå.

## 27.12.2026 kl. 09.30 – Android-appen tegner de skjulte arkene på prosessoren (bare i betaen)
- Ørjans FINN FEIL i appen: 19 bilder/s, men 60 uten tegning til skjulte lerret og 60 uten store kilder. Uten tegning til skjermen: fortsatt 21. Bremsen er altså kopier fra store lerret inn i skjulte lerret (steinark → lysark, bakgrunnsbånd → scene). Den gamle versjonen gjorde nesten ingen slike i et skift.
- `SOFT` (src/util.js): i Android-appen («; wv)» i nettleserens navn) får alle lerret unntatt skjermen `willReadFrequently`. Mindre ark (512), og bakgrunnen tegnes rett fra båndene. Målt på serveren: 10 → 4 MB skrevet om per bilde, 36 → 26 MB kilder. `rc_soft` = 0/1 i localStorage tvinger det av/på.
- IKKE målt i appen ennå. iPhone-appen og nettlesere er uendret; iPhone-appen er ikke målt med den nye versjonen.
- FINN FEIL har to nye prøver: ark → ark → skjerm på brikken og på prosessoren.

## 27.12.2026 kl. 02.30 – målt i appen, og FINN FEIL-knapp i betaen
- Ørjans MÅL i APPEN (PE-400, lerret 768×1664, Chrome 159): 2–4 bilder/s med alle innstillinger, også Classic og halv oppløsning. Spillets egen kode bruker ca. 50 av 525 ms; resten er utenfor.
- Målt på serveren, gammel mot ny versjon: kilder per bilde 10 mot 32–38 MB, og lerret skrevet i etter at de er kopiert fra 0 mot 8–11 MB. Gjelder begge utseender. Mistenkt, ikke bevist.
- FINN FEIL (tools/findpage.js): 24 korte forsøk på ca. 80 s. Bare på en telefon på betakanalen.

## 27.12.2026 – skjult betabryter og MÅL i appen
- Sju raske trykk på versjonslinjen nederst i Settings gir en knapp som bytter akkurat den telefonen til betaen (`main`) og tilbake. Lagringen er den samme. Vanlige spillere ser ingenting.
- MÅL-knappen (tools/perfpage.js) er med i siden, men starter bare på en telefon som er byttet til betaen. Skal brukes til å finne frysingen på PE-400 i appen.
- Samme bryter er lagt inn i den gamle versjonen på `live`.

## 2026-12-27 kl. 01.10 – `live` rullet tilbake til innholdet i `457f199` (`94d2c13`)
- Ørjans video fra APPEN (New, PE-400): 2–4 bilder/s fra steinen knuses, så 6,2 s full stans. Samme telefon og samme knuser på testsiden: 60 bilder/s. Årsaken er ikke funnet; den er altså knyttet til appen (WebView), ikke bare til koden. New hadde aldri vært kjørt i appen før utslippet.
- `main` (og beta-kanalen) har fortsatt den nye versjonen. Ikke legg den i `live` før den er målt i selve appen.
- Spill lagret i den nye versjonen åpner riktig i den gamle (prøvd på kontoret og midt i skift, med og uten kjegle).

## 2026-12-27 – ut til `main` og `live` (Ørjan sa ja 00:45)
- Kjegleknuser man kjører selv (tre størrelser, én maskin per skift), ny grafikk, åtte oversettelser med tyrkisk, «What's new», overfylling av alle kjefter, Big holes, magnetforklaring. Slagknuser og VSI som før; hammermølle, sizer, firevalse og gyratory vises som «Coming soon».
- MÅL på Ørjans telefon i New: kjegle 60 bilder/s, tegning 2,1 ms; stor kjeft 60 bilder/s, 2,6 ms. PE-400 og PE-900 er ikke målt på telefon.
- `upgrade_test` mot `457f199`: selskap, maskiner, ordre, penger, Double Pay og reklamefritt er beholdt.
- Tilbake til forrige: `457f199`.

## 2026-12-26 – kjegla og kjeften lettere å tegne i New (gren `perf`, ikke målt på telefon etter endringen)
- Funnet: når bildene et skjermbilde kopierer fra, til sammen er over ca. 32 MB (hele lerret teller), stopper nettleseren midt i bildet og tegner det den har. Ved kjegla lå New på 32,3 MB og Classic på 31,7.
- Kjegla: omgivelsene er ett bilde, støvet ligger på ett felles ark, vignetten er i kvart størrelse, og steinbildene ligger på felles ark. Nå 20–26 MB i New og 20–30 lerret i stedet for over 50.
- Kjeften: samme ark, høyst fem nye steinbilder per bilde, og maskinlagene er skåret til. Stor kjeft i nærbilde: fra 59 til rundt 33 MB. PE-400 og PE-900 i nærbilde ligger fortsatt over 32.
- MÅL: bryterne for støv, grus, stein og lastebil virker ved kjegla. Nederst står antall kopier, lerret og MB.
- Ny test: `cone_draw_test`.
## 2026-12-26 – alle nye tekster oversatt til åtte språk (gren `st-lang`, ikke på `main` eller `live`)
- Tysk, spansk, fransk, italiensk, polsk, portugisisk, russisk og tyrkisk (`lang-tr` er flettet inn): valget Jaw/Cone på kontoret, kjegleskiftet, kjeglekortet med deler i butikken, «Coming soon», håndboka, kortet for språk og utseende og «What's new». Ingen med språkene som morsmål har lest de nye tekstene.
- Engelsk rettet: «Press Feed for each load» → «Tap Tip load for each load» (knappen heter Tip load). Motorboksen ved kjeglen viser «▲ High» (Overload ble kuttet).
- Maskiner som ikke kan nås nå (`Stations.OPEN`) hoppes over i `test/i18n_scan.js`; de kommer med igjen av seg selv når de settes i `OPEN` (`--all` tar med alt nå).
- `test/i18n_test.js` går også gjennom kjegleskiftet. Ett språk tar flere minutter: den venter seg gjennom ca. 240 skjermbilder på to telefonstørrelser.

## 2026-12-26 kveld – etter Ørjans test av kjeglen (gren `cone-shift`)
- Steinen over kanten på materen: faller ikke lenger gjennom naboene, og bytter ikke utseende i lufta (`ConeSim.gone`, `chamberStone`).
- Blink i bakgrunnen ved raskt knip etter en pause er borte (gjaldt alle maskiner, `sceneShow` i render.js). Man kan ikke lenger dra opp i bare himmel ved kjeglen.
- Haugene på kontoret står i fast rekkefølge; bare den valgte er gul.
- Cone 1200 har fått litt mer margin (`K` 7,2 til 8,2): den kunne kveles selv ved fornuftig mating.
- Åpent: Big holes gir for mye penger med PE-1200 (finalen ca. 9 % tidligere i verste fall).

## 2026-12-26 kl. 18.10 – «What's new» i Settings (gren `cone-shift`)
- Øverst i Settings, og som knapp på engangskortet etter oppdateringen. Listen er `NEWS` i game.js: neste oppdatering legges øverst.

## 2026-12-26 kveld – én maskin per skift: kjeften eller kjeglen (gren `st-frame`, ikke pushet, ikke prøvd på telefon)
- Regler: `docs/CONE-SHIFT.md`. På kontoret velger man Jaw eller Cone. Kjeglen knuser steinen kjeften har laget (32/63, 63/120 og grovere, etter størrelse på kjeglen). Bare kjeglen kan kjøpes og kjøres (`Stations.OPEN`); kart, bytting i skiftet og tunet er slått av.
- Et kjefteskift med kjegle: mannskapet kjører kjeglen ved siden av (som før, på øret likt), steinen spares, eller den selges. Den som hadde kjegle fra før, merker ingen forskjell før han endrer det selv.
- Tonn og verdi i kjegleskiftet er det maskinen selv har veid. Står den, står tallene.
- Show all ved kjeften er igjen som på `main`.
- Kjeften: ligger det for høyt med stein over gapet for lenge, kommer et varsel, så klatrer motoren og reléet løser ut. Trykker man to ganger på Tip load, tippes det oppå en full mater.
- Nye valgfrie felter: `at`, `coarse`, `pile`, `coneRun` (per brudd). Versjon 5 er uendret. Tester: `cone_money_test`, `cone_shift_test`, `cone_run_test`.


## 2026-12-26 kl. 17.10 – Big holes og støv (gren `cone-shift`)
- «Big holes»: en blokk er høyst tre tideler av et lass (før seks), og sprengningen gir mer stein mellom de største. Før tok to–tre kjemper hele lasset og kjeften sto tom.
- Støv fra store steiner er små dotter rundt steinen, ikke en sky over hele kjeften. Færre nye dotter per bilde, færre i lufta.
## 2026-12-26 kveld – butikken: én kjegle, resten kommer (gren `st-shop`, ikke pushet, ikke prøvd på telefon)
- Kjegleknuseren er ett kort med tre størrelser (800, 1200, 1800): største stein, tonn i timen, hvilken kjeft den passer til, to priser og deler.
- Hammermølle, sizer, firevalse og gyratory: bilde og «Coming soon», ingen pris, og `Career.offer` selger dem ikke (`Stations.OPEN`, ellers listen i career.js).
- Slagknuser og VSI selges i de samme tilfellene og til samme pris som på main (353a970), kjøres av mannskapet: «Run it yourself: coming soon». Slagknuser kan byttes i kjegle, ikke omvendt.

## 26.12.2026 – one unbroken stream of stone (gren `machines`)
- The jaw's belt delivers into a transfer hopper with a feeder; every belt starts under an outlet, skirt or chute and ends over a hopper, screen, bin or heap (`L.parts` in src/yard_draw.js says where the openings are, `yard_test` checks them all).
- What lies on a belt is what the machines give now (`opt.plant[id] = { state, tph, mm }`): amount and size, empty when nothing comes, still when they stand.
- The jaw's belt has its return strand, scraper and head chute, in both looks (`LookM.stacker`). The view does not come closer to the simple drawings than they are made for (`Yard.cap`).
- New tests: `hopper_test`, `yard_follow` (pictures along the line in the real game).

## 2026-12-26 kl. 15.40 – skarpt bilde (gren `machines`)
- Telefoner ble stående i lav oppløsning i flere dager fordi en eldre, tregere versjon hadde satt dem ned (`rc_q`). Det som er husket fra eldre versjoner, glemmes nå (`Q_VER` i game.js; øk den når tegningen blir billigere). Enkelthakk senker ikke oppløsningen, og en telefon som er satt ned, prøver igjen etter en time.
- MÅL måler alltid i full oppløsning. Tallene fra Ørjans telefon tidligere i dag var målt i en tredel av skjermens oppløsning.

## 2026-12-26 kl. 15 – ett verk på én linje (gren `machines`, ikke på `main` eller `live`)
- Alt står på bakkelinja: grovt → mellom → fint, med bånd og sikter. Ingenting under bakken, én bakgrunn, ingen gjennomsiktige maskiner. Steinen henger sammen fra trinn til trinn, belastning vises.
- Klubbe, spett og kjetting på alle maskiner (`src/hand.js`). Steiner sitter fast til spilleren løsner dem.
- Hver maskin kjøpes som «Crusher only» eller «Fully equipped», med deler som kan kjøpes etterpå. Gamle selskaper beholder maskinene fullt utstyrt.
- Ekte steiner i stedet for tegnede hauger. Tonn og verdi i skiftet gjelder hele verket.
- Språk: knapp på forsiden, og øverst på engangskortet etter oppdateringen (`live` har bare engelsk i dag). De nyeste maskintekstene er ikke oversatt ennå.

## 2026-12-26 – slagknuser, firevalseknuser og tannvalseknuser: utstyr kjøpes, og fast stein løsnes med verktøy (gren `st-hsi`, ikke pushet)
- `kit` (`breaker`, `auto`, `vfd`, `hydro`, `guard`) på sim-objektet, `KIT` på definisjonen. Mangler `kit`, har maskinen alt. Uten utstyr kjører spilleren den selv.
- Fast stein blir liggende til den er løsnet med riktig verktøy fra `src/hand.js` (slegge, hammer, spett, kjetting). Feil verktøy sier hvorfor. Fingeren alene løsner ikke stein lenger, bare stål på materen.
- Leiren mellom valsetennene er nå enkeltbiter, ikke en malt flate.

## 26.12.2026 – the plant on one line (branch st-yard, not merged)
- Everything stands on the jaw's ground line; below it only the cut through the ground, in both looks. Stone runs right to left through the stages (`Yard.layout`, src/yard_draw.js): belts, elevators, steel floors, screens on top, finished piles, then office, loader, sand works, railway; truck, excavator, drill rig and mobile lines to the right of the ramp.
- One backdrop for both looks (`Look.far`, `Look.ground`): it follows one law of distance, no swaps. The ground line stays at 61 % of the height while the view is far.
- Show all opens at a scale that can be read (26 units a metre) round the jaw or the machine he left; pinching further out shows it all. Pinching in on a machine opens it at 55 % of the width.
- Tests: `yard_test`, `yard_shot` (nothing below the line, pixel by pixel), `yard_pinch` (the real game). `look_test` now compares Classic with 14bdd0f, as the surroundings are meant to be different.

## 2026-12-26 – én linje, balanse mellom trinnene, håndverktøy ved alle maskiner (gren `st-frame`, ikke pushet, ikke prøvd på telefon)
- `src/hand.js`: slegge, hydraulisk hammer, brekkstang og kjetting er løftet ut av kjeftens kode og kan brukes ved alle maskiner med en `hand` (se `docs/STATIONS.md`). Kjeften bruker samme kode og oppfører seg som før.
- Kartet er én rad i samme rekkefølge som linjen: fint til venstre, grovt til høyre. Steinen henger sammen: størrelse fra trinnet før, en silo foran hver maskin, gult lys når den venter på stein.
- Belastning i prosent per maskin (`Career.stageLoad`, samme tall som `classify()`), i panelet, på kartet og i Verksted. Høyst ett tips per skift av hvert slag. Bare vist, ikke betalt.
- Tallene øverst i skiftet viser hele verket (`Career.plantNow`); rapporten er uendret.
- Maskiner uten full pakke: AUTO med lås og pris, mating i fem trinn, spalten stilles når maskinen står. Virker når `Career.kitOf` finnes.
- Ingen andre knusere under en maskin.
## 2026-12-26 – slagknuser, firevalseknuser og tannvalseknuser: utstyr kjøpes, og fast stein løsnes med verktøy (gren `st-hsi`, ikke pushet)
- `kit` (`breaker`, `auto`, `vfd`, `hydro`, `guard`) på sim-objektet, `KIT` på definisjonen. Mangler `kit`, har maskinen alt. Uten utstyr kjører spilleren den selv.
- Fast stein blir liggende til den er løsnet med riktig verktøy fra `src/hand.js` (slegge, hammer, spett, kjetting). Feil verktøy sier hvorfor. Fingeren alene løsner ikke stein lenger, bare stål på materen.
- Leiren mellom valsetennene er nå enkeltbiter, ikke en malt flate.
## 2026-12-26 – naken eller fullt utstyrt (gren `st-shop`, ikke pushet, ikke prøvd på telefon)
- Alle maskiner unntatt kjeftene har to priser: «Crusher only» (72 %) og «Fully equipped» (dagens pris). Delene (hydraulisk hammer, automatisk mating, trinnløs mater, hydraulisk justering, magnet og metalldetektor) kjøpes enkeltvis på kortet og koster til sammen litt mer enn forskjellen.
- Naken og alene: mannskapet får ut 68 %. Kjørt godt av spilleren: like mye som fullt utstyrt, med bonus. Alt som er kjøpt før, regnes som fullt utstyrt. Utstyret følger med ved bytte av kjegle/slagknuser.
- `Career.kitOf`, `kitMissing`, `kitOffer`, `buyKit` i career.js. Listen `KIT` på maskinens definisjon bestemmer hvilke deler den kan ha.

## 2026-12-26 – hele anlegget samlet (gren `machines`, ikke på `main` eller `live`)
- Rammen, maskinene, butikken, tomta, ytelsen, magnet/metalldetektor og alle sju språk er flettet sammen.
- Crusher sizes viser alle 14 knuserne i samme målestokk, med høyde og vekt.
- Ny test `test/upgrade_test.js`: selskap laget og spilt i live-versjonen (457f199), lukket midt i skiftet og åpnet her. Penger, maskiner, ordrer, økonomi, påbegynt skift og Double Pay er med videre.
- Målt på Ørjans telefon (Adreno 840, New): sizer og firevalse 60 bilder/s, hammermølle 55 (steinene er for dyre å tegne). Et rykk på ca. 300 ms når omgivelser males. Begge er under arbeid.

## 2026-12-26 – hammermølla og lange enkeltbilder (gren `perf`, ikke pushet, ikke prøvd på telefon)
- Hammermølla i New: steinene ble malt på et felles ark mellom kopiene fra det, så nettleseren kopierte hele arket rundt fem ganger per bilde. Nå males alt før første kopi. Tegning på serveren (nettleser med emulert grafikkbrikke): 12,9 -> 2,2 ms. Gjelder også VSI og gyratorien.
- Lange bilder fra omgivelsene: arbeidet stopper etter målt tid og tar pause etter et dyrt steg. Et lite lerret som trolig ga tilbakelesing fra grafikkbrikken, er gjort større. Hakket er ikke gjenskapt her, så dette må måles på telefon.
- MÅL viser nå tid per årsak, dyre enkeltsteg, hvorfor omgivelsene males helt på nytt, og om det ble tegnet flere ganger på ett bilde.
- `station_smooth_test` sjekker arkkopier, pris per stein og dyreste jobb i 90 sekunder ved hver maskin.
## 2026-12-26 – språk for maskinene og butikken (gren `st-lang`, ikke pushet, ikke prøvd på telefon)
- Alle nye tekster (butikken, maskinene, varsler, «Two looks», håndbok, skilt) finnes på de, es, fr, it, pl, pt og ru: 432 nye nøkler, 15 gamle fjernet.
- `test/i18n_test.js` og `i18n_scan.js` går nå innom butikken, hver maskin (i gang, stoppet, hjelp) og kortet om de to utseendene. Skanneren så før ikke tekstene i `Stations.add`.
- Typeskiltene på kjegle og gyratory skrives med språkets tall og enheter, og skilt males på nytt når språket byttes. Turtallet på maskinpanelet har tettere bokstaver, så fire siffer får plass.

## 2026-12-26 – jevnere bilde med hele verket i gang (gren `perf`, ikke pushet, ikke prøvd på telefon)
- Omgivelsene males i striper for noen få klokkeslett og blandes. Med alle maskinene kjøpt males høyst 0,34 Mpx på nytt i ett bilde gjennom tre skift (før: opptil 2,4 med PE-600).
- Slitte kjever og hauger males litt om gangen. Vignett og nattslør er i kvart størrelse.
- Fra maskin til maskin: hvert sted beholder omgivelsene sine, og kjegle, mølle og VSI kaster ikke lenger bildene til hverandre. Tilbake til kjeften koster det mindre enn en tidel av før. Sklia starter ett bilde senere.
- MÅL-knappen på testsiden virker ved alle maskiner, viser hva som skjedde i de fem lengste bildene, og gir begge grafikkene like lang ro før måling.
- Nye tester: `scene_test`, `station_smooth_test`, `slide_test`. Oppskrift for å tegne billig i gården: `docs/STATIONS.md`.
- Gjenstår: bytte mellom slagknuser, firevalse og tannvalse (og kjegle/gyrator) maler 12–20 Mpx før sklia starter.
## 2026-12-26 – butikken (gren `st-shop`, ikke pushet, ikke prøvd på telefon)
- Equipment starter med alle 14 knusere side om side fra dag 1: bilde, to tall, én linje og pris på knappen. Trykk på bildet for mer.
- Prisen er eneste lås (`Career.offer`). Det en maskin ikke klarer seg uten, følger med i prisen. Størrelser kan hoppes over; det man ikke har kjøpt, teller ikke hos banken eller i en redningsaksjon (`up.skip`). Kjegle og slagknuser kan byttes i hverandre.
- Hammermølle, sizer, firevalse og gyratory gir bare en del av inntekten ved en liten kjeft (`Career.lineShare`), så tidlig kjøp ikke blir en snarvei. Kortet sier hvor mye.
- Quarries vises fra dag 1 med det som mangler. Gammel økonomi har samme priser og varer som før.
- Grafikkvalg: øverst i Settings, ett engangskort, og knapper i pausemenyen.
- Bildene lages med `node tools/shop_pics.cjs` (kjør på nytt når tegningen av en maskin er endret). Tester: `test/shop_test.js`, `test/shop_ui_test.js`.

## 2026-12-25 natt – hele verket samtidig (gren `st-frame`, ikke pushet, ikke prøvd på telefon)
- Lite kart under toppfeltet viser maskinene man eier, med lampe. Trykk, eller sveip mot naboen, og bildet glir dit. ⇄-knappen og det gamle panelet er borte: hver maskin har samme skjerm som kjeften (målere til høyre, fem knapper nederst, Show all).
- Maskinene man ikke ser på, kan få problemer: melding, rød lampe, trykk for å gå dit. Mannskapet ordner det etter 45 sekunder. Å la være koster ingenting, å ordne det gir litt av bonusen. Kjeften kan ha en blokk på tvers når man kommer tilbake.
- Den som bare har kjeften, ser ingenting nytt. Tester: `plant_test`, `station_ui_test` (skrevet om).
## 2026-12-25 – slagknuser, firevalseknuser og tannvalseknuser inn i det store anlegget (gren `st-hsi`, ikke pushet)
- Hver maskin har nå `problem`, `cause(kind)`, `settle()` og `RATE` (docs/PLANT.md punkt 3).
- Bildene er tegnet på nytt ved siden av kjeften: samme lommer, sveiser, bolter, avskallet maling, fot og lys i New, og kjeftens flate stil i Classic. Målestokk i hjørnet.
- Etasjer: VSI under slagknuseren, gyratorien over tannvalseknuseren og hammermølla over firevalseknuseren. De vises bare når `plant` har naboen (`['vsi', 'gyr', 'mill']`).

## 26.12.2026 – the yard (branch st-yard, not merged)
- Show all: every owned machine beyond the jaw stands on a bench of rock behind the jaw plant, in the order of the plant map (src/yard_draw.js): name board, lamp with its state, belts, piles, dust. Both looks. The old cone/impactor/VSI pictures give way to it.
- `Render.yardHit(x, y)` (same units as `zoomAt`) → id, 'jaw' or null. Tests: `node test/yard_test.js`, `test/yard_shot.js`.
## 2026-12-25 – slagknuser, firevalseknuser og tannvalseknuser inn i det store anlegget (gren `st-hsi`, ikke pushet)
- Hver maskin har nå `problem`, `cause(kind)`, `settle()` og `RATE` (docs/PLANT.md punkt 3).
- Bildene er tegnet på nytt ved siden av kjeften: samme lommer, sveiser, bolter, avskallet maling, fot og lys i New, og kjeftens flate stil i Classic. Målestokk i hjørnet.
- Etasjer: VSI under slagknuseren, gyratorien over tannvalseknuseren og hammermølla over firevalseknuseren. De vises bare når `plant` har naboen (`['vsi', 'gyr', 'mill']`).

## 2026-12-25 – nye maskiner som vanlige kjøp, lyd og raskere åpning (gren `st-frame`, ikke på beta ennå)
- Hammermølle fra PE-900, tannvalse og firevalse fra PE-1200, gyrator fra PE-1500. Bare pris og størrelse avgjør. Tidlig spill er uendret. Priser og inntekt er satt så sluttspillet blir like langt som før.
- Hver maskin har sin egen lyd. Den maskinen man kjørte sist, gjøres klar på forhånd, og en maskin man går fra, står slik man forlot den.
- En finger på maskinen går først til maskinens egen `tap(x, y, phase)`; to fingre zoomer alltid.
## 2026-12-25 – slagknuser, firevalseknuser og tannvalseknuser finjustert (gren `st-hsi`, ikke pushet)
- Stein setter seg fast på hver sin måte: blokk i innløpet, klump under prallplata, klump oppå valsene, blokk som stopper tennene. Spilleren løsner den med fingeren (`tap(x, y, phase)` på sim-objektet). Gjør han ikke noe, løser mannskapet det på omtrent 10 sekunder.
- Stål kommer av seg selv nå og da. Detektoren holder materen i 7 sekunder. Trykk på stålet for å løfte det av; på AUTO gjør mannskapet det.
- Fullere trakt og kammer, tydeligere utslag på `good`, kort sakte film når spilleren løsner stein. «Drop steel» er byttet med «Big load», og to av maskinene har «Slow motion».

## 2026-12-25 kveld – nye maskiner man kjører selv, og jevnere bilde (gren `machines`, ikke på main/live)
- **Sju maskiner ved siden av kjeften:** kjegle (800/1200/1800), slagknuser, VSI, hammermølle, sizer, firevalser og gyratorisk. ⇄-knappen i skiftet bytter. Bare maskinen man ser på er full fysikk; kjeften går videre som snitt. Kontrakt: `docs/STATIONS.md`.
- **Penger:** kjegle, slagknuser og VSI gir opptil +8 %, de nye maskinene har egen inntekt og opptil +40 %. AUTO gir 60 % av bonusen. Rapporter for dem som ikke bruker maskinene er like `353a970` (`station_pay_test`).
- **Fart:** fysikken er skrevet om (samme resultat), steiner, spon og støv tegnes fra felles ark (PE-900 nært, Classic: 2524 → 3 figurer på skjermen), lasset tippes fordelt over flere steg, jevn bevegelse på 60 Hz.
- Classic er nå visuelt lik `457f199`, ikke lenger piksel for piksel.
- **Mangler:** oversettelse av de nye tekstene (vises på engelsk; `i18n_test` feiler derfor), og prøving på telefon.

## 2026-12-25 – rammeverk for knusere spilleren kjører selv (gren `st-frame`, ikke på beta ennå)
- Knapp ⇄ oppe til venstre i skiftet for dem som eier noe mer enn kjeften. Panel med målere, glidebrytere, knapper, tips, utsnitt, knip og dra. Kjeften går videre som en mengde per time mens man er borte. Kjegleknuseren er den første maskinen.
- Penger: `Career.stationPay`. Den som aldri åpner en maskin, får nøyaktig samme rapport som før (`test/station_pay_test.js`, mot 353a970). Nye kjøp under «Machines you run» vises først når maskinen finnes i bygget.
- Lagring: valgfritt felt `s.sta`, versjon 5 uendret. Tester: `station_pay_test`, `station_rate_test`, `station_ui_test`.
## 2026-12-25 – tre maskiner spilleren kan kjøre selv: slagknuser, firevalseknuser og tannvalseknuser (gren `st-hsi`, ikke pushet)
- `src/msim.js`, `impactor.js`, `rolls.js` følger `docs/STATIONS.md`. Kalkstein er ute av `MATS`: maskinene bruker bruddets egen stein (de to linjemaskinene en mykere, forvitret variant av den). `dispose()` setter `Machine.G` tilbake.
- Ny: `src/sizer.js`, to trege aksler med store tenner. Stål stopper den, Reverse løfter det ut, og det den ikke kan bryte går til en container på siden.
- Ny: `src/bench_draw.js` (`Render.bench.frame`), bildet av disse maskinene i New og Classic. Det faste males én gang og males ikke på nytt ved zoom.
- Tester: `test/bench_soak.js` (10 min på AUTO), `test/bench_player.js` (alt spilleren kan gjøre), `test/bench_shot.js` (bilder).
## 2026-12-25 – jevnere bilde, begge utseender (gren `perf`, ikke pushet, ikke testet på telefon)
- **Mye mindre arbeid for grafikkbrikken:** steiner, skygger, gruskorn og støv kopieres fra noen få felles ark i stedet for å tegnes form for form. Full PE-900 i nærbildet: Classic ca. 2500 fylte former per bilde → ca. 3 på skjermen (pluss ca. 50 små på skjulte ark), New ca. 550 → 1 (pluss ca. 50). Antall ulike bilder det kopieres fra: ca. 160 → ca. 20.
- **Classic er ikke lenger lik `457f199` piksel for piksel**, men ser lik ut. `look_test` krever nå små avvik (målt: 0,03–0,44 av 255 i snitt, høyst 0,1 % av pikslene merkbart ulike).
- **Rykk:** lasset lages og males litt om gangen mens bilen kjører, og steinene forlater planet høyst tre per fysikksteg (før kom resten i ett steg: 60–90 ms, nå høyst 10–25). Lysskifte, zoom, «Show all», oppløsning, nytt vær og ny farge på haugene males også litt per bilde, i begge utseender.
- **Jevn bevegelse:** bildet tegnes mellom fysikkstegene, og tiden følger skjermens takt. Før flyttet ting seg 1 eller 2 steg om hverandre. Er telefonen for treg, går spilltiden litt saktere i stedet for at stegene hoper seg opp.
- **Fysikken** gir samme svar bit for bit som før og er litt raskere. Unntaket er tippingen over; 16 økter hver på PE-900 og PE-1500 viste ingen sikker endring i tonn.
- **Måling på telefon:** testsiden (`node tools/testpage.cjs`) har en grønn **MÅL**-knapp (`tools/perfpage.js`). Den er ikke med i spillet.
- Nye tester: `draw_calls_test`, `hitch_test` (begge uten nettleser), `pacing_test`, `perfpage_test`.
## 2026-12-25 kveld – tilbakemelding fra en iPhone-spiller (gren `player-fixes`, ikke på main/live)
- **Overband magnet:** butikkteksten sier at den henger over båndet etter kjeften og ikke redder toggle plate, og hva som hjelper (hydraulikk nevnes bare fra PE-600). Melding når den tar stål, forklaring når toggle plate ryker, rettet formannstips. Større magnet med lampe på PE-400 i begge utseender; større knusere er uendret.
- **Double Pay:** den som eier det ser «Bonus video: +$X», «Bonus added» og «Video bonus», ikke «double today's pay». Videoen for tiden borte sier «twice the tonnes».
- 19 nye tekster på alle sju språk. Ny test: `test/magnet_test.js`.
- **Metalldetektor på materen** (fra PE-400, grunnpris 45 000 = $25,110 i nye firmaer, $4,185 i gamle; Ørjan lot chatten velge): stopper materen når stål når spolen, lampe og melding, starter igjen når stålet er ute. + på materen slipper stålet gjennom.
- **Kjøp av større knuser:** alle større størrelser kan kjøpes, ikke bare neste (`Career.tierOffers`, `buyTier(s, id)`). Test: `test/detector_test.js`.
## 2026-12-26 – tyrkisk (gren `lang-tr`, ikke på `main` eller `live`)
- Ørjan ba om tyrkisk etter en anmeldelse i App Store («Türkçe desteği gelsin»). `src/lang/tr.js`: alle 1331 tekster, vises som «Türkçe (Beta)» i Settings.
- Bokstavene Ğ ğ İ Ş ş er lagt til i skriftene (`src/fonts/*-tr-*.woff2`, `build.js`). De lastes bare når en tekst bruker dem.
- Grønne: `i18n_new --check`, `i18n_test` (tysk og tyrkisk), `i18n_scan tr`, `look_test`, `quality_test`, `battery_test`, `qa_layout`, `e2e2`, `err`, `visible_kit_test`, `econ6_test`, `qa_save`. Ingen med tyrkisk som morsmål har lest den. Ikke testet på telefon.
- Rettet i `src/i18n.js`, bare for tyrkisk: prosenttegnet står foran tallet («%66»), og firmanavnet vises som spilleren skrev det i små etiketter («Granite & Co · 30. GÜN», ikke «GRANİTE & CO»). Test i `test/i18n_test.js`.

## 2026-12-25 – overlevering av kjegleknuseren: les `docs/KJEGLEKNUSER.md`
- Forklarer kjøpet i spillet mot den spillbare på grenen `playable`, testsidene, planen, fellene og hva Ørjan må svare på. Bare dokumentasjon, ingen kode endret.

## 2026-12-25 – OVERLEVERING: les prosjektdokumentet `claude/CRUSHER-24-DES.md` først
- Den felles chatten har samlet alt på `main` (beta). En egen Crusher-chat tar over spillet. **`live` er fortsatt `457f199`; ikke push `live` før Ørjan har sagt ja.**
- Ny grafikk: ingen store rykk ved lysskifte og zoom, lettere stein og grus, glippen bak tennene og ti lignende feil rettet.
- Testside: `node tools/testpage.cjs`. Kjente småfeil og åpne valg står i prosjektdokumentet.

## 2026-12-25 – studio-kit 1.4.14: mindre datatrafikk (beta)
- Oppdateringssjekken lastet ned hele siden hvert 10. minutt, også uten endringer. Nå svarer nettstedet 304 når ingenting er nytt. Prøvd mot en lokal server; ikke i appene ennå.
## 2026-12-25 – mindre arbeid per bilde, og roligere oppløsning (gren `perf-core`, ikke pushet)
- **Oppløsningen** endres høyst to ganger i et skift, fordi hver endring maler alle lag på nytt. Opp går den helst i pause eller på kontoret. Et nivå som ikke gikk, huskes på telefonen i 1–7 dager, for Classic og New hver for seg (`rc_q`, ikke i skylagringen).
- **Strømsparing** (fast 30 eller 48 Hz) gjør ikke lenger bildet uskarpt. Før et steg ned stopper tegningen i 7 bilder, for å se om det er telefonen selv som går sakte.
- **New:** gruskorn stemples fra ett felles ark, og steiner som ligger omtrent i ro tegnes som ett bilde. `fill`-kall per bilde med PE-400 i gang: 2078 → 589.
- **Begge:** lasten på en lastebil utenfor bildet tegnes ikke. Tekstene i HUD-en skrives bare når de endrer seg. Classic er fortsatt lik `457f199` piksel for piksel (`look_test`).
- `quality_test.js` har nå simulerte telefoner. Ikke testet på telefon.
## 2026-12-25 – New-grafikken: feilsøk på glipper og løse deler (gren `look-qa`, ikke pushet)
- Kjeften: utslitte plater viser en slipt flate i stedet for løse hvite streker. Leddplaten står tett mot mellomleggene, setet henger i en brakett, strekkstaget er festet i begge ender. Svingkjeften får ny maling med en gang.
- Leppa over kjeften var kuttet ved x = 0, svinghjulet lå foran fundamentet på den minste knuseren, og fundamentet hadde en skjøt.
- Materen har bein under den frie enden. Pigghammeren står på en stolpe. Høyre lysmast står bak rammen. Ingen løs fundamentbit foran beltene.
- Skilt: SCRAP får plass på kassa, typeskiltet på PE-600 og firmanavnet på PE-1500 er ikke lenger skjult av materen, ingen halve bolter under skilt.
- Lasset på lastebilen er en tett haug. Før så man himmelen mellom steinene.
- `look_test` og `look_ui_test` består (Classic lik piksel for piksel). Ikke testet på telefon.

## 2026-12-25 – New-grafikken: resten av utstyret i samme stil (gren `machine-look`, ikke pushet)
- Traktor, henger, dumpere, hjullaster, gravemaskin, brakker, plattform, lysmaster, transportbånd, magnet, scalper, beltevogn, pigghammer, kjetting og det store anlegget har nå volum, lyse kanter og skygge i New. Steiner på lasteplan og bånd har bruddflater.
- Lastebilen er malt én gang per zoomtrinn. Bare hjul, varsellys og tipp tegnes hvert bilde. Utenfor bildet tegnes den ikke.
- Natt i New: himmel, fjell og bruddvegg er mørke i seg selv, så lampene ikke lyser opp en daghimmel. Lyskjeglene har myk kant.
- Classic er fortsatt lik `457f199` piksel for piksel. Ikke testet på telefon.

## 2026-12-24 – New-grafikken gjelder nå selve maskinen (gren `machine-look`, ikke pushet)
- Ørjan byttet på sin egen telefon og så ingen forskjell: i nærbildet var det bare bakgrunnen som skiftet. Nå er knuseren, steinene og støvet tegnet på nytt i New (`src/look_machine.js`).
- Rammen er støpegods med dype lommer, ribber, sveis, muttere og rust som renner. Snittflata er rød, som på en modell. Svingkjeften er en kasse med lommer og lagerhus i stål. Kjeveplatene har tydelige, blanke tenner. Kammeret har slitasjeplater og lys ovenfra. Nytt svinghjul, motor, mater, leddplate og fjær.
- Steinene har bruddflater som lysner og mørkner når de snur seg, skygge på det som ligger bak, og tydeligere farge på hver bergart. Støvet er tynne dotter i stedet for runde lysflekker.
- **Uskarpt bilde, begge utseender:** oppløsningen kunne aldri gå opp igjen på en 60 Hz-skjerm (kravet var under 12,5 ms per bilde). En treg start ga derfor uskarpt bilde resten av økta. Rettet i `qualityTick`, ny test `quality_test.js`.
- Settings viser nærbilder av knuseren i begge utseender. Classic er fortsatt lik `457f199` piksel for piksel.
- Prosessortid per bilde i nærbildet mot Classic: PE-400 +13 %, PE-600 +9 %, PE-1200 +4 %. Ikke testet på telefon.

## 2026-12-24 kveld – kortere værord i toppen av skiftet (gren `final`, ikke pushet)
- På smal skjerm (360) forsvant temperaturen bak «…» på flere språk. Spansk, portugisisk, fransk, italiensk, polsk og russisk har fått kortere ord akkurat der. Kontoret og pausemenyen har fortsatt de fulle ordene. Noen lange datoer kan fortsatt slutte på «…», slik «overcast» gjør på engelsk.

## 2026-12-24 kveld – Graphics i Settings viser to bilder (beta)
- Ørjan så ingen forskjell da han trykket. Classic og New er nå to knapper med bilde fra samme sted; den valgte er gul.

## 2026-12-24 – BETA på `main`: IKKE push til `live` før Ørjan har sagt ja
- `main` inneholder nå alt fra 24.12 samlet: grafikkvalget Classic / New, åtte språk, ordreløypa fra dag 1, sjekkliste på ordrer, ordrestørrelser, stort anlegg og flere steinbrudd. Detaljer i avsnittene under.
- **Ørjan skal prøve betaen på telefon først.** Trenger en annen chat å rette noe i live-spillet nå, må det gjøres fra grenen `live` (`457f199`), ikke fra `main`.

## 2026-12-24 – sju språk sjekket på skjerm (gren `final`, ikke pushet)
- Spansk, portugisisk, fransk, tysk, italiensk, polsk og russisk, alle «(Beta)». Hvert språk er vist på 181 skjermbilder i to telefonstørrelser. Tekster som ble kuttet, er kortet ned. Datoen begynner alltid med stor bokstav.
- Språktestene viser nå også «Order finished», siste ordre og ingen ordrer.
- Siden er 1,8 MB (ca. 690 kB pakket). Ingen av språkene er lest av en som har det som morsmål.

## 2026-12-24 – klart for flere språk (gren `next`, ikke pushet)
- **Tysk** dekker nå også ordrelista, «So gehen Aufträge», åpningsordrene, stort anlegg, steinbrudd og bestyrere. 1295 tekster. Valget i Settings heter «🌐 Language», og alle språk utenom engelsk står med «(Beta)».
- **Ett språk = én fil**, `src/lang/<kode>.js`. Oppskrift: `docs/LANGUAGES.md`. `node test/i18n_new.js pl` lager fila, `--check` kontrollerer den, `--update` legger til nye tekster. `i18n_test`, `i18n_scan` og `i18n_shots` tar språkkoden.
- **Størrelse:** engelsk tekst lagres én gang og hvert språk bare som verdier. Siden er 1,24 MB (515 kB pakket). Med 7 språk ca. 1,7 MB (ca. 660 kB pakket, anslag).
- **Bokstaver:** polske fra de samme skriftene, russiske fra Roboto Condensed og Russo One (OFL), til sammen 42 kB. Engelsk er tegnet piksel for piksel som før på åtte skjermer.
- Flertall for polsk, russisk og fransk, kasus (`{0:gen}`), enheter med egne bokstaver og mellomrom i tusentall er på plass i `src/i18n.js`.
- **Feil i live-spillet, rettet her:** Workshop viste «$NaN» på tre knapper med PE-1500×2000. Prisen som ble trukket, var riktig.
- Oppdateringssjekken i kitet henter hele siden hver gang (ved start og hvert 10. minutt). Den har ingen størrelsesgrense, men flere språk gir mer datatrafikk.
## 2026-12-24 – ordrer fra dag 1, og tydelig beskjed når de er ferdige (gren `next-orders`, ikke pushet)
- **Første ordre:** omvisningen i det første skiftet starter med «Your first order: 150 t for Riverside Council». Er omvisningen sett før, og på dag 2, kommer den som en melding.
- **Fremdrift:** stripa under HUD-en viser ordren som fylles (62 / 150 t), under målet når det er et mål, ellers alene.
- **«Order finished»:** en egen melding med lyd og beløpet som betales, i det øyeblikket ordren er full. Én gang per ordre, flere samtidig blir én melding. Vanlige meldinger venter bak den, og den teller ikke ned i pausen.
- **Ingen flere ordrer:** meldingen sier hvor mye markedet tar, og at mer knusing taper penger når det er sant. Regnet med `endDay` på en kopi av firmaet (`Career.dryDay`, `spotNow`). Knapper: End shift og Keep crushing.
- **Kontoret:** uten en ordre som kan bli ferdig, står det ved Start-knappen hva et vanlig skift trolig gir (`Career.forecast`), med knapp til forespørslene. Man kan starte likevel.
- Er boka tom, finnes det alltid en forespørsel som kan leveres (`ensureOffer`), bare i den lange økonomien.
- **Rapporten:** ferdige ordrer øverst, og «Get new orders» som hovedknapp når boka er tom.
- Ny test `order_news_test.js`. De nye tekstene mangler oversettelse. Ikke testet på telefon.
## 2026-12-24 – New-grafikken: hele anlegget på en ordentlig plass (gren `next-look`, ikke pushet)
- `look-day` er flettet med tysk, ordrene og det store anlegget. Alt nytt utstyr er med i New: kjegler, stort sikteverk, vaskeanlegg, trafo med linje, jernbane, og egen horisont for Northern Ridge, Harbour Cliffs og Black Fell.
- **«Show all» i New:** plassen har tre nivåer med skråning og steinkant, rampe, vei og hjulspor. Alt står på bakken med skygge og lyskant, litt større jo nærmere det er. Der ingenting er kjøpt, står container, dekk, slitedeler og båser med sand og stein. Skilt og kjegler ved rampa. Bilen står foran kontoret, så utsnittet er strammere og anlegget større.
- Fjellene er tegnet på nytt som stein og snø. Tåke: mer kontrast på anlegget.
- **Standard:** har enheten et firma og intet valg (`rc_look`), er det Classic. Uten noen lagring starter den på New. Grafikkvalget står som nummer to i Settings, og kontoret nevner det én gang (`rc_look_tip`).
- Classic er fortsatt lik `457f199` piksel for piksel (`look_test`). Tyske tekster er lagt til.
- New maler bakgrunnen på nytt 20 ganger i løpet av skiftet i stedet for 40, fordi hver gang koster mer. Fjellveggen males på nytt når været skifter. Ikke testet på telefon.

## 2026-12-24 – mer å bygge for de som har kommet langt (gren `more-gear`, ikke flettet, ikke pushet)
- **Stort anlegg** (Equipment → Big plant, fra PE-1200, bare den lange økonomien): kjegleknuser 250 kW og 600 kW, stort sikteverk med lange transportbånd, vaskeanlegg for sand, trafostasjon og jernbanespor med silo. Kapasitet, produktfordeling, flisighet, strøm og slitedeler følger med. Alt er tegnet i de bufrede bildene.
- **Flere steinbrudd** (ny fane «Quarries», vises fra PE-900): kjøp Northern Ridge, Harbour Cliffs og Black Fell, hvert med egen stein, egne priser og egen utsikt. Du jobber i ett, bestyrere driver resten og betaler 15, 22 eller 30 % av det du selv tjente der de siste 20 skiftene. Bytt når som helst mellom skift. Ordrene venter, og fristene flyttes med dagene du er borte.
- «Move here» etter det store prosjektet er som før.
- **Lagring:** fortsatt versjon 5. Bruddet du driver ligger i de vanlige feltene, resten i `estate`. En eldre versjon leser lagringen som et vanlig firma og lar `estate` være. `healEstate` rydder opp hvis den eldre versjonen har flyttet firmaet. En ødelagt `estate` gir reservekopien, som før.
- Tidlig spill er uendret: 25 skift med PE-400 og PE-600 og 40 med PE-900 gir de samme rapportene som `457f199`.
- Priser i `UPGRADES`, `QUARRIES` (`buy`) og `MANAGERS`, ganget med 6 som alt annet i den lange økonomien. `test/late_game.js` viser dagen for hvert kjøp (`RICH=1` starter på dag 118 med 51,6 millioner).
- Firma på den gamle økonomien får ikke dette før de oppgraderer. Fra PE-1200 har de et kort under Equipment som viser vei.
- Nye tester: `estate_test`, `estate_ui`, `late_game`. `visible_kit_test` er utvidet. Ikke testet på telefon.
## 2026-12-24 – tysk (gren `german`, ikke pushet)
- Spillet finnes på tysk, etter en tilbakemelding fra Tyskland. Settings → «Language / Sprache: English | Deutsch». Tysk er standard når telefonen står på tysk, ellers engelsk. Valget ligger på enheten (`rc_lang`) og ikke i sikkerhetskopien. Det kan byttes midt i et skift.
- `src/i18n.js`: oversetter teksten idet den kommer inn i bildet. Koden og lagringen er fortsatt på engelsk, og med engelsk valgt er laget slått av. `src/lang_de.js`: 1109 tyske tekster. Et nytt språk er én ny ordliste (og en linje i `build.js`).
- Tall skrives på tysk vis når tysk er valgt: 4.000 t, 50,7 t, $14,14/t. Versjoner, klokkeslett, 0/32, modellnavn og firmanavnet røres ikke. Engelsk er som før.
- Firmanavnet som spilleren har skrevet, oversettes aldri. Kjenner den ikke en hel setning, blir den stående på engelsk.
- `test/i18n_scan.js` lister tekster uten oversettelse. Kjør den etter hver tekstendring. `test/i18n_test.js`: standardspråk, bytte, alle skjermer. De engelske tekstene er like som før på 88 av 88 skjermer.
- Funnet, ikke rettet: en ordre på armourstone viser «null mm» som anbefalt CSS når du har gripekloa, og knappen «Set CSS to null mm» setter CSS til null.
- `qa_ads` leser nå fillista fra `build.js`.
- Sett på bilder i 360×640 og 390×844. Ikke testet på telefon, og ikke lest av en tysktalende.
## 2026-12-24 – ordrer som forklarer seg selv, og de to første dagene (gren `contracts-start`, ikke pushet)
- **«What you need»** på hver ordre: utstyr, gap (CSS), tonn og antall skift, frist, flisighet. Grønt eller rødt, knapp som retter feilen (setter gapet, eller åpner riktig vare i Equipment), og ett neste steg. Forespørsler viser om du klarer dem.
- Regelen for hva en ordre tar imot, ligger nå ett sted (`takes`, `fillOrders`, `isFull`, `lineOutput` i career.js). `endDay` og sjekklista (`Career.checklist`) bruker den samme. Gammel og ny `endDay` er sammenlignet over 10 000 tilfeldige dager fra dag 3: like.
- I skiftet: stripa under HUD-en sier fra når det du lager ikke passer ordren, eller når en ordre har frist i dag. Ikke mens de fem første målene vises.
- Håndboka: «Contracts: how to». Workshop viser nå samme produkt som sjekklista (før en egen tommelfingerregel, 1,45 × CSS, som sa 0/120 der knuseren laget 0/90).
- **Dag 1 og 2:** markedet kjøper bare ca. 175 t av 0/90 om dagen, mens alt som knuses koster. Dag 1 kunne derfor nesten ikke gå i pluss. Nå ligger det en åpningsordre i boka dag 1 og dag 2 (150 t til 165). Den teller ikke i ordreboka, statistikken, ryktet eller målene. Ikke noe stål i lassene og ingen støvbot de to dagene. Ingenting er endret fra dag 3 og utover, bortsett fra at saldoen er litt høyere fra starten.
- **Når ingenting kommer ut:** en blokk over åpningen stoppet alt uten melding (motoren går i grønt). Nå kommer én setning, og verktøyet lyser. Også ved tom kjeft og når knuseren står (til og med dag 5). Tips i rapporten når markedet var for lite.
- **Feil i live-spillet, rettet her:** en ordre på armourstone, med sorteringsklo, viste «null mm» og kunne lagre CSS som null. Knappen er borte, ordren sier hva kloen skal stilles til, og en lagring med ugyldig CSS får midten av knuserens område når den lastes (`css_heal_test.js`).
- **Forespørsler i riktig størrelse** (`genOffers`): tonnene følger det anlegget lager av akkurat det produktet, ikke hele dagen. 87–94 % kan leveres i tide (før 12–64 % med sikteverk eller sekundærknuser), ca. 1 av 7 er for stor med vilje. Produkter anlegget nesten ikke lager, blir ikke bedt om. Prisen over spot er litt lavere, så inntekten per dag holder seg for en som følger sjekklista (`order_size_test.js`). Forespørsler og ordrer som alt ligger i en lagring, er uendret. Uten sikteverk er PE-400 helt lik.
- **Ørjan må velge:** firmaer på den opprinnelige økonomien (econ 1) får fortsatt de gamle, store forespørslene, fordi de ble lovet at ingenting endres. Én linje (`bySize`) slår det på for dem også.
- Nye tester: `checklist_test.js`, `first_days_test.js`, `order_size_test.js`, `order_ui_test.js`. Ikke testet på telefon.
## 2026-12-24 – valg av grafikk: Classic / New «dagslys og dybde» (gren `look-day`, ikke pushet)
- Settings → «Graphics: Classic / New». Lagres på enheten (`rc_look`), ikke i lagringen av firmaet. Kan byttes når som helst, også midt i et skift. Classic er standard for alle.
- Alt nytt ligger i `src/look.js`. `render.js` har bare korte kroker (`Look.on`). Posisjoner, kollisjon, kamera og trykkpunkter er ikke endret.
- New: bakken er et plan som går bort fra deg (grusen blir mindre og lysere bakover, hjulspor og vei foran), knuseren står på betongsåle med grop, kant og skygger, og sola kommer alltid fra øvre venstre. Fjellveggen er lengst unna, lysere og kjøligere, så trær og himmel er med også i nærbildet. Steinene står mot mørkt kammer og lys himmel.
- Classic er sammenlignet piksel for piksel med `457f199` i 9 bilder, også etter at New har vært på: 0 forskjeller.
- Prosessortid per bilde i nærbildet: PE-600×900 −13 %, PE-1200×1500 +6 % mot Classic. Bakgrunnsbildene til New tar ca. 1,5–2 ganger så lang tid å male første gang (males mens kontoret vises).
- Nye tester: `look_test.js`, `look_ui_test.js`, og `look_cost.js`/`look_shot.js` for måling og bilder. `visible_kit_test.js` går nå gjennom begge utseendene. Ikke testet på telefon.

## 2026-12-23 – batteribruk (klager fra iPhone) – `07e8b28` (gren `battery`, ikke pushet)
- Pause: bildet ble tegnet 60 ganger i sekundet selv om det sto stille. Nå tegnes det bare når utsnittet endres. Hovedtråden gikk fra 100 % til 3–4 % (målt i nettleser her).
- Tittelskjermen: 30 bilder i sekundet (ca. 95 % → 50 %). Skift: høyst ca. 60 på 120 Hz-skjermer.
- Steiner, korn og hauger utenfor bildet tegnes ikke. PE-900: ca. 13 → 6 ms per bilde. Bildet er sammenlignet med og uten: likt i nærbildet.
- Ny «Battery saver» i Settings (lagres på enheten, `rc_saver`, av som standard): 30 bilder i sekundet og litt lavere oppløsning.
- Ny test `test/battery_test.js`. 19 tester grønne på denne versjonen. Strømforbruk på ekte iPhone er ikke målt.

## 2026-12-22 – største knuser løste ut for ofte – `2cee77e` (gren `strong-motor`, ikke pushet)
- Gjenskapt fra video: PE-1500×2000 med sprengningsplanen «Big holes» løste ut 3 ganger på 4 s. Etter: 0 på 90 s (samme frø).
- Motor: PE-1500×2000 250 → 400 kW, PE-1200×1500 160 → 200 kW (tekstene følger med).
- Overlastvernet varmes ikke opp mens svinghjulet spinnes opp etter start (`M.runup`). En blokkert aksel og varig overlast løser fortsatt ut.
- Slitte kilereimer (under 35 %) slurer tidligere, sløve tenner (over 70 % slitt) krever opptil 25 % mer kraft. Reimslitasje fra sluring er høyst 20 prosentpoeng per skift.
- Varsel om slitte deler (`Career.wornParts`): ved skiftstart, i meldingen når vernet løser ut, i formannens tips og «Workshop (!)» på fanen.
- Ny test `test/motor_test.js`. 31 tester grønne, også qa_perf, qa_layout og qa_save_ui. Ikke testet på telefon.

## 2026-12-22 – synlige kjøp lagt ut på live (felles chat), uten What's new
- `e59e2ba` er ute etter Ørjans ja. Grønne på nytt: visible_kit_test, err, e2e2, qa_ads og qa_save.

## 2026-12-22 – kjøp som ikke syntes, tegnes nå – `e59e2ba` (bare `main`/beta, ikke `live`)
- På knuseren: skap for frekvensomformeren over motoren, smørepumpe med rør til lageret (`drawPlinthKit`).
- Foran anlegget i «Show all»: salgskontor, mannskapsbrakke med klokke (tidlig start), hjullaster, bil nummer to, gravemaskin med gripeklo og blokkstein som følger lageret (`drawYardKit`).
- På pallene i bruddveggen: borerigg (sprengningsplan) og ekstra knuselinjer (`drawBenches`).
- Alt ligger i de bufrede bildene, ikke i tegningen per bilde. Den ubrukte `drawExcavator` er gjort om til `drawGrapple`.
- Rettet: «Show all» stoppet zoomen for tidlig på PE-400×600, så anlegget ble kuttet til venstre.
- Ny test `test/visible_kit_test.js`: hvert kjøp må endre bildet. Hele nettlesersettet, qa_perf, sim_test, grand_test, truck_test og belt_test er grønne. Ikke testet på telefon.

## 2026-12-22 – steiner bak kjeften – `f6fb2a8`, flettet med `e05a684` (kit 1.4.13)
- Vekten av en full trakt kunne presse steiner gjennom beskyttelsesplata, og biter kunne havne inne i kjeften. `keepInFront()` i sim.js holder dem foran. Over kanten, og over stumpen av en ødelagt plate, går de fortsatt.
- Samme simulering før og etter (100 s, PE-400×600): 38 → 1 stein bak kjeften, samme regnetid.
- Ny test `test/keep_front_test.js`. qa_chain_ui prøver en ny stein når den tilfeldige kiler seg fast.
- Grønne: keep_front_test, sim_test, qa_sim, qa_sim_ui, qa_chain, qa_chain_ui, crack_test, crack_keep_test, chain_test, feeder_wake_test, restart_test, deck_test, belt_test, truck_test, grand_test, econ6_test, econ6_ui, balance_test, err, e2e2, e2e_tut, qa_lifecycle, qa_perf, qa_ads, qa_save, menus_back_test, qa_input, qa_career_ui, features_ui, qa_text, qa_layout. Ikke testet på telefon.

## 2026-12-21 – gjennomgang: grafikk, sikkerhet, feil (gren `review-1221`) – `633157e`
- **Fyller høye telefoner:** brettet var låst til 9:16, så en 390×844-skjerm hadde ca. 150 px svart. Nå følger høyden skjermen (opptil 2,3 : 1). `H` settes i `resize` i game.js og render.js; maskinlagene er fortsatt 1280 (`WH`). HUD, målere, utsnitt og målestokk flytter seg med hakk og hjemlinje (`insets`, `#safeP`).
- På Android i appen settes minst 34 px luft øverst, i tilfelle webvisningen ikke melder kamerahullet. **Ikke testet på en ekte telefon.**
- **Show all:** målerne står i en rad nederst (`.far`) i stedet for oppå knuseren, og anlegget ligger lavere.
- **Produktlinja:** med sikteverk vises produktets andel av dagen. Før sto kjeftknuserens D95 ved siden av et siktet produkt, og teksten ble kuttet.
- Mørke morgener uten lysmaster: lysere rundt munningen og kammeret. Meldinger dekker ikke målestokken lenger.
- Mørkleggingen på tittel og pause går helt ut til skjermkanten.
- **Sikkerhet:** firmanavnet escapes i all HTML (nå også `'`). Ingen `eval` eller lignende i `src/`. Lagringen kan endres av spilleren selv (enspiller, lav risiko).
- Tester: qa_layout, qa_chain_ui, e2e_swing2 og qa_career_ui er tilpasset ny høyde. Hele settet er kjørt på koden; qa_ads, qa_sim_ui, e2e_pan, e2e_pinch, e2e_zoom og e2e_swing2 før siste justering av hakk og målestokk.
- qa_chain_ui feiler av og til (2 av 8 nå, 3 av 8 på `0752acf`): den tilfeldige steinen kiler seg fast, og spillet slipper kjettingen med melding. Testen tåler ikke det. qa_text feilet én gang under full last, grønn alene.
## 2026-12-21 – lydfeil ryddet, kit 1.4.13, app 1.0.7 (felles chat)
- `src/audio.js`: `ac.resume()`/`suspend()` går via `resumeAc()`/`suspendAc()`, som tar imot iPhones nei («Failed to start the audio device») når spilleren kommer tilbake uten å trykke. Neste trykk starter lyden, som før. Feilen havnet i statistikken 133 ganger på 7 dager (38 spillere).
- studio-kit 1.4.13: `Studio.haptic('light'|'medium'|'heavy'|'success'|'warning'|'error')` (virker fra app 1.0.7), og innsendingsskriptet legger kjøpet i samme innsending som versjonen.
- `crusher_pay2x` var aldri godkjent hos Apple (READY_TO_SUBMIT). Sendes med 1.0.7.
- Grønne: err, e2e2, qa_lifecycle, qa_ads, qa_save, menus_back_test, crack_keep_test. Ikke testet på iPhone.

## 2026-12-20 – `title-sound` flettet og lagt ut (felles chat), uten What's new
- Flettet `title-sound` inn i `main` og bygget `index.html` på nytt (kit komprimert; grenens index.html var bygget uten).
- Grønne: menus_back_test, err, e2e2, e2e_tut, qa_input, qa_lifecycle, qa_career_ui, econ6_ui, office_scroll_test, qa_text, qa_ads, qa_save og crack_keep_test.

## 2026-12-20 – lydknapp, tilbakeknapper og tastatur (gren `title-sound`, fra main `b44ff45`, ikke flettet) – `1353da1`
- **Lydknappen på tittelen** kunne bare slå lyden på. Uten firma leste den «på» fra en standardverdi som aldri ble endret. Nå husker spillet valget i `rc_sound` til et firma finnes, og et nytt firma tar valget med seg. Felles `soundOn`/`setSound` brukes på tittelen, i Settings og i pausemenyen. Knappen har fast bredde (`.btn.snd`) og ikon (🔊/🔇), så den ikke flytter seg.
- **Back alltid synlig:** Settings og Handbook (fra tittelen og pausen) har Back fast nederst (`.foot`). «‹ Orders» i en ordre står fast under saldo og faner. Konkursskjermen åpnet fra tittelen har fått en Back-knapp. What's new-kortet har knappene fast nederst.
- **Android tilbake** (`Studio.hooks.back` → `androidBack`, fra før) er testet i nettleseren på alle disse skjermene: ett nivå tilbake hver gang. Ørjan opplevde at sveip fra siden lukket appen. Det er **ikke testet på telefon**. Lukker appen seg fortsatt, ligger feilen i den native delen (Capacitor `backButton` i butikkversjon 1.0.6), og det er den felles chattens område.
- **Menyen hoppet når man skrev** (video): tastaturet gjorde webvisningen lavere, så hele brettet ble skalert ned. Nå beholder brettet størrelsen mens et tekstfelt har fokus og bare høyden krymper, og skaleres på nytt når feltet forlates.
- Oppfølging (`1909612`, ny video): størrelsen holdt seg, men brettet hoppet fortsatt oppover. Det er sentrert på siden, så midten flyttet seg da siden ble lavere. Nå holdes det på den gamle midten mens tastaturet er oppe. Testen sjekker at navnefeltet står på samme sted (234 px før og etter).
- Ny test `test/menus_back_test.js` (28 sjekker).
- Grønne: menus_back_test, err, e2e2, e2e_tut, qa_input, qa_lifecycle, qa_career_ui, econ6_ui, office_scroll_test, qa_text, qa_save_ui, features_ui og qa_layout.

## 2026-12-18 – `crack-keep` flettet og lagt ut (felles chat), uten What's new
- Flettet `crack-keep` inn i `main` og bygget `index.html` på nytt med kit 1.4.12.
- Grønne: crack_keep_test, crack_test, qa_sim, err, e2e2, e2e_tut, qa_chain, balance_test, feeder_wake_test, qa_ads, qa_save og econ6_test.

## 2026-12-18 – den store sprekken forsvant ved sleggeslag (gren `crack-keep`, fra main `1b17837`, ikke flettet) – `67d220c`
- Ørjan meldte: en stor stein satt fast i munningen med en sprekk over hele steinen. Ved første sleggeslag forsvant sprekken, og en ny, kort sprekk begynte.
- **Årsak 1:** En stein har maks 6 sprekker. Når en ny ble lagt til, fjernet `addCrack` den eldste knusesprekken, og det var nettopp den store. **Fiks:** den svakeste sprekken går ut (`crackSize`: hvor langt den har løpt). Den som nettopp ble laget går aldri ut.
- **Årsak 2:** Slegga regnet bare med sprekker den selv hadde laget. Et slag på knusersprekken laget derfor en ny. **Fiks:** `_strike` ser også de tosidige sprekkene fra knuseren, så langt de er tegnet. Et slag på en slik sprekk kiler den videre gjennom steinen begge veier (`driveBoth`). Det som alt var sprukket teller, og slaget får 4× effekt fordi det treffer en åpen sprekk. Når sprekken er gjennom, deler steinen seg langs den.
- **Årsak 3:** Når steinen ble delt et annet sted, mistet bitene den store sprekken. **Fiks:** biter som en stor knusersprekk går gjennom, beholder den.
- Ny test `test/crack_keep_test.js` (granitt, gabbro, gneis, marmor). Den store sprekken står gjennom hårriss og 6 slag ved siden av. Slag på sprekken deler steinen etter 2–5 slag, gabbro 1,2 m etter 11. Med den gamle koden forsvant sprekken i alle fire bergartene.
- Grønne: crack_keep_test, crack_test, qa_sim, qa_sim_ui, qa_chain, qa_chain_ui, err, e2e2, balance_test 1 og 3, feeder_wake_test og qa_perf.
- Ikke testet i et ekte skift med en fastkjørt stein, bare med steiner laget direkte i testen.

## 2026-12-17 – `amp-box` flettet og lagt ut (felles chat)
- Flettet `amp-box` inn i `main` og bygget `index.html` på nytt med kit 1.4.12. Endringene: motorboksen holder størrelsen, kontoret har fast topp, og knappene på rapporten står fast nederst.
- Grønne: gauge_height_test, office_scroll_test, err, e2e2, e2e_tut, qa_career_ui, econ6_ui, features_ui, qa_input, qa_ads, qa_save, econ6_test, qa_text og qa_layout.
- qa_save_ui ble stoppet av tidsgrensen i denne økta og er ikke kjørt ferdig. Den var grønn 15.12, og lagring er ikke endret.

## 2026-12-17 – motorboksen, kontoret og rapporten (gren `amp-box`, fra main `5d1a9f4`, ikke flettet) – `35f46c5`
- **Motorboksen endret størrelse** (video fra Ørjan). Teksten «HIGH · 271 RPM» brøt over to linjer, så boksen og panelene under hoppet. Nå står `#gRpm` alltid på én linje (nowrap), og teksten er kortere: «▲ High · 271» og «▲ Overload». Ny test `test/gauge_height_test.js` (4 skjermstørrelser × 3 knusere). Med den gamle teksten ble boksen 10 px høyere; nå er høyden lik i alle tilfeller.
- **Kontoret:** saldo, lån, rykte og fanene står fast øverst når man ruller (`.sticktop`). Dato og firmanavn ruller bort.
- **Rapporten etter skiftet:** «To the office» og videoknappen ligger fast nederst (`.foot`), som «Start shift» i kontoret. Man trenger ikke rulle for å finne dem.
- Grønne: gauge_height_test, office_scroll_test, err, e2e2, e2e_tut, qa_career_ui, econ6_ui, features_ui, qa_save_ui, qa_input, qa_text og qa_layout.

## 2026-12-15 (5) – `office-scroll` flettet og lagt ut (felles chat)
- Flettet `office-scroll` inn i `main` og bygget `index.html` på nytt. Grenens `index.html` manglet kit-koden, så den ble bygget på nytt med kit 1.4.12.
- Grønne: office_scroll_test, err, e2e2, e2e_tut, qa_career_ui, features_ui, econ6_ui, qa_input, qa_ads, qa_save, econ6_test og qa_text.
  - qa_text fikk tidsavbrudd ved et klikk første gang, men var grønn ved ny kjøring.

## 2026-12-15 (4) – kontoret hopper ikke til toppen (gren `office-scroll`, fra main `0b77ecd`, ikke flettet) – `9a4b7cd`
- Ørjan meldte at vinduet spratt opp igjen når han kjøpte nye kilereimer. Årsaken var at `renderOffice()` bygger hele kontoret på nytt, og da hopper rullingen til toppen.
- Det gjaldt alle knapper i kontoret: Workshop (reimer, smøring, plater, sprengningsplan), Equipment (kjøp, lakk), Bank (lån), Orders (akseptere, avslå, bud) og Settings-brytere.
- Fiks: `renderOffice()` husker rulleposisjonen når fanen er den samme. En ny fane starter fortsatt øverst. Settings-siden fra tittel og pause husker også posisjonen når man slår noe av og på.
- Ny test `test/office_scroll_test.js` (7 tilfeller). Med den gamle koden hoppet 6 av 7 tilbake til 0; med fiksen står alle stille.
- Grønne: office_scroll_test, err, e2e2, e2e_tut, qa_career_ui, features_ui, econ6_ui og qa_input.

## 2026-12-15 (4) – `econ6-upgrade` flettet og lagt ut (felles chat) – `gv` 2026-12-15a
- Flettet `econ6-upgrade` (nye maskiner + valgfri oppgradering for gamle firma, inkl. `breaker-sound` og `feeder-wake`) inn i `main`, `index.html` bygget på nytt med kit 1.4.12.
- Grønne: econ6_test, econ6_ui, feeder_wake_test, features_test, features_ui, qa_econ, qa_career, qa_career_ui, qa_save, qa_save_ui, qa_sim, qa_sim_ui, qa_chain, qa_chain_ui, qa_ads, qa_text, qa_layout, qa_lifecycle, qa_input, grand_test, cancel_test, crack_test, balance_test, err, e2e2, e2e_tut, e2e_snd, e2e_snd2.
  - qa_save_ui og qa_layout trenger over 5 min; e2e_snd skriver til en fast scratch-sti fra en annen chat (mappa må finnes).

## 2026-12-15 – nye maskiner + valgfri oppgradering til den lengre økonomien (gren `econ6-upgrade`, ikke flettet, ikke på live) – `gv` 2026-12-15a – `84c59b6`
Ørjans valg: pakke A (største kjeve + blokkstein + 60 t), arv = Veteran-merke + eksklusiv lakk, Grand Project II ved 2 000 000 t totalt. Kjegle, HSI, VSI, 3-dekks sikt og mobilknuser fantes fra før.
**Nye maskiner (bare econ 6)**
- **PE-1500×2000** (tier 4): 250 kW, blokker opp til 1,3 m, hydraulisk innstilling som standard. Tilbys etter PE-1200 bare med econ 6 (`Career.nextTier`); størrelsesfiguren viser fem knusere.
- **Rigid hauler 60 t** (`loader4`, `up.loader = 3`): større lass, og med Big holes blokker opp til ca. 1,8 m.
- **Sorting grapple** (`grapple`): sorterer blokker ut av lasset ved pallen som **Armourstone 1–6 t** (EN 13383, nytt produkt `armour`). Under Workshop velger man: bare blokker som ikke passer kjeven, hver blokk på 1 t eller mer, eller av. Blokker satt til side med kjettingen går også til blokksteinstabelen. Blokkstein telles som levert og er med i sprengningskostnaden.
- **Ordrer på blokkstein** fra havn, molo og elveforbygning. Uten gripen kommer de som «needs …» med lengre frist. De bruker en egen tilfeldighetsstrøm, så vanlige ordrer er uendret.
- **Nye mål** (bare econ 6): Buy the PE-1500×2000, Deliver 500 t of armourstone, Grand Project II. Gamle firma har fortsatt de samme 23 målene (`Career.goalsOf`).
- Håndboka forklarer blokkstein, 60 t/PE-1500 og Grand Project II (bare for econ 6).
**Oppgradering for gamle firma** (`Career.upgradeEcon`, valgfri, bare én vei)
- **What's new**-kortet vises én gang i kontoret for gamle firma som har spilt minst ett skift. Det vises ikke i skift, på rapporten, i finalen eller for nye firma. Knappene er «Upgrade my company» (to trykk: «Yes, upgrade for good») og «Keep it as it is». Kortet sier at tilbudet ligger under Settings, at et nytt firma alltid får ny økonomi, og at man bør kjøpe det man nesten har råd til før man oppgraderer. Settings → Economy har «See the upgrade».
- **Alt beholdes:** maskiner, utstyr, penger, lån, kontrakter, rykte, steinbrudd og levert tonnasje. Bare nye kjøp får 6× pris. Det man eide før overgangen beholder sin gamle verdi i lånegrense, innbytte og redningssalg (`paidK`), så oppgraderingen gir ingen gratis gevinst.
- **Det store prosjektet** krever 2 000 000 t (1 200 000 ved andre steinbrudd), og alt som er levert teller. Et tilbud som ikke er tatt imot og ligger under ny grense trekkes tilbake. Et prosjekt som er i gang beholdes.
- **Allerede fullført:** fullføringen og stjernene lagres (`finalStars`/`finalDays`, regnet med de gamle grensene). Grand Project II kommer ved 2 000 000 t totalt, med fase II-tekster per steinbrudd og 900 000 i fullføringsbonus. Econ 6-firma får fase II 1 000 000 t etter sitt første prosjekt.
- **Veteran:** merke i kontoret og Settings, og lakken «Founder's bronze» gratis (bare for veteraner). Kun kosmetikk.
- **Sluttskjermen etter det store prosjektet:** gamle firma får et oppgraderingskort med det som faktisk er nytt. Econ 6-firma ser Grand Project II med mål i tonn og det som venter under Equipment.
- **Gamle firma som velger «Keep it as it is»**: ingen endring. `test/econ6_test.js` kjører 45 skift med ordrer, kjøp, ny knuser og stort prosjekt på denne koden og på `a34f647`, og får identisk lagring, rapport og måltekster.
**Tester**
- Nye: `test/econ6_test.js` (node) og `test/econ6_ui.js` (nettleser).
- Oppdatert:
  - `qa_layout`: PE-1500 i rammetesten. Ny filtrering med `QA_VP`/`QA_TIER`.
  - `qa_text`: plassholder for målnummer = antall mål for et nytt firma.
  - `qa_save_ui`: gamle lagringer svarer på What's new.
  - Fiksturer med `econ: 1` i `features_ui`, `qa_career_ui` og `qa_save_ui`: `whatsNew6: 'kept'`.
- Grønne: econ6_test, econ6_ui, features_test, features_ui, qa_econ, qa_career, qa_career_ui, qa_save, qa_save_ui, qa_ads, qa_text, qa_layout, qa_lifecycle, qa_input, qa_sim, qa_sim_ui, qa_chain, qa_chain_ui, qa_perf, err, e2e2, e2e_tut, e2e_leave, e2e_pile, e2e_dark, e2e_tier (3 og 4), grand_test, cancel_test, crack_test, slider_test og balance_test.
  - qa_perf feilet én gang i fullkjøringen («first frame»), men var grønn ved ny kjøring.
- **Ikke testet:** en ekte gjennomspilling fra oppgradering til Grand Project II. Balansen i PE-1500, 60 t og blokkstein er bare regnet på, ikke spilt. Blokksteinstabelen tegnes ikke som egen haug på plassen.
## 2026-12-15 (2) – lyden på hydraulikkhammeren (gren `breaker-sound`, fra main, ikke flettet, ikke på live) – **godkjent av Ørjan 15.12 («Ok bruk den»): klar til fletting** – `1db09d4`
- Ørjan syntes hammeren låt alt for skarp. Den gamle lyden var en ringende stålplate (modal syntese rundt 820 Hz med skarpt klikk).
- Ny lyd i `src/audio.js` → `chisel()`: et tungt, dumpt slag fra stempelet (ca. 120 Hz og fallende), kort steinklang og mørk knusestøy (ca. 0,8 kHz) når meiselen går inn, pluss litt grus som sprekker av. Angrepet er mykt (3 ms), og lyden spilles gjennom et lavpassfilter på 2,6 kHz.
- Et slag i lufta («blank firing») gir et hult klonk (`breakerBlank`) i stedet for steinlyden.
- Tyngdepunktet i lydspekteret er målt offline til 966 Hz (før: 1822 Hz).
- Tester: err, e2e2, qa_lifecycle, qa_input, e2e_snd og e2e_snd2 er grønne. Lyden er ikke lyttet på av Claude, bare målt.
- Justert etter Ørjan («litt mere tak i»), `2477172`: fastere anslag (1,2 ms), kort lyst «tak» fra stål mot stein (ca. 2–3 kHz, 3 ms), litt mer steinklang og lavpass på 3,8 kHz. Tyngdepunktet ble 1370 Hz (gammel lyd 1822, forrige 966). err, e2e_snd, e2e_snd2 og qa_input er grønne.
## 2026-12-15 (3) – FEIL PÅ LIVE: materen «låser seg» (gren `feeder-wake`, fra main, ikke flettet) – `fb42ff0`
- Ørjan filmet at pannen på materen sto full av stein med materen på 5, mens kjeven gikk tom (78 A). Steinene beveget seg først etter at han brukte brekkjernet.
- Årsak (min endring 13.12, på live siden `adea00e`): «a stopped feeder does not keep rocks awake» i `phys.js`. Når materen står på 0 eller knuseren er stoppet, sovner steinene på pannen. Starter materen igjen, er det ingen kontakt som vekker dem, fordi et sovende par ikke er i den aktive listen.
- Fiks i `sim.js`, materblokka: når matehastigheten går fra 0 til mer enn 0, vekkes alle sovende steiner på mater-siden av munningen.
- Ny test `test/feeder_wake_test.js` fyller pannen, slår materen av i 30 s og på i 15 s. På PE-1200 før fiksen beveget 0 av 8 steiner seg; etter fiksen beveget alle 8 seg, og 9,1 t ble knust.
- Grønne: feeder_wake_test, qa_sim, qa_sim_ui, qa_chain, err, e2e2, balance_test og crack_test.
- **Bør ut på live snart.** Flettet også inn i `econ6-upgrade` (testfila).

## 2026-12-14 (5) – lengre økonomi (`qa-android`) flettet og lagt ut (felles chat) – `gv` 2026-12-14d
- `qa-android` er flettet inn i `main`. `index.html` er bygget på nytt med minifisert kit 1.4.12.
- Tester grønne: qa_econ, qa_ads, qa_save, qa_career, features_test, qa_text og qa_chain_ui.

## 2026-12-14 (2) – kjøpet tilbys på et godt øyeblikk (studio-kit 1.4.12, felles chat)
- Ørjan: kjøpet («dobbel for alltid») lå bare i innstillingene. Nå tilbys det rolig i `Studio.goodMoment` via `hooks.offer`: et kort nederst med tittel, tekst, pris og «No thanks».
- Kitets regler:
  - spilleren er hektet: 20 min spilt totalt og 2. økt eller senere
  - ikke de første 2 min av en økt
  - aldri etter tap og aldri mens man spiller
  - høyst én gang per døgn og 5 ganger totalt
  - bare når butikken har en pris
  - vises i stedet for en mellomreklame i det øyeblikket
- Eier man kjøpet allerede, vises ingenting. Hendelsen `offer` logges i statistikken.
- Røyktestet i alle fire spill, og tilbudet ble vist med riktig tekst og pris. Det kommer ikke etter tap og ikke to ganger samme dag.

## 2026-12-14 – studio-kit 1.4.11 (felles chat)
Rettinger fra Crusher-chattens QA-liste:
- **Tilbakeknappen:** `Studio.kitBack()` lukker kitets egne vinduer (feedback, «your stats», gjenopprettingskode og oppdateringsstriper). Statistikkspørsmålet blir stående til spilleren har svart.
- **Skylagring:** `kit.noads` står i `KIT_KEYS`, så en gjenopprettingskode kopierer aldri «ingen reklame» videre.
- **Uten nett ved oppstart:** reklame og butikk starter også fra bryteren som er lagret på telefonen.
- **Belønningsvideo:** lastingen gir opp etter 15 s, med melding, og visningen etter 120 s.
- **Gjenopprett kjøp:** `iap.restore()` gir `{ok, found}` og sier «No purchases to restore» når det ikke er noe å hente.
- **Kjøpssperren** på 10 s gjelder bare etter et ekte kjøp, ikke etter et avbrutt kjøp.
- **Kitets egen toast** ligger øverst, ikke over spillknappene.
- `src/game.js` `androidBack()`: kallet `Studio.kitBack()` kommer først, så kitets egne vinduer lukkes før spillets egen tilbake-logikk.
- Bygget på nytt og røyktestet: kit 1.4.11, ingen feil i konsollen, og feedback-vinduet lukkes med `kitBack`.

## 2026-12-14 – `qa-android` flettet og lagt ut (felles chat) – `gv` 2026-12-14c
- `qa-android` (83 commits: QA runde 1–2, Drop it, målstripe, pickup, ytelse) er flettet inn i `main`. Ombygd `index.html` ble byte-lik den på grenen.
- `test/qa_text.js`: blokken fra Drop it kunne fortsatt falle når neste blokk ble hentet på en treg maskin (liftStart → «covered»), så testen rydder nå også over munningen. Spillkoden er ikke endret.
- Tester grønne: alle `qa_*` (ads, career, career_ui, chain, chain_ui, input, layout, lifecycle, perf, save, save_ui, sim, sim_ui, text), features_test, features_ui, err, e2e2, e2e_tut, grand_test og balance_test.
## 2026-12-14 (4) – lengre økonomi for nye firma (gren `qa-android`, ikke på live) – `gv` 2026-12-14d
- Ørjan: spillet var for kort (vanlig spiller ca. 90 arbeidsdager til finalen, 4–7 timer). **Nye firma** (`econ: 6` i lagringen): knusere, utstyr og flytting av steinbrudd koster 6×, det store prosjektet krever 2 000 000 t (1 200 000 ved senere steinbrudd), stjerner for ≤360/≤520 arbeidsdager. Vanlig spiller (video annenhver dag) ca. 480 dager, ca. 20–30 timer; god spiller med alle videoer og Double Pay minst ca. 240 dager – `99c1ae2`.
- **Gamle lagringer** (uten `econ`) beholder gamle priser, 200 000 t og gamle stjernegrenser for alltid. Videoer og Double Pay virker som før.
- Ny test `test/qa_econ.js` (priser, gamle lagringer, terskel, og en økonomikjøring med karriere-botens kjøpsrekkefølge). Testoppsett som tester funksjoner med faste beløp er satt til `econ: 1`. Alle 35 tester grønne (qa_chain_ui feilet én gang i fullkjøringen, grønn ved ny kjøring).
- Spilletid-anslaget bygger på økonomisimulering med produksjonen den ekte fysikk-boten oppnådde på PE-400 (ca. 680 t/dag) og målt på PE-900/1200 (ca. 3 700/5 800 t/dag); PE-600 er anslått. Ikke testet med en ekte gjennomspilling.

## 2026-12-14 (3) – Ørjans valg: Drop it, målstripe, bil (gren `qa-android`, ikke på live) – `gv` 2026-12-14c
- Kjettingen: **Drop it** erstatter Lower back – kroken åpner seg og blokken faller fra der den henger, også mens kjeven går – `b0d1a55`.
- Målkortet er byttet med en **målstripe** rett under HUD-en (gul GOAL-merkelapp + målet på én linje, tipset i 6 s ved nytt mål og ved trykk); «Show all» ligger i høyre ende av stripa, så ingenting dekker kjevemunningen – `38872a3`, siste commit på grenen.
- **Pickupen** ved haugene er en ekte mørk grå dobbeltkabin (hjulbuer, styrtbøyle, takskinner, varsellys) med firmanavnet på dørene – `bac0b79`.
- Alle 34 tester grønne etter endringene.

## 2026-12-14 (2) – QA runde 2: alt som sto åpent + kjettingen + kontrollene på maskinen (gren `qa-android`, ikke på live) – `gv` 2026-12-14b
Ørjan: «Fiks alt», behold lastestørrelsen, kjettingen skal løfte og holde steinen, kontrollene skal passe på maskinen. Åtte agenter, flettet inn i `qa-android`. Rørte ikke studio-kit/, .github/ eller «version».
**Kjettingen** – `3ec53c4`: steinen forsvinner ikke lenger av seg selv. Heisen løfter den fri av munningen og holder den; spilleren velger **Lower back** (senkes rolig ned der den kom fra) eller **Set aside**/**Scrap it** (samme regnskap som før). Kan ikke senkes i en kjeve som går; start nektes mens en blokk er på vei over munningen; for tung blokk avvises; fastkilt blokk slippes etter 5 s; hengende blokk ved skiftslutt settes til side én gang. Håndbok og tips oppdatert.
**Kontrollene på maskinen** – `e6eabf2`, `b655f8f`: MOTOR/JAW PLATES/FEEDER står i én smal kolonne på knuserens ramme ved standard zoom for alle fire modeller, typeskilt, nødstopp og navneskilt er flyttet så ingenting dekkes; panelene har samme størrelse på skjermen ved all zoom. Turtallsglideren går på tvers i matepanelet. Målkortet blir gjennomsiktig og slipper trykk gjennom mens et verktøy er valgt (dekket kjevemunningen på små telefoner).
**Karriere/kontor** – `a682069` ordreboka viser aldri 5/4 (bud holder en plass, «Withdraw bid»), fristene sier den faktiske regelen; `40e4126` flytting av steinbrudd sier hva som avsluttes; `9af16ed` tilskudd står på rapporten; `d3cd759` nedbetalingsknapper viser faktisk beløp, lån i hele enheter; `2ca84f5` forsprang etter finalen overlever at appen lukkes; `99656f5` fraværstid mens et kort er åpent telles; `fc60418` navnet på det store prosjektet hentes fra steinbruddet.
**Lagring** – `fe43aad` ulesbar lagring tas vare på (`rc_save_v5.bak`), daglig sikkerhetskopi (`.prev`) lastes automatisk ved feil, én advarsel når lagring feiler, ødelagt sjekkpunkt slettes; `56c59bf` lagrer ved Capacitor-pause og sjekker fravær ved resume.
**Android/reklame/kjøp** – `70747c0` «Press back again to leave» på rotskjermene, nettleser-tilbake = samme logikk, tastatur virker ikke bak menyer, toasts blokkerer aldri trykk; `44c658f` inntekter i egen seksjon på rapporten, én melding når video mangler, video-tidsavbrudd 60 s, «No purchases to restore», butikken vises når kitet blir klart, «Opening store…».
**Layout** – `c2c9b86` safe area virker, `8df3fb4` tekst ≥10–11 px og knapper ≥40 px på 360 px, `e1f0d28` hele firmanavnet på knuseren, `2bc441b` full dato/vær i pausen, `7b5687c` matepanelet holdes unna kjeven.
**Tekst** – `20b24d2` felles tall-/flertallsformat (`fmt.n`, `fmt.pl`), «1 piece», steinbruddskortene, redningsskjermen; `a989fa8` Goal 1/23; `87533ff` stjerneregelen; `223d89d` `__rcSkip(h)` (bare utviklermodus) for tester.
**Ytelse** (lastestørrelse, tonn og fysikk uendret) – `3b032ed` ingen frys når lastebilen kommer; `da6a910` himmel/fjellvegg/hauger tegnes mens kontoret vises (første skiftbilde 0,6–2,2 s → <0,1 s ved 4–6× CPU-struping); `485ec05` adaptiv oppløsning ned til 0,75, nettbrett starter på ~2 Mpx; `d1619bb` enklere småstein på trege telefoner; `b5f17c9` partikkeltak uten massetap; `f1be38e` stein under matepanna telles ikke som produkt.
**Nye tester**: `qa_chain`, `qa_chain_ui`; utvidet `qa_layout`, `qa_text`, `qa_career(_ui)`, `qa_save(_ui)`, `qa_ads`, `qa_lifecycle`, `qa_perf`, `qa_sim`, `slider_test`.
**Til den felles chatten (studio-kit, ikke rørt)**: Tilbake lukker ikke kitets egne dialoger; `kit.noads` mangler i `KIT_KEYS`; reklame/butikk starter aldri uten nett selv med lagrede brytere; `ads.impl.rewarded` har ingen tidsgrense; `iap.restore()` skiller ikke «ingenting» fra «feil»; `IAP.buy` har en stille 10 s sperre etter avbrudd; oppdateringsbanneret nevner App Store/Google Play på Android; kitets toast ligger over spillknappene.

## 2026-12-14 – QA før Google Play-lanseringen (gren `qa-android`, ikke flettet, ikke på live) – `gv` 2026-12-14a
Bare feilrettinger, ingen nye funksjoner. Åtte parallelle gjennomganger (karriere, lagring, Android-livssyklus, reklame/kjøp, layout, tekst, ytelse, fysikk), flettet inn i `qa-android`. Rørte ikke studio-kit/, .github/ eller «version».
**Blindveier og krasjrisiko**
- Konkursredning midt i det store prosjektet gjorde slutten umulig (prosjektet ble stående aktivt uten lotter) – `67086d5`. Redningen fjerner også forespørsler anlegget ikke lenger kan lage, og investorandelen slutter i tide.
- Like ordre-id-er ved to rammeavtaler/anbud (trykk åpnet feil ordre, Cancel kunne fjerne feil) – `d89fb60`.
- Rammeavtale med en kansellert uke ble aldri ferdig og holdt en plass for alltid – `e4a0d5e`. Anbudet avgjøres etter mandagens skift som spillet sier – `c422234`.
- Mistet pointerup (WebView-avbrudd) gjorde alle verktøy døde resten av økta – `892f505`.
- Hydraulisk CSS endret mens kjeven holdes åpen: feil innstilling (256 mm på PE-900) og kjeven smalt igjen og skjøt steinene ut – `aeb5468`.
**Lagring**
- Finalen gikk tapt hvis appen ble lukket på rapporten etter siste skift – `37e35aa`.
- Produksjon mens borte gikk tapt ved Continue og ved rapport → kontor; flytting av klokka bakover/fram ga betaling flere ganger (`lastSeen` flyttes aldri bakover) – `bcca977`, `74db878`, `be843d9`, `845a790`.
**Android**
- Tilbakeknappen la appen bort nesten overalt (også fra håndboka midt i et skift). Nå ett nivå tilbake på hver skjerm; legger bare bort appen fra tittel, kontor-oversikt og noen sluttskjermer. `hooks.pause` lagrer også skift-sjekkpunkt – `55b41c4`.
**Reklame og kjøp**
- Mellomreklame kunne komme etter et tapsskift og på konkursdagen; mellomreklame og belønningsvideo kunne komme samtidig; rapporten ble tegnet over kontoret etter en treg video; Double Pay-tekst uten noe å kjøpe; `kit.noads` gikk tapt/ble kopiert ved sky-gjenoppretting – `72610dc`.
**Ytelse (gamle telefoner)**
- Fjellveggen ble tegnet på nytt hver dag (frys 1,4–2,5 s ved skiftstart på treg CPU, nå 0,1–0,2 s) – `d9236fa`. Adaptiv oppløsning slo aldri inn når alle bilder var trege – `5a0107a`. Hakk de første sekundene av skiftet (haug-fliser) – `18fd945`.
**Layout og tekst**
- HUD-en falt sammen ved lang statusbrikke på 320–360 px, små trykkflater (Show all, Overtime, faner), tur-rammen kuttet – `0785b4a`. Langt firmanavn utenfor tittelskjermen, navnet escapes – `bfa7e96`. Forfalte ordrer vises som «late by N days», nedbetaling deaktivert i overtrekk – `e3cdf53`. «End shift now» i overtid står ikke som «ended early» – `d62f2fe`.
- Tekst: åpningsmål på typeskiltet (900×1350 → 900×1200), «1 working days», motorvei-tekst ved andre steinbrudd, tusenskille i meldinger, «1 rocks», feil råd om magneten, «loader» → «truck» – `ca493c4`, `c2a87d6`, `9e1bfcb`.
**Nye tester** (alle grønne): `qa_career`, `qa_career_ui`, `qa_save`, `qa_save_ui`, `qa_lifecycle`, `qa_ads`, `qa_layout`, `qa_text`, `qa_perf`, `qa_sim`, `qa_sim_ui`, `qa_input`. Se svaret i chatten for hele testlista og hva som ikke er testet.

## 2026-12-13 (2) – nye funksjoner + ytelse – `gv` 2026-12-13b
**Nye funksjoner (idé 1, 3, 4, 5, 6, 8, 9)**
- Konkursredning: en investor tilbyr redning (i Bankrupt-skjermen og på tittelen). Utstyr selges til halv pris, resten blir lån, og investoren tar 20 % av inntekten i 40 dager. Neste redning blir dyrere.
- Rammeavtaler: en fast kunde tar en mengde hver uke i 4 uker. Alle ukene levert gir 5 % bonus; en uke tre dager for sent avslutter avtalen. Maks 2, og de teller ikke mot ordrebokas 4.
- Anbud: på mandager (fra tier 1) kommer et anbud. Spilleren byr Sharp/List/Premium, sjansen vises, og svaret kommer etter skiftet.
- Kvalitetskrav: flakindeks (FI) på pukk. Noen ordrer og motorvei-lott 1 krever FI ≤ 20/25; for flisete stein gir 20 % trekk. FI vises på rapporten og som chip på ordrene.
- Nye steinbrudd etter det første store prosjektet: Northern Ridge, Harbour Cliffs og Black Fell, hver med egen bergart, pris, marked, transport og eget store prosjekt (jernbane, molo, rullebane) med fullføringsbonus. Finalen vises bare første gang.
- Produksjon mens man er borte: et lite mannskap (pluss ekstra linjer) produserer til lageret i opptil 14 timer. Med en reklamevideo dobles det.
- Utseende: lakkfarger og firmanavn på knuseren, kjøpt for spillpenger (ingen nye kjøp i butikken). Double Pay er beholdt.
- Formannens tips på rapporten: ett konkret råd (overlast, fastkjørt stein, tom kjeve, plater, smøring, ordrer i fare, lager, FI).
**Rettelser**
- Lån: 12 % rente og 2 % etableringsgebyr (var 7,5 % uten gebyr); overtrekk 18 %.
- Ammeteret viser «High»/«Overload» i tekst, ikke bare farge. Fanene i kontoret har en tonet kant når raden kan rulles.
- Lagringer med eldre versjonsnummer kan lastes (det har bare vært v5 til nå).
- Håndboka har nye oppslag om dette.
**Ytelse** (agent, grenen `perf-1213`, flettet)
- Bakgrunnen flyttes i lag ved panorering/zoom (ca. 40 % mindre JS-tid ved panorering). Lagnøkler er delt, haugene er sprites, lagene er begrenset til ~4 Mpx (iPad), steinlerreter gjenbrukes, mørkelaget lagres, og lydmotoren stopper maskinlydene ved pause eller borte fra skiftet. Romklangen er kortet til 1,2 s.
- På live: `cee562d` (sjekket med ls-remote 13.12). «Games live» må kjøres av den felles chatten.
- Nye tester: `test/features_test.js` (karriere) og `test/features_ui.js` (nettleser). Disse kjørte uten feil: err, e2e2, e2e_tut, e2e_leave, e2e_pile, e2e_dark, grand_test, cancel_test og balance_test.

## 2026-12-13 – stor gjennomgang (4 parallelle gjennomganger: karriere, fysikk, UI, grafikk/lyd) – `gv` 2026-12-13a
**Økonomi/karriere**
- Ekstra linjer ga millioner av tonn (absolutte tonn ble ganget på nytt) – nå fordelt etter andel.
- Autosmøring ble aldri trukket i kostnad. Nå trekkes den.
- Video-bonusen bruker grunnlønna (ikke beløpet etter Double Pay).
- HSI teller som sekundærknuser overalt (mål, motorvei-prosjekt, råd). Målet heter «Install a secondary crusher».
- Motorvei-partiet skaleres med anlegget. genOffers krasjer ikke når ingen produkter passer. Etterspørsel tier·0,85.
- Toast når et utstyrskjøp gjør aktive ordrer umulige å lage.
**Fysikk**
- Partikkeltaket (1700) regnet ukknust stein som produkt – nå tas eldste ferdig veide korn ut.
- Finstoff kunne få stål/jord som materiale (gav 276k stål-krav) – nå alltid bergart.
- Korn i fritt fall under kjeven leveres ved skiftslutt. Mindre søppel per korn; stoppet mater holder ikke stein våkne.
**Spillflyt/UI**
- Finalen forsvant hvis spilleren så videoen på rapporten (nå `pendingFinale`). Finalen søker sol/klart vær (var norske koder). Live-oppdatering avbryter ikke finalen.
- Guidet tur kan ikke starte på feil skjerm. «Show the tips again» viser også kontor-turen etter dag 2.
- Slett firma midt i skift: målkort/overtid-knapp blir ikke stående på tittelen.
- Dobbelttrykk i kontoret (lån, kjøp, ordre) gir ikke dobbelt handling (350 ms sperre).
- Toasts tømmes ved pause/overtid og kan trykkes bort. Maskinlyd stopper i pausen.
- «It got dark …» havner i rapporten. «End shift now» krever to trykk. Android tilbake: pause / fortsett.
- Minstestørrelser på små knapper og tekst, safe-area øverst i HUD.
**Ytelse**
- Haug-flisene: grovere fargenøkkel og LRU-tak på 6 (før ~1 MB nytt lerret per fargeendring, 130–200 ms hakk).
- Ingen fysikk/tegning bak ugjennomsiktig kontor/rapport. Spill-løkka overlever en feil.
- Haugene får hver sin kant/striper (seed på hele id-en).
- Tester: err, e2e2, e2e_tut, e2e_leave, grand_test, cancel_test, crack_test, balance_test 1 grønne. test/e2e.js feiler som før (coach-boks, gammel test).
- På live: `adea00e` (sjekket med ls-remote 13.12). «Games live» må kjøres av den felles chatten.
- Ikke gjort ennå (fra gjennomgangen): scene-cache under panorering, haug-sprites, lyd-graf av når den er stille, lerret-pool for steiner, iPad-lerretsminne, konkurs-redning.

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
