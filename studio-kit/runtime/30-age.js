/* ===== Studio kit: age signals from the stores (from Stable 2065, Nov 26) =====
   Required from January 2027 for users in California, Brazil and several US states (Google e-mail 26.11).
   Plugin @capawesome/capacitor-age-signals (Apache-2.0): Play Age Signals API on Android, DeclaredAgeRange on
   iPhone (iOS 26+, entitlement com.apple.developer.declared-age-range, added by apps/ios/scripts/prepare.sh).
   The store is only asked where a law requires it (getRegulatoryRequirements), so nobody else gets a question.
   Studio.age() -> {minor:true|false|null, under13:bool, src}. null = unknown (no law here, web, older app).
   The ads module uses it: under 18 or not confirmed = non-personalised ads only, no consent form, no ATT question. */
(function(){
  const S=window.Studio;
  S.age=function(){
    if(S.age.p)return S.age.p;
    const done=v=>{S.store.setJson('kit.age',{m:v.minor,u:v.under13,at:Date.now(),src:v.src||''});return v;};
    S.age.p=(async()=>{
      const c=S.store.json('kit.age',null);
      if(c&&Date.now()-c.at<24*3600e3&&c.m!==null)return {minor:c.m,under13:!!c.u,src:'cache'};
      const G=S.plugin('AgeSignals');
      if(!G)return {minor:null,under13:false,src:'none'};
      try{const a=await G.isAvailable();if(!a||!a.available)return {minor:null,under13:false,src:'na'};}catch(e){return {minor:null,under13:false,src:'na'};}
      let required=null;
      try{const r=await G.getRegulatoryRequirements();required=!!(r&&r.ageAssuranceRequired);}catch(e){required=null;}
      if(required!==true)return done({minor:null,under13:false,src:required===false?'not-required':'unknown'});
      try{const r=await G.requestAgeRange({ageGates:[13,16,18]});
        if(r&&r.status==='SHARED'&&r.ageRange){const lo=r.ageRange.lowerBound,hi=r.ageRange.upperBound;
          return done({minor:!(typeof lo==='number'&&lo>=18),under13:typeof hi==='number'&&hi<13,src:'store'});}
        return done({minor:true,under13:false,src:'unverified:'+(r&&r.status||'')});
      }catch(e){return {minor:true,under13:false,src:'error'};}
    })();
    return S.age.p;};
  try{if(S.plugin('AgeSignals'))setTimeout(()=>{S.age().catch(()=>{});},300);}catch(e){}
})();
