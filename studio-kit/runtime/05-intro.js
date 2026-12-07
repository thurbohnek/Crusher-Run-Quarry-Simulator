/* ===== Studio.grane kit: intro =====
   The Studio.grane logo intro from Stable Stack (stable-src/src/splash.js + #splash in page.html + styles.css "Studio.grane
   splash"): the tree is drawn branch by branch, it slams, a ring and particles burst out and the letters "studio.grane"
   jump in, the dot bounces, a shine runs over the word. Tap skips. About 3.1 s (1.2 s with reduced motion).
   On with  "intro": true  in studio.config.json. Fonts are inside the page (Unbounded 800 + Baloo 2 700, subset to the
   letters used, SIL OFL – see runtime/fonts/), nothing is fetched from the net.
   Same background as the apps' launch screen (#0E1330), so app start -> intro -> game has no flash.

   Studio.intro.active      true while it shows
   Studio.intro.done        a Promise that resolves when it is gone (also at once when the intro is off)
   Studio.on('introDone')   the same as an event
   Studio.intro.end()       remove it now
   Studio.intro.skipNext()  don't show it after the next page load (the kit calls this before its own reloads:
                            live update, restore from code)
   Not shown in automated browsers (navigator.webdriver, so the games' own Playwright tests are not blocked) unless
   window.STUDIO_INTRO=1 or ?intro=1; ?nointro skips it. */
