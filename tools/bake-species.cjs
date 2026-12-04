"use strict";
// Offline art build. Related species share anatomical plates with individual palettes,
// proportions and markings. Special body plans use public-domain specimen plates.
// Output is embedded WebP, so double-click HTML needs no fetch/server/CDN.
const fs = require("node:fs");
const path = require("node:path");
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = path.resolve(__dirname,"..");

async function bake() {
  const browser = await chromium.launch({channel:"chrome",headless:true});
  try {
    const page = await browser.newPage();
    await page.setContent("<!doctype html><html><body></body></html>");
    for(const file of ["data","species-catalog","art-bundle","fish-art"]) {
      await page.addScriptTag({content:fs.readFileSync(path.join(root,"js",file+".js"),"utf8")});
    }
    const plateDir=path.join(root,"assets/images/species-sources");
    const plates=JSON.parse(fs.readFileSync(path.join(plateDir,"plates.json"),"utf8"));
    const extra={};
    for(const [id,plate] of Object.entries(plates)) extra[id]={uri:"data:image/webp;base64,"+fs.readFileSync(path.join(plateDir,plate.file)).toString("base64"),rig:plate.rig};
    for(const id of ["crucian","bitter"]) extra[id]={uri:"data:image/webp;base64,"+fs.readFileSync(path.join(root,"assets/images/specimens",id+".webp")).toString("base64"),rig:[1,.96,.53,.14,.5]};
    const result = await page.evaluate(async(extra)=>{
      ART_BUNDLE.rigs=ART_BUNDLE.rigs || {};
      for(const [id,plate] of Object.entries(extra)) {ART_BUNDLE.specimens[id]=plate.uri;ART_BUNDLE.rigs[id]=plate.rig;}
      await FishArt.ready();
      const palettes = {
        silver:[65,87,91], gold:[169,135,45], olive:[91,105,58], blue:[46,102,148],
        red:[156,62,47], pink:[163,102,113], teal:[35,135,126], black:[44,51,57],
        copper:[132,87,53], sand:[147,132,95],
      };
      const sources = {};
      for(const family of Object.values(FISH_ART_FAMILIES)) {
        if(!family.source || sources[family.source]) continue;
        const image=new Image();image.src=ART_BUNDLE.specimens[family.source];await image.decode();sources[family.source]=image;
        ART_BUNDLE.dims[family.source]={w:image.naturalWidth,h:image.naturalHeight};
      }
      const generated={};
      for(const fish of FISHES.filter(f=>f.art)) {
        const family=FISH_ART_FAMILIES[fish.art.family],im=sources[family.source];
        const canvas=document.createElement("canvas");
        let seed=Array.from(fish.id).reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,7)>>>0;
        const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
        canvas.width=400;canvas.height= Math.max(96,Math.min(340,Math.round(400*im.naturalHeight/im.naturalWidth*family.height*(.94+random()*.12))));
        const ctx=canvas.getContext("2d");
        ctx.drawImage(im,0,0,canvas.width,canvas.height);
        const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),d=pixels.data;
        const rgb=palettes[fish.art.palette].map(channel=>channel*(.97+random()*.06));
        for(let i=0;i<d.length;i+=4) {
          const l=(d[i]*.2126+d[i+1]*.7152+d[i+2]*.0722)/255;
          for(let ch=0;ch<3;ch++) {
            const value=l<.52 ? rgb[ch]*Math.pow(l/.52,.82) : rgb[ch]+(245-rgb[ch])*Math.pow((l-.52)/.48,.85);
            d[i+ch]=d[i+ch]*.17+value*.83;
          }
        }
        ctx.putImageData(pixels,0,0);
        const head=FishArt.geometry(fish).head,w=canvas.width,h=canvas.height;
        ctx.save();ctx.globalCompositeOperation="source-atop";
        ctx.beginPath();ctx.ellipse(w*.51,h*.5,w*.34,h*.23,0,0,Math.PI*2);ctx.clip();
        const ink=ctx.createLinearGradient(0,h*.20,0,h*.78);
        ink.addColorStop(0,"rgba(17,34,35,0)");ink.addColorStop(.25,"rgba(17,34,35,.36)");ink.addColorStop(.65,"rgba(17,34,35,.40)");ink.addColorStop(1,"rgba(17,34,35,0)");
        ctx.fillStyle=ink;ctx.strokeStyle=ink;
        const mark=fish.art.markings;
        if(mark==="bars") for(let x=w*.23;x<w*.82;x+=w*(.09+random()*.025)) {
          const width=w*(.015+random()*.02);
          ctx.beginPath();ctx.moveTo(x,h*.18);ctx.quadraticCurveTo(x+width,h*.43,x+width*.3,h*.78);ctx.quadraticCurveTo(x-width,h*.51,x-width*.4,h*.28);ctx.closePath();ctx.fill();
        }
        if(mark==="stripe") {
          ctx.lineWidth=h*.07;ctx.beginPath();ctx.moveTo(0,h*.48);ctx.bezierCurveTo(w*.3,h*.44,w*.6,h*.55,w,h*.47);ctx.stroke();
          ctx.strokeStyle="rgba(229,209,142,.36)";ctx.lineWidth=h*.018;ctx.beginPath();ctx.moveTo(0,h*.44);ctx.bezierCurveTo(w*.3,h*.40,w*.6,h*.51,w,h*.43);ctx.stroke();
        }
        if(mark==="spots" || mark==="lights") for(let i=0;i<(mark==="lights"?15:45);i++) {
          const x=w*(.2+random()*.58),y=mark==="lights"?h*.64:h*(.22+random()*.48);
          ctx.fillStyle=mark==="lights"?"rgba(186,246,222,.9)":"rgba(22,37,35,.5)";
          ctx.beginPath();ctx.ellipse(x,y,w*(.003+random()*.007),h*.014,0,0,Math.PI*2);ctx.fill();
        }
        if(mark==="eye") {
          const x=head===1?w*.28:w*.72,g=ctx.createRadialGradient(x,h*.5,0,x,h*.5,h*.095);
          g.addColorStop(0,"rgba(18,35,32,.9)");g.addColorStop(.6,"rgba(18,35,32,.8)");g.addColorStop(.73,"rgba(185,151,70,.8)");g.addColorStop(1,"rgba(185,151,70,0)");
          ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,h*.5,h*.095,h*.08,-.18,0,Math.PI*2);ctx.fill();
        }
        ctx.restore();
        if(mark==="redfins") {ctx.save();ctx.globalCompositeOperation="source-atop";ctx.fillStyle="rgba(185,61,42,.4)";ctx.fillRect(0,h*.68,w,h*.32);ctx.restore();}
        generated[fish.id]={uri:canvas.toDataURL("image/webp",.88),w,h};
      }
      for(const [id,{uri,w,h}] of Object.entries(generated)) {ART_BUNDLE.specimens[id]=uri;ART_BUNDLE.dims[id]={w,h};}
      return {bundle:ART_BUNDLE,count:Object.keys(generated).length};
    },extra);
    fs.writeFileSync(path.join(root,"js/art-bundle.js"),'"use strict";\nconst ART_BUNDLE = '+JSON.stringify(result.bundle)+';\n');
    console.log(`Baked ${result.count} species plates; ${Object.keys(result.bundle.specimens).length} total specimens.`);
  } finally {await browser.close();}
}
bake().catch(e=>{console.error(e);process.exitCode=1;});
