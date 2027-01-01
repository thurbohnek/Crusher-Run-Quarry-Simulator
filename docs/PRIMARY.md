# Grovknuserne: rundknuseren og sizeren

De to står der kjeften står, og spiser den samme skuddsteinen. Én maskin kjøres per skift, så han velger: kjeft, rundknuser eller sizer på veggen, eller kjegle/slagknuser på haugene.

## Slik er de i virkeligheten
Tallene merket «sjekket» er slått opp; resten er det som står i `RESEARCH-MECH.md`/`RESEARCH-PLANT.md`, eller anslag (EST i koden).

| | Rundknuser (42-65-klassen) | Sizer (to aksler) |
|---|---|---|
| Virkemåte | Kon i en bolle, klemmer på én side mens den andre slipper. Står full (choke), bilene tipper rett i | Stor kraft, lav fart: tennene knekker steinen. Finstoff faller rett gjennom |
| Åpning / største blokk | 1066 mm / ca. 0,8 av det | Eksempel fra en leverandør: 750 mm inn, 250 mm ut (sjekket) |
| Kapasitet | Opptil 5250 t/h på vid åpning | Samme eksempel: opptil 1000 t/h i middels og hard kalkstein (sjekket) |
| Motor, vekt | 450 kW, 120 t | 400 kW, 27 t (EST) |
| Nedknusing | 6–8, høyst ca. 10 (sjekket) | ca. 3, lite støv og finstoff (sjekket) |
| Innstilling | Stempelet løfter eller senker konen | Avstanden mellom akslene |
| Slitedeler | Mantel og foring | Tannkapper. Hard, slitende stein tar dem fort |
| Stopper av | Blokk på tvers av åpningen, stål, full lomme under | Stein sterkere enn tennene, stål, for mye stein oppå |
| Løses med | Pigghammer på kanten, kran, senke konen | Reversere, løfte ut |

Kilder: savree.com (gyratory crusher), 911metallurgist.com (surge pocket), mining-technology.com (twin-shaft sizers), Metsos og FLSmidths brosjyrer via `RESEARCH-MECH.md`.

## I spillet
- **I regnskapet er de en kjeft til**: `TIERS[4.5]` (Gyratory 1070) og `TIERS[2.5]` (Sizer 950). Tallet er plassen etter størrelse, og er ikke helt fordi `TIERS.length`, `.map` og `.filter` fortsatt skal gi de fem kjeftene. Kjøp, eie flere, bytte, selge, ordrer, spalte, sprengplan og bil følger da reglene kjeftene har. `s.jaws`, `Career.useJaw`, `Career.prim(s)`.
- **Dagen er kjeftens dag**: produktene går gjennom `Career.classify`, så sikteverk, kjegle og vask får samme stein som før, og det betales for sprengning, transport og avgift. Bare tallene kommer fra en annen simulering (`primBooks` i `src/game.js`).
- **Lagring**: i det lagrede står den største vanlige kjeften i bruk, og resten i `s.prim` (`Career.pack`/`unpack`). En eldre spillversjon leser lagringen og lar `s.prim` ligge. Derfor kan ikke den siste kjeften selges mens en av disse er i bruk (`jawKept`).
- **Låst**: bare beta (`Stations.beta()`). Alle andre ser «Coming soon». Den som eier en, beholder den.

| | Rundknuser | Sizer | PE-1200 | PE-1500 |
|---|---|---|---|---|
| Pris i spillet (econ 6, før visning) | 66 mill., bare knuseren 47,5 | 15,6 mill., bare knuseren 11,2 | 20,4 mill. | 33,6 mill. |
| Tonn per skift, godt matet | ca. 10 500 | ca. 3 300 | 4 200 | 6 500 |
| Hvem | Den som har PE-1500, to 60 t biler, sikteverk og kjegle | Brudd med marmor og skifer, som vil ha mer enn PE-900 uten å betale for PE-1200 | | |

Mangler han bil, bil nummer to, sikteverk eller kjegle, står det på kortet før han betaler, med tonnene han kan regne med (`Career.primNeeds`). Den virker likevel: halvtom, og med én usiktet haug.

### Verktøy
Bare verktøy som har en jobb vises (`tools` på simuleringen).
- **Rundknuser**: pigghammeren på kanten (kjøpes) deler blokker i åpningen mens den går. Kjettingen løfter ut blokk eller stål. Slegge og spett er borte: ingen mann står i et hull på fire meter, og et spett flytter ikke to tonn.
- **Sizer**: slegge eller pigghammer på blokker som ligger på materen (materen på 0) eller stikker opp. Kjettingen for stål. Spettet er borte: Reverse slipper steinen.

### Ingenting bestemmes av koden
Lassene er tilfeldig skuddstein etter sprengplanen (`Sim.blastSpec`). Ingen klokke eller terning setter fast en stein, ingen stein holdes, flyttes eller ristes løs, og AUTO er bare sjåføren. Motoren slår ut av varme alene: tung stein, trang spalte, slitte deler, eller stein som ligger i haug oppå maskinen. `jamStep`/`stillStep` ser bare at noe ligger stille, og sier fra.
Unntak som er igjen: en stein som fysikken har presset inn i stålet på sizeren, settes tilbake der den var (`pressed`, som ved slagknuseren).

### Hva de tåler (målt, `gyr_run_test.js` og `sizer_run_test.js`)
- **Rundknuser**: bilene står på 1450 t/h fra start. Det og 250 til går 90 s uten stopp. Full mating (3650 t/h) slår ut motoren etter 33–39 s, og rådet kommer 10–24 s før.
- **Sizer**: materen står på 220 mm/s fra start, og går uten stopp med vanlig sprengplan. Full mating (420) stopper den etter 14–39 s, og rådet kommer 7–13 s før. Trinnet 330 kan bli for mye. Med den groveste sprengplanen bør materen stå på 170–200. I gabbro stopper den av og til.

### Med vilje enklere
Det kommer ingen jord med lassene (kjeften får det). Bare én side av tippen er tegnet; steinen fordeler seg på begge sider av armen.

## Prøver
`gyr_run_test.js` (90 s, 6 frø, overlast, stål, Lower, foringer, verktøy), `sizer_run_test.js`, `prim_career_test.js` (kjøp, eie, selge, lagre, gammel lagring, rapport), `prim_pays_test.js` (60 dager mot kjeftene), `prim_ui_test.js` (i siden).
