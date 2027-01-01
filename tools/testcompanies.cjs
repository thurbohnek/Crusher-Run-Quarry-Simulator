// The ready-made companies of the private test page (tools/testpage.cjs) and of a phone on the beta channel (tools/betatest.js)
const fs=require('fs');const load=require('../test/load'),L=load(load.all());const {Career}=L;
const base=(n,o,up,g)=>{const s=Career.newGame(n);Object.assign(s,{lastSeen:0,tut:{coachOffice:1,coachShift:1},whatsNew6:'kept'},o);Object.assign(s.up,up);s.stats.days=s.day-1;for(const G of Career.GOALS)if(!G.only&&!['grand','quarry'].includes(G.id)&&g(G))s.goals.done[G.id]=2;s.hist=Array.from({length:14},(_,i)=>({day:s.day-14+i,t:o.prodAvg||200,net:o.net||4000,money:s.money}));delete s.net;return s};
const rich={breaker:2,hydro:true,sikt:true,kjegle:true,vsi:true,loader:3,truck2:true,lines:2,sales:true,stockloader:true,blast:true,dust:true,autogrease:true,magnet:true,lights:true};
const S={
 day12:base('Rockside Ltd',{seed:9,day:12,tier:1,css:90,money:900000,rep:52,prodAvg:700,net:20000},{loader:1},G=>false),
 rich:base('Granite & Co',{seed:7,day:118,tier:4,css:225,money:900e6,rep:90,prodAvg:6000,net:500000},rich,G=>true),
 // everything there is, and every machine to run (an impact crusher and a cone cannot stand in the same plant: 'hsi' is the same company with that one)
 all:base('All Machines Ltd',{seed:5,day:150,tier:4,css:225,money:500e6,rep:92,prodAvg:7000,net:3e6},{...rich,vfd:true,early:true,scalper:true,grapple:true,cone:2,power:true,screen2:true,wash:true,rail:true,mill:true,sizer:true,rolls:true,gyr:true},G=>true)};
// a PE-900 with a cone and money for the hammer mill after a shift or two: the first machine is near
S.first=base('First Machine Ltd',{seed:12,day:66,tier:2,css:150,money:1.35e6,rep:70,prodAvg:2600,net:160000,autoFeed:true,lastHist:[.08,.07,.1,.15,.2,.2,.15,.05,0,0,0,0],lastCss:150},{breaker:2,loader:1,truck2:true,sikt:true,kjegle:true,vfd:true,autogrease:true,blast:true,dust:true},G=>!['t50000','tier3','lines'].includes(G.id));S.first.stats.totalT=42000;
S.all.stats.totalT=900000;S.all.autoFeed=true;S.all.lastHist=[.1,.08,.1,.14,.2,.18,.14,.06,0,0,0,0];S.all.lastCss=225;
S.hsi=JSON.parse(JSON.stringify(S.all));Object.assign(S.hsi,{company:'All Machines, impactor',seed:6});Object.assign(S.hsi.up,{kjegle:false,cone:0,hsi:true});
S.day12.stats.totalT=6000;S.rich.stats.totalT=600000;
// day 1, nothing bought, and money that never runs out in a test
S.money=Object.assign(Career.newGame('Money No Object'),{seed:21,money:20e9});
// a cone of each size (800 bare, 1200 bare, 1800 fully equipped) and piles to crush at once: choose Cone in the office
const bare={cone:{auto:false,vfd:false,hydro:false,guard:false}},big={power:true,screen2:true},conc=(k,o,up)=>{const s=S['cone'+k]=base('Cone '+[800,1200,1800][k],{seed:30+k,day:60,money:40e6,rep:75,net:90000,at:'cone',coarse:'save',lastHist:[.08,.07,.1,.15,.2,.2,.15,.05,0,0,0,0],...o},{breaker:2,sikt:true,kjegle:true,cone:k,truck2:true,vfd:true,hydro:true,blast:true,dust:true,autogrease:true,...up},G=>true);s.lastCss=s.css;s.stats.totalT=80000;s.stock={f3263:5000,f63120:k?9000:2500,spreng:k>1?9000:800}};
conc(0,{tier:1,css:90,prodAvg:900},{loader:1,kit:bare});conc(1,{tier:2,css:150,prodAvg:2600},{loader:2,kit:bare});conc(2,{tier:3,css:200,prodAvg:5000},{loader:3,...big});
for(const k in S)Career.genOffers(S[k]);
// the machines to measure, with money: a PE-900, a PE-1500 with everything. The same every time the page is built
S.pe900=base('PE-900 Ltd',{seed:41,day:40,tier:2,css:150,money:500e6,rep:75,prodAvg:2600,net:90000,autoFeed:true},{breaker:2,loader:2,truck2:true,vfd:true,autogrease:true},G=>true);S.pe900.stats.totalT=60000;Career.genOffers(S.pe900);
S.pe1500=base('PE-1500 Ltd',{seed:42,day:90,tier:4,css:225,money:900e6,rep:88,prodAvg:6000,net:500000,autoFeed:true},{breaker:2,loader:3,truck2:true,vfd:true,hydro:true,autogrease:true},G=>true);S.pe1500.stats.totalT=300000;Career.genOffers(S.pe1500);
// everything there is, bought through the shop as a player does it (so the save is a real one): all jaws and the two others for the face, all cones, impact crushers, the hammer mill and the
// four-roll. Money and the piles that the machines eat are filled up again each time the game saves (tools/betatest.js)
{const s=S.alt=base('Everything Ltd',{seed:51,day:150,tier:0,css:60,money:1e12,rep:95,prodAvg:5000,net:500000,autoFeed:true},{},G=>true);s.stats.totalT=900000;const buy=(id)=>{const o=Career.offer(s,id);if(o.state!=='buy')return;const r=id[0]==='T'?Career.buyTier(s,+id.slice(1),true):Career.buyUpgrade(s,id);if(r!=='ok')throw new Error(id+' '+r)};
 for(let g=0;g<4;g++){for(const t of [1,2,2.5,3,4,4.5])if(Career.offer(s,'T'+t).state==='buy')buy('T'+t);Career.useJaw(s,2);for(const u of L.UPGRADES)if(!['line','hsi','mobile'].includes(u.id))buy(u.id);for(const id of ['hsi1','hsi2','hsi3','mill1','rolls1'])buy(id)}
 Career.useJaw(s,2);Career.useCone(s,1);s.css=150;s.money=20e9;s.lastHist=[.08,.07,.1,.15,.2,.2,.15,.05,0,0,0,0];s.lastCss=150;s.coarse='save';s.stock=Object.assign(s.stock||{},{f3263:50000,f63120:50000,spreng:50000});Career.genOffers(s)}
module.exports=S;
