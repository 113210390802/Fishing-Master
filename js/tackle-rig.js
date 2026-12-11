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
  let skinFxMat, skinAccentMat, skinOrnaments = null, activeRodSkinId = 'default', midOrnament = null;
  let gloveCuffMat, gloveAccentMat, gloveCuffR = null, gloveCuffL = null, activeGloveCuffId = 'default';
let baseHandImage = null, activeGloveSkinId = null;
const gloveTexCache = new Map();
const blankTexCache = new Map();
let activeBlankTexKey = '';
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
    const blankUvs=new Float32Array((rings+1)*(radial+1)*2);
    for(let i=0;i<=rings;i++)for(let j=0;j<=radial;j++){const k=(i*(radial+1)+j)*2;blankUvs[k]=j/radial;blankUvs[k+1]=i/rings;}
    blankGeo.setAttribute('uv',new T.BufferAttribute(blankUvs,2));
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
    buildSkinOrnaments();
  }
  function buildSkinOrnaments() {
    skinFxMat=new T.MeshStandardMaterial({color:0xffffff,emissive:0xffd480,emissiveIntensity:1.15,roughness:.18,metalness:.25,transparent:true,opacity:.92});
    skinAccentMat=new T.MeshStandardMaterial({color:0xf4d284,emissive:0x442200,emissiveIntensity:.25,roughness:.22,metalness:.85});
    skinOrnaments={};

    // 1) 樱吹雪：立体五瓣樱花护手 + 玉珠尾饰
    const sakura=new T.Group();rod.add(sakura);
    const petalGeo=new T.SphereGeometry(1,14,10);
    for(let i=0;i<5;i++){
      const a=i/5*Math.PI*2;
      const p=new T.Mesh(petalGeo,skinFxMat);
      p.scale.set(.011,.021,.0035);
      p.position.set(Math.cos(a)*.024,.128,Math.sin(a)*.024);
      p.rotation.set(Math.sin(a)*.55, -a, -Math.cos(a)*.55);
      sakura.add(p);
    }
    const sRing=ring(V(0,.122,0),.022,.0022,skinAccentMat,sakura);sRing.rotation.x=Math.PI/2;
    ball(V(0,-buttLength-.016,0),V(.016,.016,.016),skinFxMat,sakura);
    const sRing2=ring(V(0,-buttLength-.004,0),.018,.002,skinAccentMat,sakura);sRing2.rotation.x=Math.PI/2;
    sakura.userData={spinRings:[sRing]};
    skinOrnaments.sakura=sakura;

    // 2) 深海钴蓝：双翼钛金散热鳍 + 三道交错悬浮电蓝能量环 + 棱锥尾刺
    const cobalt=new T.Group();rod.add(cobalt);
    const finGeo=new T.BoxGeometry(.004,.095,.034);
    for(const sign of [-1,1]){
      const fin=new T.Mesh(finGeo,skinAccentMat);
      fin.position.set(sign*.024,.175,0);
      fin.rotation.z=sign*(-.28);
      cobalt.add(fin);
      const edge=new T.Mesh(new T.BoxGeometry(.002,.088,.005),skinFxMat);
      edge.position.set(sign*.033,.176,.016);
      edge.rotation.z=sign*(-.28);
      cobalt.add(edge);
    }
    const cRings=[];
    [.145,.185,.225].forEach((y,idx)=>{
      const g=new T.Group();g.position.set(0,y,0);cobalt.add(g);
      const r=ring(V(),.028+idx*.004,.0018,skinFxMat,g);
      r.rotation.x=Math.PI/2+(idx-1)*.32;r.rotation.y=idx*.6;
      cRings.push(g);
    });
    const cCone=mesh(new T.ConeGeometry(.016,.042,6),skinAccentMat,cobalt);
    cCone.position.set(0,-buttLength-.021,0);cCone.rotation.x=Math.PI;
    cobalt.userData={spinRings:cRings};
    skinOrnaments.cobalt=cobalt;

    // 3) 曜石烫金：六齿皇冠护手 + 螺旋金丝光带 + 八面体金钻尾饰
    const obs=new T.Group();rod.add(obs);
    const crownBase=ring(V(0,.122,0),.022,.003,skinAccentMat,obs);crownBase.rotation.x=Math.PI/2;
    const spikeGeo=new T.ConeGeometry(.0055,.026,4);
    for(let i=0;i<6;i++){
      const a=i/6*Math.PI*2;
      const sp=new T.Mesh(spikeGeo,skinAccentMat);
      sp.position.set(Math.cos(a)*.024,.138,Math.sin(a)*.024);
      sp.rotation.set(Math.sin(a)*.42,0,-Math.cos(a)*.42);
      obs.add(sp);
    }
    const helixPts=[];
    for(let i=0;i<=24;i++){
      const k=i/24, a=k*Math.PI*4, rad=.018*(1-k*.42);
      helixPts.push(V(Math.cos(a)*rad,.125+k*.22,Math.sin(a)*rad));
    }
    wire(helixPts,.0019,skinFxMat,obs);
    const gem=mesh(new T.OctahedronGeometry(.019,0),skinFxMat,obs);
    gem.position.set(0,-buttLength-.02,0);
    const obsRing=ring(V(0,-buttLength-.02,0),.026,.0018,skinAccentMat,obs);obsRing.rotation.x=Math.PI/2;
    obs.userData={spinRings:[obsRing],spinGems:[gem]};
    skinOrnaments.obsidian_gold=obs;

    // 4) 龙宫翡翠：双层交错太极玉环 + 双颗公转琉璃灵珠 + 碧玉尾珠
    const jade=new T.Group();rod.add(jade);
    const jRing1=new T.Group();jRing1.position.set(0,.16,0);jade.add(jRing1);
    const jr1=ring(V(),.034,.0028,skinFxMat,jRing1);jr1.rotation.x=Math.PI/2+.38;
    const jRing2=new T.Group();jRing2.position.set(0,.16,0);jade.add(jRing2);
    const jr2=ring(V(),.030,.0022,skinAccentMat,jRing2);jr2.rotation.x=Math.PI/2-.38;
    const orbGroup=new T.Group();orbGroup.position.set(0,.175,0);jade.add(orbGroup);
    ball(V(.042,0,0),V(.0075,.0075,.0075),skinFxMat,orbGroup);
    ball(V(-.042,.012,0),V(.006,.006,.006),skinFxMat,orbGroup);
    ball(V(0,-buttLength-.016,0),V(.017,.017,.017),skinFxMat,jade);
    const jTailRing=ring(V(0,-buttLength-.004,0),.019,.0022,skinAccentMat,jade);jTailRing.rotation.x=Math.PI/2;
    jade.userData={spinRings:[jRing1,jRing2],orbiters:[orbGroup]};
    skinOrnaments.jade_palace=jade;

    // 5) 绯红霸主：四刃霸主赤红龙翼 + 熔岩脉冲核心环 + 纺车轮霸主光环 + 尖刺龙尾
    const boss=new T.Group();rod.add(boss);
    const bladeGeo=new T.ConeGeometry(.009,.068,4);
    for(let i=0;i<4;i++){
      const a=i/4*Math.PI*2+Math.PI/4;
      const bl=new T.Mesh(bladeGeo,skinAccentMat);
      bl.position.set(Math.cos(a)*.029,.168,Math.sin(a)*.029);
      bl.rotation.set(Math.sin(a)*.62,0,-Math.cos(a)*.62);
      boss.add(bl);
      const core=new T.Mesh(new T.ConeGeometry(.0045,.052,4),skinFxMat);
      core.position.set(Math.cos(a)*.033,.172,Math.sin(a)*.033);
      core.rotation.set(Math.sin(a)*.62,0,-Math.cos(a)*.62);
      boss.add(core);
    }
    const bRing1=new T.Group();bRing1.position.set(0,.135,0);boss.add(bRing1);
    const br1=ring(V(),.032,.0026,skinFxMat,bRing1);br1.rotation.x=Math.PI/2;
    const bReelHalo=ring(V(.029,-.027,.103),.025,.002,skinFxMat,boss);bReelHalo.rotation.y=Math.PI/2;
    const bSpike=mesh(new T.ConeGeometry(.017,.052,5),skinFxMat,boss);
    bSpike.position.set(0,-buttLength-.026,0);bSpike.rotation.x=Math.PI;
    boss.userData={spinRings:[bRing1]};
    skinOrnaments.crimson_boss=boss;

    // 6) 宝石棱镜系列（★ 红/蓝/绿宝石共用多面体水晶阵 + 双折射环 + 切割宝石尾饰）
    const gemGrp=new T.Group();rod.add(gemGrp);
    const crystalGeo=new T.OctahedronGeometry(.012,0);
    for(let i=0;i<6;i++){
      const a=i/6*Math.PI*2;
      const cr=new T.Mesh(crystalGeo,skinFxMat);
      cr.scale.set(.75,1.85,.75);
      cr.position.set(Math.cos(a)*.026,.148,Math.sin(a)*.026);
      cr.rotation.set(Math.sin(a)*.52,a,-Math.cos(a)*.52);
      gemGrp.add(cr);
    }
    const gRing1=new T.Group();gRing1.position.set(0,.168,0);gemGrp.add(gRing1);
    const gr1=ring(V(),.036,.0025,skinFxMat,gRing1);gr1.rotation.x=Math.PI/2+.35;
    const gRing2=new T.Group();gRing2.position.set(0,.168,0);gemGrp.add(gRing2);
    const gr2=ring(V(),.032,.0020,skinAccentMat,gRing2);gr2.rotation.x=Math.PI/2-.35;
    const gTail=mesh(new T.OctahedronGeometry(.022,0),skinFxMat,gemGrp);
    gTail.scale.set(1,1.35,1);gTail.position.set(0,-buttLength-.024,0);
    gemGrp.userData={spinRings:[gRing1,gRing2],spinGems:[gTail]};
    skinOrnaments.gem=gemGrp;

    // 7) 渐变之色 / 表面淬火 / 多普勒（虹彩棱环 + 旋转星晶尾饰）
    const dopplerGrp=new T.Group();rod.add(dopplerGrp);
    for(let i=0;i<3;i++){
      const r=ring(V(0,.122+i*.022,0),.024-i*.002,.0026,i%2===0?skinFxMat:skinAccentMat,dopplerGrp);
      r.rotation.x=Math.PI/2;
    }
    const dOrb=new T.Group();dOrb.position.set(0,.185,0);dopplerGrp.add(dOrb);
    for(let i=0;i<3;i++){
      const a=i/3*Math.PI*2;
      const gm=mesh(new T.OctahedronGeometry(.0075,0),skinFxMat,dOrb);
      gm.position.set(Math.cos(a)*.038,0,Math.sin(a)*.038);
    }
    const dTail=mesh(new T.ConeGeometry(.016,.038,6),skinFxMat,dopplerGrp);
    dTail.position.set(0,-buttLength-.019,0);dTail.rotation.x=Math.PI;
    dopplerGrp.userData={orbiters:[dOrb]};
    skinOrnaments.finish=dopplerGrp;

    // 竿身中段随弯曲贴合的能量光环（所有高级皮肤共用，动态切色与显隐）
    midOrnament=new T.Group();world.add(midOrnament);
    const midR=ring(V(),.018,.002,skinFxMat,midOrnament);
    midOrnament.userData={ring:midR};
    midOrnament.visible=false;

    Object.values(skinOrnaments).forEach(g=>{g.visible=false;});

    // 手套 3D 护腕饰件（左右手各一套，随手腕骨骼实时贴合）
    gloveCuffMat=new T.MeshStandardMaterial({color:0xffffff,emissive:0x88ccff,emissiveIntensity:.95,roughness:.2,metalness:.35,transparent:true,opacity:.92});
    gloveAccentMat=new T.MeshStandardMaterial({color:0xe8c468,emissive:0x332200,emissiveIntensity:.2,roughness:.25,metalness:.85});
    function makeCuffSet() {
      const root=new T.Group();world.add(root);
      const sets={};
      // 极地霜白：六角冰晶护腕环 + 冰棱珠
      const frost=new T.Group();root.add(frost);
      const fr=ring(V(),.044,.0032,gloveCuffMat,frost);fr.rotation.x=Math.PI/2;
      for(let i=0;i<6;i++){const a=i/6*Math.PI*2;const d=mesh(new T.OctahedronGeometry(.0065,0),gloveCuffMat,frost);d.position.set(Math.cos(a)*.047,0,Math.sin(a)*.047);}
      sets.frost=frost;
      // 暗夜战术：双道战术金属箍 + 发光状态条
      const stealth=new T.Group();root.add(stealth);
      const sr1=ring(V(0,-.006,0),.043,.0035,gloveAccentMat,stealth);sr1.rotation.x=Math.PI/2;
      const sr2=ring(V(0,.008,0),.042,.0024,gloveCuffMat,stealth);sr2.rotation.x=Math.PI/2;
      sets.stealth=stealth;
      // 远洋海军：双道鎏金袖章环 + 宝石扣
      const navy=new T.Group();root.add(navy);
      const nr1=ring(V(0,-.006,0),.044,.003,gloveAccentMat,navy);nr1.rotation.x=Math.PI/2;
      const nr2=ring(V(0,.006,0),.044,.003,gloveAccentMat,navy);nr2.rotation.x=Math.PI/2;
      ball(V(0,0,.046),V(.007,.007,.005),gloveCuffMat,navy);
      sets.navy=navy;
      // 绯红战手套：四向战甲尖刺 + 熔岩光环
      const crimson=new T.Group();root.add(crimson);
      const cr=ring(V(),.044,.0035,gloveCuffMat,crimson);cr.rotation.x=Math.PI/2;
      const spGeo=new T.ConeGeometry(.0055,.020,4);
      for(let i=0;i<4;i++){const a=i/4*Math.PI*2;const sp=new T.Mesh(spGeo,gloveAccentMat);sp.position.set(Math.cos(a)*.048,.004,Math.sin(a)*.048);sp.rotation.set(Math.sin(a)*1.1,0,-Math.cos(a)*1.1);crimson.add(sp);}
      sets.crimson=crimson;
      // 香槟金大师：双层交错金环 + 环绕星钻
      const champ=new T.Group();root.add(champ);
      const ch1=ring(V(),.046,.0032,gloveAccentMat,champ);ch1.rotation.x=Math.PI/2+.16;
      const ch2=ring(V(),.049,.0022,gloveCuffMat,champ);ch2.rotation.x=Math.PI/2-.16;
      for(let i=0;i<4;i++){const a=i/4*Math.PI*2;const gm=mesh(new T.OctahedronGeometry(.006,0),gloveCuffMat,champ);gm.position.set(Math.cos(a)*.052,0,Math.sin(a)*.052);}
      sets.champagne=champ;
      // 运动手套通用 3D 魔术贴腕带（宽幅炭黑织带 + 撞色霓虹压条 + 竞技扣件）
      const sport=new T.Group();root.add(sport);
      const spBand=cylinder(V(0,-.012,0),V(0,.012,0),.045,.045,gloveAccentMat,sport,24);
      const spEdge1=ring(V(0,.012,0),.0455,.0024,gloveCuffMat,sport);spEdge1.rotation.x=Math.PI/2;
      const spEdge2=ring(V(0,-.012,0),.0455,.0024,gloveCuffMat,sport);spEdge2.rotation.x=Math.PI/2;
      const spTab=mesh(new T.BoxGeometry(.024,.016,.010),gloveCuffMat,sport);spTab.position.set(0,0,.045);
      sets.sport=sport;
      Object.values(sets).forEach(g=>{g.visible=false;});
      root.userData={sets};
      return root;
    }
    gloveCuffR=makeCuffSet();
    gloveCuffL=makeCuffSet();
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
    const key=[s.t,s.w,s.h,target.x,target.y,s.crankAngle,s.phase,!!s.catchFx,s.reducedMotion,s.snapFx?.kind,s.snapFx?.t,S.rodLv,S.lineLv,S.curSkin?.rod,S.curSkin?.glove,S.skinMeta?.rod?.[S.curSkin?.rod]?.wear,S.skinMeta?.glove?.[S.curSkin?.glove]?.wear].join('|');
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
    const skinId=(rodSkin && rodSkin.id!=='default')?rodSkin.id:'default';
    const rodMeta=S.skinMeta?.rod?.[skinId] || null;
    const rodWear=rodMeta && Number.isFinite(rodMeta.wear) ? Math.max(0,Math.min(1,rodMeta.wear)) : (skinId==='default'?0:0.12);
    const rodFx=skinId==='default'?0:(typeof wearFxScale==='function'?wearFxScale(rodWear):(rodWear>=0.38?0:1));
    const pulse=s.reducedMotion?1:(0.78+0.28*Math.sin(s.t*3.2)+tension*0.65);
    const wearShine=rodFx;
    if(skinId!=='default'){
      const wantTex=!!rodSkin.finish || rodWear>=0.07;
      const wearBucket=Math.round(rodWear*20);
      const bKey=wantTex?[skinId,wearBucket,rodMeta?.seed||0,rodMeta?.blueGem?1:0,rodMeta?.fadePct||92].join(':'):'';
      if(bKey!==activeBlankTexKey){
        activeBlankTexKey=bKey;
        if(!bKey){
          blankMaterial.map=null;
        }else{
          let bTex=blankTexCache.get(bKey);
          if(!bTex){
            const bc=document.createElement('canvas'); bc.width=128; bc.height=512;
            const bg=bc.getContext('2d');
            if(rodSkin.finish==='fade'){
              const pct=(rodMeta?.fadePct||92)/100;
              const grad=bg.createLinearGradient(0,512,0,0);
              grad.addColorStop(0,'#2a2832');
              grad.addColorStop(Math.max(0.05,1-pct),'#6c34d8');
              grad.addColorStop(Math.min(0.95,1-pct*0.62),'#ff3f98');
              grad.addColorStop(Math.min(0.98,1-pct*0.28),'#ff8a34');
              grad.addColorStop(1,'#ffe058');
              bg.fillStyle=grad; bg.fillRect(0,0,128,512);
            }else if(rodSkin.finish==='hardened'){
              bg.fillStyle=rodMeta?.blueGem?'#1f5ce0':'#c89c44'; bg.fillRect(0,0,128,512);
              let sd=(rodMeta?.seed||421)*1664525+1013904223;
              const rnd=()=>{sd=(Math.imul(sd,1664525)+1013904223)>>>0;return sd/4294967296;};
              const blueBias=rodMeta?.blueGem?0.78:0.42;
              for(let k=0;k<46;k++){
                const r=rnd();
                bg.fillStyle=r<blueBias?'rgba(38,118,245,0.68)':r<0.82?'rgba(232,184,78,0.62)':'rgba(148,72,212,0.52)';
                bg.beginPath(); bg.ellipse(rnd()*128,rnd()*512,18+rnd()*36,24+rnd()*58,rnd()*Math.PI,0,Math.PI*2); bg.fill();
              }
            }else if(rodSkin.finish==='doppler'){
              const grad=bg.createLinearGradient(0,512,0,0);
              grad.addColorStop(0,'#1e0a2a'); grad.addColorStop(0.35,'#7a1c78'); grad.addColorStop(0.72,'#e648b8'); grad.addColorStop(1,'#ff8ae2');
              bg.fillStyle=grad; bg.fillRect(0,0,128,512);
              for(let k=0;k<22;k++){
                bg.fillStyle=k%2===0?'rgba(255,140,230,0.22)':'rgba(40,8,58,0.32)';
                bg.beginPath(); bg.ellipse((k*37)%128,(k*73)%512,34,48,(k%5)*0.4,0,Math.PI*2); bg.fill();
              }
            }else if(rodSkin.finish==='gem'){
              const hex='#'+(rodSkin.blank>>>0).toString(16).padStart(6,'0');
              bg.fillStyle=hex; bg.fillRect(0,0,128,512);
              for(let k=0;k<28;k++){
                bg.fillStyle=k%2===0?'rgba(255,255,255,0.24)':'rgba(0,0,0,0.18)';
                bg.beginPath();
                const x0=(k*29)%128, y0=(k*53)%512;
                bg.moveTo(x0,y0); bg.lineTo(x0+26,y0+18); bg.lineTo(x0+8,y0+48); bg.closePath(); bg.fill();
              }
            }else{
              bg.fillStyle='#'+(rodSkin.blank>>>0).toString(16).padStart(6,'0');
              bg.fillRect(0,0,128,512);
            }
            // CS:GO 真实磨损做旧：褪色氧化 + 大块掉漆露底碳布/金属 + 节口磨白（wear >= 0.07 起渐进，战痕累累一眼可见）
            if(rodWear>=0.07){
              let ws=1337+wearBucket*97;
              const wr=()=>{ws=(Math.imul(ws,1664525)+1013904223)>>>0;return ws/4294967296;};
              // 1) 整体漆面氧化褪色与污渍蒙层（FT/WW/BS 明显变暗发旧）
              if(rodWear>=0.15){
                const grime=Math.min(0.62,(rodWear-0.12)*0.72);
                bg.fillStyle=`rgba(34,36,38,${grime.toFixed(2)})`;
                bg.fillRect(0,0,128,512);
              }
              // 2) 大块环向掉漆斑块：露出深灰碳布底材与暗银金属（宽幅才能在细竿身上清晰可见）
              if(rodWear>=0.18){
                const chipN=Math.floor((rodWear-0.12)*38);
                for(let k=0;k<chipN;k++){
                  const cy=wr()*512, ch=10+wr()*34*rodWear, cw=34+wr()*96*rodWear;
                  const cx=wr()*128;
                  bg.fillStyle=k%3===0?`rgba(118,124,128,${(0.45+rodWear*0.45).toFixed(2)})`:`rgba(26,29,32,${(0.55+rodWear*0.42).toFixed(2)})`;
                  bg.beginPath(); bg.ellipse(cx,cy,cw*0.5,ch*0.5,(wr()-0.5)*0.4,0,Math.PI*2); bg.fill();
                }
              }
              // 3) 破损不堪/战痕累累：节口大面积磨穿 + 锈蚀暗斑
              if(rodWear>=0.38){
                for(const jy of [96, 210, 325, 430]){
                  const bh=14+rodWear*24;
                  bg.fillStyle=`rgba(22,24,26,${(0.62+rodWear*0.32).toFixed(2)})`;
                  bg.fillRect(0,jy-bh*0.5,128,bh);
                  bg.fillStyle=`rgba(130,134,136,${(0.32+rodWear*0.30).toFixed(2)})`;
                  bg.fillRect(0,jy-bh*0.18,128,bh*0.36);
                }
                const rustN=Math.floor((rodWear-0.32)*28);
                for(let k=0;k<rustN;k++){
                  bg.fillStyle=`rgba(88,56,34,${(0.32+rodWear*0.35).toFixed(2)})`;
                  bg.beginPath(); bg.ellipse(wr()*128,wr()*512,18+wr()*36,12+wr()*26,wr()*Math.PI,0,Math.PI*2); bg.fill();
                }
              }
              // 4) 细碎刮痕
              const scratchN=Math.floor(rodWear*95);
              for(let k=0;k<scratchN;k++){
                const sx=wr()*128, sy=wr()*512, len=10+wr()*34*rodWear;
                bg.strokeStyle=k%3===0?`rgba(165,172,178,${(0.35+rodWear*0.5).toFixed(2)})`:`rgba(20,22,25,${(0.45+rodWear*0.5).toFixed(2)})`;
                bg.lineWidth=1.5+wr()*3.2*rodWear;
                bg.beginPath(); bg.moveTo(sx,sy); bg.lineTo(sx+(wr()-0.5)*len*1.2,sy+len); bg.stroke();
              }
            }
            bTex=new T.CanvasTexture(bc); bTex.colorSpace=T.SRGBColorSpace;
            blankTexCache.set(bKey,bTex);
          }
          blankMaterial.map=bTex;
        }
        blankMaterial.needsUpdate=true;
      }
      blankMaterial.color.setHex(wantTex?0xffffff:rodSkin.blank);
      blankMaterial.roughness=Math.min(0.96,(rodSkin.roughness ?? .24)+rodWear*0.72);
      blankMaterial.metalness=Math.max(0.06,(rodSkin.metalness ?? .58)-rodWear*0.52);
      blankMaterial.emissive.setHex(rodSkin.ring ?? rodSkin.blank);
      blankMaterial.emissiveIntensity=(rodSkin.finish==='gem'?.34:.14)*pulse*wearShine;
      const dullK=rodWear>=0.15?Math.min(0.72,(rodWear-0.12)*0.85):0;
      const dullColor=(hex,targetHex)=>{const c=new T.Color(hex);if(dullK>0)c.lerp(new T.Color(targetHex),dullK);return c;};
      gripMaterial.color.copy(dullColor(rodSkin.grip,0x2a2a2a));
      dark.color.copy(dullColor(rodSkin.dark,0x2b2e30));
      metal.color.copy(dullColor(rodSkin.metal,0x64686b));
      accent.color.copy(dullColor(rodSkin.ring,0x5a5e61));
      if(skinFxMat){
        skinFxMat.color.copy(dullColor(rodSkin.ring ?? rodSkin.metal,0x585c60));
        skinFxMat.emissive.setHex(rodSkin.ring ?? rodSkin.blank);
        skinFxMat.emissiveIntensity=(rodSkin.finish==='gem'?1.45:1.05)*pulse*wearShine;
        skinFxMat.opacity=wearShine>0?(.55+.38*wearShine):0;
      }
      if(skinAccentMat){
        skinAccentMat.color.copy(dullColor(rodSkin.metal ?? 0xf4d284,0x5a5e61));
        skinAccentMat.emissive.setHex(rodSkin.blank ?? 0x222222);
        skinAccentMat.emissiveIntensity=.22*pulse*wearShine;
      }
    }else{
      if(activeBlankTexKey){activeBlankTexKey='';blankMaterial.map=null;blankMaterial.needsUpdate=true;}
      blankMaterial.color.setHex(colors[S.rodLv]||colors[0]);
      blankMaterial.roughness=.38;blankMaterial.metalness=.35;
      blankMaterial.emissive.setHex(0x000000);blankMaterial.emissiveIntensity=0;
      gripMaterial.color.setHex(0x242823);
      dark.color.setHex(0x242b2d);
      metal.color.setHex(0xaeb5b4);
      accent.color.setHex(0x8b9276);
    }
    if(skinOrnaments){
      const ornKey=rodFx>0?(rodSkin?.finish==='gem'?'gem':(rodSkin?.finish?'finish':skinId)):'none';
      if(activeRodSkinId!==ornKey){
        activeRodSkinId=ornKey;
        for(const [k,g] of Object.entries(skinOrnaments))g.visible=(k===ornKey);
      }
      const activeG=skinOrnaments[ornKey];
      if(activeG){
        const hasFx=rodFx>0;
        (activeG.userData.spinRings||[]).forEach((g,idx)=>{
          g.visible=hasFx;
          if(hasFx && !s.reducedMotion)g.rotation.y=s.t*(idx%2===0?1.35:-1.1)*(1+tension*1.8)*(.65+.35*rodFx);
        });
        (activeG.userData.orbiters||[]).forEach(g=>{
          g.visible=hasFx;
          if(hasFx && !s.reducedMotion){g.rotation.y=s.t*2.1*(1+tension*1.8)*(.65+.35*rodFx);g.position.y=.175+Math.sin(s.t*2.4)*.008;}
        });
        if(hasFx && !s.reducedMotion){
          (activeG.userData.spinGems||[]).forEach(g=>{g.rotation.y=s.t*1.6*(1+tension*1.8);});
        }
      }
      if(midOrnament){
        const showMid=skinId!=='default' && rodFx>0 && maxLength>.56;
        midOrnament.visible=showMid;
        if(showMid){
          const ms=.52, mp=pointAt(ms), mt=tangentAt(ms);
          const mn=down.clone().addScaledVector(mt,-down.dot(mt)).normalize();
          const mx=V().crossVectors(mn,mt).normalize(), my=mn.clone().negate();
          midOrnament.position.copy(mp);
          midOrnament.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(mx,my,mt));
          if(!s.reducedMotion)midOrnament.userData.ring.rotation.z=s.t*2.2*(1+tension);
        }
      }
    }
    const gloveId=S.curSkin?.glove || 'default';
    const gloveWear=S.skinMeta?.glove?.[gloveId]?.wear;
    const gWearVal=Number.isFinite(gloveWear)?Math.max(0,Math.min(1,gloveWear)):(gloveId==='default'?0:0.12);
    const gloveFx=gloveId==='default'?0:(typeof wearFxScale==='function'?wearFxScale(gWearVal):(gWearVal>=0.38?0:1));
    if(gloveCuffR && gloveCuffL){
      const cuffThemes={
        frost:{fx:0x9be4ff,ac:0xd8eeff,set:'frost'},
        stealth:{fx:0x36f0c0,ac:0x2b323c,set:'stealth'},
        navy:{fx:0x66b8ff,ac:0xe8c468,set:'navy'},
        crimson:{fx:0xff5a3c,ac:0xf0b85c,set:'crimson'},
        champagne:{fx:0xffe48a,ac:0xf4ce6a,set:'champagne'},
        sport_hedge:{fx:0x32e878,ac:0x1b2b22,set:'sport'},
        sport_omega:{fx:0xffd028,ac:0x1e2126,set:'sport'},
        sport_slingshot:{fx:0xff3b30,ac:0x241d1c,set:'sport'},
        sport_pandora:{fx:0xb87cff,ac:0x1d172a,set:'sport'},
        sport_vice:{fx:0xff4da6,ac:0x1a2832,set:'sport'},
      };
      const theme=cuffThemes[gloveId];
      if(theme){
        gloveCuffMat.color.setHex(theme.fx);
        gloveCuffMat.emissive.setHex(theme.fx);
        gloveCuffMat.emissiveIntensity=.95*pulse*gloveFx;
        gloveAccentMat.color.setHex(theme.ac);
      }
      if(activeGloveCuffId!==gloveId){
        activeGloveCuffId=gloveId;
        const targetSet=theme?.set || '';
        for(const cuff of [gloveCuffR,gloveCuffL]){
          for(const [k,g] of Object.entries(cuff.userData.sets))g.visible=(k===targetSet);
        }
      }
      const showGlove=!!theme && (theme.set==='sport' || gloveFx>0);
      gloveCuffR.visible=showGlove;
      gloveCuffL.visible=showGlove && leftArm.mesh.visible;
      if(showGlove){
        const rDir=rp.elbow.clone().sub(rp.wrist).normalize();
        const rPos=rp.wrist.clone().addScaledVector(rDir,.022);
        gloveCuffR.position.copy(rPos);
        gloveCuffR.quaternion.setFromUnitVectors(AY,rDir);
        if(!s.reducedMotion && gloveFx>0 && theme.set!=='sport')gloveCuffR.rotateY(s.t*1.2);
        if(gloveCuffL.visible){
          const lDir=lp.elbow.clone().sub(lp.wrist).normalize();
          const lPos=lp.wrist.clone().addScaledVector(lDir,.022);
          gloveCuffL.position.copy(lPos);
          gloveCuffL.quaternion.setFromUnitVectors(AY,lDir);
          if(!s.reducedMotion && gloveFx>0 && theme.set!=='sport')gloveCuffL.rotateY(-s.t*1.2);
        }
      }
    }
    const gloveCacheKey=gloveId+':'+Math.round(gWearVal*15);
    if(baseHandImage && gloveCacheKey!==activeGloveSkinId && typeof skinById==='function'){
      activeGloveSkinId=gloveCacheKey;
      let tex=gloveTexCache.get(gloveCacheKey);
      if(!tex){
        const gSkin=skinById('glove',gloveId);
        const c=document.createElement('canvas');
        c.width=baseHandImage.naturalWidth||baseHandImage.width;
        c.height=baseHandImage.naturalHeight||baseHandImage.height;
        const g=c.getContext('2d');
        g.drawImage(baseHandImage,0,0,c.width,c.height);
        if(gSkin?.tint){
          const W=c.width, H=c.height;
          const palettes={
            frost:          { hand:[224,238,248], finger:[122,196,238], sleeve:[38,68,104],  lift:.26, sat:.78, line:'#dff6ff', hi:'#6be0ff', pat:'frost' },
            stealth:        { hand:[42,48,56],    finger:[64,74,86],    sleeve:[28,33,40],   lift:-.12,sat:.75, line:'#36f0c0', hi:'#80ffe0', pat:'hex' },
            navy:           { hand:[36,78,136],   finger:[226,232,238], sleeve:[22,46,84],   lift:.08, sat:.82, line:'#f2c96b', hi:'#fff0b8', pat:'navy' },
            crimson:        { hand:[182,42,36],   finger:[34,26,28],    sleeve:[72,22,22],   lift:.06, sat:.84, line:'#f5be58', hi:'#ff6a42', pat:'scale' },
            champagne:      { hand:[228,192,108], finger:[96,52,42],    sleeve:[76,40,36],   lift:.18, sat:.80, line:'#fff3c4', hi:'#f8d068', pat:'quilt' },
            // CS:GO 运动手套风格系列（高对比透气网眼 + 碳黑防滑指节装甲 + 斜切竞技条纹）
            sport_hedge:    { hand:[38,202,102],  finger:[238,244,242], sleeve:[24,42,34],   lift:.20, sat:.88, line:'#ffffff', hi:'#2ee87a', pad:'#1b2620', stripe:'#1a7a42', pat:'sport' },
            sport_omega:    { hand:[246,196,32],  finger:[34,38,44],    sleeve:[28,30,34],   lift:.18, sat:.88, line:'#ffd43b', hi:'#fff2a6', pad:'#1c2026', stripe:'#262a30', pat:'sport' },
            sport_slingshot:{ hand:[224,48,40],   finger:[238,230,214], sleeve:[36,28,28],   lift:.16, sat:.88, line:'#f4ead6', hi:'#ff5244', pad:'#221e20', stripe:'#9e1a16', pat:'sport' },
            sport_pandora:  { hand:[108,52,216],  finger:[30,28,38],    sleeve:[28,22,44],   lift:.14, sat:.88, line:'#c48aff', hi:'#7c4dff', pad:'#181622', stripe:'#3d1f7a', pat:'sport' },
            sport_vice:     { hand:[255,78,166],  finger:[46,232,245],  sleeve:[28,36,46],   lift:.24, sat:.90, line:'#32f0ff', hi:'#ff6bc0', pad:'#1d222a', stripe:'#ff2a8a', pat:'sport' },
          };
          const pal=palettes[gloveId];
          const px=g.getImageData(0,0,W,H), d=px.data;
          const sat=pal ? pal.sat : (gSkin.sat ?? .55), lift=(pal ? pal.lift : (gSkin.lift ?? 0))*255;
          for(let y=0;y<H;y++){
            const ny=y/H;
            for(let x=0;x<W;x++){
              const nx=x/W, i=(y*W+x)*4;
              const isFinger=(nx<.48 && ny<.38) || (nx>.71 && ny>.39 && ny<.58);
              const isSleeve=(nx<.67 && ny>.35);
              let tr,tg,tb;
              if(pal){
                const col=isFinger?pal.finger:(isSleeve?pal.sleeve:pal.hand);
                tr=col[0]; tg=col[1]; tb=col[2];
              }else{
                const hex=parseInt(gSkin.tint.slice(1),16);
                tr=(hex>>16)&255; tg=(hex>>8)&255; tb=hex&255;
              }
              const lum=d[i]*.299+d[i+1]*.587+d[i+2]*.114;
              const k=Math.max(0,Math.min(1.18,(lum+lift)/205));
              d[i]=Math.max(0,Math.min(255,d[i]*(1-sat)+tr*k*sat));
              d[i+1]=Math.max(0,Math.min(255,d[i+1]*(1-sat)+tg*k*sat));
              d[i+2]=Math.max(0,Math.min(255,d[i+2]*(1-sat)+tb*k*sat));
            }
          }
          g.putImageData(px,0,0);
          if(pal){
            g.save();
            // 1. 手背与手掌区域专属花纹（右上 + 右下 UV 岛）
            const handRegions=[[W*.47,H*.02,W*.49,H*.41],[W*.61,H*.56,W*.36,H*.42]];
            for(const [rx,ry,rw,rh] of handRegions){
              g.save();
              g.beginPath(); g.rect(rx,ry,rw,rh); g.clip();
              if(pal.pat==='hex'){
                // 碳纤维六角蜂窝网格 + 荧光青战术斜杠
                g.strokeStyle='rgba(54,240,192,0.42)'; g.lineWidth=Math.max(1.5,W*.0024);
                const step=W*.032;
                for(let py=ry;py<ry+rh+step;py+=step*.86){
                  const off=(Math.floor(py/(step*.86))%2)*step*.5;
                  for(let px0=rx;px0<rx+rw+step;px0+=step){
                    g.beginPath();
                    for(let k=0;k<6;k++){const a=k/6*Math.PI*2;const vx=px0+off+Math.cos(a)*step*.46,vy=py+Math.sin(a)*step*.46;k?g.lineTo(vx,vy):g.moveTo(vx,vy);}
                    g.closePath(); g.stroke();
                  }
                }
                g.strokeStyle=pal.line; g.lineWidth=Math.max(3,W*.007);
                for(let k=0;k<3;k++){g.beginPath();g.moveTo(rx+rw*.15+k*W*.04,ry+rh*.1);g.lineTo(rx+rw*.55+k*W*.04,ry+rh*.85);g.stroke();}
              }else if(pal.pat==='frost'){
                // 极地冰晶菱格与雪花星纹
                g.strokeStyle='rgba(120,224,255,0.52)'; g.lineWidth=Math.max(2,W*.003);
                const step=W*.055;
                for(let py=ry;py<ry+rh+step;py+=step){
                  for(let px0=rx;px0<rx+rw+step;px0+=step){
                    g.beginPath();
                    g.moveTo(px0,py-step*.4);g.lineTo(px0+step*.4,py);g.lineTo(px0,py+step*.4);g.lineTo(px0-step*.4,py);
                    g.closePath(); g.stroke();
                    g.fillStyle='rgba(255,255,255,0.65)';
                    g.beginPath(); g.arc(px0,py,W*.0045,0,Math.PI*2); g.fill();
                  }
                }
              }else if(pal.pat==='navy'){
                // 远洋海军鎏金斜纹与波浪滚边
                g.strokeStyle=pal.line; g.lineWidth=Math.max(3.5,W*.0075);
                for(let k=0;k<4;k++){
                  const yy=ry+rh*(.22+k*.18);
                  g.beginPath(); g.moveTo(rx,yy); g.lineTo(rx+rw,yy-rh*.12); g.stroke();
                }
                g.strokeStyle=pal.hi; g.lineWidth=Math.max(1.5,W*.003);
                for(let k=0;k<4;k++){
                  const yy=ry+rh*(.25+k*.18);
                  g.beginPath(); g.moveTo(rx,yy); g.lineTo(rx+rw,yy-rh*.12); g.stroke();
                }
              }else if(pal.pat==='scale'){
                // 绯红霸主熔岩金龙鳞人字纹
                const step=W*.052;
                for(let py=ry;py<ry+rh+step;py+=step*.65){
                  const off=(Math.floor(py/(step*.65))%2)*step*.5;
                  for(let px0=rx;px0<rx+rw+step;px0+=step){
                    g.strokeStyle='rgba(245,190,88,0.62)'; g.lineWidth=Math.max(2.2,W*.0036);
                    g.beginPath(); g.arc(px0+off,py,step*.46,0.15*Math.PI,0.85*Math.PI); g.stroke();
                    g.strokeStyle='rgba(255,106,66,0.45)'; g.lineWidth=Math.max(1.4,W*.002);
                    g.beginPath(); g.arc(px0+off,py-step*.08,step*.32,0.2*Math.PI,0.8*Math.PI); g.stroke();
                  }
                }
              }else if(pal.pat==='quilt'){
                // 香槟金大师菱格压花 + 亮金星点
                const step=W*.054;
                g.strokeStyle='rgba(255,244,198,0.58)'; g.lineWidth=Math.max(2,W*.0032);
                for(let d0=-rh;d0<rw+rh;d0+=step){
                  g.beginPath(); g.moveTo(rx+d0,ry); g.lineTo(rx+d0+rh,ry+rh); g.stroke();
                  g.beginPath(); g.moveTo(rx+d0,ry+rh); g.lineTo(rx+d0+rh,ry); g.stroke();
                }
                g.fillStyle='#fff6d2';
                for(let py=ry+step*.5;py<ry+rh;py+=step){
                  for(let px0=rx+step*.5;px0<rx+rw;px0+=step){
                    g.beginPath(); g.arc(px0,py,W*.0048,0,Math.PI*2); g.fill();
                  }
                }
              }else if(pal.pat==='sport'){
                // CS:GO 运动手套风格：高密三角/六角透气网眼 + 粗斜切色块 + 立体碳黑防滑指节护垫
                const step=W*.024;
                g.strokeStyle='rgba(0,0,0,0.34)'; g.lineWidth=Math.max(1.2,W*.0022);
                for(let py=ry;py<ry+rh+step;py+=step*.86){
                  const off=(Math.floor(py/(step*.86))%2)*step*.5;
                  for(let px0=rx;px0<rx+rw+step;px0+=step){
                    g.beginPath();
                    g.moveTo(px0+off,py-step*.4); g.lineTo(px0+off+step*.45,py+step*.35); g.lineTo(px0+off-step*.45,py+step*.35);
                    g.closePath(); g.stroke();
                  }
                }
                // 经典斜切大色带（运动拼接）
                g.fillStyle=pal.stripe; g.globalAlpha=.42;
                g.beginPath();
                g.moveTo(rx+rw*.08,ry+rh*.92); g.lineTo(rx+rw*.52,ry+rh*.06);
                g.lineTo(rx+rw*.76,ry+rh*.06); g.lineTo(rx+rw*.32,ry+rh*.92);
                g.closePath(); g.fill();
                g.globalAlpha=1;
                // 霓虹双斜线滚边
                g.strokeStyle=pal.line; g.lineWidth=Math.max(4,W*.009);
                g.beginPath(); g.moveTo(rx+rw*.08,ry+rh*.92); g.lineTo(rx+rw*.52,ry+rh*.06); g.stroke();
                g.strokeStyle=pal.hi; g.lineWidth=Math.max(2.5,W*.005);
                g.beginPath(); g.moveTo(rx+rw*.32,ry+rh*.92); g.lineTo(rx+rw*.76,ry+rh*.06); g.stroke();
                // 橡胶/碳黑指节防滑护垫块（4 格）
                for(let k=0;k<4;k++){
                  const bx=rx+rw*(.14+k*.19), by=ry+rh*.22, bw=rw*.14, bh=rh*.18;
                  g.fillStyle=pal.pad;
                  g.fillRect(bx,by,bw,bh);
                  g.strokeStyle=pal.line; g.lineWidth=Math.max(2,W*.0038);
                  g.strokeRect(bx,by,bw,bh);
                  // 护垫内部防滑横纹
                  g.fillStyle='rgba(255,255,255,0.28)';
                  g.fillRect(bx+bw*.18,by+bh*.30,bw*.64,bh*.14);
                  g.fillRect(bx+bw*.18,by+bh*.60,bw*.64,bh*.14);
                }
              }
              g.restore();
            }
            // 2. 四指与拇指关节高亮滚边条（运动款加粗指节防滑橡胶块）
            if(pal.pat==='sport'){
              g.fillStyle=pal.pad;
              g.fillRect(W*.02,H*.11,W*.45,H*.045);
              g.fillRect(W*.02,H*.24,W*.45,H*.040);
              g.fillRect(W*.73,H*.45,W*.23,H*.038);
              g.strokeStyle=pal.line; g.lineWidth=Math.max(2.5,W*.005);
              g.strokeRect(W*.02,H*.11,W*.45,H*.045);
              g.strokeRect(W*.02,H*.24,W*.45,H*.040);
              g.strokeRect(W*.73,H*.45,W*.23,H*.038);
            }else{
              g.strokeStyle=pal.line; g.lineWidth=Math.max(3,W*.0065);
              g.beginPath(); g.moveTo(W*.02,H*.14); g.lineTo(W*.47,H*.14); g.stroke();
              g.beginPath(); g.moveTo(W*.02,H*.26); g.lineTo(W*.47,H*.26); g.stroke();
              g.beginPath(); g.moveTo(W*.73,H*.47); g.lineTo(W*.96,H*.47); g.stroke();
            }

            // 3. 袖口双道装饰条纹 + 臂章纹饰
            g.fillStyle=pal.line;
            g.fillRect(W*.03,H*.39,W*.62,H*.024);
            g.fillRect(W*.03,H*.435,W*.62,H*.014);
            g.fillStyle=pal.hi;
            g.fillRect(W*.155,H*.58,W*.072,H*.11);
            g.strokeStyle=pal.line; g.lineWidth=Math.max(3,W*.006);
            g.strokeRect(W*.145,H*.568,W*.092,H*.134);
            // 4. CS:GO 手套磨损做旧（渐进褪色 + 指节/手背磨白破皮擦伤，战痕累累一眼可见）
            if(gWearVal>=0.10){
              if(gWearVal>=0.18){
                g.fillStyle=`rgba(38,35,32,${Math.min(0.46,(gWearVal-0.14)*0.55).toFixed(2)})`;
                g.fillRect(0,0,W,H);
              }
              let gs=7919+Math.round(gWearVal*100)*31;
              const gr=()=>{gs=(Math.imul(gs,1664525)+1013904223)>>>0;return gs/4294967296;};
              const marks=Math.floor(gWearVal*210);
              for(let k=0;k<marks;k++){
                const mx=gr()*W, my=gr()*H;
                g.fillStyle=k%3===0?`rgba(176,168,158,${(0.24+gWearVal*0.44).toFixed(2)})`:`rgba(40,36,33,${(0.28+gWearVal*0.46).toFixed(2)})`;
                g.beginPath(); g.ellipse(mx,my,W*(0.008+gr()*0.032*gWearVal),W*(0.005+gr()*0.016*gWearVal),gr()*Math.PI,0,Math.PI*2); g.fill();
              }
            }
            g.restore();
          }
        }
        tex=new T.CanvasTexture(c);
        tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;
        gloveTexCache.set(gloveCacheKey,tex);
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
  api.wrists = () => ({ right: rightWrist, left: leftArm?.mesh?.visible ? leftWrist : null });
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
