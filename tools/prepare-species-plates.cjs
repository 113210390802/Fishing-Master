"use strict";
// Remove connected paper backgrounds from archived public-domain specimen plates.
// Sources, artists and license metadata are retained beside the originals.
const fs=require("node:fs"),path=require("node:path");
const sharp=require(process.env.SHARP_MODULE||"sharp");
const dir=path.resolve(__dirname,"../assets/images/species-sources");
// Landmarks in the original uncropped image, measured from the visible jaws/tail.
const anchors={
  ray:[1,.895,.496,.32,.502],flatfish:[1,.927,.588,.21,.548],
  angler:[-1,.087,.49,.82,.61],hatchet:[-1,.032,.35,.85,.46],
  hammer:[1,.838,.815,.246,.643],guitarfish:[1,.94,.526,.30,.446],
  chimaera:[-1,.034,.586,.77,.55],tripod:[-1,.049,.401,.72,.446],
  butterfly:[-1,.194,.45,.705,.47],tang:[-1,.063,.527,.735,.55],
  trigger:[-1,.1,.5,.85,.5],knife:[1,.80,.439,.21,.35],
};
// Close open outlines in two pale historical engravings without losing white bellies.
const interiors={
  hatchet:[[.08,.32],[.20,.17],[.49,.15],[.59,.34],[.84,.44],[.95,.34],[.97,.60],[.83,.60],[.63,.65],[.46,.76],[.22,.84],[.09,.60]],
  knife:[[.21,.35],[.37,.35],[.54,.33],[.70,.38],[.79,.42],[.79,.47],[.72,.51],[.59,.56],[.43,.47]],
};
function inside(poly,x,y){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit;
}return hit;}
async function prepare(){
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,"sources.json"),"utf8")),plates={};
  for(const source of manifest){
    const {data,info}=await sharp(path.join(dir,source.file)).resize({width:720,withoutEnlargement:true}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const w=info.width,h=info.height,n=w*h;
    const paper=new Uint8Array(n),outside=new Uint8Array(n),queue=new Int32Array(n);
    for(let i=0;i<n;i++){
      const p=i*4,r=data[p],g=data[p+1],b=data[p+2];
      paper[i]=(["flatfish","tang","knife"].includes(source.id) ? r>180&&g>168&&b>135&&r-g<50&&g-b<65 : r>214&&g>209&&b>200) ? 1:0;
    }
    // Close tiny breaks in ink boundaries before flooding the paper.
    const pass=paper.slice();
    const polygon=interiors[source.id];
    if(polygon)for(let i=0;i<n;i++)if(inside(polygon,(i%w)/w,Math.floor(i/w)/h))pass[i]=0;
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)if(!paper[y*w+x]){
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)pass[(y+dy)*w+x+dx]=0;
    }
    let read=0,write=0;
    const visit=i=>{if(!outside[i]&&pass[i]){outside[i]=1;queue[write++]=i;}};
    for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x);}for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1);}
    while(read<write){const i=queue[read++],x=i%w;if(x)visit(i-1);if(x<w-1)visit(i+1);if(i>=w)visit(i-w);if(i<n-w)visit(i+w);}
    for(let i=0;i<n;i++)if(outside[i])data[i*4+3]=0;
    // Keep the fish, discard captions, scale rules and isolated paper dust.
    const seen=new Uint8Array(n);let largest=[];
    for(let start=0;start<n;start++){
      if(seen[start]||data[start*4+3]===0)continue;
      read=0;write=0;queue[write++]=start;seen[start]=1;
      while(read<write){const i=queue[read++],x=i%w,y=Math.floor(i/w);
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const nx=x+dx,ny=y+dy,j=ny*w+nx;if(nx<0||nx>=w||ny<0||ny>=h||seen[j]||!data[j*4+3])continue;
          seen[j]=1;queue[write++]=j;
        }
      }
      if(write>largest.length)largest=Array.from(queue.subarray(0,write));
    }
    const keep=new Uint8Array(n);let left=w,top=h,right=0,bottom=0;
    for(const i of largest){keep[i]=1;const x=i%w,y=Math.floor(i/w);left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
    for(let i=0;i<n;i++)if(!keep[i])data[i*4+3]=0;
    const width=right-left+1,height=bottom-top+1,filename="plate_"+source.id+".webp";
    await sharp(data,{raw:{width:w,height:h,channels:4}}).extract({left,top,width,height}).webp({quality:95}).toFile(path.join(dir,filename));
    const a=anchors[source.id];
    plates["plate_"+source.id]={file:filename,rig:[a[0],(a[1]*w-left)/width,(a[2]*h-top)/height,(a[3]*w-left)/width,(a[4]*h-top)/height]};
    console.log(source.id,`${width}×${height}`,plates["plate_"+source.id].rig.map(v=>+v.toFixed(3)));
  }
  fs.writeFileSync(path.join(dir,"plates.json"),JSON.stringify(plates,null,2)+"\n");
}
prepare().catch(e=>{console.error(e);process.exitCode=1;});
