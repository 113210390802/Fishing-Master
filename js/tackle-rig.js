"use strict";
/* One perspective rig for the rod, spinning reel and continuous, native left/right
 * arm meshes. All dimensions are metres. See THIRD_PARTY_NOTICES.md. */
const TackleRig = (() => {
  const T = THREE, V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
  const AX = V(1,0,0), AY = V(0,1,0), AZ = V(0,0,1);
  const api = {ready:false, error:null, gearRatio:5.2, diagnostics:null};
  let renderer, camera, world, rod, rightArm, leftArm;
  let blank, rotor, spool, crank, guideLine, guides, rightWrist, leftWrist;
  let dark, metal, accent, blankMaterial, gripMaterial, handMaterial;
let baseHandImage = null, activeGloveSkinId = null;
const gloveTexCache = new Map();
  let width=0,height=0, stamp='', grip=V(), axis=V(), down=V(), side=V(), end=V(), bend=V();
  let view;
  let rightGripOffset=null, lastGripTime=0;
  let disposed = false;
  let tipResult={x:0,y:0,bx:0,by:0,arch:0};
  const rodLength=1.72, buttLength=.29;
  const referenceAspect=362/420, referenceFov=52;
  const dimensions={gripDiameter:.031,reelSpoolDiameter:.050,crankRadius:.047,forearmLength:.28,blankBaseDiameter:.009};

  // Keep the approved portrait viewpoint inside a frame anchored at the right.
  // Wider screens reveal more water without changing the lens or elbow approach.
  api.framing = (w,h) => {
    const frameHeight=Math.min(h,w/referenceAspect),frameWidth=frameHeight*referenceAspect;
    const left=w*(w<760?.79:.795)-frameWidth*.79,top=h-frameHeight;
    return {left,top,width:frameWidth,height:frameHeight,
      centerX:left+frameWidth*.5,centerY:top+frameHeight*.5,
      grip:{x:left+frameWidth*.79,y:top+frameHeight*.68},
      tip:{x:left+frameWidth*.32,y:top+frameHeight*.24},
      leftElbow:{x:left+frameWidth*.42,y:top+frameHeight*1.12}};
  };

  function decode(value, ArrayType) {
    const binary=atob(value), bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    return new ArrayType(bytes.buffer);
  }
  function mesh(geometry, material, parent=world) {
    const m=new T.Mesh(geometry,material);parent.add(m);return m;
  }
  function cylinder(a,b,r1,r2,material,parent=rod,segments=20) {
    const delta=b.clone().sub(a);
    const m=mesh(new T.CylinderGeometry(r2,r1,delta.length(),segments),material,parent);
    m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(AY,delta.normalize());
    return m;
  }
  function ball(position,scale,material,parent=rod) {
    const m=mesh(new T.SphereGeometry(1,24,16),material,parent);m.position.copy(position);m.scale.copy(scale);return m;
  }
  function ring(position,radius,tube,material,parent=rod) {
    const m=mesh(new T.TorusGeometry(radius,tube,8,32),material,parent);m.position.copy(position);return m;
  }
  function wire(points,radius,material,parent) {
    return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),40,radius,6,false),material,parent);
  }
  function makeArm(data) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(decode(data.position,Float32Array),3));
    geometry.setAttribute('normal',new T.BufferAttribute(decode(data.normal,Float32Array),3));
    geometry.setAttribute('uv',new T.BufferAttribute(decode(data.uv,Float32Array),2));
    geometry.setAttribute('skinIndex',new T.BufferAttribute(decode(data.skinIndex,Uint16Array),4));
    geometry.setAttribute('skinWeight',new T.BufferAttribute(decode(data.skinWeight,Float32Array),4));
    geometry.setIndex(new T.BufferAttribute(decode(data.index,Uint16Array),1));
    const bones=[0,1,2].map(()=>{const b=new T.Bone();b.matrixAutoUpdate=false;world.add(b);return b;});
    const skeleton=new T.Skeleton(bones,bones.map(()=>new T.Matrix4()));
    const m=new T.SkinnedMesh(geometry,handMaterial);m.bind(skeleton,new T.Matrix4());m.frustumCulled=false;world.add(m);
    const elbow=V().fromArray(data.elbow),shoulder=V().fromArray(data.shoulder);
    return {mesh:m,bones,data,elbow,shoulder,forearmLength:elbow.length(),upperLength:shoulder.distanceTo(elbow)};
  }
  function poseArm(arm,contact,handQ,elbowDirection,shoulderDirection) {
    const wrist=contact.clone().sub(V().fromArray(arm.data.grip).applyQuaternion(handQ));
    const elbow=wrist.clone().addScaledVector(elbowDirection.clone().normalize(),arm.forearmLength);
    const shoulder=elbow.clone().addScaledVector(shoulderDirection.clone().normalize(),arm.upperLength);
    const normal=AZ.clone().applyQuaternion(handQ);
    const foreQ=basis(elbowDirection,normal).multiply(basis(arm.elbow,AZ).invert());
    const upperQ=basis(shoulder.clone().sub(elbow),normal).multiply(basis(arm.shoulder.clone().sub(arm.elbow),AZ).invert());
    const handMatrix=new T.Matrix4().compose(wrist,handQ,V(1,1,1));
    const foreMatrix=new T.Matrix4().compose(wrist,foreQ,V(1,1,1));
    const upperMatrix=new T.Matrix4().compose(elbow,upperQ,V(1,1,1)).multiply(new T.Matrix4().makeTranslation(-arm.elbow.x,-arm.elbow.y,-arm.elbow.z));
    [handMatrix,foreMatrix,upperMatrix].forEach((m,i)=>{arm.bones[i].matrix.copy(m);arm.bones[i].matrixWorldNeedsUpdate=true;});
    const back=AY.clone().negate().applyQuaternion(handQ);
    return {wrist,elbow,shoulder,forearmLength:arm.forearmLength,wristAngle:Math.acos(T.MathUtils.clamp(back.dot(elbowDirection.clone().normalize()),-1,1))*180/Math.PI,palm:AZ.clone().multiplyScalar(arm.data.palmSign).applyQuaternion(handQ)};
  }
  function thumbClearance(arm,radius) {
    const axis=V().fromArray(arm.data.gripAxis),offset=V().fromArray(arm.data.thumbPad).sub(V().fromArray(arm.data.grip));
    return offset.addScaledVector(axis,-offset.dot(axis)).length()-radius;
  }
  function build() {
    const output=document.createElement('canvas');
    renderer=new T.WebGLRenderer({canvas:output,alpha:true,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
    renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
    world=new T.Scene();camera=new T.PerspectiveCamera(52,1,.04,8);
    world.add(new T.HemisphereLight(0xf2f4e9,0x3a4c43,2.0));
    const sun=new T.DirectionalLight(0xfff1d7,2.8);sun.position.set(-2,4,3);world.add(sun);
    const fill=new T.DirectionalLight(0xb9d5de,.65);fill.position.set(3,1,-2);world.add(fill);
    dark=new T.MeshStandardMaterial({color:0x242b2d,roughness:.51,metalness:.55});
    metal=new T.MeshStandardMaterial({color:0xaeb5b4,roughness:.30,metalness:.8});
    accent=new T.MeshStandardMaterial({color:0x8b9276,roughness:.36,metalness:.65});
    blankMaterial=new T.MeshStandardMaterial({color:0x253c37,roughness:.38,metalness:.35});
    gripMaterial=new T.MeshStandardMaterial({color:0x242823,roughness:.94,metalness:0});
    const loader=new T.TextureLoader();
    handMaterial=new T.MeshStandardMaterial({roughness:.86,metalness:0});
    const loading=Promise.all([loader.loadAsync(ANGLER_ASSETS.color),loader.loadAsync(ANGLER_ASSETS.normal)]).then(([color,normal])=>{
      if(disposed){color.dispose();normal.dispose();return;}
      color.colorSpace=T.SRGBColorSpace;color.flipY=false;normal.flipY=false;
      baseHandImage=color.image;
      gloveTexCache.set("default",color);
      activeGloveSkinId="default";
      handMaterial.map=color;handMaterial.normalMap=normal;handMaterial.normalScale.set(.55,.55);handMaterial.needsUpdate=true;
      api.ready=true;
    });
    loading.catch(error=>{api.error=String(error);console.error('Hand texture load failed',error);});
    rightArm=makeArm(ANGLER_ASSETS.arms.right);leftArm=makeArm(ANGLER_ASSETS.arms.left);
    dimensions.forearmLength=rightArm.forearmLength;
    rod=new T.Group();world.add(rod);
    // Split EVA handle, locking reel seat and slender carbon blank.
    cylinder(V(0,-buttLength,0),V(0,-.09,0),.017,.0155,gripMaterial);
    cylinder(V(0,-.09,0),V(0,.055,0),.0145,.014,dark);
    cylinder(V(0,.055,0),V(0,.115,0),.015,.013,gripMaterial);
    for(const y of [-buttLength,-.092,.052,.116])cylinder(V(0,y-.003,0),V(0,y+.003,0),.0158,.0158,metal);
    for(let y=-.07;y<-.03;y+=.004)cylinder(V(0,y,0),V(0,y+.0012,0),.0148,.0148,metal,rod,24);
    const blankGeo=new T.BufferGeometry(),radial=10,rings=80,indices=[];
    blankGeo.setAttribute('position',new T.BufferAttribute(new Float32Array((rings+1)*(radial+1)*3),3));
    for(let i=0;i<rings;i++)for(let j=0;j<radial;j++){const n=i*(radial+1)+j,b=n+radial+1;indices.push(n,n+1,b,n+1,b+1,b);}
    blankGeo.setIndex(indices);blank=mesh(blankGeo,blankMaterial);blank.frustumCulled=false;
    blank.userData={rings,radial};
    guides=[.34,.61,.88,1.15,1.40,1.61,1.72].map((s,i)=>{
      const group=new T.Group();world.add(group);const radius=[.021,.016,.012,.009,.0065,.0045,.003][i];
      const torus=ring(V(),radius,.0008,metal,group);
      const ceramic=ring(V(),radius-.0013,.00065,dark,group);
      // The ring normal follows the local blank tangent; two feet meet the blank.
      cylinder(V(-radius*.65,radius,0),V(-.003,radius+.009,-.012),.00075,.00075,metal,group,8);
      cylinder(V(radius*.65,radius,0),V(.003,radius+.009,.012),.00075,.00075,metal,group,8);
      return {s,radius,group,torus,ceramic,center:V()};
    });
    // A spinning reel hangs below the rod: the spool axis is parallel to the blank.
    cylinder(V(0,-.014,.008),V(0,-.023,.080),.005,.007,dark);
    cylinder(V(0,-.052,.004),V(0,.023,.004),.004,.004,metal);
    ball(V(0,-.025,.103),V(.025,.036,.027),dark);
    const cover=ball(V(.023,-.027,.103),V(.004,.024,.022),metal);
    ball(V(.027,-.027,.103),V(.003,.019,.017),dark);
    for(const y of [-.044,-.012])ball(V(.030,y,.103),V(.0015,.0015,.0015),metal);
    cylinder(V(0,-.018,.103),V(0,.045,.103),.015,.018,dark);
    rotor=new T.Group();rotor.position.set(0,.040,.103);rod.add(rotor);
    cylinder(V(0,-.008,0),V(0,.012,0),.020,.023,dark,rotor);
    for(const sign of [-1,1])cylinder(V(sign*.021,0,0),V(sign*.031,.028,0),.0025,.002,metal,rotor,12);
    wire([V(-.031,.028,0),V(-.038,.060,.002),V(0,.078,.006),V(.038,.060,.002),V(.031,.028,0)],.0010,metal,rotor);
    ball(V(.031,.028,0),V(.0038,.004,.004),accent,rotor);
    spool=new T.Group();spool.position.set(0,.077,.103);rod.add(spool);
    cylinder(V(0,-.016,0),V(0,.014,0),.021,.021,accent,spool,36);
    for(const y of [-.017,.014])cylinder(V(0,y-.001,0),V(0,y+.001,0),.025,.025,metal,spool,36);
    for(let y=-.014;y<.012;y+=.0017)cylinder(V(0,y,0),V(0,y+.0006,0),.0212,.0212,dark,spool,32);
    cylinder(V(0,.016,0),V(0,.026,0),.009,.0075,dark,spool,24);
    // The crank turns about a transverse axle. The knob's own axis does not tumble.
    crank=new T.Group();crank.position.set(.031,-.027,.103);rod.add(crank);
    cylinder(V(),V(.024,.016,0),.0045,.0038,metal,crank,12);
    cylinder(V(.024,.016,0),V(.026,.047,0),.0038,.0033,metal,crank,12);
    cylinder(V(.026,.047,0),V(.046,.047,0),.003,.003,metal,crank,12);
    const knob=ball(V(.048,.047,0),V(.020,.012,.012),gripMaterial,crank);
    knob.name='reel-knob';
    const lineGeo=new T.BufferGeometry();lineGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(8*3),3));
    guideLine=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xe1e8dc,transparent:true,opacity:.76}));world.add(guideLine);guideLine.frustumCulled=false;
  }
  function screenPoint(x,y,depth) {
    const scale=2*Math.tan(referenceFov*Math.PI/360)*depth/view.height;
    return V((x*width-view.centerX)*scale,(view.centerY-y*height)*scale,-depth);
  }
  function project(p) {
    const a=p.clone().project(camera);return {x:(a.x+1)*width*.5,y:(1-a.y)*height*.5};
  }
  function basis(y,z) {
    const yy=y.clone().normalize(),zz=z.clone().addScaledVector(yy,-z.dot(yy)).normalize();
    const xx=V().crossVectors(yy,zz).normalize();
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xx,yy,zz));
  }
  function pointAt(s) {
    if(s<0)return grip.clone().addScaledVector(axis,s);
    const t=Math.max(0,(s-.20)/(rodLength-.20));
    return grip.clone().addScaledVector(axis,s).addScaledVector(bend,t*t);
  }
  function tangentAt(s) {return pointAt(s+.001).sub(pointAt(s-.001)).normalize();}
  function updateBlank(maxLength) {
    const positions=blank.geometry.attributes.position,{radial,rings}=blank.userData;
    for(let i=0;i<=rings;i++) {
      const s=.112+(maxLength-.112)*i/rings,p=pointAt(s),tangent=tangentAt(s);
      const normal=down.clone().addScaledVector(tangent,-down.dot(tangent)).normalize(),binormal=V().crossVectors(tangent,normal);
      const r=.0045*Math.pow(Math.max(.01,1-s/rodLength),.9)+.00055;
      for(let j=0;j<=radial;j++) {
        const a=j/radial*Math.PI*2,p0=p.clone().addScaledVector(normal,Math.cos(a)*r).addScaledVector(binormal,Math.sin(a)*r);
        positions.setXYZ(i*(radial+1)+j,p0.x,p0.y,p0.z);
      }
    }
    positions.needsUpdate=true;blank.geometry.computeVertexNormals();
  }
  api.prepare = (s,target) => {
    if(!api.ready)return null;
    const state=s.rodState(),tension=state.tension||0;
    const key=[s.t,s.w,s.h,target.x,target.y,s.crankAngle,s.phase,!!s.catchFx,s.reducedMotion,s.snapFx?.kind,s.snapFx?.t,S.rodLv,S.lineLv,S.curSkin?.rod,S.curSkin?.glove].join('|');
    if(key===stamp)return tipResult;stamp=key;
    if(width!==s.w||height!==s.h) {
      width=s.w;height=s.h;view=api.framing(width,height);
      camera.fov=2*Math.atan(Math.tan(referenceFov*Math.PI/360)*height/view.height)*180/Math.PI;
      camera.setViewOffset(width,height,width*.5-view.centerX,height*.5-view.centerY,width,height);
      renderer.setPixelRatio(Math.min(1.5,s.dpr||1));renderer.setSize(width,height,false);
    }
    const breathe=s.reducedMotion?0:Math.sin(s.t*1.5)*.0012;
    grip.copy(screenPoint(view.grip.x/width,(view.grip.y+breathe*view.height)/height,.88));
    const ray=screenPoint(target.x/width,target.y/height,1);
    const dot=ray.dot(grip),a=ray.lengthSq(),c=grip.lengthSq()-rodLength*rodLength;
    const depth=(dot+Math.sqrt(Math.max(0,dot*dot-a*c)))/a;
    end.copy(ray).multiplyScalar(depth);axis.copy(end).sub(grip).normalize();
    const loaded=(s.phase==='reel'||s.phase==='bite') ? .13+tension*.22 : s.phase==='retrieve' ? .055 : 0;
    axis.y+=loaded;axis.normalize();
    bend.copy(end).sub(grip.clone().addScaledVector(axis,rodLength));
    down.copy(V(0,-1,0)).addScaledVector(axis,axis.y).normalize();
    side.crossVectors(axis,down).normalize();
    rod.position.copy(grip);rod.quaternion.copy(basis(axis,down));
    const maxLength=s.snapFx?.kind==='rod'?rodLength*.48:rodLength;updateBlank(maxLength);
    for(const guide of guides) {
      const tangent=tangentAt(guide.s),normal=down.clone().addScaledVector(tangent,-down.dot(tangent)).normalize();
      guide.center.copy(pointAt(guide.s)).addScaledVector(normal,guide.radius+.004);
      guide.group.position.copy(guide.center);
      const x=V().crossVectors(normal,tangent).normalize(),y=normal.clone().negate();
      guide.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,tangent));
      guide.group.visible=guide.s<=maxLength+.001;
    }
    const ca=s.crankAngle||0;crank.rotation.x=ca;rotor.rotation.y=ca*api.gearRatio;
    spool.position.y=.077+Math.sin(ca*.55)*.003; // the spool oscillates axially; it does not spin while winding.
    rod.updateMatrixWorld(true);
    // A relaxed power grip runs diagonally from index to the heel of the palm.
    // Roll the forearm down, then align the baked grip axis with the rod.
    const rightY=V().crossVectors(AZ,axis).normalize(),rightZ=V().crossVectors(axis,rightY).normalize();
    const rightQ=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(axis,rightY,rightZ));
    rightQ.multiply(new T.Quaternion().setFromAxisAngle(AX,Math.PI/3));
    rightQ.multiply(new T.Quaternion().setFromUnitVectors(V().fromArray(rightArm.data.gripAxis),AX));
    const rightBack=V(-.16,-.98,.10).normalize().applyQuaternion(rightQ);
    const singleHanded=!(s.phase==='reel'||s.phase==='retrieve'||s.catchFx);
    const gripTarget=singleHanded?-.065:0;
    // Rest the single supporting hand farther down the handle. Ease back to
    // the reel seat when winding without changing the grip or forearm rotation.
    if(rightGripOffset===null||s.t<lastGripTime||s.reducedMotion)rightGripOffset=gripTarget;
    else rightGripOffset+=(gripTarget-rightGripOffset)*(1-Math.exp(-(s.t-lastGripTime)*16));
    if(Math.abs(rightGripOffset-gripTarget)<.0001)rightGripOffset=gripTarget;
    lastGripTime=s.t;
    const rightGrip=grip.clone().addScaledVector(axis,rightGripOffset);
    const rp=poseArm(rightArm,rightGrip,rightQ,rightBack,V(1,-.35,1));
    const knob=V(.048,.047,0).applyMatrix4(crank.matrixWorld);
    const leftElbowHint=screenPoint(view.leftElbow.x/width,view.leftElbow.y/height,.70);
    const leftX=side.clone().negate(),leftY=knob.clone().sub(leftElbowHint);
    leftY.addScaledVector(leftX,-leftY.dot(leftX)).normalize();
    const leftZ=V().crossVectors(leftX,leftY).normalize();
    const leftQ=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(leftX,leftY,leftZ));
    const leftBack=AY.clone().negate().applyQuaternion(leftQ);
    // Keep the forearm approaching from below while the hand settles onto
    // the knob with a small wrist bend, rather than lifting the whole elbow.
    leftQ.multiply(new T.Quaternion().setFromAxisAngle(AX,Math.PI/9));
    const lp=poseArm(leftArm,knob,leftQ,leftBack,V(-.15,-1,.25));
    leftArm.mesh.visible=!singleHanded;
    rightWrist=project(rp.wrist);leftWrist=project(lp.wrist);
    world.updateMatrixWorld(true);
    const linePositions=guideLine.geometry.attributes.position;
    const roller=V(.031,.028,0).applyMatrix4(rotor.matrixWorld);
    linePositions.setXYZ(0,roller.x,roller.y,roller.z);
    guides.forEach((guide,i)=>linePositions.setXYZ(i+1,guide.center.x,guide.center.y,guide.center.z));
    linePositions.needsUpdate=true;guideLine.visible=!s.snapFx;
    const line=LINES[S.lineLv||0]||LINES[0],rgb=line.screenColor.match(/[\d.]+/g);
    guideLine.material.color.setRGB(+rgb[0]/255,+rgb[1]/255,+rgb[2]/255,T.SRGBColorSpace);
    const colors=[0x253c37,0x30393c,0x334a55,0x282e38,0x263c48];
    const rodSkin=typeof skinById==='function'?skinById('rod',S.curSkin?.rod):null;
    if(rodSkin && rodSkin.id!=='default'){
      blankMaterial.color.setHex(rodSkin.blank);
      blankMaterial.roughness=rodSkin.roughness ?? .28;
      blankMaterial.metalness=rodSkin.metalness ?? .55;
      gripMaterial.color.setHex(rodSkin.grip);
      dark.color.setHex(rodSkin.dark);
      metal.color.setHex(rodSkin.metal);
      accent.color.setHex(rodSkin.ring);
    }else{
      blankMaterial.color.setHex(colors[S.rodLv]||colors[0]);
      blankMaterial.roughness=.38;blankMaterial.metalness=.35;
      gripMaterial.color.setHex(0x242823);
      dark.color.setHex(0x242b2d);
      metal.color.setHex(0xaeb5b4);
      accent.color.setHex(0x8b9276);
    }
    const gloveId=S.curSkin?.glove || 'default';
    if(baseHandImage && gloveId!==activeGloveSkinId && typeof skinById==='function'){
      activeGloveSkinId=gloveId;
      let tex=gloveTexCache.get(gloveId);
      if(!tex){
        const gSkin=skinById('glove',gloveId);
        const c=document.createElement('canvas');
        c.width=baseHandImage.naturalWidth||baseHandImage.width;
        c.height=baseHandImage.naturalHeight||baseHandImage.height;
        const g=c.getContext('2d');
        g.drawImage(baseHandImage,0,0,c.width,c.height);
        if(gSkin?.tint){
          const px=g.getImageData(0,0,c.width,c.height),d=px.data;
          const hex=parseInt(gSkin.tint.slice(1),16);
          const tr=(hex>>16)&255, tg=(hex>>8)&255, tb=hex&255;
          const sat=gSkin.sat ?? .55, lift=(gSkin.lift ?? 0)*255;
          for(let i=0;i<d.length;i+=4){
            const lum=d[i]*.299+d[i+1]*.587+d[i+2]*.114;
            const k=Math.max(0,Math.min(1,(lum+lift)/255));
            d[i]=Math.max(0,Math.min(255,d[i]*(1-sat)+(tr*k*1.25)*sat));
            d[i+1]=Math.max(0,Math.min(255,d[i+1]*(1-sat)+(tg*k*1.25)*sat));
            d[i+2]=Math.max(0,Math.min(255,d[i+2]*(1-sat)+(tb*k*1.25)*sat));
          }
          g.putImageData(px,0,0);
        }
        tex=new T.CanvasTexture(c);
        tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;
        gloveTexCache.set(gloveId,tex);
      }
      handMaterial.map=tex;handMaterial.needsUpdate=true;
    }
    const butt=project(pointAt(-buttLength)),tip=project(guides[guides.length-1].center);
    tipResult={x:tip.x,y:tip.y,bx:butt.x,by:butt.y,arch:target.arch};
    api.diagnostics={ready:true,dimensions,framing:view,grip:project(grip),tip:tipResult,rightWrist,leftWrist,rightElbow:project(rp.elbow),rightShoulder:project(rp.shoulder),leftShoulder:project(lp.shoulder),knob:project(knob),hub:project(V().applyMatrix4(crank.matrixWorld)),crankAngle:ca,rotorAngle:rotor.rotation.y,spoolRotation:spool.rotation.y,spoolAxialOffset:spool.position.y-.077,rightForearmLength:rp.forearmLength,leftForearmLength:lp.forearmLength,rightWristAngle:rp.wristAngle,leftWristAngle:lp.wristAngle,rightPalmFacingCamera:rp.palm.z,rodAcrossPalm:AX.clone().applyQuaternion(rightQ).dot(axis),rodAlongFingers:Math.abs(AY.clone().applyQuaternion(rightQ).dot(axis)),rightGripAxisAlignment:V().fromArray(rightArm.data.gripAxis).applyQuaternion(rightQ).dot(axis),rightThumbClearance:thumbClearance(rightArm,dimensions.gripDiameter/2),leftThumbClearance:thumbClearance(leftArm,.012),rightGripStyle:rightArm.data.gripStyle,leftGripStyle:leftArm.data.gripStyle,continuousArmMeshes:true,nativeHandedness:true,triangles:renderer.info.render.triangles};
    Object.assign(api.diagnostics,{singleHanded,rightGrip:project(rightGrip),rightGripOffset});
    return tipResult;
  };
  api.projectAt = k => project(pointAt(-buttLength+(rodLength+buttLength)*k));
  api.dispose = () => {
    disposed=true;api.ready=false;
    const resources=new Set();
    world?.traverse(object=>{
      if(object.geometry)resources.add(object.geometry);
      if(object.skeleton)resources.add(object.skeleton);
      for(const material of [].concat(object.material||[])) {
        resources.add(material);
        for(const value of Object.values(material))if(value?.isTexture)resources.add(value);
      }
    });
    for(const resource of resources)resource.dispose();
    renderer?.dispose();
  };
  api.draw = (ctx,s) => {
    if(!api.ready)return false;
    renderer.render(world,camera);ctx.drawImage(renderer.domElement,0,0,width,height);
    return true;
  };
  try {build();} catch(error) {api.error=String(error);console.error('Tackle renderer unavailable',error);}
  return api;
})();
