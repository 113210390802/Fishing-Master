"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.resolve(__dirname,".."),output=path.join(root,".test-artifacts/diversity");
fs.mkdirSync(output,{recursive:true});
let checks=0;
function check(value,label){assert(value,label);checks++;console.log("PASS "+label);}
(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true}),errors=[];
  try {
    const page=await browser.newPage({viewport:{width:1440,height:1000}});
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.join(root,"index.html")).href);
    await page.evaluate(()=>FishArt.ready());
    await page.locator("#titleStart").click();await page.locator("#titleOverlay").waitFor({state:"hidden"});
    const art=await page.evaluate(async()=>{
      const failures=[],images=new Set(),mouths=[];
      for(const fish of FISHES) {
        const uri=FishArt.image(fish);images.add(uri);
        if(uri!==ART_BUNDLE.specimens[fish.id])failures.push(fish.id);
        const im=new Image();im.src=uri;await im.decode();
        if(im.naturalWidth<100||im.naturalHeight<25)failures.push(fish.id);
        if(fish.art){
          const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext("2d");x.drawImage(im,0,0);
          const m=FishArt.geometry(fish).mouth,data=x.getImageData(Math.max(0,Math.round(m.x*c.width)-4),Math.max(0,Math.round(m.y*c.height)-4),9,9).data;
          if(!Array.from(data).some((n,i)=>i%4===3&&n>40))mouths.push(fish.id);
        }
      }
      return {failures,images:images.size,mouths};
    });
    check(!art.failures.length,"all 350 fish load their own embedded art, never the whitebait fallback");
    check(art.images===350,"species palettes, body proportions and markings provide distinct plates: "+art.images);
    check(!art.mouths.length,"all 302 new mouth landmarks touch the visible fish: "+art.mouths.join(","));
    await page.locator('[data-tab="book"]').click();
    const ids=[];
    for(let i=0;i<8;i++){
      const batch=await page.locator('[data-specimen]').evaluateAll(cards=>cards.map(c=>c.dataset.specimen));
      check(batch.length===(i===7?8:50),"archive page "+(i+1)+" has correct bounded length");ids.push(...batch);
      if(i<7)await page.locator("#bookNext").click();
    }
    check(new Set(ids).size===358,"pagination reaches every species and relic exactly once");
    check(await page.locator("#bookNext").isDisabled(),"last page cannot advance past the archive");
    await page.locator('[data-habitat="hawaii"]').click();
    check(await page.locator('[data-specimen]').count()===50&&await page.locator("#bookPrev").isDisabled(),"habitat change resets pagination and shows 50 species");
    await page.screenshot({path:path.join(output,"hawaii-archive.png")});
    await page.locator('[data-specimen="hi_hammerhead"]').click();
    check((await page.locator(".specimen-ecology").textContent()).includes("横向疾冲")&&(await page.locator(".specimen-hint").textContent()).includes("特制鲜肉"),"new fish details show the actual behavior and encounter clues");
    await page.screenshot({path:path.join(output,"hammerhead-detail.png")});await page.keyboard.press("Escape");
    await page.locator("#bookSearch").fill("不存在xx");check(await page.locator("#exportPosterBtn").isDisabled(),"empty filter disables export");
    await page.locator("#clearBookFilters").click();
    await page.locator('[data-habitat="shimanto"]').click();
    await page.evaluate(()=>{for(const f of locFishAll("shimanto").slice(0,10))S.fish[f.id]={n:1,maxW:f.wMin};ui.renderBookCards(S);});
    await page.locator('[data-collection-step="10"]').click();
    check(await page.evaluate(()=>S.coins===100&&loadSave().collectionRewards["shimanto:10"])&&await page.locator('[data-collection-step="10"]').isDisabled(),"collection reward is paid, persisted and disabled after claiming");
    const poster=await page.evaluate(async()=>{
      const texts=[],original=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(...args){texts.push(args);return original.apply(this,args);};
      let uri;try{uri=FishArt.renderCollectionPoster(S,locFishAll("shimanto"),"四万十川");}finally{CanvasRenderingContext2D.prototype.fillText=original;}
      const im=new Image();im.src=uri;await im.decode();
      return {w:im.naturalWidth,h:im.naturalHeight,uri,names:locFishAll("shimanto").filter(f=>texts.some(t=>t[0]===f.name&&t[2]<im.naturalHeight-100)).length};
    });
    check(poster.w===1360&&poster.h===1826&&poster.names===50,"export fits all 50 labels inside a bounded 1360×1826 poster");
    fs.writeFileSync(path.join(output,"shimanto-poster.png"),Buffer.from(poster.uri.split(",")[1],"base64"));
    for(const loc of ["shimanto","mekong","amazon","lochness","hawaii","capetown","ryugu"]){
      const atlas=await page.evaluate(loc=>{
        const c=document.createElement("canvas");c.width=1400;c.height=1600;const x=c.getContext("2d");x.fillStyle="#f1eddf";x.fillRect(0,0,c.width,c.height);
        locFishAll(loc).forEach((f,i)=>{const px=i%5*280+140,py=Math.floor(i/5)*160+63;FishArt.draw(x,f,px,py,224,0,{natural:true});
          const m=FishArt.attachmentPoint(f,px,py,224,0,{},"mouth");x.strokeStyle="#4dbab2";x.lineWidth=1;x.beginPath();x.arc(m.x,m.y,3,0,7);x.stroke();
          x.fillStyle="#263f36";x.font="14px Microsoft YaHei";x.textAlign="center";x.fillText(f.name,px,py+64);});
        return c.toDataURL("image/png");
      },loc);
      fs.writeFileSync(path.join(output,loc+"-atlas.png"),Buffer.from(atlas.split(",")[1],"base64"));
    }
    const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});mobile.on("pageerror",e=>errors.push(e.message));
    await mobile.goto(pathToFileURL(path.join(root,"index.html")).href);await mobile.locator("#titleBook").click();await mobile.locator("#titleOverlay").waitFor({state:"hidden"});
    check(await mobile.locator('[data-specimen]').count()===50,"phone archive uses the same bounded page");
    await mobile.locator('[data-habitat="amazon"]').click();
    await mobile.screenshot({path:path.join(output,"mobile-archive.png")});
    check(await mobile.evaluate(()=>GameViewport.width>GameViewport.height || document.getElementById("gameShell").clientWidth>document.getElementById("gameShell").clientHeight),"phone retains landscape layout");
    check(!errors.length,"no desktop or mobile JavaScript errors: "+JSON.stringify(errors));
    console.log("DIVERSITY BROWSER PASS "+checks);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
