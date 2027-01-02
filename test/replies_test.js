// Replies to feedback, the whole way in the real build with a mocked server: nothing asked before feedback, a code goes along,
// no card while canShowReply says no, the card once in the office, and a server without the function (404) does no harm.
const { chromium } = require('playwright'), fs = require('fs'); let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch(), html = fs.readFileSync('index.html', 'utf8');
  for (const [lang, dead] of [['en', false], ['de', false], ['en', true]]) {
    console.log('--', lang, dead ? 'no function on the server' : '');
    const c = await b.newContext({ viewport: { width: 360, height: 640 } }), p = await c.newPage(), er = [], rpc = [], sent = []; let unread = true;
    p.on('pageerror', e => er.push(e.message));
    await c.addInitScript(l => { Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }); // the kit sends nothing from a test browser or localhost; every request is caught below
      localStorage.setItem('rc_lang', l); localStorage.setItem('rc_look_card', '1'); }, lang);
    await p.route('**/*', r => { const u = r.request().url(); if (u === 'https://studio.grane.app/crusher/beta/?test') return r.fulfill({ contentType: 'text/html', body: html });
      if (/rpc\/studio_/.test(u)) { const n = u.split('/').pop(); rpc.push([n, r.request().postDataJSON()]);
        if (/repl/.test(n)) { if (dead) return r.fulfill({ status: 404, json: { message: 'no function' } });
          if (n === 'studio_my_replies') return r.fulfill({ json: unread ? [{ id: 7, text: 'Thank you! <img src=x>', created_at: 'x' }] : [] }); unread = false; } return r.fulfill({ status: 204, body: '' }); }
      if (r.request().method() === 'POST') sent.push(r.request().postData() || ''); return r.abort(); });
    await p.goto('https://studio.grane.app/crusher/beta/?test'); await p.waitForTimeout(1500);
    await p.evaluate(() => Studio.replies.check(true)); ok(!rpc.some(x => /repl/.test(x[0])), 'nothing is asked before feedback');
    await p.evaluate(() => Studio.ui.feedback()); await p.waitForTimeout(200);
    const box = await p.evaluate(() => document.getElementById('studioFeedback').innerText); ok(/reply here|antworten wir/i.test(box), 'the box says we may reply');
    await p.fill('#studioFeedback textarea', 'The game is slow'); await p.evaluate(() => document.querySelector('#studioFeedback .s').click()); await p.waitForTimeout(800); await p.evaluate(() => Studio.kitBack());
    const code = await p.evaluate(() => Studio.replies.codes()[0]); ok(/^[0-9a-f]{40}$/.test(code || ''), 'a code is kept on the phone');
    ok((sent.join() + JSON.stringify(rpc)).includes(code), 'the same code goes along with the message');
    await p.evaluate(() => { window.__c = Studio.hooks.canShowReply; Studio.hooks.canShowReply = () => false; }); await p.evaluate(() => Studio.replies.check(true)); await p.waitForTimeout(2500);
    ok(!await p.$('#studioReply'), 'no card while the game says no');
    await p.evaluate(() => { Studio.hooks.canShowReply = window.__c; }); await p.waitForTimeout(2500);
    if (dead) ok(!await p.$('#studioReply'), 'no card, and the game goes on');
    else { ok(!!await p.$('#studioReply') && !await p.$('#studioReply img'), 'the card comes, as text only'); await p.waitForTimeout(900);
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + lang + '.png' });
      await p.evaluate(() => document.querySelector('#studioReply .o').click()); await p.waitForTimeout(400); ok(rpc.some(x => x[0] === 'studio_reply_read' && x[1].p_id === 7), 'marked as read');
      await p.evaluate(() => Studio.replies.check(true)); await p.waitForTimeout(2500); ok(!await p.$('#studioReply'), 'not shown again'); }
    ok(!er.length, 'no errors ' + er); await c.close();
  }
  await b.close(); console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
})();
