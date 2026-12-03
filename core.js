/* BART / Cabinet Studio — pure, deterministic module placement. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PanelCore=api;
})(globalThis,()=>{
 'use strict';
 const labels=(ru,en,kg)=>({ru,en,kg});
 const groups=[
  {id:'all',icon:'grid',name:labels('Все элементы','All modules','Бардык модулдар')},
  {id:'breakers',icon:'breaker',name:labels('Автоматы','Circuit breakers','Автоматтар')},
  {id:'protection',icon:'shield',name:labels('Защита','Protection','Коргоо')},
  {id:'control',icon:'control',name:labels('Управление','Control','Башкаруу')},
  {id:'measurement',icon:'meter',name:labels('Учёт и питание','Metering & supply','Эсеп жана кубат')},
  {id:'terminals',icon:'terminal',name:labels('Клеммы','Terminals','Клеммалар')}
 ];
 const dev=(id,group,kind,slots,rating,title,desc,extra={})=>({id,group,kind,slots,rating,title,desc,...extra});
 const devices=[
  dev('mcb16','breakers','breaker',1,'C16 · 1P',labels('Автомат 1P 16 А','Circuit breaker 1P 16 A','Автомат 1P 16 A'),labels('Условная однополюсная модульная модель.','Illustrative single-pole module.','Бир полюстуу шарттуу модуль.'),{poles:1,mark:'C16',tone:'yellow'}),
  dev('mcb25','breakers','breaker',3,'C25 · 3P',labels('Автомат 3P 25 А','Circuit breaker 3P 25 A','Автомат 3P 25 A'),labels('Трёхполюсная модель для демонстрации компоновки.','Three-pole layout illustration.','Үч полюстуу жайгаштыруу үлгүсү.'),{poles:3,mark:'C25',tone:'black'}),
  dev('mcb10','breakers','breaker',1,'C10 · 1P',labels('Автомат 1P 10 А','Circuit breaker 1P 10 A','Автомат 1P 10 A'),labels('Компактный корпус на одно место.','Compact one-slot housing.','Бир орундуу компакттуу корпус.'),{poles:1,mark:'C10',tone:'black'}),
  dev('rcd40','protection','rcd',2,'40 А · 30 mA',labels('УЗО 2P 40 А','RCD 2P 40 A','УЗО 2P 40 A'),labels('Демонстрационная модель с кнопкой тестирования.','Illustrative module with a test button.','Текшерүү баскычы бар шарттуу модуль.'),{poles:2,mark:'40A'}),
  dev('rcbo16','protection','rcd',2,'C16 · 30 mA',labels('Диф. автомат C16','RCBO C16','Диф. автомат C16'),labels('Условный корпус дифференциального автомата.','Illustrative residual-current breaker.','Дифференциалдык автоматтын үлгүсү.'),{poles:2,mark:'C16',tone:'yellow'}),
  dev('spd2','protection','spd',2,'T2 · 2P',labels('ОПН, модульный T2','Surge protection T2','T2 импульстук коргоо'),labels('Два условных модуля защиты от перенапряжения.','Two illustrative surge protection modules.','Ашыкча чыңалуудан коргоонун эки үлгүсү.'),{poles:2,mark:'T2'}),
  dev('switch63','control','switch',2,'63 А · 2P',labels('Выключатель 2P 63 А','Isolator 2P 63 A','Ажыраткыч 2P 63 A'),labels('Условный вводной выключатель с жёлтой рукояткой.','Illustrative isolator with yellow handle.','Сары туткалуу шарттуу ажыраткыч.'),{poles:2,mark:'63A'}),
  dev('cont25','control','contactor',2,'25 А · 2P',labels('Контактор 2P 25 А','Contactor 2P 25 A','Контактор 2P 25 A'),labels('Компактная модель модульного контактора.','Compact illustrative modular contactor.','Модулдук контактордун үлгүсү.'),{poles:2,mark:'25A'}),
  dev('cont40','control','contactor',4,'40 А · 4P',labels('Контактор 4P 40 А','Contactor 4P 40 A','Контактор 4P 40 A'),labels('Четырёхполюсное устройство для размещения на рейке.','Four-pole module for layout.','Рейкага жайгашуучу төрт полюстуу үлгү.'),{poles:4,mark:'40A'}),
  dev('meter4','measurement','meter',4,'3P · 4M',labels('Счётчик, 3 фазы','Three-phase meter','Үч фазалуу эсептегич'),labels('Демонстрационная модель цифрового индикатора.','Illustrative digital metering module.','Санарип эсептегичтин үлгүсү.'),{poles:4,mark:'kWh'}),
  dev('psu2','measurement','power',2,'24 V DC',labels('Блок питания 24 В','Power supply 24 V','Кубат булагы 24 В'),labels('Условная модель источника питания на рейке.','Illustrative rail-mounted power supply.','Рейкадагы кубат булагынын үлгүсү.'),{poles:2,mark:'24V'}),
  dev('terminal1','terminals','terminal',1,'1M · PE',labels('Клемма, 1 модуль','Terminal, 1 module','Клемма, 1 модуль'),labels('Компактная условная клемма для макета.','Compact illustrative terminal.','Макет үчүн компакттуу клемма.'),{poles:1,mark:'PE'})
 ];
 const BY_ID=Object.fromEntries(devices.map(d=>[d.id,d]));
 const WIDTH=12,capacities=[24,36,48];
 let uid=0;
 function nextId(state){let id;do{id='m'+Date.now().toString(36)+'-'+(++uid).toString(36);}while(state.items.some(i=>i.id===id));return id;}
 const count=s=>s.items.reduce((sum,i)=>sum+(BY_ID[i.sku]?.slots||0),0);
 const empty=(capacity=36)=>({version:1,capacity:capacities.includes(capacity)?capacity:36,items:[],extras:[]});
 function occupancy(state,except=''){
  const rows=Array.from({length:state.capacity/WIDTH},()=>Array(WIDTH).fill(null));
  for(const i of state.items){const d=BY_ID[i.sku];if(!d||i.id===except||!rows[i.row])continue;for(let j=i.slot;j<i.slot+d.slots&&j<WIDTH;j++)rows[i.row][j]=i.id;}
  return rows;
 }
 function canFit(state,sku,row,slot,except=''){
  const d=BY_ID[sku],r=occupancy(state,except)[row];
  return Boolean(d&&r&&Number.isInteger(slot)&&slot>=0&&slot+d.slots<=WIDTH&&r.slice(slot,slot+d.slots).every(x=>!x));
 }
 function findSpace(state,sku,row=null,start=null,except=''){
  const d=BY_ID[sku];if(!d)return null;
  const grid=occupancy(state,except);
  const rows=Number.isInteger(row)&&grid[row]?[row,...grid.map((_,i)=>i).filter(i=>i!==row)]:grid.map((_,i)=>i);
  if(Number.isInteger(start)&&Number.isInteger(row)&&canFit(state,sku,row,start,except))return{row,slot:start};
  for(const r of rows)for(let slot=0;slot<=WIDTH-d.slots;slot++)if(grid[r].slice(slot,slot+d.slots).every(x=>!x))return{row:r,slot};
  return null;
 }
 function add(state,sku,row=null,slot=null){
  const place=findSpace(state,sku,row,slot);if(!place)return{ok:false,reason:'noRoom',state};
  const item={id:nextId(state),sku,...place};return{ok:true,item,state:{...state,items:[...state.items,item]}};
 }
 function remove(state,id){const i=state.items.find(x=>x.id===id);return i?{ok:true,item:i,state:{...state,items:state.items.filter(x=>x.id!==id)}}:{ok:false,reason:'noItem',state};}
 function move(state,id,row,slot=null){
  const item=state.items.find(x=>x.id===id);if(!item)return{ok:false,reason:'noItem',state};
  const grid=occupancy(state,id),d=BY_ID[item.sku];
  if(!grid[row])return{ok:false,reason:'noRoom',state};
  let s=slot;
  if(s===null)s=grid[row].findIndex((_,i)=>i<=WIDTH-d.slots&&grid[row].slice(i,i+d.slots).every(x=>!x));
  if(!canFit(state,item.sku,row,s,id))return{ok:false,reason:'noRoom',state};
  const moved={...item,row,slot:s};return{ok:true,item:moved,state:{...state,items:state.items.map(x=>x.id===id?moved:x)}};
 }
 function replace(state,id,sku){
  const item=state.items.find(x=>x.id===id);if(!item)return{ok:false,reason:'noItem',state};
  const place=findSpace(state,sku,item.row,item.slot,id);if(!place)return{ok:false,reason:'noRoom',state};
  const updated={...item,sku,...place};return{ok:true,item:updated,state:{...state,items:state.items.map(x=>x.id===id?updated:x)}};
 }
 function resize(state,capacity){
  if(!capacities.includes(capacity))return{ok:false,reason:'noRoom',state};
  if(capacity>=state.capacity||state.items.every(i=>i.row<capacity/WIDTH))return{ok:true,state:{...state,capacity}};
  // Repack only if every item fits. Try the old spatial order, then decreasing width.
  const original=[...state.items].sort((a,b)=>a.row-b.row||a.slot-b.slot);
  const orders=[original,[...original].sort((a,b)=>BY_ID[b.sku].slots-BY_ID[a.sku].slots)];
  for(const order of orders){
   let draft={...state,capacity,items:[]},ok=true;
   for(const item of order){
    const place=findSpace(draft,item.sku,Math.min(capacity/WIDTH-1,item.row),item.slot);
    if(!place){ok=false;break;}
    draft={...draft,items:[...draft.items,{...item,...place}]};
   }
   if(ok)return{ok:true,state:draft};
  }
  return{ok:false,reason:'shrink',state};
 }
 function preset(name='starter',capacity=36){
  let state=empty(capacity);
  if(name==='empty')return state;
  const base=name==='control'?
   [['switch63',0,0],['mcb25',0,3],['rcd40',0,7],['cont40',1,0],['cont25',1,5],['psu2',1,9],['terminal1',2,0],['terminal1',2,1],['terminal1',2,2]] :
   [['switch63',0,0],['rcd40',0,2],['mcb25',0,5],['mcb16',1,0],['mcb16',1,1],['mcb10',1,2],['cont40',1,4],['spd2',1,9],['meter4',2,0],['terminal1',2,5],['terminal1',2,6],['terminal1',2,7]];
  for(const [sku,row,slot] of base){
   const result=add(state,sku,Math.min(capacity/WIDTH-1,row),slot);if(result.ok)state=result.state;
  }
  return state;
 }
 function sanitize(raw,validExtras=null){
  if(!raw||!capacities.includes(Number(raw.capacity)))return null;
  let s=empty(Number(raw.capacity));const ids=new Set();
  for(const r of Array.isArray(raw.items)?raw.items.slice(0,48):[]){
   if(!r||typeof r.id!=='string'||r.id.length>80||ids.has(r.id)||!canFit(s,r.sku,r.row,r.slot))continue;
   ids.add(r.id);s.items.push({id:r.id,sku:r.sku,row:r.row,slot:r.slot});
  }
  for(const e of Array.isArray(raw.extras)?raw.extras.slice(0,100):[]){
   if(!e)continue;const id=Number(e.id),qty=Math.round(Number(e.qty));
   if(!Number.isInteger(id)||!Number.isFinite(qty)||qty<1||qty>99||validExtras&&!validExtras.has(id)||s.extras.some(v=>v.id===id))continue;
   s.extras.push({id,qty});
  }
  return s;
 }
 function extra(state,id,delta){
  const entries=[...state.extras],i=entries.findIndex(x=>x.id===Number(id));
  if(i<0&&delta>0)entries.push({id:Number(id),qty:1});
  else if(i>=0){const n=entries[i].qty+delta;if(n<=0)entries.splice(i,1);else entries[i]={...entries[i],qty:Math.min(99,n)};}
  return{...state,extras:entries};
 }
 function grouped(state){return devices.map(d=>({device:d,qty:state.items.filter(i=>i.sku===d.id).length})).filter(r=>r.qty);}
 function stats(state){const used=count(state);return{used,free:state.capacity-used,total:state.capacity,items:state.items.length,extras:state.extras.reduce((s,e)=>s+e.qty,0),percent:Math.round(used/state.capacity*100),rows:occupancy(state).map(r=>r.filter(Boolean).length)};}
 function csvCell(v){let s=String(v??'');if(/^[=+@-]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"';}
 function csv(state,lang,catalog,ui){
  const h=ui||['Название','Маркировка','Количество','Модули','Размещение'];
  const demo=lang==='ru'?'Условная модель — не проект':lang==='kg'?'Шарттуу модель — долбоор эмес':'Illustrative model — not a design';
  const outside=lang==='ru'?'Вне щита, снимок каталога':lang==='kg'?'Щиттен тышкары, демо каталог':'Outside panel, catalogue snapshot';
  const note=lang==='ru'?'Примечание':lang==='kg'?'Эскертүү':'Note';
  const rows=[[...h,note]];
  for(const i of [...state.items].sort((a,b)=>a.row-b.row||a.slot-b.slot)){const d=BY_ID[i.sku];rows.push([d.title[lang],d.rating,1,d.slots,(i.row+1)+' / '+(i.slot+1)+'–'+(i.slot+d.slots),demo]);}
  for(const e of state.extras){const p=catalog.find(p=>p.id===e.id);if(p)rows.push([p.title[lang]||p.title.ru,p.model||'',e.qty,'','—',outside]);}
  return'\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n');
 }
 return {groups,devices,BY_ID,WIDTH,capacities,empty,occupancy,canFit,findSpace,add,remove,move,replace,resize,preset,sanitize,extra,grouped,stats,csv};
});
