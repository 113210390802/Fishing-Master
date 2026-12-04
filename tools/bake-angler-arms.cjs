// Convert the licensed continuous arm meshes into fishing grips and three-bone rigs.
// No weapon geometry or source animations are exported.
const fs=require('node:fs');
const path=require('node:path');
const T=require('../assets/vendor/three.min.js');
const root=path.resolve(__dirname,'..');
const dir=path.join(root,'assets/models/angler');
const source=JSON.parse(fs.readFileSync(path.join(dir,'source.gltf')));
const binary=fs.readFileSync(path.join(dir,'scene.bin'));
const units=.0075;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function accessor(i) {
  const a=source.accessors[i],view=source.bufferViews[a.bufferView];
  const C={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType];
  const size={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];
  if(!C||!size||(view.byteStride&&view.byteStride!==size*C.BYTES_PER_ELEMENT))throw Error('Unsupported source accessor '+i);
  const start=binary.byteOffset+(view.byteOffset||0)+(a.byteOffset||0);
  return new C(binary.buffer.slice(start,start+a.count*size*C.BYTES_PER_ELEMENT));
}
const encode=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
const basePosition=accessor(0),uv=accessor(3),indices=accessor(4),joint=accessor(18),weight=accessor(19),inverse=accessor(17);
function makeNodes() {
  const nodes=source.nodes.map(n=>{
    const o=new T.Object3D();o.name=n.name;
    if(n.translation)o.position.fromArray(n.translation);
    if(n.rotation)o.quaternion.fromArray(n.rotation);
    if(n.scale)o.scale.fromArray(n.scale);
    return o;
  });
  source.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));
  nodes[0].updateMatrixWorld(true);return nodes;
}
function bake(side) {
  const nodes=makeNodes(),get=prefix=>nodes.find(n=>n.name.startsWith(prefix));
  const point=n=>n.getWorldPosition(V()).multiplyScalar(units);
  const hand=get('Hand_'+side+'_'),wrist=point(hand);
  const digit=n=>get('Bone_'+side+'.'+String(n).padStart(3,'0')+'_');
  const y=point(digit(9)).sub(wrist).normalize();
  const x=point(digit(5)).sub(point(digit(17))).normalize();x.addScaledVector(y,-x.dot(y)).normalize();
  const z=V().crossVectors(x,y).normalize();
  const canonical=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  const toLocal=p=>p.clone().sub(wrist).applyQuaternion(canonical.clone().invert());
  const toWorld=p=>p.clone().applyQuaternion(canonical).add(wrist);
  const palm=side==='R'?1:-1;
  const diagonal=side==='R'?30*Math.PI/180:0;
  const gripAxis=V(Math.cos(diagonal),Math.sin(diagonal),0);
  const radialY=V(-Math.sin(diagonal),Math.cos(diagonal),0);
  const center=side==='R'?V(.006,.100,.030):V(.027,.138,-.028);
  const radius=side==='R'?.023:.018;
  const setDirection=(bone,child,target)=>{
    const origin=point(bone),current=point(child).sub(origin).normalize();
    const desired=toWorld(target).sub(origin).normalize();
    const delta=new T.Quaternion().setFromUnitVectors(current,desired);
    const parent=bone.parent.getWorldQuaternion(new T.Quaternion());
    bone.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
    nodes[0].updateMatrixWorld(true);
  };
  const originalLengths=[];
  for(const first of [5,9,13,17]) {
    const bones=[digit(first),digit(first+1),digit(first+2),get('Bone_'+side+'.'+String(first+2).padStart(3,'0')+'_end')];
    if(bones.some(b=>!b))throw Error('Missing finger chain '+side+' '+first);
    const initial=bones.map(b=>toLocal(point(b)));
    const lengths=initial.slice(1).map((p,i)=>p.distanceTo(initial[i]));
    // A power grip crosses the palm diagonally. The reel stem fits in the
    // middle/ring-finger gap. The cranking hand pinches with index and thumb;
    // its other fingers fold below the knob with a staggered, relaxed curl.
    if(side==='L'&&first!==5) {
      const flex={9:[18,35,45],13:[8,15,25],17:[0,6,12]}[first];
      for(let k=0;k<3;k++) {
        const direction=initial[k+1].clone().sub(initial[k]).applyAxisAngle(V(1,0,0),palm*flex[k]*Math.PI/180);
        setDirection(bones[k],bones[k+1],toLocal(point(bones[k])).add(direction));
      }
      originalLengths.push(...lengths.map((length,k)=>({length,error:Math.abs(point(bones[k+1]).distanceTo(point(bones[k]))-length)})));
      continue;
    }
    const start=initial[0],offset=start.clone().sub(center);
    const ringCenter=center.clone().addScaledVector(gripAxis,offset.dot(gripAxis));
    const radial=start.clone().sub(ringCenter),distance=radial.length();
    let angle=Math.atan2(radial.z*palm,radial.dot(radialY));
    angle+=Math.acos(T.MathUtils.clamp((distance*distance+radius*radius-lengths[0]*lengths[0])/(2*distance*radius),-.98,.98));
    for(let k=0;k<3;k++) {
      if(k)angle+=2*Math.asin(Math.min(.97,lengths[k]/(2*radius)));
      const target=ringCenter.clone().addScaledVector(radialY,Math.cos(angle)*radius).add(V(0,0,palm*Math.sin(angle)*radius));
      setDirection(bones[k],bones[k+1],target);
    }
    originalLengths.push(...lengths.map((length,k)=>({length,error:Math.abs(point(bones[k+1]).distanceTo(point(bones[k]))-length)})));
  }
  // The thumb opposes the finger pads on the radial side of the handle.
  const thumb=[digit(20),digit(21),digit(22),get('Bone_'+side+'.022_end')];
  const thumbRoot=toLocal(point(thumb[0]));
  const thumbPoints=thumb.map(b=>toLocal(point(b)));
  const thumbLengths=thumbPoints.slice(1).map((p,i)=>p.distanceTo(thumbPoints[i]));
  // Thumb pads lie on the grip surface rather than inside its centre.
  const thumbTarget=side==='R'?center.clone().addScaledVector(gripAxis,.045).addScaledVector(radialY,-.020).add(V(0,0,.012)):V(.031,.129,-.047);
  if(side==='R') {thumbPoints[1].set(.025,.066,.049);thumbPoints[2].set(.045,.087,.049);}
  else {thumbPoints[1].set(.022,.077,-.043);thumbPoints[2].set(.036,.108,-.052);}
  for(let i=0;i<28;i++) {
    thumbPoints[3].copy(thumbTarget);
    for(let k=2;k>=0;k--)thumbPoints[k].copy(thumbPoints[k+1].clone().add(thumbPoints[k].clone().sub(thumbPoints[k+1]).normalize().multiplyScalar(thumbLengths[k])));
    thumbPoints[0].copy(thumbRoot);
    for(let k=1;k<4;k++)thumbPoints[k].copy(thumbPoints[k-1].clone().add(thumbPoints[k].clone().sub(thumbPoints[k-1]).normalize().multiplyScalar(thumbLengths[k-1])));
  }
  for(let k=0;k<3;k++)setDirection(thumb[k],thumb[k+1],thumbPoints[k+1]);
  const palette=source.skins[0].joints.map((ni,i)=>nodes[ni].matrixWorld.clone().multiply(new T.Matrix4().fromArray(inverse,i*16)));
  const classify=name=>{
    if(!name.includes('_'+side+'_')&&!name.includes('.'+side+'_')&&!name.includes('_'+side+'.'))return -1;
    if(name.startsWith('Hand_')||name.startsWith('Bone_'+side+'.')||name.startsWith('IK_Hand_'))return 0;
    if(name.startsWith('Forearm_')||name.startsWith('BoneTwist_'))return 1;
    if(name.startsWith('UpArm_')||name.startsWith('Arm_'))return 2;
    return -1;
  };
  const type=source.skins[0].joints.map(ni=>classify(nodes[ni].name));
  const selected=new Set();
  for(let i=0;i<basePosition.length/3;i++) {
    let sum=0;for(let k=0;k<4;k++)if(type[joint[i*4+k]]>=0)sum+=weight[i*4+k];
    if(sum>.99)selected.add(i);
  }
  const chosen=[];for(let i=0;i<indices.length;i+=3)if([indices[i],indices[i+1],indices[i+2]].every(n=>selected.has(n)))chosen.push(indices[i],indices[i+1],indices[i+2]);
  const used=[...new Set(chosen)],remap=new Map(used.map((n,i)=>[n,i]));
  const pos=new Float32Array(used.length*3),tex=new Float32Array(used.length*2),skinIndex=new Uint16Array(used.length*4),skinWeight=new Float32Array(used.length*4);
  used.forEach((old,i)=>{
    const v=V().fromArray(basePosition,old*3),out=V(),weights=[0,0,0];
    for(let k=0;k<4;k++) {
      const j=joint[old*4+k],w=weight[old*4+k];
      if(w)out.addScaledVector(v.clone().applyMatrix4(palette[j]),w);
      if(type[j]>=0)weights[type[j]]+=w;
    }
    toLocal(out.multiplyScalar(units)).toArray(pos,i*3);
    tex[i*2]=uv[old*2];tex[i*2+1]=uv[old*2+1];
    const total=weights.reduce((a,b)=>a+b,0);
    weights.forEach((w,k)=>{skinIndex[i*4+k]=k;skinWeight[i*4+k]=w/total;});
  });
  const outputIndex=Uint16Array.from(chosen,n=>remap.get(n));
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setIndex(new T.BufferAttribute(outputIndex,1));geo.computeVertexNormals();geo.computeBoundingBox();
  return {position:encode(pos),normal:encode(geo.attributes.normal.array),uv:encode(tex),index:encode(outputIndex),skinIndex:encode(skinIndex),skinWeight:encode(skinWeight),
    grip:center.toArray(),gripAxis:gripAxis.toArray(),thumbPad:thumbTarget.toArray(),gripStyle:side==='R'?'diagonal-power':'index-thumb-pinch',elbow:toLocal(point(get('Forearm_'+side+'_'))).toArray(),shoulder:toLocal(point(get('UpArm_'+side+'_'))).toArray(),
    vertices:used.length,triangles:chosen.length/3,palmSign:palm,bounds:{min:geo.boundingBox.min.toArray(),max:geo.boundingBox.max.toArray()},
    maxFingerLengthError:Math.max(...originalLengths.map(p=>p.error)),thumbReachError:toLocal(point(thumb[3])).distanceTo(thumbTarget)};
}
async function main() {
  // Retained resized textures make re-baking independent of large originals.
  // If new full-resolution source textures are supplied, downsample them first.
  for(const [original,retained,size] of [['color-source.png','color.jpg',2048],['normal-source.png','normal.png',1024]]) {
    const input=path.join(dir,original),output=path.join(dir,retained);
    if(fs.existsSync(input)) {
      const sharp=require(process.env.SHARP_MODULE||'sharp');
      const texture=sharp(input).resize(size);
      await (retained.endsWith('.jpg')?texture.jpeg({quality:91}):texture.png()).toFile(output);
    } else if(!fs.existsSync(output)) {
      throw Error('Missing arm texture: '+retained+'. Restore it or supply '+original+'.');
    }
  }
  const arms={right:bake('R'),left:bake('L')};
  const bundle={arms,color:'data:image/jpeg;base64,'+fs.readFileSync(path.join(dir,'color.jpg')).toString('base64'),normal:'data:image/png;base64,'+fs.readFileSync(path.join(dir,'normal.png')).toString('base64')};
  fs.writeFileSync(path.join(root,'js/angler-assets.js'),'// Continuous fishing arms derived from Cransh. CC BY 4.0. See THIRD_PARTY_NOTICES.md.\nconst ANGLER_ASSETS='+JSON.stringify(bundle)+';\n');
  console.log(JSON.stringify(Object.fromEntries(Object.entries(arms).map(([name,a])=>[name,{vertices:a.vertices,triangles:a.triangles,elbow:a.elbow,shoulder:a.shoulder,bounds:a.bounds,maxFingerLengthError:a.maxFingerLengthError,thumbReachError:a.thumbReachError}]))));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
