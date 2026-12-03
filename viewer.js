/* Interactive 3D studio with GPU rendering and the same geometry on CPU. */
(function(root){'use strict';
 function mount(stage,{onPick=()=>{},onMode=()=>{}}={}){
  const T=root.THREE,M=root.PanelModel,R=root.PanelRaster;
  const placeholder=stage.querySelector('.stage-preview');
  let renderer=null,canvas=null,ctx=null,scene=null,camera=null,lights=[],environment=null,kit=null,tree=null,prepared=null,bounds=null;
  let mode='static',state=null,opts={},rendered=null,data=null,depth=null,pick=null,raf=0,anim=null,drag=null,dragging=false,observer=null,disposed=false;
  let yaw=.30,elev=.18,zoom=1;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function mark(modeValue){mode=modeValue;stage.dataset.renderer=modeValue;onMode(modeValue);}
  function attachCanvas(el){canvas=el;canvas.className='cabinet-canvas';canvas.setAttribute('aria-hidden','true');stage.prepend(canvas);}
  function makeEnvironment(){
   try{
    const env=new T.Scene();env.background=new T.Color(0xb6bfc1);
    const panels=[];
    for(const [x,y,z,w,h,c] of [[-4,5,3,7,4,0xffffff],[4,3,2,5,6,0xe4edf3],[0,1,-5,8,7,0x707b80],[0,6,-1,9,6,0xfff9e7]]){
     const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));plane.position.set(x,y,z);plane.lookAt(0,0,0);env.add(plane);panels.push(plane);
    }
    const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromScene(env,.06);pmrem.dispose();
    for(const p of panels){p.geometry.dispose();p.material.dispose();}
    return target;
   }catch{return null;}
  }
  function startGPU(){
   if(!T)return false;
   try{
    const el=document.createElement('canvas'),gl=el.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})||el.getContext('webgl',{alpha:true,antialias:true,powerPreference:'high-performance'});
    if(!gl)return false;
    renderer=new T.WebGLRenderer({canvas:el,context:gl,alpha:true,antialias:true});renderer.setClearColor(0x000000,0);
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.26;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    scene=new T.Scene();environment=makeEnvironment();if(environment)scene.environment=environment.texture;
    scene.add(new T.HemisphereLight(0xe6f0f5,0x92968e,1.65));
    const key=new T.DirectionalLight(0xfff7e4,2.85);key.position.set(-6,9,8);key.castShadow=true;key.shadow.mapSize.set(1536,1536);key.shadow.camera.left=-9;key.shadow.camera.right=9;key.shadow.camera.top=8;key.shadow.camera.bottom=-8;key.shadow.camera.near=.1;key.shadow.camera.far=40;key.shadow.normalBias=.032;key.shadow.bias=-.0005;scene.add(key);scene.add(key.target);
    const fill=new T.DirectionalLight(0xd8edff,1.12);fill.position.set(8,3,6);scene.add(fill);
    const back=new T.DirectionalLight(0xeaf0f0,1.30);back.position.set(3,6,-5);scene.add(back);
    lights=[key,fill,back];
    camera=new T.OrthographicCamera(-5,5,4,-4,.05,100);
    el.addEventListener('webglcontextlost',e=>{e.preventDefault();startCPU();rebuild();},{once:true});attachCanvas(el);mark('webgl');return true;
   }catch{try{renderer?.dispose();}catch{}renderer=null;return false;}
  }
  function startCPU(){
   if(renderer){try{renderer.dispose();}catch{}renderer=null;}
   canvas?.remove();canvas=null;environment?.dispose();environment=null;scene=null;camera=null;
   if(!T||!R||!M){mark('static');return false;}
   try{const el=document.createElement('canvas');ctx=el.getContext('2d',{alpha:true});if(!ctx)throw Error();attachCanvas(el);mark('software');return true;}catch{ctx=null;mark('static');return false;}
  }
  function invalidate(){if(!disposed&&!raf)raf=requestAnimationFrame(paint);}
  function release(){if(scene&&tree)scene.remove(tree);kit?.dispose();kit=tree=prepared=bounds=null;}
  function rebuild(animationId=null){
   if(!state||disposed||!T||!M||mode==='static')return;
   // Geometry is replaced only after a configuration change, not every orbit frame.
   release();
   try{
    kit=M.make(T);tree=kit.cabinet(state,opts.selected||null,opts.door!==false,opts.row||0,!!opts.exploded);tree.updateMatrixWorld(true);
    const b=new T.Box3().setFromObject(tree);bounds={center:b.getCenter(new T.Vector3()).toArray(),size:b.getSize(new T.Vector3()).toArray()};
    if(renderer){scene.add(tree);const center=new T.Vector3(...bounds.center);const key=lights[0];key.position.copy(center).add(new T.Vector3(-6,9,8));key.target.position.copy(center);key.target.updateMatrixWorld();}
    else prepared=R.prepare(T,tree);
    if(animationId&&!reduce&&tree.userData.items[animationId])anim={id:animationId,start:performance.now(),duration:470};else anim=null;
    invalidate();
   }catch(e){console.warn('3D model:',e);if(renderer){startCPU();rebuild(animationId);}else{mark('static');if(placeholder)placeholder.hidden=false;}}
  }
  function paint(time){
   raf=0;if(!tree||disposed)return;
   const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight),moving=!!anim||dragging;
   let offsets=null;
   if(anim){const t=clamp((time-anim.start)/anim.duration,0,1),remain=Math.pow(1-t,3);offsets={[anim.id]:[0,.20*remain,1.32*remain]};if(t>=1){offsets=null;anim=null;}}
   try{
    if(renderer&&camera){
     const m=R.metrics(bounds,w,h,yaw,elev,zoom,.055),center=new T.Vector3(...bounds.center),moved=anim?tree.userData.items[anim.id]:null;
     camera.left=-w/(2*m.scale);camera.right=w/(2*m.scale);camera.top=h/(2*m.scale);camera.bottom=-h/(2*m.scale);camera.zoom=1;camera.updateProjectionMatrix();
     camera.position.copy(center).add(new T.Vector3(...m.v).multiplyScalar(24));camera.up.set(...m.u);camera.lookAt(center);
     renderer.setSize(w,h,false);
     if(moved&&offsets){const p=moved.position.clone();moved.position.add(new T.Vector3(...offsets[anim.id]));renderer.render(scene,camera);moved.position.copy(p);}else renderer.render(scene,camera);
    }else if(ctx&&prepared){
     const cap=moving?600:1260,ratio=Math.max(.3,Math.min(moving?(devicePixelRatio||1):Math.max(1.45,devicePixelRatio||1),1.65,cap/Math.max(w,h))),nw=Math.max(2,Math.round(w*ratio)),nh=Math.max(2,Math.round(h*ratio));
     if(canvas.width!==nw||canvas.height!==nh||!data){canvas.width=nw;canvas.height=nh;data=ctx.createImageData(nw,nh);depth=new Float32Array(nw*nh);pick=new Int32Array(nw*nh);}
     rendered=R.frame(prepared,nw,nh,{yaw,elev,zoom,offsets,pad:.055},data.data,depth,pick);ctx.putImageData(data,0,0);
    }
    if(placeholder)placeholder.hidden=true;
   }catch(e){if(renderer){startCPU();rebuild();}else{console.warn('3D render:',e);mark('static');if(placeholder)placeholder.hidden=false;}}
   if(anim)invalidate();else if(moving&&!dragging)invalidate();
  }
  function pickAt(event){
   if(!canvas)return;
   const b=canvas.getBoundingClientRect();if(!b.width||!b.height)return;
   const x=clamp((event.clientX-b.left)/b.width,0,.9999),y=clamp((event.clientY-b.top)/b.height,0,.9999);
   let id=null;
   if(renderer&&camera&&tree){
    const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);
    const hit=ray.intersectObject(tree,true)[0];id=hit?.object?.userData?.itemId||null;
   }else if(prepared&&rendered){const n=rendered.picking[Math.floor(y*canvas.height)*canvas.width+Math.floor(x*canvas.width)];id=prepared.idList[n];}
   if(id)onPick(id);
  }
  function down(e){
   if(e.button>0||e.target.closest('button,select,a,input'))return;
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};dragging=false;
   try{stage.setPointerCapture(e.pointerId);}catch{}
  }
  function move(e){
   if(!drag||drag.id!==e.pointerId)return;
   if(!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>5){drag.moved=true;dragging=true;stage.classList.add('grabbing');}
   if(drag.moved){yaw=clamp(yaw+(e.clientX-drag.x)*.008,-1.10,1.12);elev=clamp(elev-(e.clientY-drag.y)*.006,-.14,.72);invalidate();}
   drag.x=e.clientX;drag.y=e.clientY;
  }
  function up(e){
   if(!drag||drag.id!==e.pointerId)return;
   const click=!drag.moved&&e.type==='pointerup';drag=null;dragging=false;stage.classList.remove('grabbing');
   if(click)pickAt(e);invalidate();
  }
  stage.addEventListener('pointerdown',down);stage.addEventListener('pointermove',move);stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);stage.addEventListener('lostpointercapture',up);
  stage.addEventListener('keydown',e=>{if(e.target!==stage)return;
   if(e.key==='ArrowLeft')yaw=clamp(yaw-.13,-1.1,1.12);else if(e.key==='ArrowRight')yaw=clamp(yaw+.13,-1.1,1.12);else if(e.key==='ArrowUp')elev=clamp(elev+.10,-.14,.72);else if(e.key==='ArrowDown')elev=clamp(elev-.10,-.14,.72);else if(e.key==='+'||e.key==='=')zoom=clamp(zoom*1.15,.72,1.78);else if(e.key==='-')zoom=clamp(zoom/1.15,.72,1.78);else return;e.preventDefault();invalidate();});
  if(!startGPU())startCPU();
  if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(invalidate);observer.observe(stage);}else window.addEventListener('resize',invalidate);
  return{
   update(s,options={}){state=s;opts=options;rebuild(options.animateId||null);},
   zoom(direction){zoom=clamp(zoom*(direction>0?1.14:1/1.14),.72,1.78);invalidate();},
   front(){yaw=0;elev=0;zoom=1;invalidate();},explodeView(){yaw=.61;elev=.25;zoom=1;invalidate();},reset(){yaw=.30;elev=.18;zoom=1;invalidate();},
   get mode(){return mode;},
   dispose(){disposed=true;cancelAnimationFrame(raf);observer?.disconnect();window.removeEventListener('resize',invalidate);release();renderer?.dispose();environment?.dispose();canvas?.remove();}
  };
 }
 root.PanelViewer={mount};
})(globalThis);
