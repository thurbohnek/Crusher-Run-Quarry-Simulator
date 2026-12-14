/* ===== Studio kit: "Backup and restore code" screen =====
   Lesson from Stable: restore codes must be easy to find, or players who move from the test app to the real app (or
   to a new phone) lose everything. Open it from the game's settings with Studio.ui.cloud().
   Texts are English; a game can replace them: Studio.ui.texts = {...} (same keys as T below), e.g. for Norwegian. */
(function(){
  const S=window.Studio,C=S.cloud;
  const UI=S.ui=S.ui||{};
  const T={title:'Cloud save',yourCode:'Your restore code',copy:'Copy code',copied:'Code copied.',writeDown:'Write it down: ',
    keep:'Keep this code somewhere safe. On a new phone, open the game, go to Settings, Backup and restore code, and type it in.',
    moving:'Moving from another phone?',movingNote:'Type the code from your other phone. This replaces the progress on this phone.',
    restore:'Restore',again:'Tap Restore again to replace the progress on this phone.',working:'Restoring…',
    ok:'Restored! Starting again…','bad-code':'The code has 12 letters and numbers.',same:'That is the code for this phone.',
    'not-found':'No save found with that code.',offline:'Could not reach the server. Check your connection and try again.',
    notOnline:'Not online',back:'Back'};
  UI.texts=UI.texts||{};
  const t=k=>UI.texts[k]||T[k];
  UI.cloud=function(){
    if(!C.on){S.toast(t('notOnline'));return;}
    let ov=document.getElementById('studioCloud');if(ov)ov.remove();
    ov=document.createElement('div');ov.id='studioCloud';
    ov.style.cssText='position:fixed;inset:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6);padding:16px;box-sizing:border-box';
    ov.innerHTML='<div class="sk-card"><h2></h2><p class="sk-l"></p><div class="sk-code">…</div><button class="sk-copy"></button>'
      +'<p class="sk-n"></p><h3></h3><p class="sk-n sk-m"></p><input class="sk-in" placeholder="XXXX-XXXX-XXXX" maxlength="14" autocomplete="off" autocapitalize="characters" spellcheck="false">'
      +'<button class="sk-go"></button><p class="sk-msg" hidden></p><button class="sk-back"></button></div>';
    const st=document.createElement('style');
    st.textContent='#studioCloud .sk-card{width:100%;max-width:380px;max-height:90vh;overflow:auto;background:#1a1f29;color:#f4f1ea;border-radius:18px;padding:18px;font:500 15px/1.35 system-ui,sans-serif;text-align:center}'
      +'#studioCloud h2{margin:0 0 6px;font-size:22px}#studioCloud h3{margin:14px 0 4px;font-size:17px}#studioCloud p{margin:6px 0}#studioCloud .sk-n{text-align:left;opacity:.8;font-size:14px}'
      +'#studioCloud .sk-code{font:800 26px/1.2 ui-monospace,monospace;letter-spacing:2px;margin:4px 0 8px;user-select:text;-webkit-user-select:text}'
      +'#studioCloud button{display:block;width:100%;margin:8px 0 0;padding:12px;border:0;border-radius:12px;background:#ffd23f;color:#111;font:700 16px system-ui,sans-serif}'
      +'#studioCloud .sk-back{background:transparent;color:#f4f1ea;box-shadow:inset 0 0 0 2px rgba(255,255,255,.3)}'
      +'#studioCloud .sk-in{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:0;font:700 20px ui-monospace,monospace;text-align:center;letter-spacing:2px}';
    ov.appendChild(st);document.body.appendChild(ov);
    const q=s=>ov.querySelector(s);
    q('h2').textContent=t('title');q('.sk-l').textContent=t('yourCode');q('.sk-copy').textContent=t('copy');q('.sk-n').textContent=t('keep');
    q('h3').textContent=t('moving');q('.sk-m').textContent=t('movingNote');q('.sk-go').textContent=t('restore');q('.sk-back').textContent=t('back');
    const msg=m=>{const e=q('.sk-msg');e.textContent=m||'';e.hidden=!m;};
    C.restoreCode().then(c=>{q('.sk-code').textContent=c||t('notOnline');});
    q('.sk-copy').onclick=async()=>{const c=C.code&&C.fmt(C.code);if(!c)return;try{await navigator.clipboard.writeText(c);msg(t('copied'));}catch(e){msg(t('writeDown')+c);}};
    q('.sk-in').addEventListener('input',e=>{const v=C.fmt(e.target.value).slice(0,14);if(e.target.value!==v)e.target.value=v;});
    let armed=false;
    q('.sk-go').onclick=async()=>{const code=q('.sk-in').value;
      if(code.replace(/[^0-9A-F]/gi,'').length!==12){msg(t('bad-code'));return;}
      if(!armed){armed=true;msg(t('again'));setTimeout(()=>{armed=false;},6000);return;}
      armed=false;msg(t('working'));msg(t(await C.restore(code)));};
    q('.sk-back').onclick=()=>{ov.remove();S.emit('cloudClosed');};ov._kitClose=()=>q('.sk-back').onclick();
    return ov;};
})();
