/* ===== Studio kit: live updates in the apps (from Stable 1120 iOS + 2009 Android) =====
   The apps carry the game inside them and fetch newer builds from cfg.site.live (studio.grane.app/<game>/), so one
   push to the website updates the iPhone and Android apps without a new store version.
   A downloaded page is only used when it
   - is this game (<meta name="studio-game" content="<id>">) and a real build (has <meta name="studio-version">),
   - is not older than the running one, and
   - needs no native plugin this app build lacks (<meta name="studio-native" content="AdMob,Purchases">).
   It is used at once if found within 30 s of start (or of coming back after a while away) – the game is saved first –
   unless the game's canReload hook says no; otherwise the next
   time the app goes to the background between rounds. Installing a new store version starts from its own game again.
   Needs the Filesystem and WebView plugins (in every kit app build). Studio.live.channel('beta') switches to
   <live>beta/ (developer phones). */
(function(){
  const S=window.Studio;
  const L=S.live={ready:null,state:'off'};
  if(!(S.ios||S.android)||!S.cfg.site||!S.cfg.site.live||S.demo)return;
  const log=(...a)=>S.log('[live]',...a);
  if(!S.hasNative('Filesystem')||!S.hasNative('WebView')){L.state='no plugins';return;}
  const call=(p,m)=>o=>window.Capacitor.nativePromise(p,m,o||{});
  const FS={writeFile:call('Filesystem','writeFile'),getUri:call('Filesystem','getUri'),readdir:call('Filesystem','readdir'),rmdir:call('Filesystem','rmdir')},
    WV={setServerBasePath:call('WebView','setServerBasePath'),getServerBasePath:call('WebView','getServerBasePath'),persistServerBasePath:call('WebView','persistServerBasePath')};
  const SNAP=S.ios?'NoCloud/ionic_built_snapshots':'snapshots',DIR=S.ios?'LIBRARY':'DATA';
  const url=()=>{const b=S.cfg.site.live.replace(/\/?$/,'/');return S.store.get('kit.channel','')==='beta'?b+'beta/':b;};
  /* (1.4.10) an app whose own web origin IS the live host (Crusher Android: server.hostname studio.grane.app) never reaches
     the website – the app serves those requests from its own files. site.livePageAndroid / site.livePageIos is then the
     full address of the same page somewhere else (e.g. raw.githubusercontent.com of the Stable repo). */
  const page=()=>{const o=S.android?S.cfg.site.livePageAndroid:S.ios?S.cfg.site.livePageIos:null;if(!o)return url();return S.store.get('kit.channel','')==='beta'?o.replace(/index\.html$/,'beta/index.html'):o;};
  let busy=false,cur=null,freshUntil=Date.now()+30000,hiddenAt=0;
  const hash=async t=>{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return Array.from(new Uint8Array(b).slice(0,10),x=>x.toString(16).padStart(2,'0')).join('');};
  const meta=(t,n)=>{const m=t.match(new RegExp('<meta name="'+n+'" content="([^"]*)"'));return m?m[1]:null;};
  const nativeOk=t=>{const m=meta(t,'studio-native');return !m||m.split(',').map(s=>s.trim()).filter(Boolean).every(S.hasNative);};
  const canReload=()=>!S.hook('isPlaying')&&S.hook('canReload')!==false&&!(S.ads&&S.ads.busy);
  async function current(){if(cur)return cur;const r=await fetch('/index.html',{cache:'no-store'});return cur=await hash(await r.text());}
  L.apply=async function(){const r=L.ready;if(!r)return;L.ready=null;try{try{S.intro&&S.intro.skipNext();}catch(e){}await WV.setServerBasePath({path:r.path});}catch(e){log('apply',e&&e.message);}};
  L.check=async function(force){
    if(busy||(L.ready&&!force)||navigator.onLine===false)return false;busy=true;
    try{const ac=new AbortController(),to=setTimeout(()=>ac.abort(),20000);
      /* (1.4.14) no-cache, not no-store: the server is still asked every time, but answers 304 when nothing changed, so the page is not downloaded again every ten minutes */
      const r=await fetch(page(),{cache:'no-cache',signal:ac.signal});clearTimeout(to);if(!r.ok){log('http',r.status);return false;}
      const t=await r.text();
      if(meta(t,'studio-game')!==S.cfg.id){log('not this game');return false;}
      const v=meta(t,'studio-version');
      if(!v||!nativeOk(t)||(!force&&S.verNum(v)<S.verNum(S.version))){log('skipped',v,S.version);return false;}
      const h=await hash(t);if(!force&&h===await current()){L.state='up to date';return false;}
      const dir=SNAP+'/s'+h;
      await FS.writeFile({path:dir+'/index.html',data:t,directory:DIR,encoding:'utf8',recursive:true});
      const {uri}=await FS.getUri({path:dir,directory:DIR});
      L.ready={path:decodeURIComponent(new URL(uri).pathname).replace(/\/+$/,''),version:v};L.state='ready '+v;log('ready',v);
      if(force)return true;
      /* (1.4.8) right after start (or after a while away) the player has barely started: save and switch at once, even if the
         game counts as "playing" when the game has a canReload hook that says yes (idle games); without the hook only
         when not playing (round-based games) */
      if(Date.now()<freshUntil&&!(S.ads&&S.ads.busy)&&(typeof S.hooks.canReload==='function'?S.hook('canReload')!==false:!S.hook('isPlaying'))){log('apply now');L.restartNow();}
      return true;
    }catch(e){log('error',e&&e.message);return false;}finally{busy=false;}};
  L.channel=async function(ch){S.store.set('kit.channel',ch==='beta'?'beta':null);L.ready=null;
    const ok=await L.check(true);if(ok)L.apply();else{S.toast('Could not load it. Check the connection and try again.',3000);S.store.set('kit.channel',ch==='beta'?null:'beta');}};
  /* on every start: remember the version now running, remove older downloads */
  (async()=>{try{const {path}=await WV.getServerBasePath();const inSnap=path&&path.indexOf(SNAP.split('/').pop()+'/')>=0;
    if(inSnap)await WV.persistServerBasePath();
    const keep=inSnap?path.replace(/\/+$/,'').split('/').pop():'';
    const {files}=await FS.readdir({path:SNAP,directory:DIR});
    for(const f of files||[]){const n=typeof f==='string'?f:f.name;if(n&&n!==keep)await FS.rmdir({path:SNAP+'/'+n,directory:DIR,recursive:true}).catch(()=>{});}
  }catch(e){}})();
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){hiddenAt=Date.now();if(L.ready&&canReload())L.apply();}
    else{if(hiddenAt&&Date.now()-hiddenAt>=60000)freshUntil=Date.now()+30000;L.check();}});
  setTimeout(()=>L.check(),1500);setInterval(()=>L.check(),10*60*1000);

  /* ---- (1.4.6, Ørjan 9.12) tell the player about updates ----
     a) a downloaded game update could not be used yet (the player was playing): a small bar "Update ready · Restart".
        Restart saves first (the game's pagehide/save hook), Later keeps playing – it is used the next time the app is in
        the background, as before.
     b) a newer app version is in the store (<live>/app.json = {"ios":"1.0.9","android":"1.0.9"}, written when a store
        version is approved): "New version in the App Store/Google Play · Update / Later" once per version. */
  const bar=(id,text,yes,onYes,onNo)=>{try{if(document.getElementById(id))return;const d=document.createElement('div');d.id=id;
      d.style.cssText='position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:2147482500;display:flex;gap:8px;align-items:center;max-width:94vw;padding:8px 10px 8px 14px;border-radius:14px;background:rgba(16,19,48,.96);color:#fff;font:600 14px/1.3 system-ui,-apple-system,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45);border:1px solid rgba(255,214,0,.55)';
      const t=document.createElement('span');t.textContent=text;t.style.flex='1';
      const b=document.createElement('button');b.textContent=yes;b.style.cssText='border:0;border-radius:10px;padding:8px 12px;background:#FFD600;color:#111;font:800 14px system-ui,sans-serif';
      const n=document.createElement('button');n.textContent='Later';n.style.cssText='border:0;border-radius:10px;padding:8px 10px;background:transparent;color:#cfd3ff;font:600 14px system-ui,sans-serif';
      const stop=e=>{e.stopPropagation();};['pointerdown','touchstart','mousedown','keydown'].forEach(k=>d.addEventListener(k,stop));
      b.onclick=e=>{e.stopPropagation();d.remove();onYes&&onYes();};n.onclick=e=>{e.stopPropagation();d.remove();onNo&&onNo();};
      d._kitClose=()=>n.click();d.append(t,b,n);document.body.appendChild(d);}catch(e){}};
  L.restartNow=()=>{try{S.hook('save');}catch(e){}try{window.dispatchEvent(new Event('pagehide'));}catch(e){}setTimeout(()=>L.apply(),400);};
  let readyShown=null;
  setInterval(()=>{const r=L.ready;if(!r||readyShown===r||document.hidden||S.hook('canReload')===false)return;
    if(Date.now()<freshUntil)return;/* right after start it is used at once if it can be */
    readyShown=r;bar('studioUpd','Game update ready','Restart',()=>L.restartNow(),null);},5000);
  const appVersion=async()=>{try{const A=S.plugin('App');if(A&&A.getInfo){const i=await A.getInfo();if(i&&i.version)return i.version;}}catch(e){}return S.cfg.version||S.version;};
  L.checkStore=async function(){try{if(navigator.onLine===false)return;
      const r=await fetch(S.cfg.site.live.replace(/\/?$/,'/')+'app.json',{cache:'no-store'});if(!r.ok)return;
      const j=await r.json();const latest=j&&j[S.ios?'ios':'android'];if(!latest)return;
      const mine=await appVersion();L.store={latest,mine};
      if(S.verNum(latest)<=S.verNum(mine)||S.store.get('kit.updLater','')===latest)return;
      const url=S.ios?(S.cfg.ios&&S.cfg.ios.appStoreId?'https://apps.apple.com/app/id'+S.cfg.ios.appStoreId:''):(S.cfg.android&&S.cfg.android.package?'https://play.google.com/store/apps/details?id='+S.cfg.android.package:'');if(!url)return;
      bar('studioStoreUpd','New version '+latest+' in the '+(S.ios?'App Store':'Google Play'),'Update',
        ()=>{try{window.open(url,'_blank','noopener');}catch(e){location.href=url;}},()=>S.store.set('kit.updLater',latest));
    }catch(e){log('store check',e&&e.message);}};
  setTimeout(()=>L.checkStore(),8000);setInterval(()=>L.checkStore(),60*60*1000);
  L.state='on';
})();
