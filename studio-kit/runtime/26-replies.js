/* ===== Studio.grane kit: replies to feedback (1.4.17) =====
   When the player sends feedback, a random code goes along (data.reply) and is kept on the phone. Studio.grane can answer on
   that code (SQL: select public.studio_reply(<studio_events.id>, 'Thank you …')); the answer is shown once in the game.
   No account, no e-mail, no yes to stats. Nothing is made or asked for before the player has sent feedback.
   When the card may come:  Studio.hooks.canShowReply = () => true/false. Without it: not while hooks.isPlaying() and only
   when hooks.canReload() allows it. A game whose isPlaying() is nearly always true (Molten) must set canShowReply.
   Never on top of another kit dialog, the intro or an ad. Texts: Studio.ui.replyTexts = {title, ok, again, hint, list}.
   (1.4.18) The last 10 answers stay on the phone: Studio.ui.replies() shows them, and the feedback box has a button to them. */
(function(){
  const S=window.Studio,sb=S.cfg.supabase||{},KEY='kit.replyCodes',SEEN='kit.replySeen',LOG='kit.replyLog',KEEP=180*864e5;
  const usable=()=>!!sb.url&&!!sb.key&&!S.demo&&S.cfg.stats!==false;
  /* [{c:code, t:when}], at most 20, forgotten after 180 days (the server keeps replies for 90) */
  const list=()=>{const a=S.store.json(KEY,[]);return Array.isArray(a)?a.filter(x=>x&&typeof x.c==='string'&&Date.now()-x.t<KEEP):[];};
  const codes=()=>list().map(x=>x.c);
  const seen=()=>{const a=S.store.json(SEEN,[]);return Array.isArray(a)?a:[];};
  const call=async(fn,body)=>{const r=await fetch(sb.url.replace(/\/$/,'')+'/rest/v1/rpc/'+fn,{method:'POST',
      headers:{apikey:sb.key,Authorization:'Bearer '+sb.key,'Content-Type':'application/json'},
      body:JSON.stringify(Object.assign({p_game:S.cfg.id||'game',p_codes:codes()},body||{})),signal:S.signal(12000)});
    if(!r.ok)throw new Error(fn+' '+r.status);const t=await r.text();return t?JSON.parse(t):null;};
  const R=S.replies={codes,
    /* a new code for one message; undefined when there is no server or no good random numbers */
    code(){if(!usable())return undefined;let c='';
      try{const u=new Uint8Array(20);crypto.getRandomValues(u);c=Array.from(u,x=>x.toString(16).padStart(2,'0')).join('');}catch(e){return undefined;}
      S.store.setJson(KEY,list().concat({c,t:Date.now()}).slice(-20));return c;},
    /* "Delete my online data": the replies and the feedback with these codes, then the codes themselves */
    async forget(){if(codes().length&&usable())await call('studio_replies_delete');[KEY,SEEN,LOG].forEach(k=>S.store.set(k,null));wait.length=0;},
    /* the answers this phone has had, newest first: [{id, text, t}] */
    all(){const a=S.store.json(LOG,[]);return Array.isArray(a)?a.filter(x=>x&&typeof x.text==='string'):[];}};
  const TX=()=>Object.assign({title:'Reply from Studio.grane',ok:'OK',again:'Write back',hint:'You can read this again under Send feedback.',list:'Replies from Studio.grane'},(S.ui&&S.ui.replyTexts)||{});
  const wait=[];let busy=false,at=0;
  const DIALOGS=['studioReply','studioReplies','studioStatsAsk','studioFeedback','studioOffer','studioCompare','studioCloud'];
  const free=()=>{if(document.hidden||(S.intro&&S.intro.active)||(S.ads&&S.ads.busy)||DIALOGS.some(id=>document.getElementById(id)))return false;
    if(typeof S.hooks.canShowReply==='function')return !!S.hook('canShowReply');
    return !S.hook('isPlaying')&&S.hook('canReload')!==false;};
  /* told once: remembered on the phone too, so a lost connection does not bring the same card back */
  const read=id=>{S.store.setJson(SEEN,seen().concat(id).slice(-20));call('studio_reply_read',{p_id:id}).catch(()=>{});};
  function show(r){
    /* kept before it is shown: also when the app is closed with the card up */
    const text=String(r.text||'').slice(0,1000),T=TX();
    if(!R.all().some(x=>x.id===r.id))S.store.setJson(LOG,[{id:r.id,text,t:Date.parse(r.created_at)||Date.now()}].concat(R.all()).slice(0,10));
    const w=document.createElement('div'),born=performance.now(),was=!!S.hook('isPlaying');w.id='studioReply';R.open=r.id;
    w.style.cssText='position:fixed;inset:0;z-index:2147483100;background:rgba(5,7,12,.72);display:flex;align-items:center;justify-content:center;padding:16px;font:500 16px/1.45 system-ui,sans-serif';
    w.innerHTML='<div style="background:#151a24;color:#eef1f6;border-radius:16px;max-width:440px;width:100%;max-height:80vh;overflow:auto;padding:18px;box-sizing:border-box;box-shadow:0 10px 40px rgba(0,0,0,.5)">'
      +'<div class="t" style="font-weight:800;font-size:19px;margin-bottom:8px"></div><div class="x" style="white-space:pre-wrap;overflow-wrap:anywhere"></div><div class="h" style="opacity:.7;font-size:13px;margin-top:12px"></div>'
      +'<div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;margin-top:16px"><button class="b" style="border:0;border-radius:10px;padding:12px 16px;background:#2a3140;color:#fff;font:700 15px system-ui,sans-serif"></button>'
      +'<button class="o" style="border:0;border-radius:10px;padding:12px 20px;background:#c6ff3d;color:#0E1330;font:800 15px system-ui,sans-serif"></button></div></div>';
    w.querySelector('.t').textContent=T.title;w.querySelector('.x').textContent=text;w.querySelector('.h').textContent=T.hint;   /* text only, never HTML */
    w.querySelector('.b').textContent=T.again;w.querySelector('.o').textContent=T.ok;
    ['pointerdown','touchstart','mousedown','keydown','keyup','click'].forEach(n=>w.addEventListener(n,e=>e.stopPropagation()));
    /* whoever was already tapping in the game must not close it unseen: nothing closes it for the first 0.8 s, and never a tap beside it */
    const close=()=>{if(performance.now()-born<800||!w.parentNode)return false;w.remove();read(r.id);if(was)S.hook('resume');return true;};
    w._kitClose=close;w.querySelector('.o').onclick=close;
    w.querySelector('.b').onclick=()=>{if(close()&&S.ui&&S.ui.feedback)S.ui.feedback();};
    if(was)S.hook('pause');document.body.appendChild(w);}
  S.ui=S.ui||{};
  /* the answers again; lies on top of the feedback box it is opened from */
  S.ui.replies=()=>{const a=R.all();if(!a.length||document.getElementById('studioReplies'))return;
    const T=TX(),w=document.createElement('div');w.id='studioReplies';
    w.style.cssText='position:fixed;inset:0;z-index:2147483250;background:rgba(5,7,12,.72);display:flex;align-items:center;justify-content:center;padding:16px;font:500 16px/1.45 system-ui,sans-serif';
    w.innerHTML='<div style="background:#151a24;color:#eef1f6;border-radius:16px;max-width:440px;width:100%;max-height:80vh;display:flex;flex-direction:column;padding:18px;box-sizing:border-box;box-shadow:0 10px 40px rgba(0,0,0,.5)">'
      +'<div class="t" style="font-weight:800;font-size:19px;margin-bottom:4px"></div><div class="l" style="overflow:auto;min-height:0"></div>'
      +'<div style="text-align:right;margin-top:14px"><button class="o" style="border:0;border-radius:10px;padding:12px 20px;background:#c6ff3d;color:#0E1330;font:800 15px system-ui,sans-serif"></button></div></div>';
    w.querySelector('.t').textContent=T.list;w.querySelector('.o').textContent=T.ok;
    a.forEach(x=>{const d=document.createElement('div'),s=document.createElement('div'),b=document.createElement('div');d.style.cssText='padding:10px 0;border-top:1px solid #2a3140';
      s.style.cssText='opacity:.6;font-size:13px';b.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';try{s.textContent=new Date(x.t).toLocaleDateString(document.documentElement.lang||undefined);}catch(e){}
      b.textContent=x.text;d.append(s,b);w.querySelector('.l').appendChild(d);});
    ['pointerdown','touchstart','mousedown','keydown','keyup','click'].forEach(n=>w.addEventListener(n,e=>e.stopPropagation()));
    w._kitClose=()=>w.remove();w.querySelector('.o').onclick=()=>w.remove();document.body.appendChild(w);};
  R.show=()=>{if(wait.length&&free())show(wait.shift());};
  R.check=async force=>{
    if(busy||!usable()||!codes().length||navigator.onLine===false||document.hidden||(!force&&Date.now()-at<6e5))return 0;
    busy=true;at=Date.now();
    try{const a=await call('studio_my_replies')||[],s=seen();
      for(const r of a){if(s.includes(r.id)){call('studio_reply_read',{p_id:r.id}).catch(()=>{});continue;}
        if(R.open!==r.id&&!wait.some(x=>x.id===r.id))wait.push(r);}
      return a.length;
    }catch(e){return 0;}finally{busy=false;}};
  setTimeout(()=>R.check(),6000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(()=>R.check(),3000);});
  setInterval(()=>{R.check();R.show();},2000);
})();
