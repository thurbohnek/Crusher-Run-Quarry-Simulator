/* ===== Studio.grane kit: core =====
   One global, `Studio`, shared by every Studio.grane game. The build (build/studio-build.mjs) puts
   window.STUDIO_CONFIG (from studio.config.json) in front of these files.
   The game talks to the kit through Studio.* and tells the kit about itself through Studio.hooks (see README). */
(function(){
  const cfg=window.STUDIO_CONFIG||{};
  const S=window.Studio=window.Studio||{};
  S.cfg=cfg;
  S.kitVersion='1.4.18';
  S.demo=!!window.STUDIO_DEMO;

  /* ---- platform ---- */
  const cap=()=>window.Capacitor||null;
  S.native=(()=>{try{const C=cap();return !!(C&&(C.isNativePlatform?C.isNativePlatform():C.getPlatform&&C.getPlatform()!=='web'));}catch(e){return false;}})();
  S.platform=(()=>{try{const C=cap();const p=C&&C.getPlatform&&C.getPlatform();return p==='ios'||p==='android'?p:'web';}catch(e){return 'web';}})();
  S.ios=S.platform==='ios';S.android=S.platform==='android';S.web=S.platform==='web';
  /* ---- apps only ("webPlay": false in studio.config.json, Ørjan 7.12.2026): in a web browser the page shows where to
     get the app instead of the game. The rest of the page is stopped before the game script (<plaintext>), and S.demo
     keeps the kit's network parts (account, cloud, stats, live) quiet. Still playable on file:, localhost and with
     Studio.dev(true), so tests and development work as before. ---- */
  S.webBlocked=(()=>{if(cfg.webPlay!==false||S.native)return false;
    try{const l=location;if(l.protocol==='file:'||l.protocol==='about:'||!l.hostname||/^(localhost|127\.0\.0\.1|\[::1\])$/.test(l.hostname))return false;
      /* ?test turns the game on in this browser for good (Ørjan tests on his own phone/PC without an iPhone); ?test=0 turns it off */
      const m=/[?&]test(?:=([^&]*))?(?:&|$)/.exec(l.search),K=(cfg.storagePrefix||'')+'kit.webtest';
      if(m){if(m[1]==='0')localStorage.removeItem(K);else localStorage.setItem(K,'1');}
      if(localStorage.getItem(K)==='1')return false;
      if(localStorage.getItem((cfg.storagePrefix||'')+'kit.dev')==='1')return false;}catch(e){}
    return true;})();
  S.webLanding=()=>{
    const esc=t=>String(t||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    const ios=cfg.ios&&cfg.ios.appStoreId?'https://apps.apple.com/app/id'+cfg.ios.appStoreId:'';
    const and=cfg.android&&cfg.android.package&&cfg.android.playLive!==false?'https://play.google.com/store/apps/details?id='+cfg.android.package:'';
    const btn=(h,t)=>'<a href="'+h+'" style="display:block;margin:10px auto;max-width:280px;padding:14px 18px;border-radius:14px;background:#f4f1ea;color:#111;font-weight:800;text-decoration:none">'+t+'</a>';
    const soon=t=>'<div style="margin:10px auto;max-width:280px;padding:13px 18px;border-radius:14px;border:1px solid rgba(255,255,255,.25);color:#c9ccd2;font-weight:700">'+t+'</div>';
    const priv=(cfg.site&&cfg.site.privacy)||'privacy.html';
    document.title=cfg.fullName||cfg.name||document.title;
    document.body.innerHTML='<div style="position:fixed;inset:0;overflow:auto;background:'+esc(cfg.background||'#0b0d12')+';color:#f4f1ea;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center;padding:12vh 20px 40px;box-sizing:border-box">'
      +'<div style="font-size:13px;letter-spacing:.12em;color:#a2a6ad;margin-bottom:10px">STUDIO.GRANE</div>'
      +'<h1 style="font-size:30px;line-height:1.15;margin:0 0 12px">'+esc(cfg.fullName||cfg.name)+'</h1>'
      +'<p style="color:#c9ccd2;margin:0 auto 26px;max-width:340px">This game is played in the app on iPhone and Android.</p>'
      +(ios?btn(ios,'Download on the App Store'):'')
      +(and?btn(and,'Get it on Google Play'):soon('Android: coming soon to Google Play'))
      +'<p style="margin-top:34px;font-size:14px"><a href="'+esc(priv)+'" style="color:#a2a6ad">Privacy policy</a></p></div>';
    document.body.style.margin='0';
  };
  if(S.webBlocked){S.demo=true;
    try{document.write('<plaintext style="display:none">');}catch(e){}
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>S.webLanding());else S.webLanding();}

  /* Typing in a text field (restore code, feedback) must never reach the game's own key handlers on window,
     which may swallow letters like W/A/S/D/E as movement keys (Molten Mill, Dec 8 2026: restore code took only digits on iPhone). */
  try{for(const ev of ['keydown','keyup','keypress'])document.addEventListener(ev,e=>{const t=e.target;
    if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.isContentEditable))e.stopPropagation();});}catch(e){}

  /* a Capacitor plugin, or null (older app build without it, or the web) */
  S.plugin=n=>{try{const C=cap();if(!C||!C.Plugins||!C.Plugins[n])return null;if(C.isPluginAvailable&&!C.isPluginAvailable(n))return null;return C.Plugins[n];}catch(e){return null;}};
  /* is a native plugin compiled into this app build (works also before Capacitor has made the JS proxy) */
  S.hasNative=n=>{try{return (cap().PluginHeaders||[]).some(h=>h.name===n);}catch(e){return false;}};

  /* ---- small helpers ---- */
  S.log=(...a)=>{try{console.log('[studio]',...a);}catch(e){}};
  /* (1.4.13) Studio.haptic('light'|'medium'|'heavy'|'success'|'warning'|'error'): a short vibration in the app. Does nothing
     (returns false) on the web and in app versions without the Haptics plugin. The game keeps its own on/off switch. */
  let hapAt=0;
  S.canHaptic=()=>!!(S.native&&S.plugin('Haptics'));
  S.haptic=k=>{try{const H=S.native&&S.plugin('Haptics');if(!H)return false;const n=Date.now();if(n-hapAt<40)return true;hapAt=n;
    const no={success:'SUCCESS',warning:'WARNING',error:'ERROR'}[k];
    const p=no?H.notification({type:no}):H.impact({style:{medium:'MEDIUM',heavy:'HEAVY'}[k]||'LIGHT'});
    if(p&&p.catch)p.catch(()=>{});return true;}catch(e){return false;}};
  S.verNum=v=>{const p=String(v||'0').split('.').map(x=>parseInt(x,10)||0);return p[0]*1e6+(p[1]||0)*1e3+(p[2]||0);};
  S.sleep=ms=>new Promise(r=>setTimeout(r,ms));
  S.timeout=(p,ms,v)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(v),ms))]);
  S.signal=ms=>{try{return AbortSignal.timeout(ms);}catch(e){return undefined;}};
  /* the store/app version of this page: <meta name="studio-version"> written by the build */
  S.version=(()=>{try{const m=document.querySelector('meta[name="studio-version"]');return m&&m.content||cfg.version||'0';}catch(e){return cfg.version||'0';}})();

  /* ---- storage with the game's own prefix (cloud save copies exactly these keys) ---- */
  const P=cfg.storagePrefix||((cfg.id||'game')+'.');
  S.prefix=P;
  S.store={
    get(k,d){try{const v=localStorage.getItem(P+k);return v===null?(d===undefined?null:d):v;}catch(e){return d===undefined?null:d;}},
    set(k,v){try{if(v===null||v===undefined)localStorage.removeItem(P+k);else localStorage.setItem(P+k,String(v));}catch(e){}},
    json(k,d){try{const v=localStorage.getItem(P+k);return v===null?d:JSON.parse(v);}catch(e){return d;}},
    setJson(k,v){try{localStorage.setItem(P+k,JSON.stringify(v));}catch(e){}},
    keys(){const a=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf(P)===0)a.push(k);}}catch(e){}return a;}
  };
  /* keys the kit keeps for itself under the prefix and never sends to the cloud save */
  S.KIT_KEYS=['kit.session','kit.iap-tx','kit.iap-pending','kit.flags','kit.age','kit.wn-max','kit.dev','kit.iap-checked','kit.channel','kit.offline','kit.statsOff','kit.statsId','kit.statsOk','kit.seen','kit.noads','kit.replyCodes','kit.replySeen','kit.replyLog'];

  /* ---- events: Studio.on('adClosed', fn) ... ---- */
  const L={};
  S.on=(ev,fn)=>{(L[ev]=L[ev]||[]).push(fn);return()=>{L[ev]=(L[ev]||[]).filter(f=>f!==fn);};};
  S.emit=(ev,...a)=>{(L[ev]||[]).slice().forEach(f=>{try{f(...a);}catch(e){S.log('event',ev,e);}});};

  /* ---- hooks the game fills in (all optional; defaults are safe) ----
     isPlaying()      true while a round is running (no ads, no reload, no popups then)
     pause()/resume() pause the game while an ad shows
     canReload()      true when a quiet update may restart the page now (e.g. on the menu)
     grant(product)   give a bought product (called once per store transaction)
     owned(product)   a one-time product the player owns (restore on a new phone): set its flag, no coins again
     back()           Android back button; return true when the game handled it (false = app goes to background)
     deepLink(route)  open a screen for a deep link (moltenmill://shop, ?open=shop)
     toast(text)      show a short message (default: a small kit toast)
     audioReset()     rebuild the sound engine after a full-screen ad (iOS can leave it silent) */
  S.hooks=Object.assign({
    isPlaying:()=>false,pause:()=>{},resume:()=>{},canReload:()=>true,
    grant:()=>{},owned:()=>{},back:()=>false,deepLink:()=>{},audioReset:()=>{},toast:null
  },S.hooks||{});
  S.hook=(name,...a)=>{try{const f=S.hooks[name];return typeof f==='function'?f(...a):undefined;}catch(e){S.log('hook',name,e);return undefined;}};

  /* ---- (1.3.1) how hooked the player is: seconds actually played (hooks.isPlaying) and number of sessions ---- */
  S.play={start:Date.now(),sec:()=>+S.store.get('kit.ad.play','0')||0,sess:()=>+S.store.get('kit.ad.sess','0')||0};
  /* (1.4.9) a session = a start or a return after 30+ min away; reloads (live update, restore) and short app switches
     don't count. kit.seen is refreshed every 5 s while visible. */
  const SESS_GAP=30*60000,seen=()=>+S.store.get('kit.seen','0')||0;
  const newSess=()=>S.store.set('kit.ad.sess',String(S.play.sess()+1));
  if(Date.now()-seen()>SESS_GAP)newSess();
  S.store.set('kit.seen',String(Date.now()));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(Date.now()-seen()>SESS_GAP)newSess();S.store.set('kit.seen',String(Date.now()));}});
  setInterval(()=>{if(document.hidden)return;S.store.set('kit.seen',String(Date.now()));if(S.hook('isPlaying'))S.store.set('kit.ad.play',String(S.play.sec()+5));},5000);
  /* (1.3.1, Ørjan 6.12) ask for a rating only on a good moment, once the player is hooked: the store's own box,
     never a fallback page. Defaults (cfg.rate, Ørjan 9.12): 3rd session or later, 3 min played in total, not in the first minute of a session,
     at most every 60 days.
     Apple/Google decide themselves whether the box is really shown (Apple: max 3 times a year). */
  S.rateMoment=async kind=>{
    if(!S.native||!kind||kind==='loss')return false;const R=S.plugin('AppReview');if(!R)return false;
    const P=Object.assign({minMin:3,sessions:3,graceMin:1,gapDays:60},S.cfg.rate||{});
    if(S.play.sec()<P.minMin*60||S.play.sess()<P.sessions||Date.now()-S.play.start<P.graceMin*60000)return false;
    if(Date.now()-(+S.store.get('kit.rate.at','0')||0)<P.gapDays*864e5||S.hook('isPlaying'))return false;
    S.store.set('kit.rate.at',String(Date.now()));
    try{if(S.stats&&S.stats.event)S.stats.event('rate',{at:String(kind).slice(0,20)});}catch(e){}
    try{await R.requestReview();return true;}catch(e){return false;}};
  /* (1.4.12, Ørjan 14.12) The game's purchase, offered calmly on a good moment – not only hidden in Settings.
     The game sets hooks.offer = () => ({title, text, product}) or null (already owned / nothing to sell).
     Rules: player hooked (20 min played, 2nd session or later), not in the first 2 min of a session, never after a
     loss, at most once a day and at most 5 times in all, never while playing, only when the store has a price. */
  S.hooks.offer=S.hooks.offer||null;
  S.offerDue=kind=>{try{
    if(!kind||kind==='loss'||typeof S.hooks.offer!=='function'||S.hook('isPlaying'))return false;
    if(!(S.iap&&S.iap.ready&&S.iap.ready())||!S.play||S.play.sec()<20*60||S.play.sess()<2||Date.now()-S.play.start<2*60000)return false;
    const n=+S.store.get('kit.offer.n','0')||0,last=+S.store.get('kit.offer.at','0')||0;
    if(n>=5||Date.now()-last<20*3600000)return false;
    const o=S.hooks.offer();return !!(o&&o.product&&S.iap.price(o.product));}catch(e){return false;}};
  S.offer=()=>new Promise(res=>{try{
    const o=S.hooks.offer&&S.hooks.offer();if(!o||!o.product)return res(false);const pr=S.iap.price(o.product);if(!pr)return res(false);
    if(document.getElementById('studioOffer')||document.getElementById('studioReply'))return res(false);
    S.store.set('kit.offer.at',String(Date.now()));S.store.set('kit.offer.n',String((+S.store.get('kit.offer.n','0')||0)+1));
    try{if(S.stats&&S.stats.event)S.stats.event('offer',{p:o.product});}catch(e){}
    const w=document.createElement('div');w.id='studioOffer';
    w.style.cssText='position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483100;width:min(420px,92vw);box-sizing:border-box;padding:14px 16px 12px;border-radius:16px;background:rgba(16,19,48,.97);color:#fff;font:500 15px/1.35 system-ui,-apple-system,sans-serif;box-shadow:0 10px 36px rgba(0,0,0,.55);border:1px solid rgba(255,214,0,.6)';
    w.innerHTML='<div class="t" style="font-weight:800;font-size:17px;margin-bottom:4px"></div><div class="x" style="opacity:.85;font-size:14px;margin-bottom:10px"></div>'
      +'<div style="display:flex;gap:10px;justify-content:flex-end"><button class="n" style="border:0;border-radius:10px;padding:10px 14px;background:transparent;color:#cfd3ff;font:600 15px system-ui,sans-serif">No thanks</button>'
      +'<button class="b" style="border:0;border-radius:10px;padding:10px 16px;background:#FFD600;color:#111;font:800 15px system-ui,sans-serif"></button></div>';
    w.querySelector('.t').textContent=o.title||'Support the game';w.querySelector('.x').textContent=o.text||'';w.querySelector('.b').textContent=pr;
    ['pointerdown','touchstart','mousedown','keydown','click'].forEach(k=>w.addEventListener(k,e=>e.stopPropagation()));
    let done=false;const close=v=>{if(done)return;done=true;w.remove();res(v);};w._kitClose=()=>close(false);
    w.querySelector('.n').onclick=()=>close(false);
    w.querySelector('.b').onclick=async()=>{const b=w.querySelector('.b');b.disabled=true;b.textContent='Opening store…';let ok=false;
      try{ok=!!(await S.iap.buy(o.product));}catch(e){}close(ok);try{if(typeof o.after==='function')o.after(ok);}catch(e){}};
    document.body.appendChild(w);setTimeout(()=>close(false),30000);}catch(e){res(false);}});
  /* One call for every good moment (win, goal, record …): a full-screen ad if the ad rules allow it, otherwise maybe the
     store's own rating box. Never call it after a loss. */
  S.goodMoment=async kind=>{let shown=false;
    /* (1.4) the first good moment asks "share anonymous play stats?" (once) instead of an ad or rating box */
    try{if(S.ui&&S.ui.statsAskDue&&S.ui.statsAskDue(kind)){S.ui.statsAsk();return false;}}catch(e){}
    /* (1.4.12, Ørjan 14.12) the game's one purchase is offered now and then on a good moment, instead of an ad then */
    try{if(S.offerDue(kind)){await S.offer();return false;}}catch(e){}
    try{if(S.ads&&S.ads.moment)shown=await S.ads.moment(kind);}catch(e){}
    try{if(!shown)await S.rateMoment(kind);}catch(e){}
    return shown;};

  /* (1.4.11) Android back closes the kit's own dialogs first – in core, so it is there in every game; a game's own
     back handler calls Studio.kitBack() first and stops when it returns true (feedback, your stats, backup code, update bars).
     The stats question stays until the player answers it (back does nothing there). */
  S.kitBack=()=>{
    if(document.getElementById('studioStatsAsk'))return true;
    for(const id of ['studioReplies','studioReply','studioOffer','studioFeedback','studioCompare','studioCloud','studioUpd','studioStoreUpd']){const el=document.getElementById(id);
      if(el){try{el._kitClose?el._kitClose():el.remove();}catch(e){el.remove();}return true;}}
    return false;};
  /* ---- a plain toast, used when the game has none ---- */
  S.toast=(text,ms)=>{
    if(typeof S.hooks.toast==='function'){try{return S.hooks.toast(text,ms);}catch(e){}}
    try{let t=document.getElementById('studioToast');
      if(!t){t=document.createElement('div');t.id='studioToast';
        t.style.cssText='position:fixed;left:50%;top:calc(64px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:2147483000;max-width:86vw;padding:10px 16px;border-radius:12px;background:rgba(16,19,26,.94);color:#fff;font:600 15px/1.3 system-ui,sans-serif;text-align:center;pointer-events:none;transition:opacity .25s;opacity:0';
        document.body.appendChild(t);}
      t.textContent=text;t.style.opacity='1';clearTimeout(S._toastT);S._toastT=setTimeout(()=>{t.style.opacity='0';},ms||2200);}catch(e){}
  };

  /* developer mode on this phone (test ads, logs): Studio.dev(true) from the console or a hidden menu */
  S.isDev=()=>S.store.get('kit.dev','')==='1';
  S.dev=on=>S.store.set('kit.dev',on?'1':null);
})();
