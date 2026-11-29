/* ===== Studio kit: switches on the server (from Stable's game_flags) =====
   Table studio_flags (game, key, on_at). A switch is on when on_at <= now(); admins (studio_admins) see every
   switch as on, so purchases and ads can be tested before they are on for everyone.
   Kit switches: store_ios, store_android, ads_ios, ads_android. The game may add its own (Studio.flag('event_x')).
   The last answer is kept on the phone, so switches also work for a while offline. */
(function(){
  const S=window.Studio,C=S.cloud;
  const F=S.flags={list:S.store.json('kit.flags',{l:[]}).l||[],loaded:false};
  S.flag=k=>F.list.includes(k);
  F.load=async function(){
    if(!C.on)return F.list;
    try{const f=await C.rpc('studio_my_flags',{});F.list=Array.isArray(f)?f.map(String):[];F.loaded=true;
      S.store.setJson('kit.flags',{l:F.list,at:Date.now()});S.emit('flags',F.list);}catch(e){S.log('flags',e&&e.message);}
    return F.list;};
  if(C.on){S.on('online',()=>F.load());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!F.loaded)setTimeout(F.load,2000);});}
})();
