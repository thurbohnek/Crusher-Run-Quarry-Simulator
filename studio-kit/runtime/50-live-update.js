/* ===== Studio kit: live updates in the apps (from Stable 1120 iOS + 2009 Android) =====
   The apps carry the game inside them and fetch newer builds from cfg.site.live (studio.grane.app/<game>/), so one
   push to the website updates the iPhone and Android apps without a new store version.
   A downloaded page is only used when it
   - is this game (<meta name="studio-game" content="<id>">) and a real build (has <meta name="studio-version">),
   - is not older than the running one, and
   - needs no native plugin this app build lacks (<meta name="studio-native" content="AdMob,Purchases">).
   It is used at once if found right after start (or after a while away) while canReload() is true, otherwise the next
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
  let busy=false,cur=null,freshUntil=Date.now()+30000,hiddenAt=0;
  const hash=async t=>{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return Array.from(new Uint8Array(b).slice(0,10),x=>x.toString(16).padStart(2,'0')).join('');};
  const meta=(t,n)=>{const m=t.match(new RegExp('<meta name="'+n+'" content="([^"]*)"'));return m?m[1]:null;};
  const nativeOk=t=>{const m=meta(t,'studio-native');return !m||m.split(',').map(s=>s.trim()).filter(Boolean).every(S.hasNative);};
  const canReload=()=>!S.hook('isPlaying')&&S.hook('canReload')!==false;
  async function current(){if(cur)return cur;const r=await fetch('/index.html',{cache:'no-store'});return cur=await hash(await r.text());}
  L.apply=async function(){const r=L.ready;if(!r)return;L.ready=null;try{try{S.intro&&S.intro.skipNext();}catch(e){}await WV.setServerBasePath({path:r.path});}catch(e){log('apply',e&&e.message);}};
  L.check=async function(force){
    if(busy||(L.ready&&!force)||navigator.onLine===false)return false;busy=true;
    try{const ac=new AbortController(),to=setTimeout(()=>ac.abort(),20000);
      const r=await fetch(url(),{cache:'no-store',signal:ac.signal});clearTimeout(to);if(!r.ok){log('http',r.status);return false;}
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
      if(Date.now()<freshUntil&&canReload()){log('apply now');L.apply();}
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
  setTimeout(()=>L.check(),4000);setInterval(()=>L.check(),10*60*1000);
  L.state='on';
})();
