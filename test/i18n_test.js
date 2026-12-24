// Languages (src/i18n.js, src/lang_de.js). Run after `node build.js`: node test/i18n_test.js
// OLD=<an earlier index.html> also compares the English texts of every screen with that build.
const { chromium, open, tour, Career, saves } = require('./i18n_lib');
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
// what a screen says, without what differs from run to run (numbers)
const dump = (p) => p.evaluate(() => { const o = []; const w = document.createTreeWalker(document.body, 4); for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentNode; if (/^(SCRIPT|STYLE)$/.test(e.tagName) || e.closest('.hidden') || e.closest('#studioIntro, .toast')) continue; const t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (t) o.push(t.replace(/\d[\d,.:]*/g, '#')); }
  document.querySelectorAll('[aria-label],[title],[placeholder]').forEach(e => ['aria-label', 'title', 'placeholder'].forEach(a => e.getAttribute(a) && o.push(a + '=' + e.getAttribute(a)))); return o; });
const text = (p, sel = '#wrap') => p.evaluate((s) => document.querySelector(s).innerText, sel);
(async () => {
  const b = await chromium.launch();
  // 1. the language at the start
  for (const [locale, stored, want] of [['de-DE', null, 'de'], ['de-AT', null, 'de'], ['en-GB', null, 'en'], ['nb-NO', null, 'en'], ['fr-FR', null, 'en'], ['de-DE', 'en', 'en'], ['en-US', 'de', 'de'], ['de-DE', 'xx', 'de']]) {
    const p = await open(b, null, { locale, lang: stored }), r = await p.evaluate(() => [I18N.lang, document.documentElement.lang, document.getElementById('bNew').textContent, localStorage.getItem('rc_lang')]);
    ok(r[0] === want && r[1] === want && r[2] === (want === 'de' ? 'Neue Firma' : 'New company') && r[3] === stored, `phone ${locale}, choice ${stored}: ${r[0]} (${r[2]}); nothing is stored by itself`); await p.close2();
  }
  // 2. the dictionary: same placeholders and tags on both sides, nothing empty
  { const p = await open(b, null, {}); const r = await p.evaluate(() => { const T = I18N.dicts.de.texts, h = (s) => (s.match(/\{[nr]?\d\}|¦/g) || []).sort().join(), n = (s) => (s.match(/\d[\d,.:/]*/g) || []).map(x => x.replace(/[,.:]+$/, '')).sort().join(' '), g = (s) => s.replace(/\d+(?:[.,]\d+)*/g, x => /^(\d{1,3}(,\d{3})+|\d+\.\d+)$/.test(x) ? x.replace(/[.,]/g, c => c === '.' ? ',' : '.') : x); return { keys: Object.keys(T).length, ph: Object.keys(T).filter(k => h(k) !== h(T[k]) || !T[k].trim()), num: Object.keys(T).filter(k => n(g(k.replace(/\{[nr]?\d\}/g, ''))) !== n(T[k].replace(/\{[nr]?\d\}/g, ''))) }; });
    ok(r.keys > 1000 && !r.ph.length, r.keys + ' German texts, same placeholders and tags as in English ' + r.ph.join(' | ')); ok(!r.num.filter(k => !/8-hour|two weeks|Ten working/.test(k)).length, 'every number in a text is also in the translation, written the German way ' + r.num.join(' | '));
    const id = await p.evaluate(() => I18N.t('Not a text of the game') + I18N.tr('Settings')); ok(id === 'Not a text of the game' + null, 'in English nothing is looked up'); await p.close2(); }
  // 3. names the player typed are never translated
  for (const name of ['Settings', 'Monday · day 3', 'Shot rock', '<b>Bank</b> {0}', 'Orders: 5 t', '4,000 t', 'Pit 7.5 & 1,234']) {
    const s = saves.mid(name); const p = await open(b, s, { lang: 'de' }); const a = await text(p, '#bCont'); await p.click('#bCont'); await p.waitForTimeout(300); await p.cards();
    const l = await text(p, '.ofhead .lab'); await p.click('[data-t="set"]'); const d = await text(p, '#sDelTxt');
    ok(a.toUpperCase() === `Weiter · ${name}, Tag 30`.toUpperCase() && l.toUpperCase() === `${name} · Tag 30`.toUpperCase() && d.startsWith(`Löscht ${name} mit allem`), `company "${name}" keeps its name: ${a} / ${l}`); await p.close2();
  }
  // 3b. numbers the German way; what is not such a number stays; never twice
  { const p = await open(b, null, { lang: 'de' }); const T = [['4,000 t', '4.000 t'], ['50.7 t', '50,7 t'], ['$14.14/t', '$14,14/t'], ['−$46,500', '−$46.500'], ['$1,234,567', '$1.234.567'], ['12.5 %', '12,5 %'], ['0.0', '0,0'], ['07:00', '07:00'], ['1.0.7', '1.0.7'], ['0/32', '0/32'], ['PE-400×600', 'PE-400×600'], ['250 mm/s', '250 mm/s'], ['1020', '1020'], ['900', '900'],
      ['Continue · Pit 7.5, day 1,234', 'Weiter · Pit 7.5, Tag 1.234'], ['Crusher Run: Quarry Simulator · version 1.0.7', 'Crusher Run: Quarry Simulator · Version 1.0.7'], ['Baker & Sons Builders: 1,074 t @ $12.28/t', null], ['Baker & Sons Builders: the order for 4,000 t Crusher dust 0/4 is delivered.', 'Baker & Söhne Bau: Der Auftrag über 4.000 t Brechsand 0/4 ist ausgeliefert.'], ['Monday 5 April 2027', 'Montag, 5. April 2027'], ['Block on the hoist · 1.3 t', 'Block am Haken · 1,3 t'], ['Added to the account. You now have $46,500.', 'Auf dem Konto. Du hast jetzt $46.500.']];
    const R = await p.evaluate((T) => T.map(([a]) => I18N.tr(a)), T); const bad = T.map(([a, w], i) => w && R[i] !== w ? a + ' → ' + R[i] : '').filter(Boolean); ok(!bad.length, 'numbers: 4.000 t, 50,7 t, $14,14/t; versions, times, sizes, names as they are ' + bad.join(' | '));
    const twice = await p.evaluate(async () => { const d = document.createElement('div'); d.innerHTML = '<p>4,000 t</p><p>Delivered <b>50.7 t</b></p><span>$1,234</span><input value="4,000">'; document.body.appendChild(d); I18N.flush(); const a = d.innerText, o = [a]; for (let i = 0; i < 4; i++) { I18N.walk(d); if (i === 1) d.appendChild(d.firstChild); if (i === 2) { const s = d.querySelector('span'); s.remove(); d.appendChild(s); } I18N.flush(); await new Promise(r => setTimeout(r, 20)); } const all = [...d.querySelectorAll('p,span')].map(e => e.textContent).join('|'); I18N.set('en'); const en = [...d.querySelectorAll('p,span')].map(e => e.textContent).join('|'); I18N.set('de'); const de2 = [...d.querySelectorAll('p,span')].map(e => e.textContent).join('|'); const v = d.querySelector('input').value; d.remove(); return [all, en, de2, v]; });
    ok(/4\.000 t/.test(twice[0]) && /\$1\.234/.test(twice[0]) && !/4,000/.test(twice[0]) && /4,000 t/.test(twice[1]) && /\$1,234/.test(twice[1]) && twice[2] === twice[0] && twice[3] === '4,000', 'translated again and again, moved, and switched both ways: converted once; input values left alone ' + JSON.stringify(twice)); await p.close2(); }
  // 4. switching: in Settings, and in the middle of a shift without losing anything
  { const p = await open(b, saves.mid(), {}); await p.click('#bCont'); await p.waitForTimeout(300); await p.click('[data-t="set"]'); const en0 = await dump(p), save0 = await p.evaluate(() => localStorage.getItem('rc_save_v5'));
    await p.click('[data-lang="de"]'); await p.waitForTimeout(60); const de = await dump(p); ok(de.includes('Optionen') && de.includes('Spieltempo') && !de.includes('Game speed'), 'Settings → Deutsch changes the page at once');
    const strip = (j) => { const o = JSON.parse(j); delete o.lastSeen; return JSON.stringify(o); }; ok(strip(save0) === strip(await p.evaluate(() => localStorage.getItem('rc_save_v5'))), 'the save is not touched');
    await p.click('[data-lang="en"]'); await p.waitForTimeout(60); const en1 = await dump(p); ok(JSON.stringify(en0) === JSON.stringify(en1), 'and back to English: the same texts as before');
    await p.click('#bShift'); await p.waitForTimeout(1200); await p.click('#tFeed'); await p.waitForTimeout(3000); const live0 = await p.evaluate(() => { window.__rcSim().mark = 1; return [document.getElementById('hClock').textContent, window.__rcSim().D.dumps]; });
    await p.click('#bPause'); await p.click('#bSetP'); await p.evaluate(() => window.__canvas.clear()); await p.click('[data-lang="de"]'); await p.waitForTimeout(900);
    ok(await p.evaluate(() => window.__canvas.has('NOT-HALT') && !window.__canvas.has('EMERGENCY STOP')), 'the painted signs follow too');
    await p.click('#bSetBk'); ok((await dump(p)).includes('Schicht jetzt beenden'), 'mid-shift: the pause menu is German'); await p.click('#bRes'); await p.waitForTimeout(400);
    const live1 = await p.evaluate(() => [document.getElementById('hClock').textContent, window.__rcSim().D.dumps, document.getElementById('tFeedName').textContent, document.getElementById('hState').textContent]);
    ok(live1[0] >= live0[0] && live1[1] >= live0[1] && live1[2] === 'Kippen' && await p.evaluate(() => window.__rcSim().mark) === 1 && !/Running/.test(live1[3]), `the shift goes on: ${live0} → ${live1}`);
    // the panel's numbers follow the language both ways in the running shift
    const hud = async (l) => { await p.click('#bPause'); await p.click('#bSetP'); await p.click(`[data-lang="${l}"]`); await p.click('#bSetBk'); await p.click('#bRes'); await p.waitForTimeout(500); return p.evaluate(() => [document.getElementById('hTon').textContent, document.getElementById('hKr').textContent]); };
    await p.evaluate(() => { const D = window.__rcSim().D; D.tonnes = 1234.5; D.hist[4] = 1234.5; D.byMat.granitt = 1234.5; }); const H = [await hud('en'), await hud('de'), await hud('en'), await hud('de')];
    ok(/^1,23\d t$/.test(H[0][0]) && /^\$\d+,\d{3}$/.test(H[0][1]) && /^1\.23\d t$/.test(H[1][0]) && /^\$\d+\.\d{3}$/.test(H[1][1]) && /^1,23/.test(H[2][0]) && /^1\.23/.test(H[3][0]), 'mid-shift the panel goes 1,234 t → 1.234 t and back ' + JSON.stringify(H));
    await p.reload(); await p.waitForTimeout(600); ok(await p.evaluate(() => I18N.lang) === 'de', 'the choice is kept after a restart');
    ok(await p.evaluate(() => !('rc_lang' in Object.fromEntries(Object.entries((Studio.cloud.snapshot || (() => ({})))())))), 'the language is not in the cloud backup'); await p.close2(); }
  // 5. the kit's own dialogs
  { const p = await open(b, saves.mid(), { lang: 'de', track: true }); await p.evaluate(() => { Studio.ui.feedback(); }); await p.waitForTimeout(50); ok((await text(p, '#studioFeedback')).includes('Was hat dir gefallen?'), 'feedback box in German'); await p.click('#studioFeedback .s'); ok((await text(p, '#studioFeedback')).includes('Schreib erst ein paar Worte.'), 'and its warning'); await p.click('#studioFeedback .c');
    await p.evaluate(() => Studio.ui.statsAsk(true)); await p.waitForTimeout(50); ok(/Hilfst du uns/.test(await text(p, '#studioStatsAsk')), 'the stats question in German'); await p.click('#studioStatsAsk .n');
    await p.evaluate(() => { Studio.cloud.on = true; Studio.ui.cloud(); }); await p.waitForTimeout(50); ok(/Dein Wiederherstellungscode/.test(await text(p, '#studioCloud')), 'backup and restore code in German'); await p.click('#studioCloud .sk-go'); ok(/Der Code hat 12/.test(await text(p, '#studioCloud')), 'and its messages'); await p.click('#studioCloud .sk-back');
    await p.evaluate(() => Studio.toast('Purchases restored', 1500)); await p.waitForTimeout(50); ok(/Käufe wiederhergestellt/.test(await p.evaluate(() => document.body.innerText)), 'kit messages in German'); await p.close2(); }
  // ('null mm' is a fault in the English text of an armourstone order, not in the translation)
  // 6. every screen: complete in German, no leftover placeholders, nothing outside the screen
  { const miss = new Map(), left = [], enNum = new Set(); let n = 0;
    await tour(b, { lang: 'de', track: true, quick: true }, async (name, p) => { n++; for (const [t] of await p.evaluate(() => [...I18N.miss])) if (!/null mm/.test(t)) miss.set(t, name); const t = (await dump(p)).join('\n'); if (/\{[nr]?\d\}|¦|undefined/.test(t)) left.push(name);
      for (const l of await p.evaluate(() => (document.body.innerText + '\n' + [...window.__canvas].join('\n')).split('\n'))) { const x = l.replace(/Granite & Co|\d+\.\d+\.\d+/g, '').match(/\d,\d{3}(?!\d)|\d\.\d{1,2}(?![\d.])/); if (x) enNum.add(name + ': ' + l.slice(0, 90)); } });
    ok(n > 60 && !miss.size, `${n} screens, every text has a translation ` + [...miss].map(([t, w]) => w + ': ' + t).join(' | ')); ok(!left.length, 'no leftover placeholders ' + left.join()); ok(!enNum.size, 'no number in English format on any screen or sign ' + [...enNum].slice(0, 12).join(' | ')); }
  // 7. English as it was (needs an earlier build)
  if (process.env.OLD) { const run = async (html) => { const m = new Map(); await tour(b, { html, quick: true, lang: 'en' }, async (name, p) => m.set(name, (await dump(p)).filter(t => !/^(Language \/ Sprache|English|Deutsch \(Beta\))$/.test(t)))); return m; };
    const VOL = /^(wait|toggle|Overload|High load|Running|▲ High|waiting for rock|tipping|hauling|tipper|# t \/ load|Floodlights)/, A = await run(process.env.OLD), B = await run(); let diff = 0;
    for (const [k, v] of A) { const w = B.get(k) || [], shift = /shift|pause|tour/.test(k), f = (l) => shift || /report/.test(k) ? l.filter(t => /[a-z]{3}/.test(t) && !VOL.test(t)) : l, x = f(v), y = f(w), d = x.filter(t => !y.includes(t)).map(t => '- ' + t).concat(y.filter(t => !x.includes(t)).map(t => '+ ' + t)); if (d.length || (!shift && !/report/.test(k) && x.length !== y.length)) { diff++; console.log('   ' + k + ': ' + d.slice(0, 8).join(' | ')); } }
    ok(!diff, `English texts equal to ${process.env.OLD} on ${A.size - diff} of ${A.size} screens`); }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
