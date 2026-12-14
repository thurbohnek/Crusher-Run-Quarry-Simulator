/* ===== Studio kit: in-app purchases (RevenueCat, iPhone + Android) — from Stable 1770 =====
   Off until the switch store_ios / store_android is on (admins always) and the app has the RevenueCat plugin
   (WITH_PURCHASES=1). The server function studio-iap-grant checks every purchase with RevenueCat and answers
   which store transactions are new; each one is given once (also guarded on the phone), so a purchase and its
   receipt can never both give coins (Stable: double payout, fixed with this + a 10 s lock).
   Studio.iap.ready()        purchases can be made
   Studio.iap.price(id)      the store's own price text ('kr 29,00'), or null when the product does not exist:
                             HIDE products without a price (Apple/Google reject buttons that do nothing)
   Studio.iap.buy(id)        -> true when given (hooks.grant(id) has run)
   Studio.iap.restore()      "Restore purchases" (one-time products come back through hooks.owned(id)) */
(function(){
  const S=window.Studio,C=S.cloud,P0=S.cfg.products||{};
  const IAP=S.iap={impl:null,prices:{},busy:false,why:'not started'};
  const ids=()=>[...(P0.consumable||[]),...(P0.oneTime||[])];
  const TXK='kit.iap-tx';
  let lockUntil=0;
  IAP.apply=function(res,quiet){
    const seen=S.store.json(TXK,[])||[];let n=0;
    (res&&Array.isArray(res.grant)?res.grant:[]).forEach(g=>{const tx=String(g.tx||''),id=String(g.product||'');
      if(!tx||!id||seen.includes(tx))return;seen.push(tx);try{S.hook('grant',id);n++;S.emit('granted',id);}catch(e){}});
    S.store.setJson(TXK,seen.slice(-300));
    (res&&Array.isArray(res.owned)?res.owned:[]).forEach(id=>{try{S.hook('owned',id);}catch(e){}});
    try{C.last=null;C.sync();}catch(e){}
    if(!n&&!quiet&&res&&Array.isArray(res.owned)&&res.owned.length)S.toast('Purchases restored',2000);
    return n;};
  async function setup(){
    const P=S.plugin('Purchases');
    if(!(S.ios||S.android)){IAP.why='web';return null;}
    const key=S.ios?(S.cfg.revenuecat||{}).ios:(S.cfg.revenuecat||{}).android,plat=S.ios?'ios':'android';
    if(!P){IAP.why='no RevenueCat plugin in this app build';return null;}
    if(!S.flag(S.ios?'store_ios':'store_android')){IAP.why='switch off';return null;}
    if(!key||!ids().length){IAP.why='no RevenueCat key or products in studio.config.json';return null;}
    const uid=(await C.session()).uid;
    await P.configure({apiKey:key,appUserID:uid});
    const prods={};
    try{const r=await P.getProducts({productIdentifiers:ids(),type:'NON_SUBSCRIPTION'});
      (r&&r.products||[]).forEach(p=>{prods[p.identifier]=p;IAP.prices[p.identifier]=p.priceString;});}catch(e){}
    const grant=b=>C.fn('studio-iap-grant',Object.assign({platform:plat},b||{}));
    IAP.why='ok';
    return{
      async buy(id){const p=prods[id];if(!p){S.toast('This item is not available right now.',2200);return false;}
        try{await P.purchaseStoreProduct({product:p});}catch(e){return false;}   /* cancelled or failed */
        try{return IAP.apply(await grant({product:id}))>0;}
        catch(e){S.toast('Your purchase is safe. It is added when you are back online.',3200);S.store.set('kit.iap-pending','1');return false;}},
      /* (1.4.11) resolves {ok, found}: found = purchases that came back; ok false = the store could not be reached */
      async restore(quiet){try{await P.restorePurchases();const res=await grant({});const n=IAP.apply(res,quiet);S.store.set('kit.iap-pending',null);
          const found=n+((res&&Array.isArray(res.owned))?res.owned.length:0);
          if(!found&&!quiet)S.toast('No purchases to restore on this account.',2400);return{ok:true,found};}
        catch(e){if(!quiet)S.toast('Could not reach the store. Try again in a moment.',2400);return{ok:false,found:0};}}
    };}
  let starting=null;
  IAP.start=()=>{if(IAP.impl)return Promise.resolve(IAP.impl);if(starting)return starting;
    starting=setup().then(x=>{IAP.impl=x;if(x&&(S.store.get('kit.iap-pending','')==='1'||!S.store.get('kit.iap-checked','')))
        setTimeout(()=>{x.restore(true);S.store.set('kit.iap-checked','1');},3000);
      S.emit('iapReady',!!x);return x;}).catch(e=>{IAP.why='error '+(e&&e.message);return null;}).finally(()=>{starting=null;});return starting;};
  IAP.ready=()=>!!IAP.impl;
  IAP.price=id=>IAP.prices[id]||null;
  IAP.buy=function(id){
    if(!IAP.impl||IAP.busy||Date.now()<lockUntil)return Promise.resolve(false);
    IAP.busy=true;
    /* (1.4.11) the 10 s lock (purchase + receipt never pay twice) only after a real purchase, not after a cancel */
    return IAP.impl.buy(id).then(ok=>{if(ok)lockUntil=Date.now()+10000;return ok;}).finally(()=>{IAP.busy=false;});};
  IAP.restore=()=>IAP.impl?IAP.impl.restore(false):Promise.resolve({ok:false,found:0,why:IAP.why});
  S.on('flags',()=>{if(!IAP.impl)IAP.start();});
  /* (1.4.11) start from the switch kept on the phone too (app started without net) */
  setTimeout(()=>{if(!IAP.impl&&S.flag(S.ios?'store_ios':'store_android'))IAP.start();},3000);
  S.on('online',()=>{if(!IAP.impl&&S.flag(S.ios?'store_ios':'store_android'))IAP.start();});
})();
