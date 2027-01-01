# Hammermølla og firevalseknuseren (1.1.2027, bare beta)

Begge står i kjeglens plass (`up.cone` 6 og 7, som HSI har 3 til 5). De kjøres et helt skift, på stein spilleren har laget selv. Alt annet enn beta ser «Coming soon» (`Career.fineOpen()`).

| | Hammermølle HM-1200 | Firevalse DR-4×660 |
|---|---|---|
| Spiser | 32/63 og 63/120 | 32/63 og 63/120 |
| Lager | fint i ett drag: ca. 20 % 0/4, 28 % 4/8, 32 % 8/16, 19 % 16/32 | jevnt korn: ca. 70 % 16/32, 15 % 8/16, 6 % 0/4 |
| Selges som | de vanlige produktene | de vanlige produktene |
| Pris (før ×6) | 480 000 | 1 100 000 |
| Mot de andre | billigst (HSI-1010 640 000, Cone 800 1 450 000) | mellom HSI-1010 og Cone 800 |
| Når | tidlig, PE-400/PE-600, før det er råd til kjegle. Passer med vaskeanlegg og VSI, som vil ha 0/4 | PE-600/PE-900, når 16/32 selger |
| Minus | hamrene slites fort, mest i hard stein. Stål knekker dem | hard stein skyver valsene fra hverandre: grovere og færre tonn |

Sikteverket følger med i kjøpet hvis det mangler. Har spilleren ingen stein ennå, står det på kortet før han betaler, og på kontoret kan den ikke velges («Run the jaw first»). I betaen er det alltid stein (`testStone`).

## Ekte maskiner
- **Hammermølle** ([McLanahan](https://www.mclanahan.com/products/hammermill-crushers), [911metallurgist](https://www.911metallurgist.com/hammer-mill-working-principle)): mating opp til 75–200 mm på de mellomstore, reduksjon 6:1 til 20:1, spalten i risten 10 mm til flere tommer, hammerfart opp mot 60 m/s, rundt 1 hk per tonn i timen i kalkstein. Slitedeler: hamre, rist, bryterplate, foringer. Stål må fanges eller tas ut. Hos oss: rotor 1200 mm, 25–50 m/s, spalte 15–60 mm, 250 kW.
- **Firevalse** ([McLanahan](https://mclanahan.com/products/quad-roll-crushers), [4PG-tabell](https://www.foruimining.com/product/roll-crusher-4pg-roller-crusher)): 4:1 i hvert par, største mating 80–90 mm på glatte 1200 mm valser (tennene våre griper større), 90–130 kW, lite finstoff. Fjær eller hydraulikk slipper stål gjennom. Tennene sveises på. De er for bløt og middels hard stein; produsenten fraråder svært hard og slitende stein.
- Ikke funnet i kildene, altså anslag: levetid i tonn, hvor mye energi som blir til brudd, motstanden fra stein på risten, hvor mange ganger hamre snus og tenner sveises.

## Slik stopper de, og slik tømmes de
Ingen kode holder, flytter eller velger en stein, og ingen klokke stopper maskinen.
- **Mølla**: det som er mindre enn spalten og står over en åpning, faller gjennom risten. Kommer det mer, taper rotoren fart, slår dårligere, steinen bygger seg opp på risten, og den stopper når rotoren nesten står. Varsel først. Mater til 0, Start, så går den tom.
- **Valsene**: for mye stein over valsene, og motoren klarer ikke å dra dem rundt. Med hydraulikk går valsene fra hverandre når den har stoppet, og steinen faller gjennom. Han starter selv.
- **Stål** går ikke gjennom risten: det slår til han stopper og løfter det ut. Hvert slag gir sprekk i hammeren, og en hammer som er sprukket nok, ryker (ingen terning; fra noen sekunder til et halvt minutt). Hele mølla rister da. I valsene går stålet gjennom, og sliter tennene.

## Verktøy og deler
- **Slegge: nei.** Steinen er høyst 12 cm. Ingen blokk å slå på. Heller ingen hydraulisk hammer i delelista.
- **Spett: ja**, stoppet maskin: løsner stein som sitter hardt.
- **Kjetting: ja**, stoppet maskin: løfter ut stål. Den møter steinene som ligger over; huset står åpent.
- Mølla har ikke hydraulikk: risten stilles for hånd når den står. Delene den kan kjøpe: Feed control, Variable-speed feeder, Magnet and metal detector. Valsene har hydraulikk i tillegg.
- **Vedlikehold** (stoppet, tom, låst ute, ca. 40 min): hamrene snus én gang, så nye. Risten slites for seg og åpner spalten. Valsetennene sveises opp og slipes én gang, så nye mantler.

## Målt (1.1.2027)
Etter at en feil i den felles rammen var rettet, se under. Tonn er for 150 s spilletid (et skift).
| | Mater 250 | Mater 330 | Mater 420 (fullt) |
|---|---|---|---|
| Mølle | ca. 500 t, trygt | ca. 600 t, på grensen, går | pakker seg |
| Valser | ca. 500 t, trygt | ca. 700 t, på grensen, går | pakker seg |

- De største steinene (100–130 mm), 6 frø, 90 s på 250: lengste stillstand 0,8 s (mølle) og 0,7 s (valser). Så fullt: mølla pakket etter 19–31 s, valsene etter 8–24 s. Varsel først hver gang (`test/fine_soak_test.js`).
- Vanlig stein og fullt fra en kald start tar lengre tid: mølla 58–94 s, valsene 34–65 s.
- Pakket, mater til 0, Start: tomme etter 3–20 s.
- Penger, 60 dager mot bare sikteverk (`test/fine_pays_test.js`, per dag): PE-400 mølle +3k med mannskap og +26k selv, valser +4k og +31k. PE-600 mølle +9k og +8k, valser +8k og −4k. Cone 800 samme sted: +7k/+8k og +15k/−17k. På PE-900 taper mølla (−19k med mannskap), og Cone 1200 er klart best (+78k). Kortet sier hvilke kjefter den passer til.

## Feil i den felles rammen (`src/msim.js`), gjaldt også slagknuseren
`outKg` betydde to ting: det som falt utenfor og skal hentes med neste lass (`src/sim.js`), og det maskinen hadde levert. Hvert lass hentet derfor alt som alt var knust, én gang til, og tonnene vokste gjennom skiftet. Rettet. Slagknuseren gir nå sine ekte tonn (460/720/2 090 per skift, før mer og mer), og den overbelastes ikke lenger på full mater. Den må stilles på nytt (se rapporten).

## Gjenstår
MÅL i appen på telefon. Ørjans prøve. Egne bilder i gården i «Show all» ved kjeften (der tegnes en kjegle, som for HSI).
