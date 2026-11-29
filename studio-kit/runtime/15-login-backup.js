/* ===== Studio kit: keep the login in a second place (from Stable 2060, Nov 12) =====
   In the iPhone and Android apps the login (refresh token) and the player's name are also kept as a small file in
   the app's own data folder (Filesystem plugin). If the WebView storage is emptied, the login is read back from
   the file before a brand-new anonymous player is made, so nobody gets a new account and a new name screen.
   The game can store its player name here with Studio.cloud.setName(name); Studio.cloud.savedName() reads it. */
(function(){try{
  const S=window.Studio,C=S.cloud;
  C.setName=n=>S.store.set('kit.name',n||null);
  C.savedName=()=>S.store.get('kit.name','')||'';
  const FSP=S.plugin('Filesystem');
  if(!C.on||!FSP||!(S.ios||S.android))return;
  const FILE=(S.cfg.id||'game')+'-login.json',DIR='DATA';
  let bk=null,lastW='',tried=false;
  const rd=async()=>{try{const r=await FSP.readFile({path:FILE,directory:DIR,encoding:'utf8'});const j=JSON.parse(r&&r.data||'null');return j&&j.v===1?j:null;}catch(e){return null;}};
  const wr=async s=>{try{await FSP.writeFile({path:FILE,directory:DIR,encoding:'utf8',data:s,recursive:true});}catch(e){}};
  /* 1. on start: bring back a missing login and name (the session waits for this, see C.beforeAuth) */
  C.beforeAuth=(async()=>{try{
    bk=await rd();if(!bk)return;
    const cur=C.loadS();
    if(!(cur&&cur.rt)&&bk.rt)S.store.setJson('kit.session',{at:'',rt:bk.rt,exp:0,uid:bk.uid});
    if(!C.savedName()&&bk.name){C.setName(bk.name);S.emit('nameRestored',bk.name);}
  }catch(e){}})();
  /* 2. a new anonymous player is the last resort: try the login from the file first */
  const _auth=C.auth;
  C.auth=async function(path,body){
    if(path==='signup'&&bk&&bk.rt&&!tried){tried=true;try{return await _auth('token?grant_type=refresh_token',{refresh_token:bk.rt});}catch(e){}}
    else if(bk&&body&&body.refresh_token===bk.rt)tried=true;
    return _auth.apply(this,arguments);};
  /* 3. keep the file up to date (never overwrite with an empty login) */
  const save=()=>{try{const s=C.loadS();if(!s||!s.rt)return;
    const o={v:1,rt:s.rt,uid:s.uid||'',name:C.savedName()||(bk&&bk.name)||'',t:Date.now()};
    const key=o.rt+'|'+o.name;if(key===lastW)return;lastW=key;wr(JSON.stringify(o));}catch(e){}};
  setInterval(save,10000);setTimeout(save,3000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
}catch(e){}})();
