/* ===== Studio kit: app glue (deep links, Android back button, legal pages, rate the app) =====
   Deep links (Stable 2020): <urlScheme>://<route> in the apps (needed for App Store In-App Events), and ?open=<route>
   or #open=<route> on the web. The route is handed to hooks.deepLink(route) once the game says it is ready:
   call Studio.app.gameReady() when the menu is up (after the intro / first-run tutorial).
   Android back (Stable 1999): hooks.back() returns true when the game handled it; otherwise the app is minimised.
   Legal pages: Studio.app.legal('privacy'|'terms'|'delete-data') opens <site.legal><name>.html.
   Rate the app: Studio.app.rate() opens the store's own rating box (@capawesome/capacitor-app-review). */
(function(){
  const S=window.Studio;
  const A=S.app={};
  let ready=false,pending=null;
  const scheme=String(S.cfg.urlScheme||'').toLowerCase();
  A.parse=u=>{try{u=String(u||'');
    if(scheme){const m=u.match(new RegExp('^'+scheme+':\\/\\/\\/?([a-z0-9_-]+)','i'));if(m)return m[1].toLowerCase();}
    const m=u.match(/[?#&]open=([a-z0-9_-]+)/i);if(m)return m[1].toLowerCase();}catch(e){}return null;};
  A.open=u=>{const r=A.parse(u);if(!r)return;pending=r;go();};
  function go(){if(!pending||!ready)return;const r=pending;pending=null;setTimeout(()=>S.hook('deepLink',r),250);}
  A.gameReady=()=>{ready=true;go();};
  try{A.open(location.search+location.hash);}catch(e){}
  const AP=S.plugin('App');
  if(AP){
    try{if(AP.getLaunchUrl)AP.getLaunchUrl().then(x=>{if(x&&x.url)A.open(x.url);}).catch(()=>{});
      if(AP.addListener)AP.addListener('appUrlOpen',x=>{if(x&&x.url)A.open(x.url);});}catch(e){}
    if(S.android&&AP.addListener){try{AP.addListener('backButton',()=>{let done=false;try{done=!!(S.introBack&&S.introBack())||S.kitBack()||!!S.hook('back');}catch(e){}if(!done){try{AP.minimizeApp();}catch(e){}}});}catch(e){}}
    try{AP.addListener&&AP.addListener('pause',()=>{if(S.hook('isPlaying'))S.hook('pause');});}catch(e){}
  }
  A.legal=name=>{const base=(S.cfg.site&&(S.cfg.site.legal||S.cfg.site.live))||'';if(!base)return;
    const u=base.replace(/\/?$/,'/')+name+'.html';try{window.open(u,'_blank','noopener');}catch(e){location.href=u;}};
  A.storeUrl=()=>S.ios&&S.cfg.ios&&S.cfg.ios.appStoreId?'https://apps.apple.com/app/id'+S.cfg.ios.appStoreId
    :(S.cfg.android&&S.cfg.android.package?'https://play.google.com/store/apps/details?id='+S.cfg.android.package:'');
  A.rate=async()=>{const R=S.plugin('AppReview');if(R){try{await R.requestReview();return true;}catch(e){}}
    const u=A.storeUrl();if(u)try{window.open(u,'_blank','noopener');}catch(e){}return false;};
  A.rateMoment=k=>S.rateMoment(k);
  if(S.native)document.documentElement.classList.add('studio-app','studio-'+S.platform);
})();