(function(){
  const S=window.Studio;
  const I=S.intro={active:false,end(){},skipNext(){try{sessionStorage.setItem('studio.introSkip','1');}catch(e){}}};
  let resolve;I.done=new Promise(r=>{resolve=r;});
  const finish=()=>{if(!I._fin){I._fin=1;I.active=false;resolve();S.emit('introDone');}};
  let skip=false;
  try{if(sessionStorage.getItem('studio.introSkip')){sessionStorage.removeItem('studio.introSkip');skip=true;}}catch(e){}
  let q='';try{q=location.search||'';}catch(e){}
  const forced=window.STUDIO_INTRO===1||/[?&]intro=1\b/.test(q);
  if(!S.cfg.intro||S.webBlocked||skip||/[?&]nointro\b/.test(q)||(navigator.webdriver&&!forced)){finish();return;}

  const FU='/*@FONT:unbounded-800-studiograne.woff*/',FB='/*@FONT:baloo2-700-skip.woff*/';
  const css="@font-face{font-family:'StudioIntroU';font-weight:800;font-display:block;src:url(data:font/woff;base64,"+FU+") format('woff')}"
   +"@font-face{font-family:'StudioIntroB';font-weight:700;font-display:block;src:url(data:font/woff;base64,"+FB+") format('woff')}"
   +"#studioIntro{position:fixed;inset:0;z-index:2147483600;background:radial-gradient(120% 80% at 50% 42%,#1a2152 0%,#0E1330 55%,#070a1c 100%);background-color:#0E1330;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;overflow:hidden;cursor:pointer;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;touch-action:none;margin:0;padding:0;box-sizing:border-box;}"
   +"#studioIntro *,#studioIntro *::after{box-sizing:border-box;}"
   +"#studioIntro:not(.go) *,#studioIntro:not(.go) *::after{animation-play-state:paused !important;}"
   +"#studioIntro.out{animation:siOut .5s cubic-bezier(.6,0,.9,.4) forwards;pointer-events:none;}"
   +"@keyframes siOut{to{opacity:0;transform:scale(1.08);filter:blur(6px)}}"
   +"#studioIntro .si-stage{position:relative;width:min(56vw,240px);aspect-ratio:1;}"
   +"#studioIntro svg.si-tree{position:absolute;inset:0;width:100%;height:100%;overflow:visible;}"
   +"#studioIntro .si-tree path{fill:none;stroke-width:20;stroke-linecap:round;stroke-dasharray:1 1;stroke-dashoffset:1;opacity:0;}"
   +"#studioIntro .si-tree .c3{stroke:#FF4FB0;filter:drop-shadow(0 0 6px #FF4FB0);animation:siDraw .42s cubic-bezier(.3,.7,.3,1) .15s forwards;}"
   +"#studioIntro .si-tree .c2{stroke:#3DE0FF;filter:drop-shadow(0 0 6px #3DE0FF);animation:siDraw .38s cubic-bezier(.3,.7,.3,1) .45s forwards;}"
   +"#studioIntro .si-tree .c1{stroke:#C6FF3D;filter:drop-shadow(0 0 6px #C6FF3D);animation:siDraw .34s cubic-bezier(.3,.7,.3,1) .72s forwards;}"
   +"@keyframes siDraw{0%{opacity:0;stroke-dashoffset:1}8%{opacity:1}100%{opacity:1;stroke-dashoffset:0}}"
   +"#studioIntro .si-treewrap{position:absolute;inset:0;animation:siSlam .6s cubic-bezier(.2,1.6,.4,1) 1.06s both;}"
   +"@keyframes siSlam{0%{transform:scale(1)}30%{transform:scale(1.16) translateY(-4px)}100%{transform:scale(1)}}"
   +"#studioIntro .si-glow{position:absolute;inset:-30%;border-radius:50%;background:radial-gradient(circle,rgba(198,255,61,.45),rgba(61,224,255,.18) 40%,transparent 68%);opacity:0;animation:siGlow 1.4s ease-out 1.06s forwards;}"
   +"@keyframes siGlow{0%{opacity:0;transform:scale(.4)}25%{opacity:1;transform:scale(1)}100%{opacity:.35;transform:scale(1.05)}}"
   +"#studioIntro .si-ring{position:absolute;left:50%;top:55%;width:40%;aspect-ratio:1;margin:-20% 0 0 -20%;border-radius:50%;border:4px solid #fff;opacity:0;animation:siRing .8s ease-out 1.1s forwards;}"
   +"#studioIntro .si-ring.r2{border-color:#FF4FB0;animation-delay:1.2s;}"
   +"@keyframes siRing{0%{opacity:.9;transform:scale(.3)}100%{opacity:0;transform:scale(3.4);border-width:1px}}"
   +"#studioIntro .si-p{position:absolute;left:50%;top:55%;width:var(--s);height:var(--s);margin:calc(var(--s)/-2) 0 0 calc(var(--s)/-2);border-radius:50%;background:var(--c);box-shadow:0 0 8px var(--c);opacity:0;animation:siBurst var(--d) cubic-bezier(.1,.8,.3,1) 1.1s forwards;}"
   +"@keyframes siBurst{0%{opacity:1;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(var(--x),var(--y)) scale(.2)}}"
   +"#studioIntro .si-word{font-family:'StudioIntroU','Arial Black',sans-serif;font-weight:800;font-size:clamp(28px,9vw,44px);letter-spacing:-1px;color:#fff;line-height:1.2;display:flex;position:relative;overflow:hidden;padding:0 4px;}"
   +"#studioIntro .si-word i{font-style:normal;display:inline-block;opacity:0;transform:translateY(110%) rotate(8deg);animation:siLetter .5s cubic-bezier(.2,1.4,.4,1) forwards;animation-delay:calc(1.3s + var(--i)*45ms);}"
   +"#studioIntro .si-word i.dot{color:#C6FF3D;text-shadow:0 0 12px #C6FF3D;transform:translateY(-260%);animation:siDot .7s cubic-bezier(.3,0,.5,1) 1.62s forwards;}"
   +"@keyframes siLetter{to{opacity:1;transform:none}}"
   +"@keyframes siDot{0%{opacity:1;transform:translateY(-260%)}45%{transform:translateY(0)}62%{transform:translateY(-55%)}80%{transform:translateY(0)}90%{transform:translateY(-14%)}100%{opacity:1;transform:translateY(0)}}"
   +"#studioIntro .si-word::after{content:'';position:absolute;top:0;bottom:0;left:-40%;width:30%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.55),transparent);transform:skewX(-20deg);animation:siShine .7s ease-in-out 2.15s forwards;opacity:0;}"
   +"@keyframes siShine{0%{left:-40%;opacity:1}100%{left:120%;opacity:1}}"
   +"#studioIntro .si-skip{position:absolute;bottom:calc(env(safe-area-inset-bottom,0px) + 22px);color:rgba(255,255,255,.35);font:700 12px 'StudioIntroB',system-ui,sans-serif;letter-spacing:2px;opacity:0;animation:siLetter .4s ease 1.4s forwards;}"
   +"@media (prefers-reduced-motion:reduce){#studioIntro *,#studioIntro *::after{animation-duration:.01s !important;animation-delay:0s !important;}#studioIntro .si-p,#studioIntro .si-ring,#studioIntro .si-word::after{display:none;}}";

  const st=document.createElement('style');st.id='studioIntroCss';st.textContent=css;
  (document.head||document.documentElement).appendChild(st);
  const sp=document.createElement('div');sp.id='studioIntro';sp.setAttribute('role','img');sp.setAttribute('aria-label','Studio.grane');
  sp.innerHTML='<div class="si-stage"><div class="si-glow"></div><div class="si-ring"></div><div class="si-ring r2"></div>'
   +'<div class="si-treewrap"><svg class="si-tree" viewBox="0 0 200 200" aria-hidden="true">'
   +'<path class="c3" pathLength="1" d="M100 114L32 166"/><path class="c3" pathLength="1" d="M100 114L168 166"/>'
   +'<path class="c2" pathLength="1" d="M100 80L50 122"/><path class="c2" pathLength="1" d="M100 80L150 122"/>'
   +'<path class="c1" pathLength="1" d="M100 46L68 78"/><path class="c1" pathLength="1" d="M100 46L132 78"/>'
   +'</svg></div></div><div class="si-word" aria-hidden="true"></div><div class="si-skip">TAP TO SKIP</div>';
  const w=sp.querySelector('.si-word'),t='studio.grane';
  for(let i=0;i<t.length;i++){const e=document.createElement('i');e.textContent=t[i];if(t[i]==='.')e.className='dot';else e.style.setProperty('--i',i);w.appendChild(e);}
  const stage=sp.querySelector('.si-stage'),cols=['#C6FF3D','#3DE0FF','#FF4FB0','#ffffff'];
  for(let j=0;j<26;j++){const p=document.createElement('div'),a=Math.random()*Math.PI*2,r=90+Math.random()*150;p.className='si-p';
    p.style.cssText='--x:'+Math.cos(a)*r+'px;--y:'+Math.sin(a)*r+'px;--s:'+(4+Math.random()*7)+'px;--c:'+cols[j%4]+';--d:'+(.7+Math.random()*.6)+'s';stage.appendChild(p);}
  /* in front of everything from the first frame: before <body> exists it hangs on <html>, then moves into <body> */
  (document.body||document.documentElement).appendChild(sp);
  if(!document.body)document.addEventListener('DOMContentLoaded',()=>{if(sp.parentNode&&document.body&&sp.parentNode!==document.body)document.body.appendChild(sp);},{once:true});
  I.active=true;

  let gone=false;
  I.end=()=>{if(gone)return;gone=true;sp.classList.add('out');finish();setTimeout(()=>{sp.remove();st.remove();},520);};
  let rm=false;try{rm=matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){}
  /* The animation and its 3.1 s start when the page has loaded (window load): on a slow phone the game's big script can
     hold the page for many seconds, and the intro should not play (or time out) behind that. At most 15 s waiting. */
  let started=false;const go=()=>{if(started||gone)return;started=true;sp.classList.add('go');setTimeout(I.end,rm?1200:3100);};
  if(document.readyState==='complete')setTimeout(go,0);else addEventListener('load',()=>setTimeout(go,0),{once:true});
  setTimeout(go,15000);
  /* the tap that skips must not reach the game */
  const eat=ev=>{ev.stopPropagation();if(ev.cancelable)ev.preventDefault();};
  sp.addEventListener('pointerdown',ev=>{eat(ev);I.end();});
  ['pointerup','click','touchstart','touchend','mousedown','mouseup'].forEach(n=>sp.addEventListener(n,eat,{passive:false}));
  /* Android back during the intro just skips it */
  S.introBack=()=>{if(I.active){I.end();return true;}return false;};
})();
