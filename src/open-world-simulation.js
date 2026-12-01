// Persistent settlements, timed events, exploration rewards and regional economy.
export const WORLD_SIM_DAY_SECONDS = 240;
export const WORLD_DISCOVERIES = [
 {id:'broken-bridge',name:'สะพานแตก',x:-135,z:40,radius:12,reward:{gold:20,xp:35},message:'พบเส้นทางลัดเก่าที่เชื่อมสองฝั่งหุบเขา'},
 {id:'forgotten-crypt',name:'สุสานที่ถูกลืม',x:-30,z:-150,radius:13,reward:{crystals:1,xp:45},message:'ค้นพบทางเข้าสุสานโบราณใต้รากไม้'},
 {id:'watchers-ridge',name:'สันเขาผู้เฝ้ามอง',x:205,z:135,radius:14,reward:{gold:30,xp:50},message:'มองเห็นเส้นทางและเมืองไกลสุดขอบฟ้า'},
 {id:'sunken-camp',name:'ค่ายที่จมหาย',x:115,z:205,radius:12,reward:{crystals:1,xp:40},message:'พบร่องรอยค่ายเดินทางที่ถูกน้ำท่วม'},
 {id:'ashen-observatory',name:'หอดูดาวเถ้าถ่าน',x:-225,z:-175,radius:15,reward:{gold:40,xp:60},message:'ค้นพบหอดูดาวร้างและบันทึกดวงดาว'},
 {id:'old-mine-road',name:'ถนนเหมืองเก่า',x:235,z:-55,radius:12,reward:{gold:25,xp:35},message:'พบเส้นทางขนแร่ที่ถูกปิดตายมานาน'}
];
const TOWNS=[
 {id:'ravenhold',name:'ราเวนโฮลด์',x:-45,z:-45},{id:'varnhal',name:'วาร์นฮัล',x:160,z:50},
 {id:'ashford',name:'แอชฟอร์ด',x:45,z:-50},{id:'grimmoor',name:'กริมมัวร์',x:55,z:0},
 {id:'duskvale',name:'ดัสก์เวล',x:42,z:50},{id:'blackmere',name:'แบล็กเมียร์',x:-48,z:42},
 {id:'thornwick',name:'ธอร์นวิก',x:-150,z:-40},{id:'wolfden',name:'วูล์ฟเดน',x:50,z:-200},
 {id:'mirefall',name:'มิเรฟอลล์',x:-50,z:205}
];
const EVENTS=[
 {id:'supplies',title:'ขบวนเสบียงมาถึง',message:'เสบียงเพิ่มขึ้น ราคาตลาดลดลง',supply:12,danger:-2,price:-.12},
 {id:'bandits',title:'ข่าวโจรปล้นเส้นทาง',message:'สินค้าขาดแคลนและราคาสูงขึ้น',supply:-10,danger:8,price:.14},
 {id:'craft-fair',title:'งานช่างฝีมือ',message:'วัสดุและสินค้าช่างราคาถูกลง',supply:6,danger:-1,price:-.08},
 {id:'peaceful',title:'วันสงบในเมือง',message:'ผู้คนกลับมาทำกิจวัตรตามปกติ',supply:2,danger:-3,price:0}
];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function fresh(){return{day:0,elapsed:0,discovered:[],eventHistory:[],settlements:Object.fromEntries(TOWNS.map(t=>[t.id,{prosperity:50,supplies:50,danger:10,lastEventDay:-1}]))};}
function sanitize(raw){
 const s=fresh();if(!raw||typeof raw!=='object'||Array.isArray(raw))return s;
 s.day=Math.max(0,Math.floor(Number(raw.day)||0));s.elapsed=clamp(Number(raw.elapsed)||0,0,WORLD_SIM_DAY_SECONDS);
 s.discovered=Array.isArray(raw.discovered)?[...new Set(raw.discovered.filter(id=>WORLD_DISCOVERIES.some(d=>d.id===id)))]:[];
 s.eventHistory=Array.isArray(raw.eventHistory)?raw.eventHistory.filter(e=>e&&typeof e.id==='string').slice(-40):[];
 for(const t of TOWNS){const v=raw.settlements?.[t.id];if(!v)continue;s.settlements[t.id]={prosperity:clamp(Math.round(Number(v.prosperity)||0),0,100),supplies:clamp(Math.round(Number(v.supplies)||0),0,100),danger:clamp(Math.round(Number(v.danger)||0),0,100),lastEventDay:Number.isFinite(Number(v.lastEventDay))?Math.floor(Number(v.lastEventDay)):-1};}
 return s;
}
export function createOpenWorldSimulation(state,callbacks={}){
 if(!state||typeof state!=='object')throw new TypeError('gameState is required');
 const notify=typeof callbacks.notify==='function'?callbacks.notify:()=>{};
 const reward=typeof callbacks.reward==='function'?callbacks.reward:()=>{};
 state.worldSimulation=sanitize(state.worldSimulation);let currentTown=null,lastDiscovery=null;
 const townAt=(x,z)=>TOWNS.find(t=>Math.hypot(x-t.x,z-t.z)<=30)||null;
 function market(t){
  const s=state.worldSimulation,condition=t?s.settlements[t.id]:null;
  const scarcity=condition?(50-condition.supplies)*.0025:.04;
  const danger=condition?condition.danger*.001:.03;
  const prosperity=condition?(50-condition.prosperity)*.001:0;
  const daily=Math.sin((s.day+1)*1.73)*.025;
  state.marketModifier=clamp(scarcity+danger+prosperity+daily,-.25,.35);state.marketTown=t?.id||null;
 }
 function townEvent(t){
  const s=state.worldSimulation,c=s.settlements[t.id];if(c.lastEventDay===s.day)return;
  const e=EVENTS[(s.day+TOWNS.findIndex(v=>v.id===t.id))%EVENTS.length];c.lastEventDay=s.day;
  c.supplies=clamp(c.supplies+e.supply,0,100);c.danger=clamp(c.danger+e.danger,0,100);c.prosperity=clamp(c.prosperity+(e.supply>0?2:-1),0,100);
  s.eventHistory.push({id:e.id,townId:t.id,day:s.day});s.eventHistory=s.eventHistory.slice(-40);
  notify({type:'town-event',title:e.title,message:t.name+' · '+e.message,town:t,event:e});
 }
 function update(dt,x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z))return;
  const s=sanitize(state.worldSimulation);s.elapsed+=clamp(Number(dt)||0,0,1);
  while(s.elapsed>=WORLD_SIM_DAY_SECONDS){s.elapsed-=WORLD_SIM_DAY_SECONDS;s.day++;for(const t of TOWNS){const c=s.settlements[t.id];c.supplies=clamp(c.supplies-2,0,100);c.danger=clamp(c.danger+(c.supplies<20?2:-1),0,100);}}
  state.worldSimulation=s;const t=townAt(x,z);
  if(t){if(currentTown!==t.id){currentTown=t.id;notify({type:'settlement',title:'เข้าสู่ '+t.name,message:'สภาพเมืองและราคาตลาดเปลี่ยนตามเหตุการณ์โลก',town:t});}townEvent(t);}else currentTown=null;
  market(t);
  const d=WORLD_DISCOVERIES.find(v=>Math.hypot(x-v.x,z-v.z)<=v.radius);
  if(!d){lastDiscovery=null;return;}if(lastDiscovery===d.id)return;lastDiscovery=d.id;if(s.discovered.includes(d.id))return;
  s.discovered.push(d.id);state.worldSimulation=s;reward(d.reward);notify({type:'discovery',title:'ค้นพบ: '+d.name,message:d.message,site:d});
 }
 return{update,serialize:()=>JSON.parse(JSON.stringify(state.worldSimulation)),getSettlement:id=>state.worldSimulation.settlements[id]||null,getMarketModifier:()=>Number(state.marketModifier)||0,getDiscovered:()=>[...state.worldSimulation.discovered]};
}
