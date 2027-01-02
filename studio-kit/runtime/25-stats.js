/* ===== Studio.grane kit: anonymous play stats + feedback =====
   Shared table studio_events in the Studio.grane Supabase project (cfg.supabase, insert only, nobody can read it through
   the API; rows older than 24 months are deleted by the cron studio-events-cleanup). Same rows as Dirtshot v296:
   { game, player, session, kind, ver, device, data }. Read with SQL: select * from studio_daily where game='<id>'.
   Why: Google Play's production application wants proof that closed-test players were active (Stable: "14 testers
   used it on 5 or more days"), and the numbers show where a game is too hard or slow.

   Automatic: 'start' (device, language, screen, host), 'beat' every 60 s of visible time (play = seconds visible,
   game = seconds with hooks.isPlaying() true, plus hooks.statsInfo()), 'hide' when the app goes to the background,
   'error' (uncaught errors, max 20 per session). The game adds its own: Studio.stats.event('level', {n:3}).
   Studio.hooks.statsInfo = () => ({ era: 2, money: 1234 })   small object sent with start/beat/hide (progress)
   Studio.stats.enabled() / Studio.stats.setEnabled(false)   the player's "Share anonymous play stats" switch
   Studio.ui.feedback()   a small "Send feedback" box; the text goes to studio_events as kind 'feedback' (sent also
                          when stats are off, because the player chose to send it)
   Off: in automated browsers (navigator.webdriver) and on localhost/file: pages outside the apps, unless
   window.STUDIO_STATS=1. "stats": false in studio.config.json turns the whole module off; "stats": "feedback-only" keeps
   only Studio.ui.feedback() and Studio.stats.event() (for a game that sends its own stats, like Dirtshot). */
