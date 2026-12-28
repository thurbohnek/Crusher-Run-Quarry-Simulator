/* ===== Studio kit: ads (AdMob in the iPhone and Android apps) — from Stable 1770 =====
   Off until the server switch ads_ios / ads_android is on (admins always see it on) and the app build has the
   AdMob plugin (apps/ios|android/scripts/prepare.sh with WITH_ADS=1). On the web there are no ads.
   Studio.ads.ready()          true when ads can be shown
   Studio.ads.rewarded()       -> true when the player watched to the end (give the reward then)
   Studio.ads.interstitial()   between rounds only; skipped if not loaded within 3 s, never during a round
   Studio.ads.moment(kind)     (kit 1.3) the ONLY way games should show interstitials: call it on a good moment
                               ('win', 'goal', 'record', 'unlock' …) after the win screen is up. It shows an ad only
                               when the player is hooked and it is not too soon (admob.policy in studio.config.json,
                               defaults: 20 min played in total, 2nd session or later, not in the first 3 min of a
                               session, at least 4 min between ads). kind 'loss' never shows anything: after a loss
                               only offer a rewarded video (revive, double reward). Resolves when done (true = shown).
   Studio.ads.privacy()        Google's "privacy choices" form (EU/UK players must be able to change consent)
   Studio.ads.askTracking()    Apple's tracking question; call it after the first finished round (not at start)
   Lessons from Stable: content rating 'General' (no alcohol/gambling ads); developer phones get Google test ads
   (Studio.dev(true)) so the developer never taps a real ad; after every full-screen ad on iPhone the game's
   AudioContext must be rebuilt (hook audioReset) or the sound stays silent; an interstitial never waits long
   and never shows in the middle of a round. Under 18 (Studio.age): non-personalised ads only, no consent form,
   no tracking question. Set admob.test=false before release (tools/check-release.mjs stops the build otherwise). */
