const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const C=require('../core.js'),T=require('../assets/vendor/three.min.js'),M=require('../model.js'),R=require('../raster.js');
const dataCtx={};dataCtx.globalThis=dataCtx;vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../catalog-data.js'),'utf8'),dataCtx);
const data=dataCtx.BART_DATA;
function check(s){
 const grid=C.occupancy(s);assert.equal(grid.length,s.capacity/12);
 assert.equal(grid.flat().filter(Boolean).length,C.stats(s).used);
 for(const i of s.items){const d=C.BY_ID[i.sku];assert.ok(d);assert.equal(grid[i.row].slice(i.slot,i.slot+d.slots).filter(x=>x===i.id).length,d.slots);}
}
test('All presets fit every available enclosure, without overlap',()=>{
 for(const cap of C.capacities)for(const kind of ['starter','control','empty']){const s=C.preset(kind,cap);check(s);assert.equal(C.stats(s).used,({starter:23,control:18,empty:0})[kind]);}
});
test('Add uses preferred contiguous rail slots and falls back safely',()=>{
 let s=C.empty(24);const a=C.add(s,'cont40',1,8);assert.ok(a.ok);assert.equal(a.item.row,1);assert.equal(a.item.slot,8);assert.equal(s.items.length,0);
 const b=C.add(a.state,'mcb16',1,8);assert.ok(b.ok);assert.equal(b.item.slot,0);check(b.state);
 let full=b.state;while(C.findSpace(full,'mcb16')!==null)full=C.add(full,'mcb16',1).state;
 assert.equal(C.stats(full).used,24);assert.equal(C.add(full,'terminal1').ok,false);check(full);
});
test('Move, replacement, removal and failed shrink do not overwrite other items',()=>{
 let s=C.preset();const a=C.add(s,'cont25',0);s=a.state;
 const m=C.move(s,a.item.id,2,8);assert.ok(m.ok);assert.equal(m.item.row,2);assert.equal(m.item.slot,8);check(m.state);
 const wrong=C.move(m.state,a.item.id,0,0);assert.equal(wrong.ok,false);assert.equal(wrong.state,m.state);
 const k=C.replace(m.state,a.item.id,'terminal1');assert.ok(k.ok);assert.equal(k.item.id,a.item.id);assert.equal(C.stats(k.state).used,C.stats(m.state).used-1);check(k.state);
 const r=C.remove(k.state,a.item.id);assert.ok(r.ok);assert.equal(C.stats(r.state).used,C.stats(k.state).used-1);
 const big=C.add(C.preset(),'cont40').state;assert.equal(C.resize(big,24).ok,false);assert.ok(C.resize(big,48).ok);
 const repack=C.resize(C.preset(),24);assert.ok(repack.ok);check(repack.state);assert.equal(C.stats(repack.state).used,23);
});
test('Stored configuration validation rejects corrupt or overlapping entries',()=>{
 const raw={capacity:24,items:[null,{id:'a',sku:'mcb25',row:0,slot:0},{id:'a',sku:'mcb16',row:1,slot:1},{id:'b',sku:'mcb16',row:0,slot:1},{id:'c',sku:'cont25',row:1,slot:7}],extras:[null,{id:47,qty:3},{id:999,qty:1},{id:47,qty:2}]};
 const s=C.sanitize(raw,new Set([47]));assert.equal(s.items.length,2);assert.deepEqual(s.extras,[{id:47,qty:3}]);check(s);
});
test('Items outside the panel do not occupy slots; CSV is readable and marked as illustrative',()=>{
 let s=C.preset();s=C.extra(s,47,1);s=C.extra(s,47,1);
 assert.equal(C.stats(s).used,23);assert.equal(C.stats(s).extras,2);
 const csv=C.csv(s,'ru',data.products);
 assert.equal(csv.charCodeAt(0),0xfeff);assert.ok(csv.includes('Разъединитель полимерный'));assert.ok(csv.includes('"2";"";"—"'));assert.ok(csv.includes('Условная модель — не проект'));assert.equal(csv.split('\r\n').length,s.items.length+2);
 s=C.extra(s,47,-1);s=C.extra(s,47,-1);assert.equal(s.extras.length,0);
});
test('Each of the twelve component geometries renders with valid dimensions',()=>{
 for(const d of C.devices){const kit=M.make(T);kit.root.add(kit.device(d));const b=new T.Box3().setFromObject(kit.root);assert.ok(b.max.x>b.min.x);const p=R.prepare(T,kit.root,{shadows:false});const f=R.frame(p,96,96,{pad:.12,ground:false});assert.ok(f.rgba.some((v,i)=>i%4===3&&v===255));kit.dispose();}
});
test('Real 3D cabinet CPU render provides picking; closing and exploded view change geometry',()=>{
 const s=C.preset();const k=M.make(T),g=k.cabinet(s,null,true,1),p=R.prepare(T,g),f=R.frame(p,440,330,{yaw:.30,elev:.18,ground:false});
 const ids=new Set(f.picking);assert.ok(ids.size>5);assert.ok(p.idList[1]);assert.ok(f.rgba.some((v,i)=>i%4===3&&v===255));
 const closed=M.make(T),cg=closed.cabinet(s,null,false,1),cp=R.prepare(T,cg,{shadows:false}),cf=R.frame(cp,440,330,{yaw:0,elev:0,ground:false});
 assert.notDeepEqual(Buffer.from(f.rgba),Buffer.from(cf.rgba));assert.ok([...new Set(cf.picking)].length<=2);
 const exploded=M.make(T),eg=exploded.cabinet(s,null,true,1,true);assert.ok(eg.userData.items[s.items[0].id].position.z>g.userData.items[s.items[0].id].position.z+.5);
 k.dispose();closed.dispose();exploded.dispose();
});
test('All products, component thumbnails and required assets exist locally',()=>{
 for(const p of data.products)assert.ok(fs.existsSync(path.join(__dirname,'../assets/products',path.basename(p.image))));
 for(const d of C.devices)assert.ok(fs.existsSync(path.join(__dirname,'../assets/modules',d.id+'.webp')));
 for(const f of ['index.html','styles.css','app.js','i18n.js','viewer.js','model.js','raster.js','assets/studio.webp','assets/logo-dark.webp'])assert.ok(fs.existsSync(path.join(__dirname,'..',f)));
});
