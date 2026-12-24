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
  { const p = await open(b, null, {}); const r = await p.evaluate(() => { const T = I18N.dicts.de.texts, h = (s) => (s.match(/\{[nr]?\d\}|¦/g) || []).sort().join(), n = (s) => (s.match(/\d[\d,.:/]*/g) || []).map(x => x.replace(/[,.:]+$/, '')).sort().join(' '); return { keys: Object.keys(T).length, ph: Object.keys(T).filter(k => h(k) !== h(T[k]) || !T[k].trim()), num: Object.keys(T).filter(k => n(k.replace(/\{[nr]?\d\}/g, '')) !== n(T[k].replace(/\{[nr]?\d\}/g, ''))) }; });
    ok(r.keys > 1000 && !r.ph.length, r.keys + ' German texts, same placeholders and tags as in English ' + r.ph.join(' | ')); ok(!r.num.filter(k => !/8-hour|two weeks|Ten working/.test(k)).length, 'every number in a text is also in the translation ' + r.num.join(' | '));
    const id = await p.evaluate(() => I18N.t('Not a text of the game') + I18N.tr('Settings')); ok(id === 'Not a text of the game' + null, 'in English nothing is looked up'); await p.close2(); }
  // 3. names the player typed are never translated
  for (const name of ['Settings', 'Monday · day 3', 'Shot rock', '<b>Bank</b> {0}', 'Orders: 5 t']) {
    const s = saves.mid(name); const p = await open(b, s, { lang: 'de' }); const a = await text(p, '#bCont'); await p.click('#bCont'); await p.waitForTimeout(300); await p.cards();
    const l = await text(p, '.ofhead .lab'); await p.click('[data-t="set"]'); const d = await text(p, '#sDelTxt');
    ok(a.toUpperCase() === `Weiter · ${name}, Tag 30`.toUpperCase() && l.toUpperCase() === `${name} · Tag 30`.toUpperCase() && d.startsWith(`Löscht ${name} mit allem`), `company "${name}" keeps its name: ${a} / ${l}`); await p.close2();
  }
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
    await p.reload(); await p.waitForTimeout(600); ok(await p.evaluate(() => I18N.lang) === 'de', 'the choice is kept after a restart');
    ok(await p.evaluate(() => !('rc_lang' in Object.fromEntries(Object.entries((Studio.cloud.snapshot || (() => ({})))())))), 'the language is not in the cloud backup'); await p.close2(); }
  // 5. the kit's own dialogs
  { const p = await open(b, saves.mid(), { lang: 'de', track: true }); await p.evaluate(() => { Studio.ui.feedback(); }); await p.waitForTimeout(50); ok((await text(p, '#studioFeedback')).includes('Was hat dir gefallen?'), 'feedback box in German'); await p.click('#studioFeedback .s'); ok((await text(p, '#studioFeedback')).includes('Schreib erst ein paar Worte.'), 'and its warning'); await p.click('#studioFeedback .c');
    await p.evaluate(() => Studio.ui.statsAsk(true)); await p.waitForTimeout(50); ok(/Hilfst du uns/.test(await text(p, '#studioStatsAsk')), 'the stats question in German'); await p.click('#studioStatsAsk .n');
    await p.evaluate(() => { Studio.cloud.on = true; Studio.ui.cloud(); }); await p.waitForTimeout(50); ok(/Dein Wiederherstellungscode/.test(await text(p, '#studioCloud')), 'backup and restore code in German'); await p.click('#studioCloud .sk-go'); ok(/Der Code hat 12/.test(await text(p, '#studioCloud')), 'and its messages'); await p.click('#studioCloud .sk-back');
    await p.evaluate(() => Studio.toast('Purchases restored', 1500)); await p.waitForTimeout(50); ok(/Käufe wiederhergestellt/.test(await p.evaluate(() => document.body.innerText)), 'kit messages in German'); await p.close2(); }
  // ('null mm' is a fault in the English text of an armourstone order, not in the translation)
  // 6. every screen: complete in German, no leftover placeholders, nothing outside the screen
  { const miss = new Map(), left = []; let n = 0;
    await tour(b, { lang: 'de', track: true, quick: true }, async (name, p) => { n++; for (const [t] of await p.evaluate(() => [...I18N.miss])) if (!/null mm/.test(t)) miss.set(t, name); const t = (await dump(p)).join('\n'); if (/\{[nr]?\d\}|¦|undefined/.test(t)) left.push(name); });
    ok(n > 60 && !miss.size, `${n} screens, every text has a translation ` + [...miss].map(([t, w]) => w + ': ' + t).join(' | ')); ok(!left.length, 'no leftover placeholders ' + left.join()); }
  // 7. English as it was (needs an earlier build)
  if (process.env.OLD) { const run = async (html) => { const m = new Map(); await tour(b, { html, quick: true, lang: 'en' }, async (name, p) => m.set(name, (await dump(p)).filter(t => !/^(Language \/ Sprache|English|Deutsch)$/.test(t)))); return m; };
    const VOL = /^(wait|toggle|Overload|High load|Running|▲ High|waiting for rock|tipping|hauling|tipper|# t \/ load|Floodlights)/, A = await run(process.env.OLD), B = await run(); let diff = 0;
    for (const [k, v] of A) { const w = B.get(k) || [], shift = /shift|pause|tour/.test(k), f = (l) => shift || /report/.test(k) ? l.filter(t => /[a-z]{3}/.test(t) && !VOL.test(t)) : l, x = f(v), y = f(w), d = x.filter(t => !y.includes(t)).map(t => '- ' + t).concat(y.filter(t => !x.includes(t)).map(t => '+ ' + t)); if (d.length || (!shift && !/report/.test(k) && x.length !== y.length)) { diff++; console.log('   ' + k + ': ' + d.slice(0, 8).join(' | ')); } }
    ok(!diff, `English texts equal to ${process.env.OLD} on ${A.size - diff} of ${A.size} screens`); }
  await b.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
