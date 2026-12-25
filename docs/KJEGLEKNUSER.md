# Kjegleknuseren (cone crusher) – overlevering til Crusher-chatten (25.12.2026)

Skrevet av den felles chatten. Alt om resten av betaen står i prosjektdokumentet `claude/CRUSHER-24-DES.md` i claude.ai-prosjektet «Stable».
Ting merket FORSLAG er mine forslag. Ørjan har ikke bestemt dem.

## 1. Hva Ørjan vil ha
- Han tror spilleren som ba om større kjegleknusere, mener **maskiner man kjøper og kjører selv**, slik som kjeftknuserne i dag.
- Knuserne skal være realistiske, og **han skal prøve dem før de legges i spillet**.
- Han spurte om det er realistisk med grov knuser først og finere etterpå. Ja: kjeftknuser, så lager med mater og sikt, så kjegleknuser.
- 25.12 spurte han «Hvor er cone cruschern?». Han fikk lenkene i punkt 3. Han har ikke sagt hva han synes om dem ennå.

## 2. To forskjellige ting heter «kjegleknuser». Ikke bland dem
| | I spillet (`main`, beta) | Spillbar (gren `playable`) |
|---|---|---|
| Hva | Et kjøp. Bygget vises på anlegget, og en formel regner ut produktene | En maskin man kjører, med full fysikk |
| Hvor | Equipment → Plant «Cone crusher (secondary)»; Equipment → Big plant 250 kW og 600 kW | Bare på en egen testside |
| Kode | `src/career.js`: `up.kjegle`, `up.cone` 1/2, `classify`, `CONE_SPLIT`, `flakiness` | `src/cone.js`, `tower.js`, `plant_draw.js`, `tower_draw.js` |

- «Big plant» finnes bare i den nye økonomien (econ over 1) og fra PE-1200.
- Den vanlige kjegleknuseren finnes også i `live`. De på 250 og 600 kW er nye i betaen.
- Se kjøpene raskt: testsiden «Crusher Run beta 24.12» → TEST → «Rich».

## 3. Testsidene
- Kjegleknuser og totrinns tårn: https://claude.ai/artifact/Ps9w4tYFSYoMwMJsrv77v3 (gren `playable`, `751d97e`)
- Slagknuser og firevalseknuser: https://claude.ai/artifact/DvT9WetnoDSZZL3n84f4Ro (gren `playable-hsi`, `d05877e`)

**Kjegleknuseren alene** (800 og 1200 mm hode):
- Spilleren stiller mating (AUTO kan slås av og på), spalte (setting) og turtall, og har Start/Stop, Clear og en stålbit å prøve med. Bergart: gneis, gabbro eller marmor.
- Hodet svinger: den ene siden lukker når den andre åpner. Fullt kammer gir mer stein og mindre flisig stein.
- For trang spalte eller for mye mating gir hopp i ringen, overlast og utløst motor. Da må man trykke Clear. Stål løfter skåla og slipper gjennom.
- Målere: motor, kammernivå, tonn, største stein, kubisitet og siktekurve.

**Tårnet:** PE-600×900 øverst → bufferlomme med mater → sikt som slipper småstein forbi → Cone 800. Returbånd for grov stein kan slås av og på. Spillet ligger i å holde både lomma og kjeglen i det grønne.

**Anslag, ikke fra kilder:** slag, turtall, klemkraft, hvor bratt kraften stiger, andel flisig stein, og faktorene `K` og `KJ`. Størrelse, vekt, motor, spalte og tonn per time er fra produsentene (`docs/RESEARCH-MECH.md`).

## 4. Finn koden og planen
```
git fetch origin playable playable-hsi
git show origin/playable:docs/INTEGRATE.md        # hele planen, les denne før du koder
git show origin/playable:docs/RESEARCH-MECH.md    # maskintall med kilder
git show origin/playable:docs/RESEARCH-PLANT.md   # hvordan ekte anlegg er bygget opp
```
- `playable` gikk ut fra `63a5e43` og er 69 commits bak `main`. FORSLAG: hent bare de nye filene (`src/cone.js`, `tower.js`, `plant_draw.js`, `tower_draw.js`, `docs/`, `test/playable_*`). Ikke ta med `playable/vendor/`; det er en gammel kopi av `look.js` og `render.js`.
- Tester på grenen: `test/playable_test.js` (massebalanse, stål, stopp og tømming) og `test/playable_ui.js` (knapper i tre skjermstørrelser).

## 5. Slik bør den inn i spillet (FORSLAG, kort utgave av INTEGRATE.md)
1. **Plassering:** la kjeftknuseren stå. Sett kjegleknuseren i enden av båndet: bånd → lomme → sikt → kjegle → hauger. Tårnet krever at kjeften løftes 4–5 m, og da må lastebil, rampe og bånd bygges om.
2. **Visning:** en knapp Jaw / Plant / Cone, bare for dem som eier en kjegleknuser.
3. **Kjøp til maskin:** `kjegle` → Cone 800, `cone` 1 → Cone 1200, `cone` 2 → Cone 1800 (**finnes ikke ennå**, må lages). 250 kW-kjøpet passer ikke helt: modulen har 200 kW og må opp.
4. **Penger:** formelen i `classify` bestemmer fortsatt mengden. God eller dårlig kjøring flytter resultatet litt. Den som aldri åpner visningen, tjener nøyaktig som i dag.
5. **AUTO på fra start**, så to maskiner i et skift på 150 s ikke blir for mye.
6. **Fysikk:** kjeglen kjører fullt bare når man ser på den. Ellers regnes den som en mengde per time.
7. **Lagring:** behold versjon 5. Nytt felt `s.sec`, som også må inn i lista `SITE` for steinbruddene. En ødelagt `sec` må aldri gjøre lagringen uleselig.

**Feller:**
- Slagknuseren og firevalseren (`MachineSim`) endrer den felles `Machine.G`. Kjører kjeften samtidig, ødelegges den.
- `ConeArt` kaller `Look.*` direkte og trenger en vei for Classic, som skal være piksel-lik `457f199`.
- Bruk samme kilo i kjeft og kjegle (`sim.W`). Testsiden ganger med `KJ` og `cone.K` for hånd.
- Sikten på testsiden har 22 mm. Spillets regnskap bruker 32 mm.
- Slitasje på kjegleforingen mangler i modulen.
- Alle nye tekster må inn på alle språkene (`docs/LANGUAGES.md`).
- **Fart:** PE-400 sammen med kjegle er beregnet til 5–5,5 ms per fysikksteg, mer enn noe i spillet i dag. Ikke målt, og ingenting er prøvd på telefon.

## 6. Rekkefølge (FORSLAG)
1. Ett felles grensesnitt for knuserne, uten globalt oppsett.
2. Lagring og `secFactors`, med test som viser at ingenting endres for dem som ikke bruker den.
3. Cone 800 og 1200 i enden av båndet, i begge utseender, med lyd.
4. **Stopp. Legg den på testsiden og la Ørjan prøve på telefonen.**
5. Balanse, veiledning første gang og språk.
6. Cone 1800, så slagknuser, så firevalser.

Ikke push `live` før Ørjan har sagt ja.

## 7. Spør Ørjan om dette før du bygger
1. Hva synes han om kjegleknuseren på testsiden: følelse, fart, utseende?
2. Skal den stå i enden av båndet (anbefalt), eller i et ekte tårn?
3. Hvor mye skal god kjøring være verdt: 0, 5 eller 10 %?
4. Skal de som alt eier en kjegleknuser, få den spillbare gratis (anbefalt)?
