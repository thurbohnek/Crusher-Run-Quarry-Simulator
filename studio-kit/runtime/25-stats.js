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
  const OFF_KEY='kit.statsOff',ID_KEY='kit.statsId';
  const rid=()=>{try{return crypto.randomUUID();}catch(e){return 'r'+Math.random().toString(36).slice(2)+Date.now().toString(36);}};
  let pid=S.store.get(ID_KEY,'');if(!pid){pid=rid();S.store.set(ID_KEY,pid);}
  const sid=rid(),Q=[];
  const ua=navigator.userAgent||'';
  const os=(ua.match(/Android [\d.]+/)||ua.match(/iPhone OS [\d_]+|iPad|CPU OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_]+|CrOS|Linux/)||['?'])[0];
  const br=S.native?('app-'+S.platform):((ua.match(/SamsungBrowser\/\d+|Firefox\/\d+|EdgA?\/\d+|CriOS\/\d+|Chrome\/\d+|Version\/[\d.]+ Mobile/)||['?'])[0]);
  const model=((ua.match(/Android [\d.]+; ([^;)]+)/)||[])[1]||'').trim();
  const dev=(os+' · '+br+(model&&model!=='K'?' · '+model:'')+' · '+Math.round(screen.width)+'x'+Math.round(screen.height)).slice(0,118);
  const host=S.native?('app-'+S.platform):(location.hostname||'file');
  const forced=window.STUDIO_STATS===1;
  const blocked=()=>!forced&&(!!navigator.webdriver||(!S.native&&(/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname)||location.protocol==='file:')));
  const usable=()=>cfg.stats!==false&&!!sb.url&&!!sb.key&&!S.demo;
  const on=()=>usable()&&!blocked()&&S.store.get(OFF_KEY,'')!=='1';
  const auto=cfg.stats!=='feedback-only';
  const info=()=>{const r=S.hook('statsInfo');return r&&typeof r==='object'?r:{};};
  function push(kind,data,force){
    if(!(force?(usable()&&!blocked()):on()))return;
    let d={};try{d=JSON.parse(JSON.stringify(data||{}));}catch(e){}
    Q.push({game:cfg.id||'game',player:pid,session:sid,kind:String(kind).slice(0,40),ver:String(S.version),device:dev,data:d});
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
    enabled:()=>S.store.get(OFF_KEY,'')!=='1',
    setEnabled(v){if(v){S.store.set(OFF_KEY,null);push('stats-on',{});flush();}else{push('stats-off',{});flush();S.store.set(OFF_KEY,'1');Q.length=0;}},
    event(kind,data){push(kind,data);},
    flush,
    active:()=>on(),
    _q:Q
  };
  /* time: visible seconds and seconds in play (hooks.isPlaying) */
  if(auto)setInterval(()=>{const now=performance.now(),dt=Math.min(5,(now-last)/1000);last=now;
    if(document.hidden)return;vis+=dt;if(S.hook('isPlaying'))game+=dt;
    if(vis-lastBeat>=60){lastBeat=vis;push('beat',Object.assign({play:Math.round(vis),game:Math.round(game)},info()));flush();}},1000);
  const start=()=>{push('start',Object.assign({lang:navigator.language,w:innerWidth,h:innerHeight,dpr:devicePixelRatio,host,native:S.native?1:0},info()));flush();};
  if(auto){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(start,800),{once:true});else setTimeout(start,800);}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(auto)push('hide',Object.assign({play:Math.round(vis),game:Math.round(game)},info()));flush(true);}});
  addEventListener('pagehide',()=>flush(true));
  setInterval(()=>flush(),30000);
  const err=msg=>{msg=String(msg||'').slice(0,300);if(!msg||msg===lastErr||errs>=20)return;lastErr=msg;errs++;push('error',{msg});};
  if(auto)addEventListener('error',e=>err((e&&e.message)+' @'+((e&&e.filename)||'').split('/').pop()+':'+(e&&e.lineno)));
  if(auto)addEventListener('unhandledrejection',e=>err('promise: '+((e&&e.reason&&(e.reason.message||e.reason))||'')));

  /* ---- "Send feedback" box ---- */
  S.ui=S.ui||{};
  const TX=Object.assign({title:'Send feedback',hint:'What did you like? What was hard, slow or broken? (Please no personal information.)',
    send:'Send',cancel:'Cancel',thanks:'Thanks! Your feedback was sent.',empty:'Write a few words first.',stats:'Share anonymous play stats'},S.ui.feedbackTexts||{});
  S.ui.feedback=()=>{
    if(document.getElementById('studioFeedback'))return;
    Object.assign(TX,S.ui.feedbackTexts||{});
    const w=document.createElement('div');w.id='studioFeedback';
    w.style.cssText='position:fixed;inset:0;z-index:2147483200;background:rgba(5,7,12,.72);display:flex;align-items:center;justify-content:center;padding:16px;font:500 15px/1.4 system-ui,sans-serif';
    w.innerHTML='<div style="background:#151a24;color:#eef1f6;border-radius:16px;max-width:440px;width:100%;padding:18px 18px 14px;box-shadow:0 10px 40px rgba(0,0,0,.5)">'
      +'<div style="font-weight:800;font-size:19px;margin-bottom:6px" class="t"></div><div class="h" style="opacity:.75;font-size:14px;margin-bottom:10px"></div>'
      +'<textarea maxlength="2000" rows="6" style="width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #39424f;background:#0d1118;color:#fff;padding:10px;font:15px/1.4 system-ui,sans-serif;resize:vertical;-webkit-user-select:text;user-select:text"></textarea>'
      +'<div class="m" style="min-height:20px;font-size:13px;color:#ffb347;margin-top:4px"></div>'
      +'<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:6px"><button class="c" style="border:0;border-radius:10px;padding:10px 16px;background:#2a3140;color:#fff;font:700 15px system-ui,sans-serif"></button>'
      +'<button class="s" style="border:0;border-radius:10px;padding:10px 18px;background:#c6ff3d;color:#0E1330;font:800 15px system-ui,sans-serif"></button></div></div>';
    w.querySelector('.t').textContent=TX.title;w.querySelector('.h').textContent=TX.hint;
    w.querySelector('.c').textContent=TX.cancel;w.querySelector('.s').textContent=TX.send;
    const wasPlaying=!!S.hook('isPlaying'),ta=w.querySelector('textarea'),close=()=>{w.remove();if(wasPlaying)S.hook('resume');};
    ['pointerdown','touchstart','mousedown','keydown','keyup'].forEach(n=>w.addEventListener(n,e=>e.stopPropagation()));
    w.addEventListener('click',e=>{e.stopPropagation();if(e.target===w)close();});
    w.querySelector('.c').onclick=close;
    ta.addEventListener('input',()=>{w.querySelector('.m').textContent='';});/* the 'write a few words' warning goes away once you type */
    w.querySelector('.s').onclick=()=>{const t=ta.value.trim();if(t.length<2){w.querySelector('.m').textContent=TX.empty;return;}
      push('feedback',Object.assign({text:t.slice(0,2000),screen:innerWidth+'x'+innerHeight,play:Math.round(vis)},info()),true);flush();close();S.toast(TX.thanks,2600);};
    if(wasPlaying)S.hook('pause');document.body.appendChild(w);setTimeout(()=>{try{ta.focus();}catch(e){}},50);
  };
})();
