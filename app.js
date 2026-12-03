/* BART cabinet configurator. No backend, accounts, payments or automatic submission. */
(()=>{
 'use strict';
 const C=window.PanelCore,D=window.BART_DATA,LANG=window.PanelMessages,products=D.products,
       productMap=new Map(products.map(p=>[p.id,p])),validExtras=new Set(products.map(p=>p.id));
 const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
 const icon=name=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 const STORE='bart-cabinet-studio-v1';
 let lang='ru',state=null,storageOK=true;
 try{const saved=JSON.parse(localStorage.getItem(STORE)||'null');if(saved){state=C.sanitize(saved.state,validExtras);if(['ru','kg','en'].includes(saved.lang))lang=saved.lang;}}catch{storageOK=false;}
 state=state||C.preset('starter',36);
 let activeCategory='breakers',activeRow=0,selectedId=null,door=true,exploded=false,presetName='custom',history=[],future=[],dialogState=null,toastTimer=0,visibleLimit=8,search='',catalogCategory='',viewer=null,viewMode='static';
 const tr=k=>LANG[k]?.[lang==='ru'?0:lang==='en'?1:2]??k;
 const loc=o=>typeof o==='string'?o:o?.[lang]||o?.ru||'';
 const title=p=>loc(p.title);
 const moduleImg=d=>'assets/modules/'+d.id+'.webp';
 const productImg=p=>'assets/products/'+String(p.image).split('/').pop();
 const num=n=>Number(n).toLocaleString(lang==='kg'?'ky-KG':lang==='en'?'en-US':'ru-RU');
 const categoryName=id=>loc(D.categories.find(c=>String(c.id)===String(id))?.name);
 const setText=(selector,text)=>{const el=$(selector);if(el)el.textContent=text;};
 const checked=(element,active)=>{element.classList.toggle('active',!!active);element.setAttribute('aria-pressed',String(!!active));};
 function save(){
  try{localStorage.setItem(STORE,JSON.stringify({version:1,state,lang}));storageOK=true;}
  catch{storageOK=false;}
  setText('#save-status',tr(storageOK?'saved':'notSaved'));
 }
 function notify(key,data='',error=false){
  const el=$('#toast');clearTimeout(toastTimer);el.hidden=false;el.classList.toggle('error',error);
  el.querySelector('.toast-icon').innerHTML=icon(error?'close':'check');
  setText('#toast-text',tr(key)+(data?' · '+data:''));
  toastTimer=setTimeout(()=>el.hidden=true,error?4700:3000);
 }
 function updateScene(animateId=null){
  viewer?.update(state,{selected:selectedId,door,exploded,row:activeRow,animateId});
 }
 function paintMode(){setText('#mode-text',tr(viewMode==='static'?'staticView':'liveView'));}
 function renderStatic(){
  document.documentElement.lang=lang==='kg'?'ky':lang;
  document.title='BART ENERGY — '+tr('heroTitle');
  $$('[data-i18n]').forEach(e=>{
   const key=e.dataset.i18n;if(key==='heroTitle'||key==='catalogHeading')e.innerHTML=esc(tr(key))+'<span>.</span>';else e.textContent=tr(key);
  });
  $$('[data-lang]').forEach(e=>checked(e,e.dataset.lang===lang));
  $('#catalog-search').placeholder=tr('searchPlaceholder');
  $('#catalog-search').setAttribute('aria-label',tr('searchPlaceholder'));
  $('#capacity').setAttribute('aria-label',tr('capacity'));
  $('#preset-select').setAttribute('aria-label',tr('presetLabel'));
  $('#catalog-category').setAttribute('aria-label',tr('categories'));
  for(const [id,key] of [['explode-toggle','explode'],['view-front','viewFront'],['zoom-in','zoomIn'],['zoom-out','zoomOut'],['view-reset','viewReset'],['undo','undo'],['redo','redo'],['close-dialog','close'],['menu-toggle','menu']]){
   const el=$('#'+id);el.setAttribute('aria-label',tr(key));el.title=tr(key);
  }
  setText('#footer-address',D.company[lang==='ru'?'addressRu':lang==='kg'?'addressKg':'addressEn']);
  $('#door-toggle').setAttribute('aria-label',tr('doorOpen'));$('#stage').setAttribute('aria-label',tr('interactive3d')+' · '+tr('rotateHelp'));
  paintMode();
 }
 function renderCategories(){
  const el=$('#module-categories'),scroll=el.scrollLeft;
  el.innerHTML=C.groups.map(g=>{
   const count=g.id==='all'?C.devices.length:C.devices.filter(d=>d.group===g.id).length;
   return '<button type="button" class="category-module'+(activeCategory===g.id?' active':'')+'" data-category="'+g.id+'" aria-pressed="'+(activeCategory===g.id)+'">'+icon(g.icon)+'<span>'+esc(loc(g.name))+'</span><b>'+count+'</b></button>';
  }).join('');
  el.scrollLeft=scroll;
 }
 function renderModules(){
  const list=$('#module-list'),scroll=list.scrollTop,ds=C.devices.filter(d=>activeCategory==='all'||d.group===activeCategory);
  list.innerHTML=ds.map(d=>{
   const can=!!C.findSpace(state,d.id,activeRow),installed=state.items.filter(i=>i.sku===d.id).length;
   return '<article class="module-card"><button type="button" class="module-image" data-demo="'+d.id+'" aria-label="'+esc(title(d)+' · '+tr('details'))+'"><img src="'+moduleImg(d)+'" alt=""></button><button type="button" class="module-copy" data-demo="'+d.id+'"><strong>'+esc(title(d))+'</strong><small>'+esc(d.rating)+' · '+d.slots+' '+esc(tr('module'))+'</small></button><button type="button" class="install-btn" data-install="'+d.id+'" '+(can?'':'disabled')+' aria-label="'+esc(tr('add')+' '+title(d))+'" title="'+esc(can?tr('add')+' '+title(d):tr('noRoom'))+'">'+icon('plus')+'</button></article>';
  }).join('');
  setText('#module-count',ds.length+'/'+C.devices.length);list.scrollTop=scroll;
 }
 function renderRails(){
  const s=C.stats(state),grid=C.occupancy(state);
  $('#rails').innerHTML=grid.map((row,i)=>'<button type="button" class="rail-btn'+(i===activeRow?' active':'')+'" data-rail="'+i+'" aria-pressed="'+(i===activeRow)+'" aria-label="'+esc(tr('rail')+' '+(i+1)+': '+s.rows[i]+'/'+C.WIDTH)+'"><span>'+String(i+1).padStart(2,'0')+' · '+s.rows[i]+'/'+C.WIDTH+'</span><span class="rail-cells" aria-hidden="true">'+row.map(v=>'<i class="rail-cell'+(v?' filled':'')+'"></i>').join('')+'</span></button>').join('');
  setText('#active-rail-label',String(activeRow+1).padStart(2,'0')+' / '+String(grid.length).padStart(2,'0'));
  setText('#box-number',state.capacity);setText('#stage-meter',state.capacity+'M / '+grid.length+' DIN');
  $('#capacity').value=String(state.capacity);$('#preset-select').value=presetName;
  checked($('#door-toggle'),door);checked($('#explode-toggle'),exploded);
 }
 function renderSelection(scrollToActive=false){
  const stats=C.stats(state),list=$('#selection-list'),prevScroll=list.scrollTop;
  setText('#used-count',stats.used);setText('#total-count',stats.total);setText('#free-count',stats.free);setText('#percent',stats.percent+'%');setText('#installed-count',stats.items);setText('#header-count',stats.items+stats.extras);
  $('#occupancy-bar').style.width=stats.percent+'%';
  const bar=$('.occupancy-track');bar.setAttribute('aria-valuemax',stats.total);bar.setAttribute('aria-valuenow',stats.used);bar.setAttribute('aria-label',tr('usedModules'));
  const items=[...state.items].sort((a,b)=>a.row-b.row||a.slot-b.slot);
  list.innerHTML=items.length?items.map(i=>{
   const d=C.BY_ID[i.sku],active=i.id===selectedId;
   return '<article class="selected-item'+(active?' active':'')+'" data-item="'+esc(i.id)+'"><img src="'+moduleImg(d)+'" alt=""><button type="button" class="item-copy" data-select-item="'+esc(i.id)+'" aria-pressed="'+active+'"><strong>'+esc(title(d))+'</strong><small>'+esc(tr('rail'))+' '+(i.row+1)+' · '+esc(tr('slot'))+' '+(i.slot+1)+(d.slots>1?'–'+(i.slot+d.slots):'')+' · '+d.slots+' '+esc(tr('module'))+'</small></button><button type="button" class="remove-btn" data-remove-item="'+esc(i.id)+'" aria-label="'+esc(tr('remove')+' '+title(d)+' '+tr('rail')+' '+(i.row+1)+' / '+(i.slot+1))+'" title="'+esc(tr('remove'))+'">'+icon('close')+'</button></article>';
  }).join(''):'<div class="empty-items">'+icon('box')+'<strong>'+esc(tr('emptyList'))+'</strong><p>'+esc(tr('emptyListDesc'))+'</p></div>';
  list.scrollTop=prevScroll;
  if(scrollToActive&&selectedId){
   const el=[...list.querySelectorAll('[data-item]')].find(e=>e.dataset.item===selectedId);
   if(el){const a=list.getBoundingClientRect(),b=el.getBoundingClientRect();if(b.bottom>a.bottom)list.scrollTop+=b.bottom-a.bottom+4;else if(b.top<a.top)list.scrollTop-=a.top-b.top+4;}
  }
  const selected=state.items.find(i=>i.id===selectedId),detail=$('#selected-detail');
  detail.hidden=!selected;
  if(selected){const d=C.BY_ID[selected.sku];detail.innerHTML='<div><small>'+esc(tr('selected'))+'</small><strong>'+esc(title(d))+'</strong></div><button type="button" data-edit-item="'+esc(selected.id)+'" title="'+esc(tr('edit'))+'" aria-label="'+esc(tr('edit')+' '+title(d))+'">'+icon('edit')+'</button>';}
  else detail.innerHTML='';
  $('#extras-mini').innerHTML=stats.extras?'<button class="extras-button" type="button" data-extras><span>'+icon('list')+esc(tr('outside'))+'</span><b>'+stats.extras+'</b></button>':'';
  $('#undo').disabled=!history.length;$('#redo').disabled=!future.length;
  for(const id of ['export','copy-list','print-list'])$('#'+id).disabled=!stats.items&&!stats.extras;
  $('#clear-build').disabled=!stats.items;
  setText('#save-status',tr(storageOK?'saved':'notSaved'));
 }
 function renderAll({scene=true,animateId=null,scroll=false,catalog=false}={}){
  activeRow=Math.max(0,Math.min(activeRow,state.capacity/12-1));
  if(selectedId&&!state.items.some(i=>i.id===selectedId))selectedId=null;
  renderRails();renderModules();renderSelection(scroll);if(scene)updateScene(animateId);if(catalog)renderCatalogue();
 }
 function commit(next,{scene=true,selected=selectedId,animation=null,key=null,detail='',catalog=false,scroll=true}={}){
  history.push(state);if(history.length>60)history.shift();future=[];state=next;selectedId=selected;presetName='custom';save();
  renderAll({scene,animateId:animation,scroll,catalog});
  if(key)notify(key,detail);
 }
 function addModule(sku,close=false){
  const result=C.add(state,sku,activeRow);
  if(!result.ok){notify(result.reason,'',true);return false;}
  door=true;exploded=false;activeRow=result.item.row;
  commit(result.state,{selected:result.item.id,animation:result.item.id,key:'added',detail:tr('rail')+' '+(result.item.row+1)});
  if(close)closeDialog();return true;
 }
 function removeModule(id){
  const result=C.remove(state,id);if(!result.ok)return;
  commit(result.state,{selected:selectedId===id?null:selectedId,key:'removed'});
  if(dialogState?.kind==='installed'&&dialogState.id===id)closeDialog();
 }
 function chooseItem(id){
  const item=state.items.find(i=>i.id===id);if(!item)return;
  selectedId=id;activeRow=item.row;door=true;renderRails();renderSelection(true);updateScene();
 }
 function undo(){if(!history.length)return;future.push(state);state=history.pop();selectedId=null;presetName='custom';save();renderAll({catalog:true});if(dialogState)closeDialog();}
 function redo(){if(!future.length)return;history.push(state);state=future.pop();selectedId=null;presetName='custom';save();renderAll({catalog:true});if(dialogState)closeDialog();}
 function setExtra(id,delta){
  if(!validExtras.has(Number(id)))return;
  const next=C.extra(state,id,delta);
  if(JSON.stringify(next.extras)===JSON.stringify(state.extras))return;
  commit(next,{scene:false,key:delta>0?'extraAdded':'extraRemoved',catalog:true,scroll:false});
  if(dialogState?.kind==='extras')renderDialog();
  if(dialogState?.kind==='product')renderDialog();
 }
 function specList(p){
  const a=p.attrs||{},pairs=[];
  if(a.current!=null)pairs.push([tr('current'),a.current+' A']);
  if(a.voltage!=null)pairs.push([tr('voltage'),a.voltage+' kV']);
  if(a.poles!=null)pairs.push([tr('poles'),a.poles]);
  if(a.brand)pairs.push([tr('brand'),a.brand]);
  if(a.material)pairs.push([tr('material'),a.material]);
  if(a.sectionMin!=null||a.sectionMax!=null)pairs.push([tr('section'),(a.sectionMin??a.sectionMax)+(a.sectionMin!==a.sectionMax?'–'+(a.sectionMax??a.sectionMin):'')+' mm²']);
  if(!pairs.length)pairs.push([tr('model'),p.model||tr('unknown')]);
  return '<dl class="specs-list">'+pairs.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>';
 }
 function renderDialog(){
  if(!dialogState)return;const el=$('#dialog-content'),{kind,id}=dialogState;
  if(kind==='demo'||kind==='installed'){
   const item=kind==='installed'?state.items.find(i=>i.id===id):null,d=C.BY_ID[item?.sku||id];
   if(!d){closeDialog();return;}
   let controls='';
   if(item){
    controls='<div class="detail-section"><h3>'+esc(tr('moveTitle'))+'</h3><div class="dialog-fields"><label class="field"><span>'+esc(tr('rail'))+'</span><select id="move-row">'+Array.from({length:state.capacity/12},(_,row)=>'<option value="'+row+'" '+(row===item.row?'selected':'')+'>'+esc(tr('rail'))+' '+(row+1)+'</option>').join('')+'</select></label><label class="field"><span>'+esc(tr('slot'))+'</span><select id="move-slot"></select></label></div><button id="move-confirm" type="button" class="outline-btn">'+esc(tr('move'))+'</button></div><div class="detail-section"><h3>'+esc(tr('replaceTitle'))+'</h3><label class="field"><span class="sr-only">'+esc(tr('replaceTitle'))+'</span><select id="replace-sku">'+C.devices.filter(v=>v.id!==d.id).map(v=>'<option value="'+v.id+'">'+esc(title(v))+' · '+v.slots+' '+esc(tr('module'))+'</option>').join('')+'</select></label><div class="dialog-actions"><button type="button" class="outline-btn" id="replace-confirm">'+esc(tr('replace'))+'</button><button type="button" class="outline-btn danger-btn" data-remove-item="'+esc(item.id)+'">'+esc(tr('remove'))+'</button></div></div>';
   }else{
    controls='<div class="dialog-actions"><button type="button" class="primary-btn" data-dialog-install="'+d.id+'" '+(C.findSpace(state,d.id,activeRow)?'':'disabled')+'>'+icon('plus')+esc(tr('add'))+'</button></div>';
   }
   el.innerHTML='<div class="dialog-grid"><div class="dialog-art"><img src="'+moduleImg(d)+'" alt="'+esc(title(d))+'"></div><div class="dialog-info"><span class="mini-label">'+esc(tr('moduleDetail'))+'</span><h2 id="dialog-heading">'+esc(title(d))+'</h2><p class="dialog-rating">'+esc(d.rating)+' · '+d.slots+' '+esc(tr('module'))+'</p><p class="dialog-desc">'+esc(loc(d.desc))+'</p>'+controls+'<p class="dialog-note">'+esc(tr('visualNote'))+'</p></div></div>';
   if(item)populateSlots(item,Number($('#move-row').value),item.slot);
  }else if(kind==='product'){
   const p=productMap.get(Number(id));if(!p){closeDialog();return;}
   const qty=state.extras.find(e=>e.id===p.id)?.qty||0;
   el.innerHTML='<div class="dialog-grid"><div class="dialog-art"><img src="'+productImg(p)+'" alt="'+esc(title(p))+'"></div><div class="dialog-info"><span class="mini-label">'+esc(categoryName(p.category))+'</span><h2 id="dialog-heading">'+esc(title(p))+'</h2><p class="dialog-rating">'+esc(p.model||'BART ENERGY')+'</p><p class="dialog-desc">'+esc(loc(p.description))+'</p><div class="detail-section"><h3>'+esc(tr('specifications'))+'</h3>'+specList(p)+'</div><div class="dialog-actions"><button type="button" class="primary-btn" data-extra-add="'+p.id+'">'+icon('plus')+esc(tr('addExtra'))+(qty?' · '+qty:'')+'</button></div><p class="dialog-note">'+esc(tr('outsideHint'))+' '+esc(tr('snapshotNote'))+'</p></div></div>';
  }else if(kind==='extras'){
   el.innerHTML='<h2 id="dialog-heading">'+esc(tr('outside'))+'</h2><p class="dialog-desc">'+esc(tr('outsideHint'))+'</p><div class="extra-dialog-list">'+(state.extras.length?state.extras.map(e=>{const p=productMap.get(e.id);return '<div class="extra-line"><img src="'+productImg(p)+'" alt=""><b>'+esc(title(p))+'</b><div class="qty-step"><button type="button" data-extra-minus="'+e.id+'" aria-label="'+esc(tr('remove')+' '+title(p))+'">'+icon('minus')+'</button><b>'+e.qty+'</b><button type="button" data-extra-add="'+e.id+'" aria-label="'+esc(tr('addExtra')+' '+title(p))+'">'+icon('plus')+'</button></div></div>';}).join(''):'<p>'+esc(tr('emptyList'))+'</p>')+'</div>';
  }
 }
 function populateSlots(item,row,prefer=null){
  let options=[];for(let slot=0;slot<12;slot++)if(C.canFit(state,item.sku,row,slot,item.id))options.push(slot);
  const el=$('#move-slot'),size=C.BY_ID[item.sku].slots;
  el.innerHTML=options.length?options.map(slot=>'<option value="'+slot+'" '+(slot===prefer?'selected':'')+'>'+(slot+1)+(size>1?'–'+(slot+size):'')+'</option>').join(''):'<option value="">—</option>';
  $('#move-confirm').disabled=!options.length;
 }
 let dialogInvoker=null;
 function openDialog(kind,id){dialogState={kind,id};dialogInvoker=document.activeElement;renderDialog();const dlg=$('#detail-dialog');if(!dlg.open)dlg.showModal();$('#close-dialog').focus({preventScroll:true});}
 function closeDialog(){const dlg=$('#detail-dialog');if(dlg.open)dlg.close();else dialogState=null;}
 $('#detail-dialog').addEventListener('close',()=>{dialogState=null;if(dialogInvoker?.isConnected)dialogInvoker.focus({preventScroll:true});dialogInvoker=null;});
 $('#detail-dialog').addEventListener('click',e=>{if(e.target===$('#detail-dialog'))closeDialog();});
 const fold=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[\s\p{P}\p{S}]+/gu,' ').trim();
 const compact=s=>fold(s).replace(/\s/g,'').replace(/[авекмнорстух]/g,c=>({'а':'a','в':'b','е':'e','к':'k','м':'m','н':'h','о':'o','р':'p','с':'c','т':'t','у':'y','х':'x'})[c]||c);
 function searchMatch(p){
  if(!search.trim())return true;
  const source=[...Object.values(p.title||{}),p.model,...Object.values(p.attrs||{}),categoryName(p.category)].join(' ');
  const hay=fold(source),flat=compact(source),q=fold(search);
  return q.split(' ').filter(Boolean).every(w=>hay.includes(w)||flat.includes(compact(w)));
 }
 function priceText(p){return Number(p.price)>0?num(p.price)+' '+tr('priceDemo'):tr('priceRequest');}
 function renderCatalogue(){
  const filtered=products.filter(p=>(!catalogCategory||String(p.category)===catalogCategory)&&searchMatch(p));
  setText('#catalog-count',tr('found')+' '+filtered.length);$('#catalog-empty').hidden=filtered.length!==0;
  $('#catalog-grid').innerHTML=filtered.slice(0,visibleLimit).map(p=>{
   const qty=state.extras.find(e=>e.id===p.id)?.qty||0;
   return '<article class="product-card"><button class="product-visual" type="button" data-product="'+p.id+'" aria-label="'+esc(tr('details')+' '+title(p))+'"><img src="'+productImg(p)+'" alt="'+esc(title(p))+'" loading="lazy" decoding="async"><span class="category-tag">'+esc(categoryName(p.category))+'</span></button><div class="product-info"><span class="product-code">'+esc(p.model||'BART / '+String(p.id).padStart(3,'0'))+'</span><button type="button" class="product-title" data-product="'+p.id+'">'+esc(title(p))+'</button><div class="product-bottom"><span class="product-price">'+esc(priceText(p))+'</span><button type="button" class="product-add'+(qty?' in-list':'')+'" data-extra-add="'+p.id+'" aria-label="'+esc(tr('addExtra')+' '+title(p)+(qty?' ('+qty+')':''))+'" title="'+esc(tr('addExtra'))+'">'+(qty?qty:icon('plus'))+'</button></div></div></article>';
  }).join('');
  $('#load-more').hidden=filtered.length<=visibleLimit;
 }
 function renderCatalogCategories(){
  $('#catalog-category').innerHTML='<option value="">'+esc(tr('allCategories'))+'</option>'+D.categories.map(c=>'<option value="'+c.id+'">'+esc(loc(c.name))+'</option>').join('');
  $('#catalog-category').value=catalogCategory;
 }
 function switchLanguage(next){
  if(!['ru','kg','en'].includes(next)||next===lang)return;
  lang=next;renderStatic();renderCategories();renderAll({scene:false});renderCatalogCategories();renderCatalogue();save();if(dialogState)renderDialog();
 }
 function rowsForExport(){
  const rows=[...state.items].sort((a,b)=>a.row-b.row||a.slot-b.slot).map(i=>{const d=C.BY_ID[i.sku];return[title(d),d.rating,1,d.slots,tr('rail')+' '+(i.row+1)+' / '+(i.slot+1)+'–'+(i.slot+d.slots)];});
  for(const e of state.extras){const p=productMap.get(e.id);if(p)rows.push([title(p),p.model||'',e.qty,'—',tr('outside')]);}
  return rows;
 }
 function exportCsv(){
  if(!rowsForExport().length){notify('emptyExport','',true);return;}
  const headers=['product','model','quantity','modules','placement'].map(tr);
  const csv=C.csv(state,lang,products,headers),blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='BART-BOX'+state.capacity+'-equipment.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);notify('exportDone');
 }
 async function copyList(){
  const s=C.stats(state),rows=rowsForExport();
  if(!rows.length){notify('emptyExport','',true);return;}
  const text='BART / BOX '+s.total+' — '+s.used+'/'+s.total+' '+tr('capacityUnit')+'\n'+rows.map(r=>r[0]+' | '+r[1]+' × '+r[2]+' | '+r[4]).join('\n')+'\n\n'+tr('visualNote');
  let ok=false;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);ok=true;}else throw Error();}
  catch{try{const e=document.createElement('textarea');e.value=text;e.style.cssText='position:fixed;opacity:0;left:0;top:0';document.body.append(e);e.select();ok=document.execCommand('copy');e.remove();}catch{}}
  notify(ok?'copied':'copyFail','',!ok);
 }
 function printList(){
  const s=C.stats(state),rows=rowsForExport(),head=['product','model','quantity','modules','placement'].map(tr);
  if(!rows.length){notify('emptyExport','',true);return;}
  $('#print-area').innerHTML='<h1>'+esc(tr('printTitle'))+'</h1><p>BART / BOX '+state.capacity+' · '+s.used+'/'+s.total+' '+esc(tr('capacityUnit'))+'</p><table><thead><tr>'+head.map(v=>'<th>'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table><p>'+esc(tr('visualNote'))+' '+esc(tr('snapshotNote'))+'</p>';
  window.print();
 }
 document.addEventListener('click',e=>{
  const btn=e.target.closest('button');if(!btn||btn.disabled)return;
  const d=btn.dataset;
  if(d.lang){switchLanguage(d.lang);return;}
  if(d.category){activeCategory=d.category;renderCategories();renderModules();return;}
  if(d.install){const sku=d.install;addModule(sku);const next=$('[data-install="'+sku+'"]');if(next&&!next.disabled)next.focus({preventScroll:true});return;}
  if(d.demo){openDialog('demo',d.demo);return;}
  if(d.dialogInstall){addModule(d.dialogInstall,true);return;}
  if(d.rail!=null){activeRow=Number(d.rail);selectedId=null;renderRails();renderModules();renderSelection();updateScene();return;}
  if(d.selectItem){chooseItem(d.selectItem);return;}
  if(d.removeItem){removeModule(d.removeItem);return;}
  if(d.editItem){openDialog('installed',d.editItem);return;}
  if(d.product){openDialog('product',d.product);return;}
  if(d.extraAdd){setExtra(d.extraAdd,1);return;}
  if(d.extraMinus){setExtra(d.extraMinus,-1);return;}
  if('extras' in d){openDialog('extras',null);return;}
  switch(btn.id){
   case'undo':undo();break;case'redo':redo();break;
   case'door-toggle':door=!door;if(!door)exploded=false;renderRails();updateScene();break;
   case'explode-toggle':exploded=!exploded;door=true;renderRails();if(exploded)viewer?.explodeView();else viewer?.reset();updateScene();break;
   case'view-front':viewer?.front();break;case'view-reset':viewer?.reset();break;case'zoom-in':viewer?.zoom(1);break;case'zoom-out':viewer?.zoom(-1);break;
   case'clear-build':commit({...state,items:[]},{selected:null,key:'cleared'});break;
   case'close-dialog':closeDialog();break;
   case'export':exportCsv();break;case'copy-list':copyList();break;case'print-list':printList();break;
   case'load-more':visibleLimit+=8;renderCatalogue();break;
   case'reset-catalog':search='';catalogCategory='';visibleLimit=8;$('#catalog-search').value='';$('#catalog-category').value='';renderCatalogue();break;
   case'menu-toggle':{const menu=$('#mobile-nav'),open=menu.hidden;menu.hidden=!open;btn.setAttribute('aria-expanded',String(open));break;}
   case'move-confirm':{
    if(dialogState?.kind!=='installed')break;
    const slot=Number($('#move-slot').value),row=Number($('#move-row').value),r=C.move(state,dialogState.id,row,slot);
    if(!r.ok){notify(r.reason,'',true);break;}activeRow=row;door=true;exploded=false;commit(r.state,{selected:r.item.id,animation:r.item.id,key:'moved'});closeDialog();break;
   }
   case'replace-confirm':{
    if(dialogState?.kind!=='installed')break;
    const r=C.replace(state,dialogState.id,$('#replace-sku').value);if(!r.ok){notify(r.reason,'',true);break;}
    activeRow=r.item.row;door=true;exploded=false;commit(r.state,{selected:r.item.id,animation:r.item.id,key:'replaced'});closeDialog();break;
   }
  }
 });
 $('#capacity').addEventListener('change',e=>{
  const r=C.resize(state,Number(e.target.value));if(!r.ok){e.target.value=String(state.capacity);notify(r.reason,'',true);return;}door=true;exploded=false;commit(r.state,{selected:null});
 });
 $('#preset-select').addEventListener('change',e=>{
  if(e.target.value==='custom')return;
  const name=e.target.value,next=C.preset(name,state.capacity);door=true;exploded=false;activeRow=0;commit({...next,extras:state.extras},{selected:null,key:name==='empty'?'cleared':'presetLoaded'});presetName=name;$('#preset-select').value=name;
 });
 $('#catalog-search').addEventListener('input',e=>{search=e.target.value;visibleLimit=8;renderCatalogue();});
 $('#catalog-category').addEventListener('change',e=>{catalogCategory=e.target.value;visibleLimit=8;renderCatalogue();});
 $('#detail-dialog').addEventListener('change',e=>{if(e.target.id==='move-row'&&dialogState?.kind==='installed'){const item=state.items.find(i=>i.id===dialogState.id);if(item)populateSlots(item,Number(e.target.value));}});
 $$('#mobile-nav a').forEach(a=>a.addEventListener('click',()=>{$('#mobile-nav').hidden=true;$('#menu-toggle').setAttribute('aria-expanded','false');}));
 if(typeof IntersectionObserver!=='undefined'){
  const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting)$$('.desktop-nav a').forEach(a=>a.classList.toggle('nav-current',a.getAttribute('href')==='#'+entry.target.id));},{rootMargin:'-20% 0px -57% 0px'});
  ['constructor','catalog','about'].forEach(id=>observer.observe($('#'+id)));
 }
 renderStatic();renderCategories();renderCatalogCategories();renderCatalogue();renderAll({scene:false});
 if(window.PanelViewer){viewer=PanelViewer.mount($('#stage'),{onPick:chooseItem,onMode:m=>{viewMode=m;paintMode();}});updateScene();}
 save();
})();
