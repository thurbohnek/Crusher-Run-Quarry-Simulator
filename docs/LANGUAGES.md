# Adding a language to Crusher Run

The game is written in English. A language is one file, `src/lang/<code>.js`: the English text on the left, yours on the right.
You only touch that file. The game code, the saves and the English texts stay as they are.

## Steps
1. `node test/i18n_new.js pl` writes `src/lang/pl.js` with every English text and an empty translation. Notes stand in `/* … */` before the key.
2. Fill in the head (see below), then the texts. Read `src/lang/de.js` beside it: it shows how every pattern was solved.
3. `node test/i18n_new.js pl --check` (no browser, a second). Repeat until it says ok.
4. `node build.js`, then with `NODE_PATH=/opt/npm-tools/node_modules`:
   `node test/i18n_test.js pl` (every screen on two phone sizes: missing, placeholders, numbers, cut off) and `node test/i18n_scan.js pl` (every text in the source, and thousands of report lines).
5. `node test/i18n_shots.js pl /tmp/shots 360 640` and look at the pictures. Shorten the words first; the CSS is shared by all languages.
6. Commit your language file only, not `index.html` (several agents work at once; the lead builds).

Machines that cannot be reached in this release (`Stations.OPEN` in `src/stations.js`) are left out of `i18n_scan.js`; put into `OPEN` they are scanned again by themselves, `--all` scans them now.
`i18n_test.js` takes several minutes for one language: it waits its way through about 240 screens on two phone sizes.

When English texts have changed: `node test/i18n_new.js pl --update` adds the new keys at the end, empty. A text without a translation is shown in English.

## The head
| | |
|---|---|
| `name` | the language's own name: `Polski`, `Русский`. `(Beta)` is added by `beta: true`: keep it |
| `and` | the word between the last two of a list, with spaces: `' und '` |
| `dec`, `tho` | decimal sign and thousands separator. Where thousands have a space, use the no-break space `'\u00a0'` |
| `days`, `days3` | Sunday first; `days3` is the short form in the panel (2–3 letters) |
| `months`, `months3` | in the form used in a date (Russian `апреля`, Polish `kwietnia`) |
| `date`, `date3` | the order: `{D}` day name, `{d}` number, `{M}` month, `{y}` year |
| `plural` | `'one'` (de en es it pt: 1 / the rest), `'one2'` (fr: 0 and 1 / the rest), `'pl'`, `'ru'` (three forms) |
| `units` | only when units are written in other letters: `{ t: 'т', mm: 'мм', m: 'м', km: 'км', kg: 'кг', kW: 'кВт', kWh: 'кВт·ч', h: 'ч', min: 'мин', 'mm/s': 'мм/с', 't/h': 'т/ч', A: 'А' }`. Used for numbers that stand alone; inside a text you write the unit yourself |
| `pct` | `true` when the percent sign stands before the number: `66 %` → `%66` (Turkish). In a text you write it yourself |
| `up` | `true` when capitals follow the rules of the language (Turkish i → İ): names the player typed stay as typed in labels in capitals |
| `forms` | words in another case, see below |

## Placeholders
| | |
|---|---|
| `{n0}` `{n1}` | a number, already in your format, with its `$`, `%` or `/t` |
| `{0}` `{1}` | a part that is translated on its own: a product, a customer, an optional clause. Can be empty |
| `{r0}` | shown as it is: the company name the player typed, a price from the store |
| `¦` | a change of style (`<b>`, a chip). Same number, same order: `'Read the checklist.¦ Every order …'` |

All placeholders of the key must be in the translation, in any order. None may be used that is not in the key.

**Numbers with a word:** `'{n0} working days left, today included': 'ещё {n0} {n0|день|дня|дней}, считая сегодня'`. The forms are in the order one, few, many
(two forms: one, the rest). A last extra form is for fractions, where it differs (`{n0|dzień|dni|dni|dnia}`). English has some texts twice, for one and for
more: give both the same translation with forms.

**Cases:** a part comes in its dictionary form. First try to write around it: `Missing: {0}` or a colon. Where that reads badly, give the word in the case
you need, under a name you choose, in the head: `forms: { gen: { 'marble': 'мрамора', 'gneiss': 'гнейса' } }`, and ask for it: `{0:gen}`. A word without that form
comes in its ordinary form. The materials (`marble`, `gneiss` …) and the products are the parts used most.

**Numbers written in a text** (`2,000,000 t`, `1.3 m`): write them in your format. `--check` compares them.

`\u00ad` in a long word shows where it may break (`'Brech\u00adbacken'`); it is invisible otherwise.

## Style
- Informal (du, tú, tu, ty, ты), short, plain. Say what the player does and what happens. No exclamation marks that are not in the English.
- The words of the trade, as a quarry worker says them: jaw crusher, cone crusher, impact crusher, feeder, screening plant, stockpile, shift, toggle plate, shims, V-belts, flywheel, blow bars. Look them up in a manufacturer's or a trade text in your language; write your choices in the comment at the top and use the same word everywhere. Do not use brand names.
- `CSS` (closed side setting) is on the gauge and in many texts: keep the letters `CSS`, and give the word once where it is explained.
- A button that a text mentions must have exactly the name of that button, in your language's quotation marks: "Tap Tip load" → „Kippen“.
- Texts painted on machines and labels in capitals are short: see the notes with `max N`.
- `$` stays in front of the number. Company, studio and game names stay: Crusher Run, Studio.grane.
- No reference to a country, a real company or a real place.

## How it works
`build.js` reads `src/lang/*.js` and packs them into the page: the English keys once, then a list of values per language. `src/i18n.js` watches the page and
swaps the English text before it is drawn. The first start takes the phone's first language when the game has it, otherwise English.

Letters: the page carries Polish and Turkish letters for all its fonts, and Russian ones from Roboto Condensed and Russo One. They are only decoded when a text uses them.
Western European languages need nothing more. For another alphabet (Greek, Ukrainian, Czech …) letters must be added first: `EXTRA` in `build.js`, `ODD` in
`test/i18n_new.js`.

Not translated by the game: the store's and Google's own windows, `privacy.html`, the store pages.
