"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
let seed=0x20261204;
const math=Object.create(Math);math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const context={console,Math:math,setTimeout,clearTimeout,localStorage:{getItem(){return null;},setItem(){}}};
vm.createContext(context);
for(const file of ["data","species-catalog","storage","game"]) vm.runInContext(fs.readFileSync(path.join(root,"js",file+".js"),"utf8"),context);
let checks=0;
function check(code,label){assert(vm.runInContext(code,context),label);checks++;console.log("PASS "+label);}
vm.runInContext('const ui={refreshTop(){},toast(){}};const AudioFX={ach(){}};S=defaultSave();',context);
check('FISHES.length===385 && LOCATIONS.every(l=>locFishAll(l.id).length===55)',"seven regions each have exactly 55 specimens");
check('new Set(FISHES.map(f=>f.id)).size===385 && LOCATIONS.every(l=>new Set(locFishAll(l.id).map(f=>f.name)).size===55)',"stable unique IDs and no duplicate names within a region");
check('FISHES.every(f=>Number.isFinite(f.base)&&f.base>0&&f.wMin>0&&f.wMax>f.wMin&&RARITY[f.rarity]&&BAITS.some(b=>b.id===f.prefBait)&&FISH_DEPTH[f.water]&&WEATHERS[f.weather]&&LOCATIONS.find(l=>l.id===f.loc).weathers.includes(f.weather))',"valid reward, weight, bait, water and attainable weather preferences");
check('LOCATIONS.every(l=>new Set(locFishAll(l.id).map(f=>f.rarity)).size===4 && new Set(locFishAll(l.id).map(f=>fishMotionProfile(f).label)).size>=3 && locFishAll(l.id).filter(f=>f.boss).length===1)',"all regions have four rarities, at least three fight styles and one boss");
check('FISHES.filter(f=>f.art).length===337 && FISHES.filter(f=>f.art).every(f=>FISH_ART_FAMILIES[f.art.family])',"337 additions all have an explicit anatomical art family");
check(`FISHES.filter(f=>!f.boss).every(f=>{
  const other=BAITS.find(b=>b.id!==f.prefBait).id,w=Object.keys(WEATHERS).find(w=>w!==f.weather),deep=f.water!=="shallow";
  const good=fishEncounterWeight(f,f.prefBait,deep,f.weather);
  return good>fishEncounterWeight(f,other,deep,f.weather) && good>fishEncounterWeight(f,f.prefBait,deep,w) && (f.water==="both"||good>fishEncounterWeight(f,f.prefBait,!deep,f.weather));
})`,"matching bait, water and weather each improve the species' actual draw weight");
check(`(()=>{
  S.baitLv=4;const seen=new Set();
  for(const l of LOCATIONS) for(const b of BAITS.keys()) for(const deep of [false,true]) for(const weather of new Set(l.weathers)) {
    for(let i=0;i<1500;i++) {const f=rollCatch(l.id,deep,weather,b);if(f.rarity!=="T"){if(f.loc!==l.id)return false;seen.add(f.id);}}
  }
  console.log("Sampled species",seen.size);return seen.size===385;
})()`,"all 385 species are reachable through normal catches without cross-region leakage");
check(`(()=>{
  S.baitLv=4;
  return LOCATIONS.every(l=>{
    const boss=locFishAll(l.id).find(f=>f.boss),b=BAITS.findIndex(b=>b.id===boss.prefBait);let ssr=0,bosses=0;
    for(let i=0;i<20000;i++){const f=rollCatch(l.id,true,"rain",b);if(f.rarity==="SSR")ssr++;if(f.boss)bosses++;}
    const share=bosses/ssr;return share>.27&&share<.37;
  });
})()`,"matched deep-water bosses keep about 32% of SSR encounters in all seven regions");
check(`(()=>{
  const old={...defaultSave(),coins:1234,rodLv:3,lineLv:2,fish:{minnow:{n:4,maxW:.2}},letters:{letter_shimanto:true},ach:{locmaster:true}};
  delete old.collectionRewards;S=normalizeSave(old);
  return S.coins===1234&&S.rodLv===3&&S.lineLv===2&&S.fish.minnow.n===4&&S.letters.letter_shimanto&&S.ach.locmaster&&Object.keys(S.collectionRewards).length===0;
})()`,"old records, equipment, coins, letters and earned achievements survive migration");
check(`(()=>{
  S=defaultSave();const local=locFishAll("shimanto");
  if(claimCollectionReward("shimanto",10)||claimCollectionReward("unknown",10)||claimCollectionReward("shimanto",9))return false;
  let expected=0;
  for(const target of COLLECTION_STEPS){for(const f of local.slice(0,target))S.fish[f.id]={n:1,maxW:f.wMin};
    if(!claimCollectionReward("shimanto",target)||claimCollectionReward("shimanto",target))return false;
    expected+=collectionReward("shimanto",target);if(S.coins!==expected||S.totals.coinsEarned!==expected)return false;
    S=normalizeSave(JSON.parse(JSON.stringify(S)));if(claimCollectionReward("shimanto",target))return false;
  }
  return expected===5100 && !claimCollectionReward("amazon",10);
})()`,"10/25/40/50/55 milestones pay once, including after reload, and stay region-specific");
check('FISHES.filter(f=>f.noTailSnag).every(f=>["ray","guitarfish","tripod"].includes(f.art.family)) && SNAG_CHANCE===.02',"new unusual body plans are excluded from the unchanged 2% tail-snag mechanic");
console.log(`DIVERSITY PASS ${checks}`);
