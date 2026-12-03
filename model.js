/* Original geometric cabinet and device illustrations, not installation drawings. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PanelModel=api;})(globalThis,()=>{
 'use strict';
 const P=Math.PI,U=.315,W=4.56,STEP=1.46;
 const glyph={
  A:'01110/10001/10001/11111/10001/10001/10001',B:'11110/10001/10001/11110/10001/10001/11110',C:'01111/10000/10000/10000/10000/10000/01111',D:'11110/10001/10001/10001/10001/10001/11110',E:'11111/10000/10000/11110/10000/10000/11111',F:'11111/10000/10000/11110/10000/10000/10000',G:'01111/10000/10000/10111/10001/10001/01111',H:'10001/10001/10001/11111/10001/10001/10001',I:'111/010/010/010/010/010/111',J:'00111/00010/00010/00010/10010/10010/01100',K:'10001/10010/10100/11000/10100/10010/10001',L:'10000/10000/10000/10000/10000/10000/11111',M:'10001/11011/10101/10101/10001/10001/10001',N:'10001/11001/10101/10011/10001/10001/10001',O:'01110/10001/10001/10001/10001/10001/01110',P:'11110/10001/10001/11110/10000/10000/10000',Q:'01110/10001/10001/10001/10101/10010/01101',R:'11110/10001/10001/11110/10100/10010/10001',S:'01111/10000/10000/01110/00001/00001/11110',T:'11111/00100/00100/00100/00100/00100/00100',U:'10001/10001/10001/10001/10001/10001/01110',V:'10001/10001/10001/10001/10001/01010/00100',W:'10001/10001/10001/10101/10101/11011/10001',X:'10001/10001/01010/00100/01010/10001/10001',Y:'10001/10001/01010/00100/00100/00100/00100',Z:'11111/00001/00010/00100/01000/10000/11111',
  '0':'01110/10001/10011/10101/11001/10001/01110','1':'00100/01100/00100/00100/00100/00100/01110','2':'01110/10001/00001/00010/00100/01000/11111','3':'11110/00001/00001/01110/00001/00001/11110','4':'00010/00110/01010/10010/11111/00010/00010','5':'11111/10000/10000/11110/00001/00001/11110','6':'01110/10000/10000/11110/10001/10001/01110','7':'11111/00001/00010/00100/01000/01000/01000','8':'01110/10001/10001/01110/10001/10001/01110','9':'01110/10001/10001/01111/00001/00001/01110','-':'00000/00000/00000/11111/00000/00000/00000',' ':'000/000/000/000/000/000/000'
 };
 function texture(T,text,fg=[30,34,38],bg=[223,225,218],sx=3,sy=3){
  const chars=String(text).toUpperCase().split('').map(c=>(glyph[c]||glyph[' ']).split('/'));
  const width=Math.max(12,chars.reduce((n,g)=>n+g[0].length*sx+sx,0)+sx*3),height=7*sy+sy*3;
  const arr=new Uint8Array(width*height*4);
  const put=(x,y,c)=>{if(x<0||y<0||x>=width||y>=height)return;const i=((height-1-y)*width+x)*4;arr.set([c[0],c[1],c[2],255],i);};
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)put(x,y,bg);
  let left=sx*2;
  for(const g of chars){g.forEach((line,y)=>{[...line].forEach((v,x)=>{if(v==='1')for(let a=0;a<sx;a++)for(let b=0;b<sy;b++)put(left+x*sx+a,sy+y*sy+b,fg);});});left+=(g[0].length+1)*sx;}
  const map=new T.DataTexture(arr,width,height,T.RGBAFormat);
  map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;map.needsUpdate=true;return map;
 }
 function make(T){
  const mats=[];
  function mat(color,metalness=0,roughness=.48){const m=new T.MeshStandardMaterial({color,metalness,roughness});mats.push(m);return m;}
  const M={
   powder:mat(0xb5b9b7,.45,.38),face:mat(0xd6d8d2,.32,.4),edge:mat(0xe4e6dc,.48,.28),
   interior:mat(0x797f7e,.38,.62),panel:mat(0x9ba19e,.66,.36),steel:mat(0xc4cecd,.85,.28),
   shine:mat(0xe9ede9,.88,.19),steelDark:mat(0x697375,.78,.43),duct:mat(0x3d4649,.18,.7),
   black:mat(0x22282c,.07,.5),void:mat(0x151a1d,.03,.85),seam:mat(0x6b7375,.14,.65),
   ivory:mat(0xe4e3d9,.04,.44),plastic:mat(0xeff0e8,.03,.35),neutral:mat(0xbec3bf,.05,.44),graphite:mat(0x3a4349,.08,.38),
   yellow:mat(0xe6b91b,.1,.31),gold:mat(0xf4ce45,.07,.28),copper:mat(0xbf8e59,.83,.36),orange:mat(0xdc6924,.03,.44),green:mat(0x4b875c,.08,.42),
   lcd:mat(0x657e73,.12,.27),glass:mat(0x344743,.16,.22)
  };
  const root=new T.Group(),geomCache=new Map();
  function mesh(geo,material,x,y,z,parent){
   const o=new T.Mesh(geo,material);o.position.set(x||0,y||0,z||0);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
  }
  function cached(k,fn){if(!geomCache.has(k))geomCache.set(k,fn());return geomCache.get(k);}
  const box=(p,w,h,d,m,x=0,y=0,z=0)=>mesh(cached('b'+[w,h,d].join('|'),()=>new T.BoxGeometry(w,h,d)),m,x,y,z,p);
  function rounded(p,w,h,d,m,x=0,y=0,z=0,r=.035){
   r=Math.min(r,w*.16,h*.16,d*.32);
   if(r<.004)return box(p,w,h,d,m,x,y,z);
   const geo=cached('r'+[w,h,d,r].join('|'),()=>{
    const ww=w/2-r,hh=h/2-r,shape=new T.Shape();
    shape.moveTo(-ww,-hh);shape.lineTo(ww,-hh);shape.lineTo(ww,hh);shape.lineTo(-ww,hh);shape.closePath();
    const g=new T.ExtrudeGeometry(shape,{depth:Math.max(.002,d-2*r),bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:2,curveSegments:1,steps:1});
    g.translate(0,0,-(d-2*r)/2);g.computeVertexNormals();return g;
   });
   return mesh(geo,m,x,y,z,p);
  }
  function cyl(p,r,h,m,x=0,y=0,z=0,axis='z',segments=12){
   const ob=mesh(cached('c'+[r,h,segments].join('|'),()=>new T.CylinderGeometry(r,r,h,segments)),m,x,y,z,p);
   if(axis==='z')ob.rotation.x=P/2;else if(axis==='x')ob.rotation.z=P/2;
   return ob;
  }
  function label(p,text,w,h,x,y,z,fg,bg){
   const map=texture(T,text,fg,bg),material=new T.MeshStandardMaterial({color:0xffffff,map,roughness:.66,metalness:0});
   mats.push(material);const ob=mesh(new T.PlaneGeometry(w,h),material,x,y,z,p);ob.castShadow=false;return ob;
  }
  function screw(p,x,y,z,r=.041){
   cyl(p,r*1.25,.009,M.void,x,y,z-.003);cyl(p,r,.015,M.steel,x,y,z+.004);
   box(p,r*1.4,r*.18,.004,M.void,x,y,z+.014).rotation.z=.52;
   box(p,r*.18,r*1.4,.004,M.void,x,y,z+.014).rotation.z=.52;
  }
  function terminal(p,x,y,z,r=.063){
   rounded(p,r*2.45,r*2.3,.036,M.seam,x,y,z,.012);
   cyl(p,r,.014,M.void,x,y,z+.024);cyl(p,r*.69,.012,M.steelDark,x,y,z+.031);
   box(p,r*.90,r*.115,.004,M.void,x,y,z+.04).rotation.z=.2;
  }
  function device(d){
   const p=new T.Group(),w=d.slots*U-.014,h=1.08,pol=d.poles||d.slots;
   const z=-.025;
   rounded(p,w,h,.55,M.black,0,0,z-.09,.032);
   rounded(p,w-.009,h-.045,.52,d.kind==='contactor'?M.graphite:d.kind==='terminal'?M.neutral:M.ivory,0,0,z+.055,.034);
   // Clip and rear channel; visible in side view.
   box(p,w*.87,.12,.13,M.steelDark,0,-.08,z-.38);
   box(p,w*.77,.06,.10,M.yellow,0,-.38,z-.31);
   const poleW=w/pol;
   if(['breaker','rcd','switch'].includes(d.kind)){
    for(let i=0;i<pol;i++){
     const x=(i+.5)*poleW-w/2;
     rounded(p,poleW-.012,.21,.16,M.plastic,x,.39,.333,.019);
     rounded(p,poleW-.012,.20,.16,M.plastic,x,-.39,.333,.019);
     terminal(p,x,.39,.423,Math.min(.066,poleW*.234));terminal(p,x,-.39,.423,Math.min(.066,poleW*.234));
     if(i>0)box(p,.008,.98,.009,M.seam,x-poleW/2,0,.329);
    }
    rounded(p,w-.022,.55,.20,M.plastic,0,.025,.315,.034);
    rounded(p,w*.79,.24,.026,M.seam,0,-.012,.426,.012);
    const color=d.kind==='switch'||d.tone==='yellow'?M.yellow:M.black;
    for(let i=0;i<pol;i++){
     const x=(i+.5)*poleW-w/2;
     rounded(p,Math.min(poleW*.65,.17),.16,.11,color,x,-.014,.482,.018);
     if(d.kind==='breaker')box(p,Math.min(.12,poleW*.51),.018,.006,M.edge,x,.01,.541);
    }
    if(pol>1)rounded(p,w*.75,.067,.093,color,0,-.045,.487,.018);
    const labelW=Math.min(w*.83,.46);
    label(p,d.mark,labelW,.072,(d.kind==='rcd'?-w*.05:0),.235,.425,[35,41,43],[236,237,230]);
    if(d.kind==='rcd'){
     rounded(p,.085,.075,.044,M.yellow,w*.30,.126,.455,.014);
     box(p,w*.59,.018,.005,M.seam,0,-.19,.423);
    }
    for(let a=0;a<3;a++)box(p,w*.58,.009,.004,M.seam,0,-.18-a*.025,.426);
   }else if(d.kind==='contactor'){
    rounded(p,w*.94,.68,.26,M.graphite,0,0,.32,.035);
    rounded(p,w*.8,.43,.05,M.neutral,0,-.015,.475,.022);
    for(let i=0;i<pol;i++){const x=(i+.5)*poleW-w/2;terminal(p,x,.40,.385,Math.min(.066,poleW*.22));terminal(p,x,-.40,.385,Math.min(.066,poleW*.22));box(p,poleW*.79,.045,.045,M.black,x,.29,.47);}
    rounded(p,w*.72,.13,.015,M.black,0,.112,.505,.008);label(p,d.mark,Math.min(w*.5,.38),.085,0,-.021,.51,[37,43,45],[198,204,197]);
    rounded(p,w*.32,.085,.085,M.yellow,0,-.153,.53,.014);
    for(let a=0;a<3;a++)box(p,w*.56,.011,.006,M.seam,0,-.265-a*.018,.485);
   }else if(d.kind==='spd'){
    for(let i=0;i<pol;i++){const x=(i+.5)*poleW-w/2;terminal(p,x,.392,.382,.063);terminal(p,x,-.392,.382,.063);
     rounded(p,poleW-.014,.575,.24,M.graphite,x,0,.327,.027);
     rounded(p,poleW*.83,.36,.06,M.orange,x,.015,.476,.022);
     rounded(p,poleW*.45,.077,.025,M.black,x,.12,.521,.009);
     box(p,poleW*.28,.034,.008,M.green,x,.12,.536);
     label(p,'T2',poleW*.65,.068,x,-.08,.51,[220,225,214],[174,66,24]);}
   }else if(d.kind==='meter'){
    rounded(p,w*.94,.68,.26,M.plastic,0,.025,.32,.037);
    rounded(p,w*.82,.262,.075,M.graphite,0,.134,.482,.027);
    rounded(p,w*.72,.18,.022,M.lcd,0,.135,.527,.013);
    label(p,'00254',w*.62,.105,0,.135,.542,[32,55,46],[108,143,122]);
    label(p,'KWH',w*.29,.07,-w*.22,-.098,.459,[42,49,48],[237,237,229]);
    rounded(p,.12,.11,.05,M.yellow,w*.31,-.103,.49,.017);
    for(let i=0;i<pol;i++){const x=(i+.5)*poleW-w/2;terminal(p,x,.404,.381,.061);terminal(p,x,-.402,.381,.061);}
    for(let i=0;i<6;i++)box(p,w*.39,.008,.003,M.seam,-w*.08,-.21-i*.018,.459);
   }else if(d.kind==='power'){
    rounded(p,w*.96,.70,.22,M.steel,0,0,.32,.024);
    rounded(p,w*.74,.36,.038,M.graphite,0,.111,.451,.018);
    label(p,'24V',w*.54,.085,0,.113,.478,[211,219,211],[53,63,65]);
    cyl(p,.032,.017,M.green,w*.25,-.06,.456);
    for(let i=0;i<6;i++)box(p,w*.75,.023,.009,M.void,0,-.16-i*.027,.44);
    for(let i=0;i<pol;i++){const x=(i+.5)*poleW-w/2;terminal(p,x,.402,.381,.06);terminal(p,x,-.402,.381,.06);}
   }else if(d.kind==='terminal'){
    rounded(p,w*.94,.94,.59,M.neutral,0,0,.10,.024);
    for(const y of [-.34,.34]){
     rounded(p,w*.73,.20,.1,M.graphite,0,y,.39,.016);terminal(p,0,y,.452,.07);
     rounded(p,w*.69,.11,.09,M.orange,0,y*.48,.445,.015);
    }
    rounded(p,w*.65,.11,.05,M.yellow,0,0,.453,.01);
    label(p,'PE',w*.57,.06,0,0,.484,[23,42,35],[224,192,27]);
   }
   p.userData.front=.55;return p;
  }
  function cabinet(state,highlight=null,doorOpen=true,activeRow=0,exploded=false){
   const rows=state.capacity/12, H=rows*STEP+1.1,half=H/2,back=-.665,front=.60;
   const assembly=new T.Group();root.add(assembly);
   rounded(assembly,W,H,.11,M.powder,0,0,back,.045);
   rounded(assembly,W-.28,H-.27,.07,M.interior,0,0,back+.081,.025);
   rounded(assembly,W-.49,H-.50,.07,M.panel,0,0,back+.135,.035);
   // Bent sheet metal enclosure and deep flanges; open front remains unoccluded.
   for(const x of [-W/2+.06,W/2-.06]){
    rounded(assembly,.12,H-.02,1.23,M.powder,x,0,-.006,.032);
    rounded(assembly,.105,H-.26,.095,M.steelDark,x-Math.sign(x)*.092,0,front-.105,.016);
    rounded(assembly,.19,H-.01,.10,M.face,x-Math.sign(x)*.037,0,front,.026);
    rounded(assembly,.029,H-.20,.029,M.void,x-Math.sign(x)*.133,0,front-.043,.006);
   }
   for(const y of [-half+.06,half-.06]){
    rounded(assembly,W-.10,.12,1.23,M.powder,0,y,-.006,.033);
    rounded(assembly,W-.11,.19,.10,M.face,0,y-Math.sign(y)*.037,front,.026);
    box(assembly,W-.36,.027,.04,M.void,0,y-Math.sign(y)*.135,front-.045);
   }
   // Backplate posts and four metal mounting bolts.
   for(const x of [-W/2+.32,W/2-.32])for(const y of [-half+.33,half-.33]){cyl(assembly,.077,.05,M.steelDark,x,y,back+.19);screw(assembly,x,y,back+.23,.047);}
   // Vertical slotted wiring ducts, on both sides of the rails.
   for(const x of [-1.985,1.985]){
    rounded(assembly,.20,H-.71,.27,M.duct,x,0,-.315,.018);
    rounded(assembly,.215,H-.68,.045,M.seam,x,0,-.151,.015);
    for(let y=-half+.47;y<half-.37;y+=.18){
     box(assembly,.158,.046,.022,M.void,x,y,-.122);
     box(assembly,.166,.016,.013,M.steelDark,x,y-.038,-.115);
    }
   }
   const iy=row=>half-.94-row*STEP,items={};
   // Rail profiles and repeated machining slots.
   for(let row=0;row<rows;row++){
    const y=iy(row);
    rounded(assembly,3.91,.259,.08,M.steelDark,0,y,-.466,.017);
    rounded(assembly,3.91,.195,.062,M.steel,0,y,-.411,.011);
    for(const dy of [-.132,.132]){
     rounded(assembly,3.94,.045,.13,M.shine,0,y+dy,-.352,.012);
     box(assembly,3.89,.012,.018,M.steelDark,0,y+dy*.71,-.326);
    }
    for(let j=0;j<12;j++){
     const x=(j-5.5)*U;
     rounded(assembly,.145,.056,.012,M.void,x,y,-.370,.005);
     box(assembly,.075,.012,.013,M.steelDark,x,y-.018,-.361);
    }
    for(const x of [-1.855,1.855])screw(assembly,x,y,-.352,.043);
    if(row===activeRow){
     box(assembly,.06,.07,.021,M.yellow,-1.89,y+.21,-.297);box(assembly,.06,.07,.021,M.yellow,1.89,y+.21,-.297);
    }
   }
   // Cable entry cover and central metal bottom plate. No simulated electrical connection.
   rounded(assembly,3.56,.29,.12,M.steelDark,0,-half+.30,-.37,.025);
   for(let i=0;i<6;i++){cyl(assembly,.105,.022,M.black,(i-2.5)*.49,-half+.30,-.298,'z',16);cyl(assembly,.065,.028,M.void,(i-2.5)*.49,-half+.30,-.286,'z',12);}
   for(const y of [half-.24,-half+.24]){box(assembly,.35,.045,.051,M.steelDark,-W/2+.22,y,front+.013);}
   // Main components fit to discrete rail positions.
   const C=typeof PanelCore!=='undefined'?PanelCore:(typeof require==='function'?require('./core.js'):null);
   for(const i of state.items){
    const d=C?.BY_ID[i.sku];if(!d)continue;
    const o=device(d);o.position.set(-12*U/2+(i.slot+d.slots/2)*U,iy(i.row)+(exploded ? .07 : 0),-.151+(exploded ? .91 : 0));
    o.userData.itemId=i.id;o.traverse(m=>{if(m.isMesh)m.userData.itemId=i.id;});assembly.add(o);items[i.id]=o;
    if(i.id===highlight){
     const w=d.slots*U-.003,h=1.094,z=.572;const out=new T.MeshBasicMaterial({color:0xf3c722});mats.push(out);
     for(const x of [-w/2,w/2])box(o,.012,h,.012,out,x,0,z);
     for(const y of [-h/2,h/2])box(o,w,.012,.012,out,0,y,z);
    }
   }
   const hingeX=-W/2+.026;
   const door=new T.Group();door.position.set(hingeX,0,front+.06);door.rotation.y=doorOpen?-P*.675:0;assembly.add(door);
   const dw=W-.075,dh=H-.045,cx=dw/2;
   // Inner door skin is the rear of the door when closed.
   rounded(door,dw,dh,.115,M.face,cx,0,0,.043);
   rounded(door,dw-.20,dh-.21,.045,M.interior,cx,0,-.071,.02);
   rounded(door,dw-.46,dh-.46,.043,M.powder,cx,0,-.102,.023);
   for(const x of [.11,dw-.11]){rounded(door,.085,dh-.17,.095,M.steel,x,0,-.069,.017);}
   for(const y of [-dh/2+.11,dh/2-.11]){rounded(door,dw-.16,.08,.095,M.steel,cx,y,-.069,.018);}
   // Embossed reinforcement, ventilation detail and handle.
   for(const y of [-dh*.29,dh*.29])rounded(door,dw-.63,.10,.052,M.panel,cx,y,-.135,.015);
   for(let i=0;i<8;i++)rounded(door,.025,.21,.02,M.steelDark,cx-.50+i*.14,-dh*.37,-.137,.005);
   for(const y of [-dh*.36,dh*.36]){
    rounded(door,.18,.29,.17,M.steelDark,.09,y,-.015,.022);
    cyl(door,.083,.31,M.steel,.035,y,-.025,'y',12);
   }
   rounded(door,.26,1.03,.095,M.steelDark,dw-.34,.10,-.143,.03);
   rounded(door,.17,.77,.15,M.black,dw-.34,.10,-.211,.035);
   cyl(door,.063,.022,M.shine,dw-.34,-.37,-.201,'z',16);
   box(door,.066,.013,.006,M.void,dw-.34,-.37,-.216);
   rounded(door,.98,.29,.04,M.graphite,cx,dh*.18,-.14,.014);
   // Face toward the interior of the open door (negative local Z).
   const badge=label(door,'BART',.86,.18,cx,dh*.18,-.165,[235,239,232],[42,48,51]);badge.rotation.y=P;
   rounded(door,.81,.13,.013,M.yellow,cx,dh*.125,-.143,.008);
   const type=label(door,'BOX '+state.capacity,.68,.083,cx,dh*.125,-.155,[33,36,37],[229,184,25]);type.rotation.y=P;
   // A matching minimal outer-door plate for the closed view.
   rounded(door,1.15,.28,.035,M.graphite,cx,dh*.27,.079,.015);
   label(door,'BART',.90,.18,cx,dh*.27,.099,[231,233,226],[48,53,55]);
   rounded(door,.17,.73,.08,M.black,dw-.36,.10,.109,.032);
   for(const y of [-half+.44,half-.44])cyl(assembly,.085,.35,M.steel,hingeX,y,front+.04,'y',12);
   root.userData={items,rows,dimensions:{width:W,height:H,depth:1.33},door,assembly,railY:Array.from({length:rows},(_,i)=>iy(i))};
   return root;
  }
  function dispose(){const geo=new Set(geomCache.values());root.traverse(o=>{if(o.geometry)geo.add(o.geometry);});geo.forEach(g=>g.dispose());for(const m of mats){m.map?.dispose();m.dispose();}root.clear();}
  return{root,M,device,cabinet,dispose};
 }
 return{make,U,W,STEP};
});
