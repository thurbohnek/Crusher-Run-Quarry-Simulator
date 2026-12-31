# Standard for menyer og skjerm (31.12.2026)

Ørjan: «Veldig mye info over alt i spillet. Lettere oversikt med alt. Tekst som ikke trengs. Lett se hva man har og hva man ikke har.» Tegningene ligger i Claude Design («Crusher Run menus and HUD»).

0. **Funksjonen skal være lik** (Ørjan, 31.12): rydding gjelder plassering, rekkefølge og ord. Samme trykk gjør det samme, og alt spilleren kan gjøre eller se i dag, skal fortsatt finnes.
1. **Én linje per ting, trykk for resten.** Navn, én kort linje (helst under 40 tegn), og én ting til høyre: tall eller knapp. Forklaringen kommer når man trykker på raden.
2. **Det som må gjøres står øverst**, med knappen som gjør det. Er ingenting galt, står det ingenting.
3. **Har / har ikke**: det man kan kjøpe står i én liste, det man har i en annen. Aldri blandet.
4. **Gul knapp = det du bør trykke på nå.** Én, høyst to på skjermen utenom Start shift. Resten er rammer. Grønt = bra, rødt = noe er galt.
5. Fem faner: Today, Orders, Workshop, Shop, More. Under More: Bank, Quarries, Goals, Statistics, Handbook, Settings. Ingen fane går ut av skjermen.
6. Vanlig skrift, ikke store bokstaver. Overskrifter bare der de skiller to lister.
7. Samme tall står ett sted. Ingen skjerm gjentar det en annen sier.
8. Minst 44 px høye knapper, minst 13 px tekst, 360×640 og oppover, alle ni språk.
9. Klasser: `.stack .jawnow` (gjør dette først), `.list .lrow` (rad), `.orow` (ordre), `.tdm` (rad som åpner seg), `.subh` (tilbake til More) i `src/shell.html`.
