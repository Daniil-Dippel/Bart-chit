/*
 * CPU fallback renderer. Shared original 3D geometry, depth buffer, texture
 * sampling, a directional shadow map, and per-pixel object picking. No WebGL
 * dependency for the cabinet interaction.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PanelRaster=api;})(globalThis,()=>{
 'use strict';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);};
 const L=norm([-.53,.81,.72]),F=norm([.83,.31,.64]);
 const basis=(yaw,elev)=>{const s=Math.sin(yaw),c=Math.cos(yaw),a=Math.sin(elev),b=Math.cos(elev);return{r:[c,0,-s],u:[-a*s,b,-a*c],v:[b*s,a,b*c]};};
 const dot=(x,y,z,a)=>x*a[0]+y*a[1]+z*a[2];
 function makeBounds(size,center){return{size,center};}
 function metrics(bounds,width,height,yaw=.28,elev=.13,zoom=1,pad=.12){
  const b=basis(yaw,elev),[sx,sy,sz]=bounds.size.map(x=>x/2);
  const maxX=Math.abs(b.r[0])*sx+Math.abs(b.r[1])*sy+Math.abs(b.r[2])*sz,maxY=Math.abs(b.u[0])*sx+Math.abs(b.u[1])*sy+Math.abs(b.u[2])*sz;
  const scale=Math.min(width*(1-pad)/Math.max(.05,maxX*2),height*(1-pad)/Math.max(.05,maxY*2))*zoom;
  return{...b,scale,cx:width/2,cy:height/2};
 }
 function prepare(T,tree,{shadows=true}={}){
  tree.updateMatrixWorld(true);
  const bbox=new T.Box3().setFromObject(tree),size=bbox.getSize(new T.Vector3()),center=bbox.getCenter(new T.Vector3());
  const meshes=[],idList=[null],idMap=new Map(),p=new T.Vector3(),n=new T.Vector3();
  tree.traverse(o=>{
   if(!o.isMesh||!o.geometry?.attributes.position||o.visible===false)return;
   const geo=o.geometry,attribute=geo.attributes.position,count=attribute.count;
   if(!geo.attributes.normal)geo.computeVertexNormals();
   const normal=geo.attributes.normal,normalMatrix=new T.Matrix3().getNormalMatrix(o.matrixWorld);
   const positions=new Float32Array(count*3),normals=new Float32Array(count*3);
   for(let i=0;i<count;i++){
    p.fromBufferAttribute(attribute,i).applyMatrix4(o.matrixWorld).sub(center);n.fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize();p.toArray(positions,i*3);n.toArray(normals,i*3);
   }
   const mat=Array.isArray(o.material)?o.material[0]:o.material,hex=mat.color?.getHex()??0xb7bab8,indices=geo.index?.array||Uint32Array.from({length:count},(_,i)=>i);
   const tex=mat.map?.image?.data?{data:mat.map.image.data,w:mat.map.image.width,h:mat.map.image.height}:null;
   let id=0;if(o.userData.itemId){if(!idMap.has(o.userData.itemId)){idMap.set(o.userData.itemId,idList.length);idList.push(o.userData.itemId);}id=idMap.get(o.userData.itemId);}
   meshes.push({positions,normals,indices,projection:new Float32Array(count*3),rgb:new Float32Array(count*3),color:[hex>>>16&255,hex>>>8&255,hex&255],metal:mat.metalness||0,rough:mat.roughness??.45,tex,uv:tex&&geo.attributes.uv?geo.attributes.uv.array:null,unlit:!!mat.isMeshBasicMaterial,id,cast:o.castShadow!==false});
  });
  const prepared={meshes,size:size.toArray(),center:center.toArray(),idList};
  if(shadows)prepared.shadow=shadowMap(prepared);
  return prepared;
 }
 function shadowMap(prep){
  const dim=768,yaw=Math.atan2(L[0],L[2]),elev=Math.asin(L[1]);
  const cam=metrics(prep,dim,dim,yaw,elev,1,.06),depth=new Float32Array(dim*dim).fill(-Infinity);
  for(const mesh of prep.meshes){
   const p=mesh.positions,proj=new Float32Array(p.length);mesh.shadowProjection=proj;
   for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2];proj[i]=cam.cx+dot(x,y,z,cam.r)*cam.scale;proj[i+1]=cam.cy-dot(x,y,z,cam.u)*cam.scale;proj[i+2]=dot(x,y,z,cam.v);}
   if(!mesh.cast)continue;
   const q=proj,ind=mesh.indices;
   for(let t=0;t<ind.length;t+=3){
    const a=ind[t]*3,b=ind[t+1]*3,c=ind[t+2]*3,ax=q[a],ay=q[a+1],bx=q[b],by=q[b+1],cx=q[c],cy=q[c+1];
    const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(area>=-.0001)continue;
    const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),maxX=Math.min(dim-1,Math.ceil(Math.max(ax,bx,cx))),minY=Math.max(0,Math.floor(Math.min(ay,by,cy))),maxY=Math.min(dim-1,Math.ceil(Math.max(ay,by,cy)));
    const inv=1/area,du=(by-cy)*inv,dv=(cy-ay)*inv,za=q[a+2],zb=q[b+2],zc=q[c+2];
    for(let y=minY;y<=maxY;y++){
     const py=y+.5,px=minX+.5;let u=((bx-px)*(cy-py)-(by-py)*(cx-px))*inv,v=((cx-px)*(ay-py)-(cy-py)*(ax-px))*inv,di=y*dim+minX;
     for(let x=minX;x<=maxX;x++,di++,u+=du,v+=dv){const w=1-u-v;if(u<0||v<0||w<0)continue;const z=u*za+v*zb+w*zc;if(z>depth[di])depth[di]=z;}
    }
   }
  }
  return{dim,depth};
 }
 function frame(prep,width,height,options={},target=null,depth=null,picking=null){
  const {yaw=.28,elev=.13,zoom=1,offsets=null,pad=.12,ground=true}=options;
  const N=width*height,rgba=target?.length===N*4?target:new Uint8ClampedArray(N*4);
  depth=depth?.length===N?depth:new Float32Array(N);picking=picking?.length===N?picking:new Int32Array(N);
  rgba.fill(0);depth.fill(-Infinity);picking.fill(0);
  const cam=metrics(prep,width,height,yaw,elev,zoom,pad),{scale:k,cx:cpx,cy:cpy}=cam;
  if(ground){
   const groundY=cpy+(prep.size[1]/2+.065)*cam.u[1]*k,rx=Math.min(width*.47,prep.size[0]*k*.50),ry=Math.max(12,Math.min(height*.11,(prep.size[2]*Math.abs(Math.sin(elev))+.54)*k*.48));
   for(let y=Math.max(0,Math.floor(groundY-ry));y<=Math.min(height-1,Math.ceil(groundY+ry));y++)for(let x=Math.max(0,Math.floor(cpx-rx));x<=Math.min(width-1,Math.ceil(cpx+rx));x++){const r2=((x-cpx)/rx)**2+((y-groundY)/ry)**2;if(r2<1){const i=(y*width+x)*4;rgba[i]=3;rgba[i+1]=6;rgba[i+2]=8;rgba[i+3]=Math.round(125*(Math.exp(-3.4*r2)-Math.exp(-3.4)));}}
  }
  const H=norm([L[0]+cam.v[0],L[1]+cam.v[1],L[2]+cam.v[2]]);
  const SM=prep.shadow?.depth,SD=prep.shadow?.dim||0;
  for(const mesh of prep.meshes){
   const {positions:p,normals:n,indices,projection:q,rgb,color,metal,rough,tex,uv,unlit,id,shadowProjection:sh}=mesh;
   const offset=offsets&&id?offsets[prep.idList[id]]:null,ox=offset?.[0]||0,oy=offset?.[1]||0,oz=offset?.[2]||0;
   const shininess=10+(1-rough)*40,reflect=.055+.20*metal+.09*(1-rough);
   for(let i=0;i<p.length;i+=3){
    const x=p[i]+ox,y=p[i+1]+oy,z=p[i+2]+oz,nx=n[i],ny=n[i+1],nz=n[i+2];
    q[i]=cpx+dot(x,y,z,cam.r)*k;q[i+1]=cpy-dot(x,y,z,cam.u)*k;q[i+2]=dot(x,y,z,cam.v);
    if(unlit){rgb.set(color,i);continue;}
    const key=Math.max(0,dot(nx,ny,nz,L)),fill=Math.max(0,dot(nx,ny,nz,F)),view=Math.max(0,dot(nx,ny,nz,cam.v));
    const spec=Math.pow(Math.max(0,dot(nx,ny,nz,H)),shininess)*reflect;
    const rim=(1-view)*(1-view)*(.022+.082*metal);
    const light=.47+.09*ny+.64*key+.24*fill-.045*metal;
    const sky=255*(spec+rim);
    rgb[i]=clamp(color[0]*light+sky,0,255);rgb[i+1]=clamp(color[1]*light+sky*1.01,0,255);rgb[i+2]=clamp(color[2]*light+sky*1.06+4*metal,0,255);
   }
   for(let ti=0;ti<indices.length;ti+=3){
    const ia=indices[ti],ib=indices[ti+1],ic=indices[ti+2],a=ia*3,b=ib*3,c=ic*3;
    const ax=q[a],ay=q[a+1],bx=q[b],by=q[b+1],cx=q[c],cy=q[c+1],area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if(area>=-.0001)continue;
    const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),maxX=Math.min(width-1,Math.ceil(Math.max(ax,bx,cx))),minY=Math.max(0,Math.floor(Math.min(ay,by,cy))),maxY=Math.min(height-1,Math.ceil(Math.max(ay,by,cy)));
    if(maxX<minX||maxY<minY)continue;
    const inv=1/area,du=(by-cy)*inv,dv=(cy-ay)*inv,za=q[a+2],zb=q[b+2],zc=q[c+2],ar=rgb[a],ag=rgb[a+1],ab=rgb[a+2],br=rgb[b],bg=rgb[b+1],bb=rgb[b+2],cr=rgb[c],cg=rgb[c+1],cb=rgb[c+2];
    const useSh=SM&&sh&&!unlit&&!offset;
    for(let y=minY;y<=maxY;y++){
     const py=y+.5,px=minX+.5;let u=((bx-px)*(cy-py)-(by-py)*(cx-px))*inv,v=((cx-px)*(ay-py)-(cy-py)*(ax-px))*inv,di=y*width+minX;
     for(let x=minX;x<=maxX;x++,di++,u+=du,v+=dv){
      const w=1-u-v;if(u<-.00001||v<-.00001||w<-.00001)continue;const z=u*za+v*zb+w*zc;if(z<=depth[di])continue;
      depth[di]=z;picking[di]=id;const off=di*4;
      let r=u*ar+v*br+w*cr,g=u*ag+v*bg+w*cg,bv=u*ab+v*bb+w*cb;
      if(tex&&uv){
       const tu=clamp(u*uv[ia*2]+v*uv[ib*2]+w*uv[ic*2],0,.9999),tv=clamp(u*uv[ia*2+1]+v*uv[ib*2+1]+w*uv[ic*2+1],0,.9999),ix=(Math.floor(tv*tex.h)*tex.w+Math.floor(tu*tex.w))*4;
       r*=tex.data[ix]/255;g*=tex.data[ix+1]/255;bv*=tex.data[ix+2]/255;
      }
      if(useSh){
       const sx=u*sh[a]+v*sh[b]+w*sh[c],sy=u*sh[a+1]+v*sh[b+1]+w*sh[c+1],sz=u*sh[a+2]+v*sh[b+2]+w*sh[c+2],xx=Math.floor(sx),yy=Math.floor(sy);
       if(xx>=0&&yy>=0&&xx<SD-1&&yy<SD-1){
        const bias=.105,base=yy*SD+xx;let s=0;
        if(SM[base]>sz+bias)s++;if(SM[base+1]>sz+bias)s++;if(SM[base+SD]>sz+bias)s++;if(SM[base+SD+1]>sz+bias)s++;
        const f=1-.061*s;r*=f;g*=f;bv*=f;
       }
      }
      rgba[off]=r;rgba[off+1]=g;rgba[off+2]=bv;rgba[off+3]=255;
     }
    }
   }
  }
  return{rgba,depth,picking,metrics:cam};
 }
 return{prepare,frame,basis,metrics,makeBounds};
});
