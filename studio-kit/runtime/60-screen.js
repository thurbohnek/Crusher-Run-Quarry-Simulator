/* ===== Studio kit: phones, tablets and foldables (from Stable 0020 / 2040 / 2042, Nov 7–8) =====
   Lesson from Stable: build for phone, tablet and foldable from day one. Draw the game in fixed phone units and scale
   with ONE zoom factor; scale HTML menus with CSS `scale`, or they become tiny on a tablet.
   Studio.screen.zoom()        zoom factor: 1 on phones, up to cfg.screen.maxZoom on tablets
                               (min(innerWidth/baseWidth, innerHeight/baseHeight)), e.g. ctx.setTransform(dpr*z,0,0,dpr*z,0,0)
   Studio.screen.scaleLayer(el) lay a full-screen HTML layer out at phone size and scale it up (no-op on phones)
   Studio.screen.tiny()        true on a very small screen (Galaxy Z Flip cover screen)
   With cfg.screen.tinyCover the kit shows "Open your phone to play" there and pauses the game (hook pause).
   Test sizes: Z Fold inner 904×1104 / outer 360×882, Z Flip inner 412×915 / cover 360×374, iPad 1024×1366. */
(function(){
  const S=window.Studio,c=Object.assign({baseWidth:430,baseHeight:860,maxZoom:2.6,tinyCover:true},S.cfg.screen||{});
  const SC=S.screen={};
  SC.zoom=()=>Math.max(1,Math.min(innerWidth/c.baseWidth,innerHeight/c.baseHeight,c.maxZoom));
  SC.tiny=()=>{const w=innerWidth,h=innerHeight;const typing=document.activeElement&&/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);return h<500&&w<600&&h>=w*0.8&&!typing;};
  const layers=new Set();
  SC.scaleLayer=el=>{layers.add(el);fit(el);};
  function fit(el){const z=SC.zoom(),s=el.style;
    if(z<=1.04){['scale','transformOrigin','width','height','left','top','right','bottom'].forEach(k=>s[k]='');return;}
    s.left='0px';s.top='0px';s.right='auto';s.bottom='auto';s.boxSizing='border-box';
    s.width=(innerWidth/z)+'px';s.height=(innerHeight/z)+'px';s.transformOrigin='0 0';s.scale=String(z);}
  let lastZ=SC.zoom();
  addEventListener('resize',()=>setTimeout(()=>{layers.forEach(fit);const z=SC.zoom();if(z!==lastZ){lastZ=z;S.emit('zoom',z);}check();},60));
  /* tiny cover */
  let cover=null;
  function check(){if(!c.tinyCover||!document.body)return;
    const t=SC.tiny();
    if(t&&!cover){cover=document.createElement('div');cover.id='studioTiny';cover.setAttribute('role','alert');
      cover.style.cssText='position:fixed;inset:0;z-index:2147483600;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:'+(S.cfg.background||'#0b0d12')+';color:#fff;font:700 20px/1.3 system-ui,sans-serif;text-align:center;padding:20px;touch-action:none';
      cover.innerHTML='<svg viewBox="0 0 24 24" width="56" height="56" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M6 12h12"/></svg><div>Open your phone to play</div><small style="font-weight:500;font-size:14px;opacity:.75">This screen is too small for '+(S.cfg.name||'the game')+'</small>';
      document.body.appendChild(cover);}
    if(cover)cover.style.display=t?'flex':'none';
    if(t&&S.hook('isPlaying'))S.hook('pause');}
  document.addEventListener('focusout',()=>setTimeout(check,300));
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',check);else check();
})();
