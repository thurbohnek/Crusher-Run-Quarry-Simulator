/* ===== Studio kit: ads (AdMob in the iPhone and Android apps) — from Stable 1770 =====
   Off until the server switch ads_ios / ads_android is on (admins always see it on) and the app build has the
   AdMob plugin (apps/ios|android/scripts/prepare.sh with WITH_ADS=1). On the web there are no ads.
   Studio.ads.ready()          true when ads can be shown
   Studio.ads.rewarded()       -> true when the player watched to the end (give the reward then)
   Studio.ads.interstitial()   between rounds only; skipped if not loaded within 3 s, never during a round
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
    await A.initialize(Object.assign({initializeForTesting:TEST,maxAdContentRating:'General'},
      MINOR?{tagForUnderAgeOfConsent:true,tagForChildDirectedTreatment:!!AGE.under13}:{}));
    if(!MINOR)try{const c=await A.requestConsentInfo();if(c&&c.isConsentFormAvailable&&c.status==='REQUIRED')await A.showConsentForm();}catch(e){}
    let asked=!S.ios||MINOR;
    const askTracking=async()=>{if(asked)return;asked=true;try{const t=await A.trackingAuthorizationStatus();if(t&&t.status==='notDetermined')await A.requestTrackingAuthorization();}catch(e){}};
    const pause=()=>{const was=!!S.hook('isPlaying');if(was)S.hook('pause');return was;};
    const after=was=>{try{S.hook('audioReset');}catch(e){}S.emit('adClosed');if(was)S.hook('resume');};
    ADS.why='ok';
    return{
      askTracking,
      async privacy(){try{await A.showPrivacyOptionsForm();}catch(e){S.toast('Your ad choices cannot be changed right now. Try again later.',2400);}},
      async rewarded(){if(!RW)return false;await askTracking();const was=pause();
        try{await A.prepareRewardVideoAd({adId:RW,isTesting:TEST,npa:MINOR});const r=await A.showRewardVideoAd();return !!r;}
        catch(e){S.toast('No video is ready right now. Try again in a moment.',2200);return false;}
        finally{after(was);}},
      async interstitial(){if(!IN||S.hook('isPlaying'))return;
        try{const ok=await S.timeout(A.prepareInterstitial({adId:IN,isTesting:TEST,npa:MINOR}).then(()=>true),3000,false);
          if(ok&&!S.hook('isPlaying')){await A.showInterstitial();after(false);}}catch(e){}}
    };}
  let starting=null;
  ADS.start=()=>{if(ADS.impl)return Promise.resolve(ADS.impl);if(starting)return starting;
    starting=setup().then(x=>{ADS.impl=x;S.emit('adsReady',!!x);return x;}).catch(e=>{ADS.why='error '+(e&&e.message);return null;}).finally(()=>{starting=null;});return starting;};
  ADS.ready=()=>!!ADS.impl;
  ADS.noAds=()=>S.store.get('kit.noads','')==='1';   /* the game sets this when "no ads" is bought: Studio.store.set('kit.noads','1') */
  ADS.rewarded=()=>ADS.impl?ADS.impl.rewarded():Promise.resolve(false);
  ADS.interstitial=()=>(ADS.impl&&!ADS.noAds())?ADS.impl.interstitial():Promise.resolve();
  ADS.privacy=()=>ADS.impl?ADS.impl.privacy():Promise.resolve();
  ADS.askTracking=()=>ADS.impl?ADS.impl.askTracking():Promise.resolve();
  S.on('flags',()=>{if(!ADS.impl)ADS.start();});
})();