(function(){
  const S=window.Studio,cfg=S.cfg,sb=cfg.supabase||{};
  const OFF_KEY='kit.statsOff',ID_KEY='kit.statsId',OK_KEY='kit.statsOk';
  const rid=()=>{try{return crypto.randomUUID();}catch(e){return 'r'+Math.random().toString(36).slice(2)+Date.now().toString(36);}};
  /* (kit 1.4, EU/ePrivacy) the random player code is only made and stored once the player has said yes */
  let pid=S.store.get(ID_KEY,'');
  const getPid=()=>{if(!pid){pid=rid();S.store.set(ID_KEY,pid);}return pid;};
  const sid=rid(),Q=[];
  const ua=navigator.userAgent||'';
  const os=(ua.match(/Android [\d.]+/)||ua.match(/iPhone OS [\d_]+|iPad|CPU OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_]+|CrOS|Linux/)||['?'])[0];
  const br=S.native?('app-'+S.platform):((ua.match(/SamsungBrowser\/\d+|Firefox\/\d+|EdgA?\/\d+|CriOS\/\d+|Chrome\/\d+|Version\/[\d.]+ Mobile/)||['?'])[0]);
  const model=((ua.match(/Android [\d.]+; ([^;)]+)/)||[])[1]||'').trim();
  const dev=(os+' · '+br+(model&&model!=='K'?' · '+model:'')+' · '+Math.round(screen.width)+'x'+Math.round(screen.height)).slice(0,118);
  const host=S.native?('app-'+S.platform):(location.hostname||'file');
  const forced=window.STUDIO_STATS===1,askTest=window.STUDIO_STATS==='ask';
  const blocked=()=>!forced&&!askTest&&(!!navigator.webdriver||(!S.native&&(/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname)||location.protocol==='file:')));
  const usable=()=>cfg.stats!==false&&!!sb.url&&!!sb.key&&!S.demo;
  /* (kit 1.4) consent first: nothing is sent until the player answers "Share anonymous play stats?" with Yes.
     "statsAsk": false in studio.config.json turns the question off (then: on unless switched off – not for EU games). */
  const asks=()=>cfg.statsAsk!==false&&!forced;
  const said=()=>S.store.get(OFF_KEY,'')==='1'?'no':S.store.get(OK_KEY,'')==='1'?'yes':'';
  const agreed=()=>asks()?said()==='yes':said()!=='no';
  const on=()=>usable()&&!blocked()&&agreed();
  const auto=cfg.stats!=='feedback-only';
  const info=()=>{const r=S.hook('statsInfo');return r&&typeof r==='object'?r:{};};
  function push(kind,data,force){
    if(!(force?(usable()&&!blocked()):on()))return;
    let d={};try{d=JSON.parse(JSON.stringify(data||{}));}catch(e){}
    Q.push({game:cfg.id||'game',player:on()?getPid():(pid||'fb-'+sid),session:sid,kind:String(kind).slice(0,40),ver:String(S.version),device:dev,data:d});
    if(Q.length>60)Q.splice(0,Q.length-60);
    if(Q.length>=12)flush();
  }
  function flush(final){
    if(!Q.length||!usable())return;
    const body=JSON.stringify(Q.splice(0,Q.length));
    try{fetch(sb.url.replace(/\/$/,'')+'/rest/v1/studio_events',{method:'POST',keepalive:!!final&&body.length<60000,
      headers:{apikey:sb.key,Authorization:'Bearer '+sb.key,'Content-Type':'application/json',Prefer:'return=minimal'},body}).catch(()=>{});}catch(e){}
  }
  let vis=0,game=0,lastBeat=0,last=performance.now(),errs=0,lastErr='';
  const T=S.stats={
    pid:()=>pid,session:()=>sid,
    enabled:()=>agreed(),
    answered:()=>!!said(),
    setEnabled(v){if(v){S.store.set(OFF_KEY,null);S.store.set(OK_KEY,'1');push('stats-on',{});if(!started&&auto)start();flush();}
      else{push('stats-off',{});flush();S.store.set(OFF_KEY,'1');S.store.set(OK_KEY,null);Q.length=0;}},
    event(kind,data){push(kind,data);},
    /* (1.4.1) "Compare with other players": only for players who share stats (it is computed from the shared stats).
       metrics = [{key:'play',value:seconds}, {key:'era',value:3}] – keys the game sends in statsInfo (or 'play').
       Returns {key: percent of players below you} (null when fewer than 20 players). Own stats stay local for everyone. */
    async compare(metrics){
      if(!on()||!Array.isArray(metrics))return null;const out={};
      await Promise.all(metrics.slice(0,6).map(async m=>{try{
        const r=await fetch(sb.url.replace(/\/$/,'')+'/rest/v1/rpc/studio_percentile',{method:'POST',
          headers:{apikey:sb.key,Authorization:'Bearer '+sb.key,'Content-Type':'application/json'},
          body:JSON.stringify({p_game:cfg.id||'game',p_metric:String(m.key),p_value:+m.value||0})});
        out[m.key]=r.ok?await r.json():null;}catch(e){out[m.key]=null;}}));
      return out;},
    flush,
    active:()=>on(),
    _q:Q
  };
  /* time: visible seconds and seconds in play (hooks.isPlaying) */
  if(auto)setInterval(()=>{const now=performance.now(),dt=Math.min(5,(now-last)/1000);last=now;
    if(document.hidden)return;vis+=dt;if(S.hook('isPlaying'))game+=dt;
    if(vis-lastBeat>=60){lastBeat=vis;push('beat',Object.assign({play:Math.round(vis),game:Math.round(game),total:(S.play&&S.play.sec&&S.play.sec())||0},info()));flush();}},1000);
  let started=false;
  const start=()=>{if(!on())return;started=true;push('start',Object.assign({lang:navigator.language,w:innerWidth,h:innerHeight,dpr:devicePixelRatio,host,native:S.native?1:0},info()));flush();};
  if(auto){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(start,800),{once:true});else setTimeout(start,800);}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(auto)push('hide',Object.assign({play:Math.round(vis),game:Math.round(game)},info()));flush(true);}});
  addEventListener('pagehide',()=>flush(true));
  setInterval(()=>flush(),30000);
  const err=msg=>{msg=String(msg||'').slice(0,300);if(!msg||msg===lastErr||errs>=20)return;lastErr=msg;errs++;push('error',{msg});};
  if(auto)addEventListener('error',e=>err((e&&e.message)+' @'+((e&&e.filename)||'').split('/').pop()+':'+(e&&e.lineno)));
  if(auto)addEventListener('unhandledrejection',e=>err('promise: '+((e&&e.reason&&(e.reason.message||e.reason))||'')));

  /* ---- (kit 1.4, EU) "Share anonymous play stats?" – asked once, at a good moment after the first good experience
     (S.goodMoment from the game: a win/goal/new furnace … after ≥1 min played; or after 4 min of play when the game is not
     in the middle of a round). Nothing is sent before Yes. No is respected: nothing in the game depends on the answer. ---- */
  const AT=Object.assign({title:'Help us make the game better?',text:'Share anonymous play stats – how long you play, how far you get and crash reports. No name, no ad ID. You can change this any time in Settings.',
    yes:'Yes, share',no:'No thanks',privacy:'Privacy policy'},S.ui&&S.ui.statsAskTexts||{});
  S.ui=S.ui||{};
  const played=()=>Math.max(vis,(S.play&&S.play.sec&&S.play.sec())||0);
  /* feedback-only games that send their own stats (Dirtshot) set "statsAsk": true and read Studio.stats.enabled() */
  const askOn=()=>auto||cfg.statsAsk===true;
  const pending=()=>askOn()&&asks()&&!said()&&usable()&&!blocked()&&!document.getElementById('studioStatsAsk')&&!document.getElementById('studioReply');
  S.ui.statsAskDue=kind=>pending()&&!!kind&&kind!=='loss'&&!S.hook('isPlaying')&&played()>=60;
  S.ui.statsAsk=(force)=>{
    if(document.getElementById('studioStatsAsk'))return;
    if(!force&&!pending())return;
    Object.assign(AT,S.ui.statsAskTexts||{});
    const cmp=typeof S.hooks.compareMetrics==='function';
    const w=document.createElement('div');w.id='studioStatsAsk';
    w.style.cssText='position:fixed;inset:0;z-index:2147483100;background:rgba(5,7,12,.6);display:flex;align-items:flex-end;justify-content:center;padding:16px 16px calc(24px + env(safe-area-inset-bottom,0px));font:500 15px/1.4 system-ui,sans-serif';
    const pol=(cfg.site&&cfg.site.privacy)||'privacy.html';
    w.innerHTML='<div style="background:#151a24;color:#eef1f6;border-radius:16px;max-width:440px;width:100%;padding:18px;box-shadow:0 10px 40px rgba(0,0,0,.5)">'
      +'<div class="t" style="font-weight:800;font-size:18px;margin-bottom:6px"></div><div class="x" style="opacity:.85;font-size:14px"></div>'
      +'<div style="margin:6px 0 12px;font-size:13px"><a class="p" target="_blank" rel="noopener" style="color:#9ec5ff"></a></div>'
      +'<div style="display:flex;gap:10px"><button class="n" style="flex:1;border:0;border-radius:10px;padding:12px;background:#2a3140;color:#fff;font:700 15px system-ui,sans-serif"></button>'
      +'<button class="y" style="flex:1;border:0;border-radius:10px;padding:12px;background:#2a3140;color:#fff;font:700 15px system-ui,sans-serif"></button></div></div>';
    w.querySelector('.t').textContent=AT.title;w.querySelector('.x').textContent=AT.text+(cmp?' '+(AT.compare||'Players who share can see how they compare with other players.'):'');w.querySelector('.n').textContent=AT.no;w.querySelector('.y').textContent=AT.yes;
    const a=w.querySelector('.p');a.textContent=AT.privacy;a.href=pol;
    const wasPlaying=!!S.hook('isPlaying');
    ['pointerdown','touchstart','mousedown','keydown','keyup','click'].forEach(n=>w.addEventListener(n,e=>e.stopPropagation()));
    const done=v=>{w.remove();T.setEnabled(v);if(wasPlaying)S.hook('resume');S.emit('statsAnswered',v);};
    w.querySelector('.y').onclick=()=>done(true);w.querySelector('.n').onclick=()=>done(false);
    if(wasPlaying)S.hook('pause');document.body.appendChild(w);
  };
  /* fallback for games without good moments: after 4 min of play, at a calm moment (not in a round) */
  if(askOn()&&asks()&&!said())setInterval(()=>{if(pending()&&!document.hidden&&!S.hook('isPlaying')&&played()>=(cfg.statsAskAfterSec||240))S.ui.statsAsk();},5000);

  /* ---- (1.4.1) "How you compare" card: the game calls Studio.ui.compare() from its menu; metrics come from
     hooks.compareMetrics() = [{key,label,value}]. Players who do not share get the offer to share (no other difference). */
  S.ui.compare=async()=>{
    if(document.getElementById('studioCompare'))return;
    const ms=(S.hook('compareMetrics')||[]).filter(m=>m&&m.key);
    const w=document.createElement('div');w.id='studioCompare';
    w.style.cssText='position:fixed;inset:0;z-index:2147483150;background:rgba(5,7,12,.72);display:flex;align-items:center;justify-content:center;padding:16px;font:500 15px/1.4 system-ui,sans-serif';
    w.innerHTML='<div style="background:#151a24;color:#eef1f6;border-radius:16px;max-width:420px;width:100%;padding:18px;box-shadow:0 10px 40px rgba(0,0,0,.5)"><div style="font-weight:800;font-size:18px;margin-bottom:10px">Your stats</div><div class="b" style="font-size:15px">…</div><div style="display:flex;gap:10px;margin-top:14px"><button class="c" style="flex:1;border:0;border-radius:10px;padding:11px;background:#2a3140;color:#fff;font:700 15px system-ui,sans-serif">Close</button></div></div>';
    ['pointerdown','touchstart','mousedown','keydown','keyup','click'].forEach(n=>w.addEventListener(n,e=>e.stopPropagation()));
    const wasPlaying=!!S.hook('isPlaying');if(wasPlaying)S.hook('pause');
    const close=()=>{w.remove();if(wasPlaying)S.hook('resume');};w._kitClose=close;w.querySelector('.c').onclick=close;w.addEventListener('click',e=>{if(e.target===w)close();});
    document.body.appendChild(w);const b=w.querySelector('.b');
    /* own numbers for everyone (local); the comparison only for players who share */
    const r=on()?(await T.compare(ms)||{}):{};
    b.innerHTML='';ms.forEach(m=>{const p=r[m.key];const d=document.createElement('div');d.style.margin='6px 0';
      d.textContent=(m.label||m.key)+': '+(m.text!=null?m.text:m.value)+(on()?(p==null?' · not enough players yet':' · ahead of '+p+'% of players'):'');b.appendChild(d);});
    if(!on()){const n=document.createElement('div');n.style.cssText='opacity:.75;font-size:13px;margin-top:10px';
      n.textContent='Players who share anonymous play stats also see how they compare with other players.';b.appendChild(n);
      const y=document.createElement('button');y.textContent='Share stats';y.style.cssText='flex:1;border:0;border-radius:10px;padding:11px;background:#2a3140;color:#fff;font:700 15px system-ui,sans-serif';
      y.onclick=()=>{T.setEnabled(true);S.emit('statsAnswered',true);close();setTimeout(()=>S.ui.compare(),300);};w.querySelector('.c').parentNode.appendChild(y);}
    if(!ms.length)b.textContent='Nothing to compare yet.';
  };

  /* ---- "Send feedback" box ---- */
  S.ui=S.ui||{};
  const TX=Object.assign({title:'Chat with Studio.grane',hint:'What did you like? What was hard, slow or broken? (Please no personal information.)',
    send:'Send',cancel:'Cancel',thanks:'Thanks! Your feedback was sent.',empty:'Write a few words first.',reply:'We may reply here in the game.',stats:'Share anonymous play stats'},S.ui.feedbackTexts||{});
  S.ui.feedback=()=>{
    if(document.getElementById('studioFeedback'))return;
    Object.assign(TX,S.ui.feedbackTexts||{});
    const w=document.createElement('div');w.id='studioFeedback';
    w.style.cssText='position:fixed;inset:0;z-index:2147483200;background:rgba(5,7,12,.72);display:flex;align-items:center;justify-content:center;padding:16px;font:500 15px/1.4 system-ui,sans-serif';
    w.innerHTML='<div style="background:#151a24;color:#eef1f6;border-radius:16px;max-width:440px;width:100%;max-height:100%;display:flex;flex-direction:column;box-sizing:border-box;padding:14px 18px;box-shadow:0 10px 40px rgba(0,0,0,.5)">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px"><div style="font-weight:800;font-size:19px" class="t"></div><button class="c" style="border:0;background:none;color:#eef1f6;width:44px;height:44px;margin:-6px -12px -6px 0;font:400 24px/1 system-ui,sans-serif">✕</button></div>'
      +'<div class="b" style="overflow-y:auto;min-height:0;margin-bottom:10px"><div class="h" style="opacity:.75;font-size:14px"></div><div class="l" style="display:flex;flex-direction:column;gap:8px"></div></div>'
      +'<textarea maxlength="2000" style="flex:none;width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #39424f;background:#0d1118;color:#fff;padding:10px;font:16px/1.4 system-ui,sans-serif;resize:none;-webkit-user-select:text;user-select:text"></textarea>'
      +'<div style="flex:none;display:flex;gap:10px;align-items:center;justify-content:space-between;margin-top:10px"><div class="m" style="font-size:13px;color:#ffb347"></div>'
      +'<button class="s" style="flex:none;border:0;border-radius:10px;padding:11px 20px;background:#c6ff3d;color:#0E1330;font:800 15px system-ui,sans-serif"></button></div></div>';
    w.querySelector('.t').textContent=TX.title;w.querySelector('.h').textContent=TX.hint;
    if(S.replies){const r=document.createElement('div');r.textContent=TX.reply;r.style.marginTop='4px';w.querySelector('.h').appendChild(r);}/* its own text, so a game that translates the page finds both */
    w.querySelector('.c').setAttribute('aria-label',TX.cancel);w.querySelector('.s').textContent=TX.send;
    const wasPlaying=!!S.hook('isPlaying'),ta=w.querySelector('textarea'),m=w.querySelector('.m'),close=()=>{if(S.replies)S.replies.onlog=null;removeEventListener('resize',down);w.remove();if(wasPlaying)S.hook('resume');};w._kitClose=close;
    const down=()=>{const b=w.querySelector('.b');b.scrollTop=b.scrollHeight;};addEventListener('resize',down);/* the newest stays in view when the keyboard comes up */
    /* (1.4.19) like a chat: what the player wrote on the right, our answers on the left, newest at the bottom */
    const draw=()=>{const a=S.replies?S.replies.all():[],l=w.querySelector('.l');l.textContent='';l.style.marginTop=a.length?'12px':'0';ta.rows=a.length?2:6;
      a.forEach(x=>{const d=document.createElement('div'),s=document.createElement('div'),y=document.createElement('div');
        d.style.cssText='max-width:85%;box-sizing:border-box;padding:8px 12px;border-radius:14px;'+(x.me?'align-self:flex-end;background:#2f5d3a;border-bottom-right-radius:4px':'align-self:flex-start;background:#2a3140;border-bottom-left-radius:4px');
        d.className=x.me?'me':'us';s.style.cssText='opacity:.65;font-size:12px';let day='';try{day=new Date(x.t).toLocaleDateString(document.documentElement.lang||undefined);}catch(e){}
        s.textContent=(x.me?'':'Studio.grane · ')+day;y.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';y.textContent=x.text;/* text only, never HTML */d.append(s,y);l.appendChild(d);});
      down();return a.length;};
    ['pointerdown','touchstart','mousedown','keydown','keyup'].forEach(n=>w.addEventListener(n,e=>e.stopPropagation()));
    w.addEventListener('click',e=>{e.stopPropagation();if(e.target===w&&!ta.value.trim())close();});/* a tap beside it never throws away what is written */
    w.querySelector('.c').onclick=close;
    ta.addEventListener('input',()=>{m.textContent='';});/* the 'write a few words' warning goes away once you type */
    w.querySelector('.s').onclick=()=>{const t=ta.value.trim();if(t.length<2){m.style.color='#ffb347';m.textContent=TX.empty;return;}
      push('feedback',Object.assign({text:t.slice(0,2000),screen:innerWidth+'x'+innerHeight,play:Math.round(vis)},info(),S.replies&&!blocked()?{reply:S.replies.code()}:{}),true);flush();
      if(!S.replies){close();S.toast(TX.thanks,2600);return;}
      S.replies.sent(t.slice(0,2000));ta.value='';ta.blur();m.style.color='#9fe0a8';m.textContent=TX.thanks;};
    if(wasPlaying)S.hook('pause');document.body.appendChild(w);const n=draw();if(S.replies){S.replies.onlog=draw;if(n)S.replies.check(true);}
    if(!n)setTimeout(()=>{try{ta.focus();}catch(e){}},50);   /* with a chat to read, the keyboard stays down */
  };
})();
