/* ===== Studio.grane kit: core =====
   One global, `Studio`, shared by every Studio.grane game. The build (build/studio-build.mjs) puts
   window.STUDIO_CONFIG (from studio.config.json) in front of these files.
   The game talks to the kit through Studio.* and tells the kit about itself through Studio.hooks (see README). */
(function(){
  const cfg=window.STUDIO_CONFIG||{};
  const S=window.Studio=window.Studio||{};
  S.cfg=cfg;
  S.kitVersion='1.3.1';
  S.demo=!!window.STUDIO_DEMO;

  /* ---- platform ---- */
  const cap=()=>window.Capacitor||null;
  S.native=(()=>{try{const C=cap();return !!(C&&(C.isNativePlatform?C.isNativePlatform():C.getPlatform&&C.getPlatform()!=='web'));}catch(e){return false;}})();
  S.platform=(()=>{try{const C=cap();const p=C&&C.getPlatform&&C.getPlatform();return p==='ios'||p==='android'?p:'web';}catch(e){return 'web';}})();
  S.ios=S.platform==='ios';S.android=S.platform==='android';S.web=S.platform==='web';
  /* a Capacitor plugin, or null (older app build without it, or the web) */
  S.plugin=n=>{try{const C=cap();if(!C||!C.Plugins||!C.Plugins[n])return null;if(C.isPluginAvailable&&!C.isPluginAvailable(n))return null;return C.Plugins[n];}catch(e){return null;}};
  /* is a native plugin compiled into this app build (works also before Capacitor has made the JS proxy) */
  S.hasNative=n=>{try{return (cap().PluginHeaders||[]).some(h=>h.name===n);}catch(e){return false;}};

  /* ---- small helpers ---- */
  S.log=(...a)=>{try{console.log('[studio]',...a);}catch(e){}};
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
  S.KIT_KEYS=['kit.session','kit.iap-tx','kit.iap-pending','kit.flags','kit.age','kit.wn-max','kit.dev','kit.iap-checked','kit.channel','kit.offline','kit.statsOff','kit.statsId'];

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
  S.store.set('kit.ad.sess',String(S.play.sess()+1));
  setInterval(()=>{if(S.hook('isPlaying')&&!document.hidden)S.store.set('kit.ad.play',String(S.play.sec()+5));},5000);
  /* (1.3.1, Ørjan 6.12) ask for a rating only on a good moment, once the player is hooked: the store's own box,
     never a fallback page. Defaults (cfg.rate): 15 min played, 2nd session, not in the first 2 min, at most every 60 days.
     Apple/Google decide themselves whether the box is really shown (Apple: max 3 times a year). */
  S.rateMoment=async kind=>{
    if(!S.native||!kind||kind==='loss')return false;const R=S.plugin('AppReview');if(!R)return false;
    const P=Object.assign({minMin:15,sessions:2,graceMin:2,gapDays:60},S.cfg.rate||{});
    if(S.play.sec()<P.minMin*60||S.play.sess()<P.sessions||Date.now()-S.play.start<P.graceMin*60000)return false;
    if(Date.now()-(+S.store.get('kit.rate.at','0')||0)<P.gapDays*864e5||S.hook('isPlaying'))return false;
    S.store.set('kit.rate.at',String(Date.now()));
    try{if(S.stats&&S.stats.event)S.stats.event('rate',{at:String(kind).slice(0,20)});}catch(e){}
    try{await R.requestReview();return true;}catch(e){return false;}};
  /* One call for every good moment (win, goal, record …): a full-screen ad if the ad rules allow it, otherwise maybe the
     store's own rating box. Never call it after a loss. */
  S.goodMoment=async kind=>{let shown=false;
    try{if(S.ads&&S.ads.moment)shown=await S.ads.moment(kind);}catch(e){}
    try{if(!shown)await S.rateMoment(kind);}catch(e){}
    return shown;};

  /* ---- a plain toast, used when the game has none ---- */
  S.toast=(text,ms)=>{
    if(typeof S.hooks.toast==='function'){try{return S.hooks.toast(text,ms);}catch(e){}}
    try{let t=document.getElementById('studioToast');
      if(!t){t=document.createElement('div');t.id='studioToast';
        t.style.cssText='position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483000;max-width:86vw;padding:10px 16px;border-radius:12px;background:rgba(16,19,26,.94);color:#fff;font:600 15px/1.3 system-ui,sans-serif;text-align:center;pointer-events:none;transition:opacity .25s;opacity:0';
        document.body.appendChild(t);}
      t.textContent=text;t.style.opacity='1';clearTimeout(S._toastT);S._toastT=setTimeout(()=>{t.style.opacity='0';},ms||2200);}catch(e){}
  };

  /* developer mode on this phone (test ads, logs): Studio.dev(true) from the console or a hidden menu */
  S.isDev=()=>S.store.get('kit.dev','')==='1';
  S.dev=on=>S.store.set('kit.dev',on?'1':null);
})();
