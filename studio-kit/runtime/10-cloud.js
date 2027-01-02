/* ===== Studio kit: player account and cloud save (Supabase) =====
   From Stable (1040-supabase-backend.js), made game-neutral. Every player gets an anonymous Supabase login.
   - Studio.cloud.rest / rpc talk to the database with that login.
   - The game's saved data (every localStorage key with the game's prefix, except the kit's own) is copied to the
     table studio_saves on the server: when real progress changed (at most every 5 minutes) and every time the
     app goes to the background. Each save has a 12-character restore code that moves the progress to a new phone.
   Lessons from Stable, kept here:
   - the session promise waits one tick before its finally, or a still-valid token was never renewed (Nov 10);
   - two refreshes at the same time: use the token the other one got (Oct 24);
   - a deleted account (foreign-key error 409) starts a fresh anonymous player once (Oct 12);
   - a hanging request (network switch, background) times out instead of blocking the session. */
(function(){
  const S=window.Studio,cfg=S.cfg.supabase||{};
  const K='kit.session';
  const C=S.cloud={on:false,s:null,busy:null,code:null,last:null,lastCore:null};
  C.on=(()=>{try{
    if(S.demo||!cfg.url||!cfg.key)return false;
    if(window.claude&&typeof window.claude.use==='function')return false;
    if(/claude/i.test(location.hostname))return false;
    if(S.store.get('kit.offline','')==='1')return false;
    return location.protocol==='https:'||location.protocol==='capacitor:'||(S.native&&location.protocol==='http:');
  }catch(e){return false;}})();

  C.loadS=()=>S.store.json(K,null);
  C.keepS=j=>{C.s={at:j.access_token,rt:j.refresh_token,exp:Date.now()+(+j.expires_in||3600)*1000,uid:j.user&&j.user.id||(C.s&&C.s.uid)};S.store.setJson(K,C.s);};
  C.auth=async function(path,body){
    const r=await fetch(cfg.url+'/auth/v1/'+path,{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:S.signal(12000)});
    const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.msg||j.error_description||j.message||'auth '+r.status),{status:r.status});return j;};
  const fresh=x=>x&&x.at&&x.exp-Date.now()>60e3;
  const fatal=e=>e.status&&e.status<500&&e.status!==429;   /* a dead refresh token (not a network problem) */
  C.session=function(){
    if(fresh(C.s))return Promise.resolve(C.s);
    if(C.busy)return C.busy;
    C.busy=(async()=>{await 0;try{
      if(C.beforeAuth)try{await C.beforeAuth;}catch(e){}
      const old=C.s||C.loadS();
      if(fresh(old)){C.s=old;return old;}
      if(old&&old.rt){try{C.keepS(await C.auth('token?grant_type=refresh_token',{refresh_token:old.rt}));return C.s;}
        catch(e){if(!fatal(e))throw e;
          const now=C.loadS();if(now&&now.rt!==old.rt&&fresh(now)){C.s=now;return now;}
          await S.sleep(1500);
          const again=C.loadS()||old;if(again.rt!==old.rt&&fresh(again)){C.s=again;return again;}
          try{C.keepS(await C.auth('token?grant_type=refresh_token',{refresh_token:again.rt||old.rt}));return C.s;}
          catch(e2){if(!fatal(e2))throw e2;}}}
      C.keepS(await C.auth('signup',{data:{game:S.cfg.id||''}}));S.emit('newPlayer');return C.s;
    }finally{C.busy=null;}})();
    return C.busy;};
  C.uid=()=>C.s&&C.s.uid||null;

  C.rest=async function(path,o){o=o||{};const s=await C.session();
    const h={apikey:cfg.key,Authorization:'Bearer '+s.at,'Content-Type':'application/json'};if(o.prefer)h.Prefer=o.prefer;
    const r=await fetch(cfg.url+'/rest/v1/'+path,{method:o.method||'GET',headers:h,body:o.body!==undefined?JSON.stringify(o.body):undefined,keepalive:!!o.keepalive,signal:o.keepalive?undefined:S.signal(15000)});
    if(r.status===401&&!o.retry){if(C.s&&C.s.at===s.at){C.s.exp=0;S.store.setJson(K,C.s);}return C.rest(path,Object.assign({},o,{retry:1}));}
    if(!r.ok){const t=await r.text().catch(()=>'');
      if(r.status===409&&/23503|foreign key/i.test(t)&&!o.fresh){C.s=null;C.busy=null;S.store.set(K,null);return C.rest(path,Object.assign({},o,{retry:1,fresh:1}));}
      throw Object.assign(new Error(t||'rest '+r.status),{status:r.status});}
    const t=await r.text();return t?JSON.parse(t):null;};
  C.rpc=(fn,args,o)=>C.rest('rpc/'+fn,Object.assign({method:'POST',body:Object.assign({p_game:S.cfg.id||''},args||{})},o||{}));
  /* the edge functions (e.g. studio-iap-grant) */
  C.fn=async function(name,body,ms){const s=await C.session();
    const r=await fetch(cfg.url+'/functions/v1/'+name,{method:'POST',headers:{apikey:cfg.key,Authorization:'Bearer '+s.at,'Content-Type':'application/json'},body:JSON.stringify(Object.assign({game:S.cfg.id||''},body||{})),signal:S.signal(ms||25000)});
    const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error((j.error||name+' '+r.status)+(j.why?' '+j.why:'')),{status:r.status});return j;};

  /* ---- cloud save ---- */
  const skip=k=>S.KIT_KEYS.some(x=>k===S.prefix+x)||(S.cloud.skip||[]).some(x=>k===S.prefix+x);
  C.skip=[];   /* the game may add its own keys that must stay on the phone, e.g. Studio.cloud.skip.push('zoom') */
  C.snapshot=function(){const d={};S.store.keys().filter(k=>!skip(k)).sort().forEach(k=>{try{d[k]=localStorage.getItem(k);}catch(e){}});return d;};
  /* the part that ticks all the time (play-time counters) can be left out of "has anything changed" */
  C.noisy=[];
  const core=d=>{const c=Object.assign({},d);C.noisy.forEach(k=>delete c[S.prefix+k]);return JSON.stringify(c);};
  C.sync=async function(keepalive){
    if(!C.on)return false;
    try{const d=C.snapshot(),str=JSON.stringify(d);
      if(str===C.last||str.length>500000||!Object.keys(d).length)return false;
      const s=await C.session();
      const r=await C.rest('studio_saves?on_conflict=game,user_id&select=restore_code',{method:'POST',prefer:'resolution=merge-duplicates,return=representation',keepalive:!!keepalive,
        body:{game:S.cfg.id,user_id:s.uid,data:d,updated_at:new Date().toISOString()}});
      C.last=str;C.lastCore=core(d);if(r&&r[0]&&r[0].restore_code)C.code=r[0].restore_code;
      S.emit('saved');return true;
    }catch(e){S.log('sync',e&&e.message);return false;}};
  C.fmt=c=>String(c||'').toUpperCase().replace(/[^0-9A-F]/g,'').replace(/(.{4})(?=.)/g,'$1-');
  C.restoreCode=async function(){
    if(!C.on)return null;
    try{C.last=null;await C.sync();
      if(!C.code){const r=await C.rest('studio_saves?select=restore_code&game=eq.'+encodeURIComponent(S.cfg.id)+'&user_id=eq.'+encodeURIComponent((await C.session()).uid));if(r&&r[0])C.code=r[0].restore_code;}
    }catch(e){}
    return C.code?C.fmt(C.code):null;};
  /* replaces the progress on this phone with the save behind the code; reloads the page.
     Answers 'ok' | 'bad-code' | 'same' | 'not-found' | 'offline' */
  C.restore=async function(code){
    code=String(code||'').replace(/[^0-9A-F]/gi,'').toUpperCase();
    if(code.length!==12)return 'bad-code';
    if(C.code&&code===String(C.code).toUpperCase())return 'same';
    try{const d=await C.rpc('studio_restore',{p_code:code});
      if(!d||typeof d!=='object'||!Object.keys(d).length)return 'not-found';
      S.store.keys().filter(k=>!skip(k)).forEach(k=>{try{localStorage.removeItem(k);}catch(e){}});
      Object.keys(d).forEach(k=>{if(k.indexOf(S.prefix)===0&&!skip(k)&&typeof d[k]==='string'){try{localStorage.setItem(k,d[k]);}catch(e){}}});
      /* (Dec 8) the game must not save its old in-memory state over the restored data before the reload (Molten did, on pagehide):
         from here on writes to the game's keys are ignored until the page reloads */
      try{const P=S.prefix,ls=localStorage,set=Storage.prototype.setItem,rm=Storage.prototype.removeItem;
        Storage.prototype.setItem=function(k,v){if(this===ls&&String(k).indexOf(P)===0&&k.indexOf('kit.')!==P.length)return;return set.call(this,k,v);};
        Storage.prototype.removeItem=function(k){if(this===ls&&String(k).indexOf(P)===0&&k.indexOf('kit.')!==P.length)return;return rm.call(this,k);};
        S.restoring=true;}catch(e){}
      C.last=null;S.emit('restored');setTimeout(()=>{try{S.intro&&S.intro.skipNext();}catch(e){}location.reload();},900);return 'ok';
    }catch(e){return 'offline';}};
  /* GDPR: delete everything this player has on the server, then start fresh on this phone */
  C.deleteMyData=async function(){
    /* (1.4.13) the play stats have their own random code: send it along so they are deleted too. A server without that
       parameter answers with an error: then delete the rest as before. */
    const id=S.store.get('kit.statsId','');let ok=false;
    if(id)try{await C.rpc('studio_delete_my_data',{p_stats_id:id});ok=true;S.store.set('kit.statsId',null);}catch(e){}
    if(!ok)try{await C.rpc('studio_delete_my_data',{});}catch(e){return false;}
    if(S.replies)try{await S.replies.forget();}catch(e){return false;}   /* (1.4.17) replies and the feedback they belong to */
    S.store.set(K,null);C.s=null;return true;};

  if(C.on){
    setTimeout(()=>{C.session().then(s=>{S.emit('online',s.uid);setTimeout(()=>C.sync(),8000);}).catch(e=>S.log('login',e&&e.message));},300);
    setInterval(()=>{try{if(!document.hidden&&core(C.snapshot())!==C.lastCore)C.sync();}catch(e){}},300000);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)C.sync(true);});
  }
})();