(function(){
  const S=window.Studio,A0=S.cfg.admob||{};
  const ADS=S.ads={impl:null,why:'not started'};
  const unit=t=>S.ios?A0[t+'Ios']:A0[t+'Android'];
  async function setup(){
    const A=S.plugin('AdMob');
    if(!(S.ios||S.android)){ADS.why='web';return null;}
    if(!A){ADS.why='no AdMob plugin in this app build';return null;}
    if(!S.flag(S.ios?'ads_ios':'ads_android')){ADS.why='switch off';return null;}
    const RW=unit('rewarded'),IN=unit('interstitial');
    if(!RW&&!IN){ADS.why='no ad unit ids in studio.config.json';return null;}
    const TEST=!!A0.test||S.isDev();
    let AGE={minor:null,under13:false};
    try{AGE=await S.timeout(S.age(),2500,AGE)||AGE;}catch(e){}
    const MINOR=AGE.minor===true;
    /* (kit 1.4, EU) Google's consent (UMP) comes BEFORE the ads SDK starts – the SDK and the Unity adapter make network
       requests when they start. No consent where it is required = no ads at all (canRequestAds false). Under 18:
       tagForUnderAgeOfConsent, no form, non-personalised ads only. */
    let C=null;
    try{C=await A.requestConsentInfo(MINOR?{tagForUnderAgeOfConsent:true}:{});
      if(!MINOR&&C&&C.isConsentFormAvailable&&C.status==='REQUIRED')C=await A.showConsentForm();}catch(e){C=null;}
    if(C&&C.canRequestAds===false){ADS.why='no ad consent';return null;}
    await A.initialize(Object.assign({initializeForTesting:TEST,maxAdContentRating:'General'},
      MINOR?{tagForUnderAgeOfConsent:true,tagForChildDirectedTreatment:!!AGE.under13}:{}));
    let asked=!S.ios||MINOR;
    const askTracking=async()=>{if(asked)return;asked=true;try{const t=await A.trackingAuthorizationStatus();if(t&&t.status==='notDetermined')await A.requestTrackingAuthorization();}catch(e){}};
    const pause=()=>{const was=!!S.hook('isPlaying');if(was)S.hook('pause');return was;};
    const after=was=>{try{S.hook('audioReset');}catch(e){}S.emit('adClosed');if(was)S.hook('resume');};
    /* (1.4.15) The plugin answers showInterstitial() when the ad OPENS, and showRewardVideoAd() when the reward is EARNED,
       both while the ad still covers the game (older plugin versions never answer a video that is closed early). So the
       game went on behind the ad and the sound was rebuilt too soon. Everything now waits for the ad to be CLOSED.
       Resolves { earned, failed }; never rejects. Without events (old build): the plugin's own answer, as before. */
    const REWARD_MAX=240000,FULL_MAX=120000;
    const untilClosed=async(kind,show,max)=>{const rw=kind==='reward',N=rw?'onRewardedVideoAd':'interstitialAd',r={earned:false,failed:false},L=[];
      let end;const closed=new Promise(q=>{end=q;});let events=false;
      const on=async(n,f)=>{try{const h=await S.timeout(Promise.resolve(A.addListener(N+n,f)),2000,null);if(h){L.push(h);return true;}}catch(e){}return false;};
      try{events=typeof A.addListener==='function'&&await on('Dismissed',()=>end());
        if(events){await on('FailedToShow',()=>{r.failed=true;end();});if(rw)await on('Reward',()=>{r.earned=true;});}
        Promise.resolve().then(show).then(x=>{if(rw&&x)r.earned=true;if(!events)end();},e=>{if(!(e&&e.code==='REWARDED_AD_CANCELLED'))r.failed=!r.earned;end();});
        await S.timeout(closed,max);}
      finally{L.forEach(h=>{try{h.remove();}catch(e){}});}
      return r;};
    ADS.why='ok';
    return{
      askTracking,
      async privacy(){try{await A.showPrivacyOptionsForm();}catch(e){S.toast('Your ad choices cannot be changed right now. Try again later.',2400);}},
      async rewarded(){if(!RW)return false;await S.timeout(askTracking(),60000);const was=pause();
        try{let ok=false;try{ok=await S.timeout(A.prepareRewardVideoAd({adId:RW,isTesting:TEST,npa:MINOR}).then(()=>true),15000,false);}catch(e){}
          if(!ok){S.toast('No video is ready right now. Try again in a moment.',2200);return false;}
          const r=await untilClosed('reward',()=>A.showRewardVideoAd(),REWARD_MAX);
          if(!r.earned)S.toast(r.failed?'No video is ready right now. Try again in a moment.':'The video was closed too early, so there is no reward.',2600);
          return r.earned;}
        finally{after(was);}},
      async interstitial(){if(!IN||S.hook('isPlaying'))return;
        try{const ok=await S.timeout(A.prepareInterstitial({adId:IN,isTesting:TEST,npa:MINOR}).then(()=>true),3000,false);
          if(ok&&!S.hook('isPlaying')){await untilClosed('full',()=>A.showInterstitial(),FULL_MAX);after(false);}}catch(e){}}
    };}
  let starting=null;
  ADS.start=()=>{if(ADS.impl)return Promise.resolve(ADS.impl);if(starting)return starting;
    starting=setup().then(x=>{ADS.impl=x;S.emit('adsReady',!!x);return x;}).catch(e=>{ADS.why='error '+(e&&e.message);return null;}).finally(()=>{starting=null;});return starting;};
  ADS.ready=()=>!!ADS.impl;
  ADS.noAds=()=>S.store.get('kit.noads','')==='1';   /* the game sets this when "no ads" is bought: Studio.store.set('kit.noads','1') */
  /* (1.4.7, 9.12) a full-screen ad hides the game page (visibilitychange/pagehide) while it plays. ADS.busy is true from
     the ad's start until 2 s after it closes, so games don't treat it as "the player was away" (offline pay, welcome-back
     offers) and live updates never swap the game behind it. Events 'adStart'/'adEnd' too. */
  ADS.busy=false;let _busyN=0,_busyT=0;
  const track=async f=>{_busyN++;ADS.busy=true;clearTimeout(_busyT);try{S.emit&&S.emit('adStart');}catch(e){}
    try{return await f();}finally{_busyN=Math.max(0,_busyN-1);_busyT=setTimeout(()=>{if(!_busyN){ADS.busy=false;try{S.emit&&S.emit('adEnd');}catch(e){}}},2000);}};
  ADS.rewarded=()=>ADS.impl?track(()=>ADS.impl.rewarded()):Promise.resolve(false);
  ADS.interstitial=()=>(ADS.impl&&!ADS.noAds())?track(()=>ADS.impl.interstitial()):Promise.resolve();
  /* (kit 1.3, Ørjan 5.12) interstitials only once the player is hooked, only on good moments, never after a loss */
  const POL=Object.assign({hookedMin:20,sessions:2,graceMin:3,gapMin:4},A0.policy||{});
  let lastAd=0;
  ADS.hooked=()=>S.play.sec()>=POL.hookedMin*60&&S.play.sess()>=POL.sessions;
  ADS.momentOk=kind=>!!kind&&kind!=='loss'&&ADS.hooked()&&Date.now()-S.play.start>=POL.graceMin*60000&&Date.now()-lastAd>=POL.gapMin*60000;
  ADS.moment=async kind=>{
    if(!ADS.impl||ADS.noAds()||!ADS.momentOk(kind)||S.hook('isPlaying'))return false;
    lastAd=Date.now();
    try{if(S.stats&&S.stats.event)S.stats.event('ad',{kind:'interstitial',at:String(kind).slice(0,20)});}catch(e){}
    await S.timeout(track(()=>ADS.impl.interstitial()),45000);return true;};
  /* the privacy choices must also open when the player said no before (then there is no impl): ask Google's form, then try again */
  ADS.privacy=()=>{if(ADS.impl)return ADS.impl.privacy();const A=S.plugin('AdMob');if(!A||!(S.ios||S.android))return Promise.resolve();
    return Promise.resolve().then(()=>A.requestConsentInfo()).then(c=>c&&c.isConsentFormAvailable?A.showConsentForm():null).catch(()=>{}).then(()=>ADS.start());};
  ADS.askTracking=()=>ADS.impl?ADS.impl.askTracking():Promise.resolve();
  S.on('flags',()=>{if(!ADS.impl)ADS.start();});
  /* (1.4.11) the switch is kept on the phone: start from it too, so ads also work when the app starts without net */
  setTimeout(()=>{if(!ADS.impl&&S.flag(S.ios?'ads_ios':'ads_android'))ADS.start();},2500);
  S.on('online',()=>{if(!ADS.impl&&S.flag(S.ios?'ads_ios':'ads_android'))ADS.start();});
})();
