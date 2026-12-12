'use strict';
/* =====================================================================
   TOBI — продукты по бюджету, меню и КБЖУ
   data.js: магазины, продукты, цены, рецепты, картинки
   app.js : расчёты + интерфейс
   ===================================================================== */

const IMG=n=>`img/${n}_3d.png`;
// #TOBI_ICONS — одна библиотека для всех экранов и тем.
const I={...window.TobiIcons};

/* ------------------------------ состояние ------------------------------ */
const DEF={budget:5000,days:7,city:'Москва',maxStores:2,snack:true,cook:'shared',prep:1,prepB:false,home:null,near:null,cityPresence:null,storeMode:'price',storeOrder:[],stores:{magnit:true,dixy:true,pyat:true,chizhik:true,svetofor:true,perek:true,vkusvill:true,azbuka:true,samokat:true,lavka:true,ozon:true,lenta:true,auchan:true,metro:true},tiers:{eco:true,mid:true,dlv:true,prem:false},
  family:[{name:'Я',sex:'m',age:30,weight:75,height:178,act:1.375,goal:'keep'}],
  ate:{},prefs:{},dislikes:[],likes:[],nodish:[],eatOff:[],baseOut:[],hideApprox:false,halalMode:'mark',productChoice:'economy',productBrands:'',kit:{stove:true,oven:true,mc:false,air:false,blender:false,micro:false},pantry:{sol:1000,sahar:500},prices:{},seed:1,
  onb:false,plan:null,bought:{},paid:{},shopMode:false,day:0,member:0,tab:'home',rf:'all',rs:'def',dirty:false,menuDirty:false};
const KEY='korzinka_v2';
let S;
try{S=Object.assign(structuredClone(DEF),JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){S=structuredClone(DEF)}
S.stores=Object.assign({},DEF.stores,S.stores);S.tiers=Object.assign({},DEF.tiers,S.tiers);
let storageNotice=false;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));document.dispatchEvent(new Event('tobi:data-saved'));return true}
  catch(e){if(!storageNotice){storageNotice=true;setTimeout(()=>toast('Настройки не сохранятся после закрытия. Проверьте место в браузере или режим приватности.','gear'),0)}return false}};
let WPV=false;      // мастер: показываем готовое меню после шага «Бюджет»
let WIZ=null;      // шаг мастера настройки или null
let SH=null;       // кеш расчёта корзины
let FEED=null;     // цены из prices.json (если файл есть рядом)

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* примерная цена (≈) — целыми рублями; копейки показываем только у цен с чека */
const rubR=v=>rub(Math.round(v));
const rub=v=>v.toLocaleString('ru-RU',{minimumFractionDigits:Number.isInteger(Math.round(v*100)/100)?0:2,maximumFractionDigits:2})+' ₽';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const plural=(n,a,b,c)=>{n=Math.abs(n)%100;const m=n%10;return n>10&&n<20?c:m>1&&m<5?b:m===1?a:c};
const AVC=['#7BC043','#F59E0B','#3B82F6','#EC4899','#8B5CF6','#14B8A6'];

function fmtQty(pid,g){
  if(pid==='yaytsa')return Math.max(1,Math.round(g/EGG))+' шт';
  const l=LIQ.has(pid);
  if(g>=1000)return (Math.round(g/100)/10).toString().replace('.',',')+(l?' л':' кг');
  return Math.max(5,Math.round(g/5)*5)+(l?' мл':' г');
}

/* ------------------------------ расчёты ------------------------------ */
/* Норма КБЖУ. Взрослым — формула Миффлина-Сан Жеора × активность; похудение −15 %, набор +15 %.
   Белок и жиры — от веса: похудение Б 2,0 г/кг, Ж 0,9 г/кг; поддержание Б 1,6, Ж 1,0; набор Б 1,8, Ж 1,0. Остаток калорий — углеводы.
   Страховка: если белок и жиры съедают больше 75 % калорий (большой вес при низкой норме), уменьшаем их пропорционально,
   чтобы углеводы не ушли в ноль. Детям до 15 — возрастная норма 20/30/50 %.
   Своя норма (m.custom), вписанная в профиле, главнее авторасчёта. */
const GOAL_GK={lose:[2.0,.9],keep:[1.6,1.0],gain:[1.8,1.0]};
function autoTarget(m){
  const a=+m.age||0;let k;
  if(a<15)k=a<=3?1200:a<=6?1600:a<=10?1950:(m.sex==='m'?2400:2150);
  else{k=(10*(+m.weight||70)+6.25*(+m.height||170)-5*a+(m.sex==='m'?5:-161))*(+m.act||1.375);k*=m.goal==='lose'?.85:m.goal==='gain'?1.15:1}
  k=Math.round(k/10)*10;
  if(a<15)return{kcal:k,p:Math.round(k*.2/4),f:Math.round(k*.3/9),c:Math.round(k*.5/4)};
  const w=+m.weight||70,[pk,fk]=GOAL_GK[m.goal]||GOAL_GK.keep;
  let p=w*pk,f=w*fk;const pf=p*4+f*9;
  if(pf>k*.75){const s=k*.75/pf;p*=s;f*=s}
  p=Math.round(p);f=Math.round(f);
  return{kcal:k,p,f,c:Math.max(0,Math.round((k-p*4-f*9)/4))};
}
function target(m){
  const c=m?.custom;
  if(c&&+c.kcal>0)return{kcal:Math.round(+c.kcal),p:Math.round(+c.p||0),f:Math.round(+c.f||0),c:Math.round(+c.c||0),custom:true};
  return autoTarget(m);
}
/* магазины, доступные пользователю: если указан адрес и рядом что-то нашлось — только сети в радиусе 3 км (+ доставка по городу) */
const nearOn=()=>!!(S.home&&S.home.scope!=='city'&&S.near&&typeof S.near==='object');
/* магазины: если указан дом — те, что карта нашла рядом (список города не важен);
   доставку можно включить всегда, но если не знаем, возит ли она в этот город, — только вручную (dlvOn) */
const nrm=t=>(t||'').toLowerCase().replace(/ё/g,'е').trim();
/* город и область дома: из адреса; у старых адресов город берём из подписи «улица · Город» */
const homeTown=()=>S.home?(S.home.town||(S.home.label||'').split(' · ').pop()):(S.city!=='Другой город'?S.city:'');
/* возит ли сервис доставки к нам: 'yes' / 'no' (нет в их списке) / '?' (город не знаем) */
function dlvStatus(s){const t=nrm(homeTown()),r=nrm(S.home&&S.home.region);if(!t&&!r)return '?';
  if((DLV_CITY[s]||[]).some(c=>nrm(c)===t)||(r&&(DLV_REGION[s]||[]).some(c=>nrm(c)===r)))return 'yes';
  return 'no'}
const dlvKnown=s=>dlvStatus(s)==='yes';
const dlvOk=s=>ST(s)!=='dlv'||dlvKnown(s)||!!(S.dlvOn&&S.dlvOn[s]);
let CITY_CACHE=null;
const cityStores=()=>{
 const key=[S.city,homeTown(),S.home?.scope,S.home?.region,S.near,S.cityPresence,FEED];
 if(CITY_CACHE&&key.every((v,i)=>v===CITY_CACHE.key[i]))return CITY_CACHE.value;
 const town=homeTown(),catalog=CITY[town]||(town?CITY['Другой город']:(CITY[S.city]||CITY['Другой город']));
 const checked=S.cityPresence&&!S.cityPresence.error&&nrm(S.cityPresence.town)===nrm(town)?S.cityPresence.stores:null;
 const offline=nearOn()?Object.keys(S.near):(checked||catalog.s).filter(id=>ST(id)!=='dlv');
 for(const id of ['lenta','auchan','perek','svetofor','lavka','pyat']){const regional=FEED?.sources?.[id];
 if(regional?.scope==='regional'&&regional.items>0&&TabiPriceFeed.sameContext(FEED.regionalContext,priceContext())&&(!nearOn()||Number.isFinite(regional.distance)&&regional.distance<=3000)&&!offline.includes(id))offline.push(id)}
 for(const id of ['pyat','azbuka','perek','magnit']){const source=FEED?.sources?.[id];if(source?.scope==='delivery_catalog'&&source.items>0&&TabiPriceFeed.sameContext(FEED.regionalContext,priceContext())&&!offline.includes(id))offline.push(id)}
 const value=SK.filter(id=>ST(id)==='dlv'?dlvKnown(id):offline.includes(id));CITY_CACHE={key,value};return value;
};
const storeRank=id=>{const order=Array.isArray(S.storeOrder)?S.storeOrder:[];const i=order.indexOf(id);return i<0?order.length+SK.indexOf(id):i};
const orderedStores=()=>cityStores().slice().sort((a,b)=>storeRank(a)-storeRank(b));
/* настоящие ли цены у магазина: есть свежий сбор (скрипт, расширение, файл) или пока только встроенные примерные.
   date — дата последнего обновления, how — откуда. Статус сети st (data.js): active — сборщик есть, soon — скоро */
const priceContext=()=>({city:homeTown()||S.city,lat:Number.isFinite(S.home?.lat)?S.home.lat:null,lon:Number.isFinite(S.home?.lon)?S.home.lon:null});
const feedCurrent=s=>!['regional','delivery_catalog'].includes(FEED?.sources?.[s]?.scope)||TabiPriceFeed.sameContext(FEED.regionalContext,priceContext());
const feedPrice=(pid,s)=>feedCurrent(s)?validPrice(FEED?.prices?.[pid]?.[s]):null;
function priceInfo(s){
  const u=S.priceSrc?.[s],f=feedCurrent(s)?FEED?.sources?.[s]:null,fd=f&&f.items!==0&&priceDate(f.date)?f:null;
  if(fd?.scope==='delivery_catalog'&&(!u||u.date<fd.date))return{live:true,date:fd.date,how:`Онлайн-цены · ${fd.city}${fd.locationMode==='city_sample'?' · пример точки в городе':''}. Доставка и сборы отдельно`,label:'Онлайн',regional:true,soon:false};
  if(fd?.scope==='regional'&&(!u||u.date<fd.date))return{live:true,date:fd.date,how:`${fd.how} · ${fd.city} · ${fd.address} · обычная цена`,label:fd.channel==='locc'?'Самовывоз':fd.channel==='delivery'?'Доставка':'Онлайн',regional:true,soon:false};
  if(fd?.scope==='catalog'&&(!u||u.date<fd.date))return{live:false,date:fd.date,how:'Автосбор открытой витрины; город не подтверждён',reference:true,soon:false};
  let date=null,how='';
  if(u&&(!fd||u.date>=fd.date)){date=u.date;how=u.how}else if(fd){date=fd.date;how='сборщик цен'}
  if(!date&&S.ext&&Object.values(S.ext).some(r=>r&&r[s]!=null)){date=new Date().toISOString().slice(0,10);how='расширение'}
  return{live:!!date,date,how,soon:STORES.find(x=>x.id===s)?.st==='soon'};
}
/* дата самых свежих НАСТОЯЩИХ цен: только источники, где что-то собралось (пустой запуск сборщика не считается) */
const feedDate=()=>Object.values(FEED?.sources||{}).filter(f=>f&&f.scope!=='catalog'&&f.items!==0&&f.date).map(f=>f.date).sort().pop()||'';
const dmy=d=>d?d.split('-').reverse().slice(0,2).join('.'):'';
/* значок у магазина: «Цены 08.11» или «Скоро» (цены примерные) */
const activeStores=()=>(S.storeMode==='priority'?orderedStores():SK).filter(s=>S.stores[s]&&S.tiers[ST(s)]&&cityStores().includes(s)&&dlvOk(s)&&(!S.hideApprox||priceInfo(s).live));
function validPrice(value){
  if(typeof value!=='number'&&(typeof value!=='string'||!value.trim()))return null;
  const p=Number(value);
  return Number.isSafeInteger(Math.round(p*100))&&p>=.01?p:null;
}
function price(pid,s){
  if(!cityStores().includes(s))return null;
  const o=S.prices[pid]?.[s];
  if(o==='-')return null;
  const override=validPrice(o)??validPrice(S.ext?.[pid]?.[s])??feedPrice(pid,s);
  if(override!=null)return override;
  const b=PROD[pid].base[s];
  return b==null?null:Math.round(b*CITY[S.city].k);
}
function unitMin(pid){
  let best=Infinity;
  activeStores().forEach(s=>{const p=price(pid,s);if(p!=null)best=Math.min(best,p/PROD[pid].pack)});
  return best===Infinity?null:best;
}
const recipePriceKnown=r=>Object.keys(r.ing).every(id=>unitMin(id)!=null||id==='voda');
const recipePriceLabel=(r,amount)=>recipePriceKnown(r)?'≈ '+rubR(amount):'Цена уточняется';
const rCost=r=>Object.entries(r.ing).reduce((a,[id,g])=>a+(unitMin(id)??0)*g,0);
/* продукты, которые нельзя: по предпочтениям («Без свинины»…) и «не люблю» */
// Generic exclusions cover every variant; old specific exclusions stay specific.
const FOOD_GROUPS={pelmeni:['pelmeni','pelmeni_kur'],sosiski:['sosiski','sosiski_kur'],farsh:['farsh','farsh_gov','farsh_kur']};
const FOOD_NAMES={pelmeni:'Пельмени · любые',sosiski:'Сосиски · любые',farsh:'Фарш · любой'};
const dislikedProduct=id=>S.dislikes.some(x=>x===id||(FOOD_GROUPS[x]||[]).includes(id));
const dietProduct=id=>PREFS.some(p=>S.prefs[p.id]&&ptags(id).some(t=>p.ex.includes(t)));
function toggleFood(id){
 const ids=FOOD_GROUPS[id]||[id];
 if(S.dislikes.includes(id))S.dislikes=S.dislikes.filter(x=>!ids.includes(x));
 else {S.dislikes=S.dislikes.filter(x=>!ids.includes(x));S.dislikes.push(id)}
 markDirty();resub();rerenderBody();
}
function uniqueDishes(list){const seen=new Set();return list.filter(r=>{const k=r.n.toLocaleLowerCase('ru').replace(/ё/g,'е').trim();if(seen.has(k))return false;seen.add(k);return true})}
function badProd(id){const ex=new Set();PREFS.forEach(p=>{if(S.prefs[p.id])p.ex.forEach(t=>ex.add(t))});
  return ptags(id).some(t=>ex.has(t))||dislikedProduct(id)}
/* «База на кухне» (соль, масло, сахар): считаем, что есть дома, пока человек не отметит «закончилось» */
const isBase=id=>BASE.includes(id)&&!(S.baseOut||[]).includes(id);
const canGet=id=>isBase(id)||unitMin(id)!=null||(S.pantry[id]||0)>0;
/* блюда не выкидываем, а подставляем замены: фарш → говяжий/куриный, свинина → говядина/курица и т. д. */
function resub(){
  const available=new Set(Object.keys(PROD).filter(canGet));
  applySubs(badProd,id=>available.has(id));
}
/* техника на кухне: без духовки запекаем в мультиварке; без плиты — тоже в мультиварке, кроме блинов */
const KIT=[['stove','Плита','варить, жарить'],['oven','Духовка','запекать'],['mc','Мультиварка','заменит духовку или плиту'],
  ['air','Аэрогриль','заменит духовку'],['blender','Блендер','пюре, взбить'],['micro','Микроволновка','разогреть, разморозить']];
const kit=()=>Object.assign({stove:true,oven:true,mc:false,air:false,blender:false,micro:false},S.kit);
function kitOk(r){const k=kit();
  if(r.need.oven&&!k.oven&&!k.mc&&!k.air)return false;
  if(r.need.stove&&!k.stove&&!(k.mc&&!r.pan))return false;
  return true}
function kitNote(r){const k=kit(),n=[];
  if(r.need.oven&&!k.oven)n.push(k.air?'Духовки нет, запекайте в аэрогриле. Температуру ставьте на 20 °C ниже, чем в рецепте, а время примерно на пятую часть меньше. Готовность проверьте.'
    :'Духовки нет, готовьте в мультиварке в режиме «Выпечка» примерно столько же, проверьте готовность.');
  if(/блендер/i.test(r.st)&&!k.blender)n.push('Блендера нет, разомните вилкой или толкушкой. Получится чуть грубее.');
  if(r.need.stove&&!k.stove)n.push('Плиты нет, готовьте в мультиварке: режимы «Жарка», «Тушение», «Суп» или «Каша».');
  return n.join(' ')}
function excluded(r){
  return r.blocked||!kitOk(r)||(S.nodish||[]).includes(r.id)||Object.keys(r.ing).some(badProd)||!Object.keys(r.ing).every(canGet);
}
/* «Что вы едите»: блюда каждого приёма пищи разбиты на привычные виды. Выключенный вид не попадает
   в этот приём (например, гречка с яйцом на завтрак). Вид определяем по названию блюда. */
const EAT={
  b:[['pan','Блины и оладьи','Сладкие и с сыром','x3',/блин|оладь|овсяноблин|манник|панкейк|вафл/i],
     ['curd','Творог и сырники','Запеканка, вареники','b4',/твор|сырник|вареник/i],
     ['egg','Омлет и яичница','','x5',/омлет|яичниц|шакшук|скрэмбл|фриттат/i],
     ['bread','Бутерброды и тосты','Гренки, горячие бутерброды','x7',/бутерброд|тост|гренк|брускет|крок|пита|лаваш/i],
     ['drink','Кефир с фруктами','','x10',/кефир|смузи|коктейл/i],
     ['porr','Каши','Овсянка, манка, рисовая','b1',/каш|овсянк|манн/i],
     ['grain','Крупа с яйцом','Гречка с яйцом и овощами','b14',/гречка с яйцом/i]],
  l:[['soup','Супы','Борщ, щи, куриный, уха','l1',/суп|борщ|щи |^щи|рассольник|уха|харчо|солянка|свекольник|рамен|минестроне|фаджоли/i],
     ['hot','Второе на обед','Мясо или рыба с гарниром','m4',/./]],
  d:[['light','Лёгкий ужин','Омлет, творог, оладьи','m13',/омлет|творож|вареник|кабачков|драник/i],
     ['salad','Сытные салаты','Винегрет, оливье','x44',/винегрет|оливье|салат/i],
     ['hot','Горячее с гарниром','Мясо, рыба, макароны','x42',/./]]
};
function eatCat(r,m){const L=EAT[m];if(!L)return null;const c=L.find(c=>c[4].test(r.n0||r.n));return c?c[0]:null}
const eatOk=(r,m)=>{const c=eatCat(r,m);return !c||!(S.eatOff||[]).includes(m+':'+c)};
function mealPool(allowed,m){return allowed.filter(r=>r.m.includes(m)&&eatOk(r,m))}
const allowedRecipes=()=>uniqueDishes(TabiPlans.recipes(RECIPES).filter(r=>!excluded(r)));
const mealsList=()=>S.snack?['b','l','d','s']:['b','l','d'];
const mealShare=()=>S.snack?{b:.25,l:.35,d:.3,s:.1}:{b:.28,l:.39,d:.33};
function rng(seed){let s=(seed*2654435761)>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return(s%100000)/100000}}
function cpk(r){let c=0;for(const[id,g] of Object.entries(r.ing)){c+=isBase(id)?0:(unitMin(id)??0)*g*((S.pantry[id]||0)>0?.3:1)}return c/Math.max(r.kcal,1)}
const facFor=(r,meal,targets)=>targets.map(t=>clamp(t.kcal*mealShare()[meal]/r.kcal,.4,2.5));
/* режим готовки: shared — общие блюда, у каждого своя граммовка; sep — каждому свои блюда */
const sepMode=()=>S.cook==='sep'&&S.family.length>1;
/* ---------- готовка впрок ----------
   prep = на сколько дней готовим за раз (1 — каждый день, 2 или 3). Больше 3 не даём: готовую еду
   держат в холодильнике 3–4 дня, берём с запасом. Впрок идут обед и ужин (и завтрак, если prepB). */
const PREP=()=>clamp(+S.prep||1,1,3);
const isPrep=m=>PREP()>1&&(m==='l'||m==='d'||(m==='b'&&S.prepB));
const cookDay=d=>d-d%PREP();
/* все приёмы одного «котла»: этот же приём пищи в дни от дня готовки */
function batchOf(di,mi){
  const x=S.plan.days[di].meals[mi];if(!x||!x.rid||!(x.prep||x.from!=null))return null;
  const cd=x.from!=null?x.from:di,out=[];
  for(let d=cd;d<S.plan.days.length;d++){const k=S.plan.days[d].meals.findIndex(y=>y.meal===x.meal&&y.who===x.who&&y.rid===x.rid&&(d===cd?y.prep:y.from===cd));if(k>=0)out.push([d,k])}
  return{cd,items:out};
}
const facOne=(r,meal,targets,j)=>targets.map((t,i)=>i===j?clamp(t.kcal*mealShare()[meal]/r.kcal,.4,2.5):0);
const facX=(x,targets)=>x.who!=null?facOne(RID[x.rid],x.meal,targets,x.who):facFor(RID[x.rid],x.meal,targets);
/* насколько блюдо подходит под цель: при похудении — больше белка и меньше жира, при наборе — больше белка */
function goalScore(r,goal){const ps=r.p*4/Math.max(r.kcal,1),fs=r.f*9/Math.max(r.kcal,1);return goal==='lose'?-4*ps+1.5*fs:goal==='gain'?-2*ps:0}

/* личные добавки: закрывают нехватку белка, не меняя общего меню семьи */
const ADDON={lose:['tvorog','kurica_file','kefir','yaytsa'],gain:['tvorog','yaytsa','kurica_file','moloko'],keep:['tvorog','yaytsa','kefir']};
const ADDCAP={tvorog:250,kurica_file:200,yaytsa:165,kefir:500,moloko:500};
const ADDTAG={tvorog:'dairy',kefir:'dairy',moloko:'dairy',yaytsa:'eggs',kurica_file:'chicken'};
const ADDWHEN={tvorog:'на перекус или завтрак',kefir:'на перекус или на ночь',moloko:'на перекус',yaytsa:'варёные, на перекус',kurica_file:'запечь к ужину'};
function addonOK(pid){const ex=new Set();PREFS.forEach(p=>{if(S.prefs[p.id])p.ex.forEach(t=>ex.add(t))});
  const k=kit();
  if((pid==='yaytsa'&&!k.stove&&!k.mc)||(pid==='kurica_file'&&!k.oven&&!k.mc))return false;
  return !ex.has(ADDTAG[pid])&&!dislikedProduct(pid)&&(unitMin(pid)!=null||(S.pantry[pid]||0)>0)}
function personalize(day,d,targets){
  day.extra=[];
  S.family.forEach((m,j)=>{
    if((+m.age||0)<15)return;
    const t=targets[j],c=(ADDON[m.goal]||ADDON.keep).filter(addonOK);if(!c.length)return;
    /* чередуем два главных продукта по дням, при нехватке белка добавляем следующий */
    const first=c[d%Math.min(2,c.length)],order=[first,...c.filter(x=>x!==first)].slice(0,2);
    const g={};order.forEach(pid=>g[pid]=0);
    for(let it=0;it<5;it++){
      let k=0,p=0;day.meals.forEach(x=>{if(!x.rid)return;const r=RID[x.rid];k+=r.kcal*x.fac[j];p+=r.p*x.fac[j]});
      order.forEach(pid=>{
        const P=PROD[pid],other=order.reduce((a,q)=>q===pid?a:a+g[q]*PROD[q].p/100,0);
        let v=clamp((t.p-p-other)/(P.p/100),0,ADDCAP[pid]);
        if(pid!==first&&g[first]<ADDCAP[first]-1)v=0;          // второй продукт — только если первого уже максимум
        g[pid]=pid==='yaytsa'?Math.round(v/EGG)*EGG:Math.round(v/10)*10;
      });
      const addK=order.reduce((a,q)=>a+g[q]*PROD[q].k/100,0);
      /* чтобы не перебрать калории, порции общих блюд для этого человека подстраиваем */
      const sc=clamp((t.kcal-addK)/Math.max(k,1),.5,1.6);
      day.meals.forEach(x=>{if(x.rid&&x.fac[j]>0)x.fac[j]=clamp(x.fac[j]*sc,.3,2.5)});
    }
    order.forEach(pid=>{if(g[pid]>=50)day.extra.push({j,pid,g:g[pid]})});
  });
}

/* Добор белка: после сборки дня считаем белок каждого взрослого. Недобор больше 15 % — меняем перекус
   (а если его нет или не помогло — ужин) на самое белковое блюдо того же приёма пищи (творог, яйца, курица, рыба, бобовые),
   но не дороже ~1,5 раза текущего и не дороже средней цены меню ×1,3 — чтобы не вылететь из бюджета.
   Блюда «впрок» и «из контейнера» не трогаем — их ест несколько дней подряд. Потом personalize добирает остаток добавками. */
function proteinFix(day,targets,allowed,C,med){
  const dayP=()=>{const t=S.family.map(()=>0);day.meals.forEach(x=>{if(!x.rid)return;const r=RID[x.rid];x.fac.forEach((f,j)=>{if(t[j]!=null)t[j]+=r.p*f})});return t};
  const done=new Set();
  for(const meal of ['s','d']){
    const P=dayP();
    const short=S.family.map((m,j)=>(+m.age||0)>=15&&P[j]<targets[j].p*.85);
    if(!short.some(Boolean))return;
    day.meals.forEach((x,k)=>{
      if(x.meal!==meal||!x.rid||x.from!=null||x.prep||done.has(k))return;
      if(x.who!=null&&!short[x.who])return;
      const cur=RID[x.rid],dens=r=>r.p*4/Math.max(r.kcal,1),inDay=new Set(day.meals.map(y=>y.rid));
      const cap=Math.max(C[cur.id]*1.5,med*1.3);
      const c=mealPool(allowed,meal).filter(r=>!inDay.has(r.id)&&C[r.id]<=cap&&dens(r)>dens(cur)+.05);
      if(!c.length)return;
      c.sort((a,b)=>dens(b)-dens(a)+.3*(C[a.id]-C[b.id])/med);
      const best=c[0];x.rid=best.id;x.fac=x.who!=null?facOne(best,meal,targets,x.who):facFor(best,meal,targets);x.pfix=true;done.add(k);
    });
  }
}
/* сколько раз блюдо было за последние 7 дней (hist — массив наборов блюд по дням) */
const week=(hist,id)=>hist.slice(-6).reduce((a,t)=>a+(t.has(id)?1:0),0);
function buildPlan(costW,seed){
  const N=S.days;
  const R=rng(seed),meals=mealsList(),targets=S.family.map(target),allowed=allowedRecipes();
  const C={};allowed.forEach(r=>C[r.id]=cpk(r));
  const vals=Object.values(C).sort((a,b)=>a-b);const med=vals[Math.floor(vals.length/2)]||1;
  const days=[];
  if(sepMode()){
    const used=S.family.map(()=>({})),prev=S.family.map(()=>new Set()),hist=S.family.map(()=>[]);
    for(let d=0;d<N;d++){
      const day={meals:[]},today=S.family.map(()=>new Set());
      meals.forEach(m=>{
        let pool=mealPool(allowed,m);const slot=[];
        if(isPrep(m)){const k=pool.filter(r=>r.keeps);if(k.length)pool=k}
        S.family.forEach((mem,j)=>{
          if(isPrep(m)&&d!==cookDay(d)){const src=days[cookDay(d)].meals.find(y=>y.meal===m&&y.who===j&&y.prep);
            if(src){const r=RID[src.rid];used[j][r.id]=(used[j][r.id]||0)+1;today[j].add(r.id);day.meals.push({meal:m,rid:r.id,who:j,fac:facOne(r,m,targets,j),from:cookDay(d)});return}}
          let c=pool.filter(r=>!today[j].has(r.id)&&week(hist[j],r.id)<2);if(!c.length)c=pool.filter(r=>!today[j].has(r.id));if(!c.length)c=pool;
          if(!c.length){day.meals.push({meal:m,rid:null,who:j});return}
          let best=null,bs=Infinity;
          c.forEach(r=>{const sc=costW*(C[r.id]/med)+.7*(used[j][r.id]||0)+(prev[j].has(r.id)?1.5:0)-(S.likes.includes(r.id)?.6:0)+goalScore(r,mem.goal)+(slot.includes(r.id)?.8:0)+R()*.6;if(sc<bs){bs=sc;best=r}});
          used[j][best.id]=(used[j][best.id]||0)+1;today[j].add(best.id);slot.push(best.id);
          day.meals.push({meal:m,rid:best.id,who:j,fac:facOne(best,m,targets,j),...(isPrep(m)&&best.keeps&&d===cookDay(d)?{prep:true}:{})});
        });
      });
      proteinFix(day,targets,allowed,C,med);
      personalize(day,d,targets);
      S.family.forEach((_,j)=>{prev[j]=today[j];hist[j].push(today[j])});days.push(day);
    }
    return{days,targets};
  }
  const used={},hist=[];let prev=new Set();
  for(let d=0;d<N;d++){
    const today=new Set(),day={meals:[]};
    meals.forEach(m=>{
      /* впрок: не день готовки — едим то, что сварили в день готовки */
      if(isPrep(m)&&d!==cookDay(d)){const src=days[cookDay(d)].meals.find(y=>y.meal===m&&y.prep);
        if(src){const r=RID[src.rid];used[r.id]=(used[r.id]||0)+1;today.add(r.id);day.meals.push({meal:m,rid:r.id,fac:facFor(r,m,targets),from:cookDay(d)});return}}
      let pool=mealPool(allowed,m);
      if(isPrep(m)){const k=pool.filter(r=>r.keeps);if(k.length)pool=k}
      let c=pool.filter(r=>!today.has(r.id)&&week(hist,r.id)<2);if(!c.length)c=pool.filter(r=>!today.has(r.id));if(!c.length)c=pool;
      if(!c.length){day.meals.push({meal:m,rid:null});return}
      let best=null,bs=Infinity;
      c.forEach(r=>{const s=costW*(C[r.id]/med)+.7*(used[r.id]||0)+(prev.has(r.id)?1.5:0)-(S.likes.includes(r.id)?.6:0)+R()*.6;if(s<bs){bs=s;best=r}});
      used[best.id]=(used[best.id]||0)+1;today.add(best.id);
      day.meals.push({meal:m,rid:best.id,fac:facFor(best,m,targets),...(isPrep(m)&&best.keeps&&d===cookDay(d)?{prep:true}:{})});
    });
    proteinFix(day,targets,allowed,C,med);
    personalize(day,d,targets);
    prev=today;hist.push(today);days.push(day);
  }
  return{days,targets};
}

/* готовый вес одной стандартной порции, г. Не готовится (салат, бутерброд) — вес как есть.
   Каша на молоке: крупа набухает в молоке, которое уже посчитано, — крупе коэффициент 1.
   Суп: крупа набухает в бульоне (коэффициент 1), а воды добавляем ~200 мл на порцию (в списке продуктов её нет). Это оценка — так и подписываем. */
const SOUP=/суп|борщ|щи|уха|рассольн|харчо|свекольник|солянк|рамен|минестроне|фаджоли/i;
function cookedG(r){
  const st=(r.st||'').toLowerCase(),cooked=!/готовить не нужно/.test(st)&&/вар|жар|туш|запе[кч]|печ|духовк|подсуш/.test(st);
  const ing=r.ing||{},sum=f=>Object.keys(ing).filter(f).reduce((a,id)=>a+ing[id],0);
  const cer=sum(id=>PROD[id]?.cat==='Крупы'),liq=sum(id=>id==='moloko'||id==='kefir');
  const soup=cooked&&SOUP.test(r.n0||r.n);
  let w=0;for(const[id,g] of Object.entries(ing)){let y=cooked?yieldOf(id):1;if(y>2&&(soup||liq>=cer*2))y=1;w+=g*y}
  if(soup&&!ing.bulon&&!ing.voda)w+=200;
  return Math.max(1,Math.round(w));
}
const plannedRecipe=(plan,id)=>plan?.recipes?.[id]||RID[id];
// #BASKET_EGG_PACKS — яйца: ближайшая целая упаковка; прочие продукты: с запасом.
const basketPacks=(pid,buy,pack)=>buy<=0?0:pid==='yaytsa'?Math.max(1,Math.round(buy/pack)):Math.ceil(buy/pack-1e-10);
function shopping(plan,{omissions=false}={}){
  const need={...(plan.purchaseNeed||{})};
  if(!plan.purchaseNeed)plan.days.forEach(d=>{d.meals.forEach(x=>{if(!x.rid)return;const r=plannedRecipe(plan,x.rid),f=x.fac.reduce((a,b)=>a+b,0);for(const[id,g] of Object.entries(r.ing))need[id]=(need[id]||0)+g*f});
    (d.extra||[]).forEach(e=>need[e.pid]=(need[e.pid]||0)+e.g)});
  if(!plan.purchaseNeed)for(const [pid,g] of Object.entries(S.householdNeed||{}))if(PROD[pid]&&Number.isFinite(g)&&g>0&&(!badProd(pid)||S.bought[pid]))need[pid]=(need[pid]||0)+g;
  const items=Object.keys(need).filter(pid=>(!dislikedProduct(pid)||S.bought[pid])&&(!omissions||!S.basketOmitted?.[pid]||S.bought[pid])).map(pid=>{
    if(isBase(pid)&&!plan.purchaseNeed)return{pid,need:need[pid],have:need[pid],buy:0,packs:0,left:0,base:true};
    const have=S.pantry[pid]||0,buy=Math.max(0,need[pid]-have),pk=PROD[pid].pack;
    const packs=basketPacks(pid,buy,pk);
    return{pid,need:need[pid],have,buy,packs,left:Math.max(0,packs*pk-buy)};
  }).sort((a,b)=>PROD[a.pid].cat.localeCompare(PROD[b.pid].cat)||PROD[a.pid].n.localeCompare(PROD[b.pid].n));
  const toBuy=items.filter(i=>i.packs>0);
  const st=activeStores();
  /* сравниваем магазины по стоимости нужного количества в ИХ фасовке, а не по цене одной пачки */
  const offers=Object.fromEntries(toBuy.map(i=>[i.pid,Object.fromEntries(st.map(s=>[s,offer(i.pid,s,i.buy)]))]));
  const costFor=set=>{
    let total=householdTotal();const missing=[],alloc={};
    toBuy.forEach(i=>{let bs=null,bo=null;set.forEach(s=>{const o=offers[i.pid][s];if(o&&(!bo||o.cost<bo.cost)){bo=o;bs=s}});
      if(bs==null){missing.push(i.pid);return}
      total+=bo.cost;(alloc[bs]=alloc[bs]||[]).push({...i,price:bo.price,packs:bo.packs,pk:bo.pk,left:bo.left,pl:bo.pl})});
    return{set,total:Math.round(total*100)/100,missing,alloc};
  };
  const priority=x=>{const ranks=Object.keys(x.alloc).map(storeRank);return ranks.length?Math.max(...ranks)*100+ranks.reduce((a,b)=>a+b,0):0};
  const best=a=>a.slice().sort((x,y)=>x.missing.length-y.missing.length||Number(x.total>S.budget)-Number(y.total>S.budget)||(S.storeMode==='priority'&&x.total<=S.budget&&y.total<=S.budget?priority(x)-priority(y):0)||x.total-y.total||Object.keys(x.alloc).length-Object.keys(y.alloc).length)[0];
  const singles=st.map(s=>costFor([s]));
  const pairs=[];for(let i=0;i<st.length;i++)for(let j=i+1;j<st.length;j++)pairs.push(costFor([st[i],st[j]]));
  const all=costFor(st),bestSingle=best(singles),bestPair=best(pairs);
  const recommended=(S.maxStores==1?bestSingle:S.maxStores==2?best([...singles,...pairs]):S.storeMode==='priority'?best([...singles,...pairs,...st.map((_,i)=>costFor(st.slice(0,i+1))),all]):all)||all;
  return{items,toBuy,offers,singles,bestSingle,bestPair,all,recommended};
}
const shop=()=>{BasketUpdates.ensure();return SH||(SH=S.repeatPurchase?shopping({days:[],purchaseNeed:S.repeatPurchase.need},{omissions:true}):S.plan?shopping(S.plan,{omissions:true}):null)};
/* фасовка в магазине: вес из названия найденного товара («Томатная паста Кухмастер 480г» → 480 г).
   Цены у нас хранятся за НАШУ упаковку (сборщики пересчитывают), поэтому цена пачки магазина = цена × вес / наша упаковка.
   Нет веса в названии (картофель на развес) или вес странный — считаем нашей упаковкой. */
const SPK={};
function storeName(pid,s){for(const nm of [S.extName,S.pasteName,feedCurrent(s)?FEED?.names:null]){const n=nm?.[pid]?.[s];if(typeof n==='string'&&n)return n}return ''}
function storePack(pid,s){
  const row=feedCurrent(s)&&validPrice(S.prices[pid]?.[s])==null&&validPrice(S.ext?.[pid]?.[s])==null?FEED?.observations?.[pid]?.[s]:null;
  if(['catalog','delivery_catalog','regional'].includes(row?.scope)&&Number.isFinite(row.g)&&row.g>0)return row.g;
  const n=storeName(pid,s),k=pid+'|'+s+'|'+n;if(k in SPK)return SPK[k];
  const P=PROD[pid],t=n.toLowerCase().replace(/(\d),(\d)/g,'$1.$2');let g=null,m;
  if(/шт/.test(P.pl)){if((m=t.match(/(\d+)\s*шт/)))g=+m[1]*P.pack/parseFloat(P.pl)}
  else if((m=t.match(/(\d+(?:\.\d+)?)\s*(кг|л)(?![а-я])/)))g=+m[1]*1000;
  else if((m=t.match(/(\d+(?:\.\d+)?)\s*(г|гр|мл)(?![а-я])/)))g=+m[1];
  if(!g||g<P.pack*.2||g>P.pack*5||Math.abs(g-P.pack)<1)g=null;
  return SPK[k]=g;
}
const fmtPack=(pid,g)=>{const P=PROD[pid];if(/шт/.test(P.pl))return Math.round(g/(P.pack/parseFloat(P.pl)))+' шт';
  const liq=/мл|л$/.test(P.pl),n=v=>(Math.round(v*100)/100).toLocaleString('ru-RU');
  return g>=1000?n(g/1000)+(liq?' л':' кг'):Math.round(g)+(liq?' мл':' г')};
/* предложение магазина на нужное количество: цена пачки, сколько пачек, остаток */
function offer(pid,s,buy){
  const p=price(pid,s);if(p==null)return null;
  const P=PROD[pid],g=storePack(pid,s)||P.pack,pp=g===P.pack?p:Math.round(p*g/P.pack*100)/100;
  const packs=basketPacks(pid,buy,g);
  return{price:pp,packs,pk:g,pl:g===P.pack?P.pl:fmtPack(pid,g),cost:pp*packs,left:Math.max(0,packs*g-buy)};
}
/* сколько стоит позиция: цена с чека, если вписали, иначе по плану */
const icost=i=>S.paid?.[i.pid]!=null?S.paid[i.pid]:i.price*i.packs;
const householdItems=()=>Array.isArray(S.householdItems)?S.householdItems:[];
const householdUnpriced=()=>householdItems().filter(i=>!Number.isFinite(i.total)).length;
const householdAdded=()=>S.repeatPurchase?(S.repeatPurchase.addedNeed||{}):(S.householdNeed||{});
const householdTotal=(boughtOnly=false)=>householdItems().filter(i=>!boughtOnly||i.bought).reduce((sum,i)=>sum+(Number.isFinite(i.total)&&i.total>=0?i.total:0),0);
const effTotal=rec=>Math.round((Object.values(rec.alloc).flat().reduce((a,i)=>a+icost(i),0)+householdTotal())*100)/100;
const spentNow=rec=>Object.values(rec.alloc).flat().filter(i=>S.bought[i.pid]).reduce((a,i)=>a+icost(i),0)+householdTotal(true);
/* строка товара в корзине. В режиме магазина цена — отдельная кнопка (вписать сумму с чека) */
function itemRow(i,s){
  const b=!!S.bought[i.pid],pd=S.paid?.[i.pid],plan=i.price*i.packs,P=PROD[i.pid];
  const prc=pd!=null?`${rub(pd)}${Math.round(pd)!==Math.round(plan)?`<s>${rub(plan)}</s>`:''}`:rub(plan);
  return `<div data-motion-key="item:${s}:${i.pid}" class="it shopm ${b?'done':''}"><button class="itb" data-act="bought" data-v="${i.pid}" aria-pressed="${b}">${pthumb(i.pid,s)}<div class="nm">${pname(i.pid)}<div>${i.packs} × ${i.pl||P.pl}${!S.shopMode?' · нужно '+fmtQty(i.pid,i.buy):''}</div>${!S.shopMode?pnote(i.pid,s):''}</div></button>
    <button class="pr ed ${pd!=null?'set':''}" data-act="paid" data-v="${i.pid}" aria-label="Цена с чека: ${P.n}">${prc}</button>
    <button class="chk" data-act="bought" data-v="${i.pid}" aria-pressed="${b}" aria-label="Куплено">${I.check}</button><button class="basket-item-more" data-household="item" data-pid="${i.pid}" aria-label="Действия: ${esc(P.n)}">${I.more}</button></div>`;
}
const shopList=(list,s)=>{const rest=list.filter(i=>!S.bought[i.pid]),got=list.filter(i=>S.bought[i.pid]);
  return (rest.length?rest.map(i=>itemRow(i,s)).join(''):`<div class="sdone">${I.check}Здесь всё куплено</div>`)
    +(got.length?`<div class="sdiv">В корзине · ${got.length}</div>`+got.map(i=>itemRow(i,s)).join(''):'')};
/* #HOUSEHOLD_SHOPPING — extra purchases, confirmed stock and exclusions are explicit. */
const householdHead=t=>`<div class="shead"><h2 class="lt">${esc(t)}</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>`;
function householdChanged(){SH=null;save();closeSheet();render(true)}
function householdSearch(q=''){
 const words=norm(q).split(/\s+/).filter(Boolean);
 const found=words.length?Object.values(PROD).filter(p=>!badProd(p.id)&&words.every(w=>norm(p.n).includes(w))).slice(0,8):[];
 return found.map(p=>`<button class="row" data-household="catalog" data-pid="${p.id}">${pic(p.id)}<span class="rl">${esc(p.n)}<div>${esc(p.pl)}</div></span>${I.plus}</button>`).join('');
}
function householdAdd(){openSheet(`<div id="household-add">${householdHead('Добавить к покупкам')}<input class="field" id="household-search" type="search" maxlength="80" placeholder="Сосиски, колбаса, печенье…" aria-label="Найти продукт"><div class="list" id="household-results"></div><button class="btn soft household-action" data-household="custom">Добавить свой товар</button></div>`)}
function householdEditor(pid='',id='',name=''){
 const p=PROD[pid],item=householdItems().find(i=>i.id===id);
 openSheet(`<div id="household-editor" data-pid="${p?.id||''}" data-id="${esc(item?.id||'')}">${householdHead(p?p.n:item?'Изменить покупку':'Свой товар')}
 ${!p?`<label class="lbl" for="household-name">Название</label><input id="household-name" class="field" maxlength="80" value="${esc(item?.name||name)}" placeholder="Например, печенье к чаю">`:''}
 <label class="lbl" for="household-qty">Количество${p?' упаковок по '+esc(p.pl):''}</label><input id="household-qty" class="field" inputmode="decimal" type="number" min="0.01" max="1000" step="0.01" value="${item?.qty||1}">
 ${!p?`<label class="lbl" for="household-price">Сумма за всё, ₽</label><input id="household-price" class="field" inputmode="decimal" value="${item?.total??''}" placeholder="Можно указать в магазине">`:''}
 <p id="household-error" role="alert" class="foot"></p><button class="btn household-action" data-household="save">${item?'Сохранить':'Добавить в корзину'}</button>${item?'<button class="btn soft household-action" data-household="remove">Убрать из покупок</button>':''}</div>`);
}
function householdRows(){const items=householdItems();if(!items.length)return '';
 return `<div class="h2">Дополнительно</div><div class="list household-list">${items.map(i=>`<div class="row ${i.bought?'household-done':''}"><button class="rl" data-household="edit" data-id="${esc(i.id)}"><b>${esc(i.name)}</b><div>${esc(i.qty)} шт.</div></button><button class="rp" data-household="edit" data-id="${esc(i.id)}">${Number.isFinite(i.total)?rub(i.total):'Указать цену'}</button><button class="chk ${i.bought?'on':''}" data-household="bought" data-id="${esc(i.id)}" aria-label="Куплено: ${esc(i.name)}" aria-pressed="${!!i.bought}">${I.check}</button></div>`).join('')}</div>`;
}
function householdItem(pid){const p=PROD[pid];if(!p)return;
 const item=shop()?.items.find(i=>i.pid===pid);if(!item)return;
 openSheet(`${householdHead(p.n)}<div class="list household-choices">
 ${!S.bought[pid]?`<button class="row" data-household="stock" data-pid="${pid}">${I.pantry||I.house}<span class="rl">Уже есть дома</span>${I.chev}</button>`:''}
 <button class="row" data-household="exclude" data-pid="${pid}">${I.heart}<span class="rl">Мы это не едим<div>Исключить из следующих подборов меню</div></span>${I.chev}</button>
 ${householdAdded()[pid]?`<button class="row" data-household="remove-catalog" data-pid="${pid}">${I.x}<span class="rl">Убрать дополнительное количество</span></button>`:''}</div>`);
}
document.addEventListener('input',e=>{if(e.target.id==='household-search')$('#household-results').innerHTML=householdSearch(e.target.value)});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-household]');if(!b)return;
 const action=b.dataset.household,pid=b.dataset.pid,id=b.dataset.id,p=PROD[pid];
 if(action==='add')return householdAdd();
 if(action==='item')return householdItem(pid);
 if(action==='catalog'&&p)return householdEditor(pid);
 if(action==='custom')return householdEditor('','',$('#household-search')?.value.trim()||'');
 if(action==='edit')return householdEditor('',id);
 if(action==='save'){
  const editor=$('#household-editor'),pid=editor?.dataset.pid,p=PROD[pid],qty=Number($('#household-qty')?.value.replace(',','.'));
  const fail=text=>{$('#household-error').textContent=text};
  if(!(qty>0&&qty<=1000))return fail('Укажите количество от 0,01 до 1 000.');
  if(p){
   // A second pack is a new purchase, not a change to an already paid line.
   if(S.bought[pid]){if(householdItems().length>=100)return fail('В списке уже 100 дополнительных покупок.');S.householdItems=[...householdItems(),{id:'extra-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),name:p.n+' · '+p.pl,qty,total:null,bought:false}];householdChanged();return}
   if(S.repeatPurchase){const repeat=S.repeatPurchase;(repeat.addedNeed||={})[pid]=(repeat.addedNeed?.[pid]||0)+qty*p.pack;repeat.need[pid]=(repeat.need[pid]||0)+qty*p.pack}else (S.householdNeed||={})[pid]=(S.householdNeed?.[pid]||0)+qty*p.pack;householdChanged();return;
  }
  const name=$('#household-name').value.trim(),raw=$('#household-price').value.trim().replace(/\s/g,'').replace(',','.'),total=raw===''?null:Number(raw);
  if(!name)return fail('Напишите название товара.');
  if(total!==null&&(!Number.isFinite(total)||total<0||total>200000))return fail('Укажите сумму от 0 до 200 000 ₽.');
  const previous=householdItems().find(i=>i.id===editor.dataset.id);
  if(!previous&&householdItems().length>=100)return fail('В списке уже 100 дополнительных покупок.');
  const item={id:previous?.id||'extra-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),name:name.slice(0,80),qty,total:total===null?null:Math.round(total*100)/100,bought:!!previous?.bought};
  if(item.bought&&item.total===null)return fail('Для купленного товара укажите сумму.');
  S.householdItems=previous?householdItems().map(i=>i.id===item.id?item:i):[...householdItems(),item];householdChanged();return;
 }
 if(action==='bought'){
  const item=householdItems().find(i=>i.id===id);if(!item)return;
  if(!item.bought&&!Number.isFinite(item.total)){householdEditor('',id);toast('Укажите сумму, чтобы учесть покупку');return}
  item.bought=!item.bought;SH=null;save();render(true);return;
 }
 if(action==='remove'){const id=$('#household-editor')?.dataset.id;S.householdItems=householdItems().filter(i=>i.id!==id);householdChanged();return}
 if(action==='remove-catalog'&&p){if(S.repeatPurchase){S.repeatPurchase.need[pid]=Math.max(0,(S.repeatPurchase.need[pid]||0)-(S.repeatPurchase.addedNeed?.[pid]||0));if(!S.repeatPurchase.need[pid])delete S.repeatPurchase.need[pid];delete S.repeatPurchase.addedNeed?.[pid]}else delete S.householdNeed?.[pid];householdChanged();return}
 if(action==='stock'&&p){
  const item=shop()?.items.find(i=>i.pid===pid);if(!item||S.bought[pid])return;
  const unit=pid==='yaytsa'?'шт.':LIQ.has(pid)?'мл':'г',amount=pid==='yaytsa'?Math.ceil(item.need/EGG):Math.ceil(item.need);
  return openSheet(`<div id="household-stock" data-pid="${pid}">${householdHead('Есть дома: '+p.n)}<label class="lbl" for="household-have">Сколько всего есть дома, ${unit}</label><input id="household-have" class="field" type="number" min="0" max="1000000" inputmode="decimal" value="${amount}"><p id="household-stock-error" role="alert" class="foot"></p><button class="btn household-action" data-household="save-stock">Учесть запас</button></div>`);
 }
 if(action==='save-stock'){
  const pid=$('#household-stock')?.dataset.pid;let have=Number($('#household-have')?.value.replace(',','.'));
  if(!PROD[pid]||!Number.isFinite(have)||have<0||have>1000000){$('#household-stock-error').textContent='Укажите количество от 0 до 1 000 000.';return}
  if(pid==='yaytsa')have*=EGG;S.pantry[pid]=have;(S.pantryAt||={})[pid]=Date.now();householdChanged();toast('Запас учтён в покупках');return;
 }
 if(action==='exclude'&&p){
  if(!S.dislikes.includes(pid))S.dislikes.push(pid);if(!S.bought[pid])delete S.householdNeed?.[pid];markDirty();householdChanged();toast(S.plan?'Исключено. Обновите меню, чтобы заменить блюда':'Продукт исключён из покупок');
 }
});
/* #PURCHASE_FINISH_CORE — untouched, at-home, unwanted and bought are different facts. */
function purchaseRemaining(sh=shop()){
 return [...sh.toBuy.filter(i=>!S.bought[i.pid]).map(i=>({key:'catalog:'+i.pid,kind:'catalog',id:i.pid,name:PROD[i.pid].n,need:i.need,have:i.have})),
  ...householdItems().filter(i=>!i.bought).map(i=>({key:'custom:'+i.id,kind:'custom',id:i.id,name:i.name,need:i.qty}))];
}
function purchaseSummary(sh=shop()){
 const total=effTotal(sh.recommended),spent=Math.round(spentNow(sh.recommended)*100)/100;
 const remaining=purchaseRemaining(sh),allocated=new Set(Object.values(sh.recommended.alloc).flat().map(i=>i.pid));
 const unknown=remaining.filter(i=>i.kind==='catalog'?!allocated.has(i.id):!Number.isFinite(householdItems().find(x=>x.id===i.id)?.total)).length;
 const count=sh.toBuy.length+householdItems().length;
 const estimated=Object.values(sh.recommended.alloc).flat().some(i=>S.bought[i.pid]&&S.paid?.[i.pid]==null);
 return {total,spent,remaining:Math.max(0,Math.round((total-spent)*100)/100),unknown,estimated,remainingEstimated:remaining.some(i=>i.kind==='catalog'),count,done:count-remaining.length,left:remaining.length};
}
function confirmedLeftovers(sh){
 const allocation=new Map(Object.values(sh.recommended.alloc).flat().map(i=>[i.pid,i]));
 return sh.items.filter(i=>!i.base).map(i=>{
  const bought=allocation.get(i.pid),have=Number(S.pantry[i.pid])||0;
  const supplied=S.bought[i.pid]&&bought?bought.packs*(bought.pk||PROD[i.pid].pack):0;
  return {pid:i.pid,left:Math.max(0,Math.round((have+supplied-i.need)*100)/100)};
 }).filter(i=>i.left>PROD[i.pid].pack*.15);
}
function applyPurchaseFinish(decisions,sh=shop()){
 if(!S.shopMode)return false;
 const remaining=purchaseRemaining(sh);
 // Validate all choices before changing purchases or stock.
 for(const item of remaining){const d=decisions[item.key]||{action:'keep'};
  if(!['keep','home','omit','exclude'].includes(d.action))throw Error('Выберите действие для каждого товара.');
  if(d.action==='home'&&(!Number.isFinite(d.amount)||d.amount<0||d.amount>1000000))throw Error('Проверьте количество продуктов дома.');
 }
 let menuChanged=false;
 for(const item of remaining){const d=decisions[item.key]||{action:'keep'};if(d.action==='keep')continue;
  if(item.kind==='catalog'){
   if(d.action==='home'){S.pantry[item.id]=d.amount;(S.pantryAt||={})[item.id]=Date.now()}
   else if(d.action==='exclude'){if(!S.dislikes.includes(item.id))S.dislikes.push(item.id);menuChanged=!!S.plan}
   else (S.basketOmitted||={})[item.id]={at:Date.now()};
  }else{
   const original=householdItems().find(i=>i.id===item.id);if(!original)continue;
   if(d.action==='home'&&d.amount===0)continue;
   S.householdRemoved=[{...original,reason:d.action,at:Date.now()},...(S.householdRemoved||[]).filter(i=>i.id!==original.id)].slice(0,100);
   if(d.action==='home')(S.householdStock||={})[item.id]={name:item.name,qty:d.amount};
   if(d.action==='home'&&d.amount<item.need){original.qty=item.need-d.amount;original.total=null}
   else S.householdItems=householdItems().filter(i=>i.id!==item.id);
  }
 }
 if(menuChanged)S.menuDirty=S.dirty=true;
 S.shopMode=false;S.shoppingFinishedAt=Date.now();return true;
}
/* #PURCHASE_FINISH_UI — closing the sheet leaves every pending choice unapplied. */
let PURCHASE_FINISH_SIGNATURE='';
const purchaseFinishSignature=()=>JSON.stringify([purchaseRemaining(),purchaseSummary(),S.bought,S.paid]);
function sheetFinishPurchases(){
 const summary=purchaseSummary(),remaining=purchaseRemaining();PURCHASE_FINISH_SIGNATURE=purchaseFinishSignature();
 openSheet(`<div id="purchase-finish">${householdHead('Итоги покупки')}<div class="purchase-finish-total"><span>Куплено<b>${summary.estimated?'≈ ':''}${rub(summary.spent)}</b></span><span>${summary.left?'Осталось в списке':'Все покупки отмечены'}<b>${summary.left?summary.left+' '+plural(summary.left,'товар','товара','товаров'):summary.done+' '+plural(summary.done,'товар','товара','товаров')}</b></span></div>
 ${remaining.length?`<h3>Что сделать с остальными?</h3><div class="purchase-finish-bulk"><button class="pill" data-finish-bulk="keep">Оставить всё</button><button class="pill" data-finish-bulk="omit">Убрать всё непокупленное</button></div><div class="list purchase-finish-list">${remaining.map(i=>{
  const egg=i.kind==='catalog'&&i.id==='yaytsa',unit=i.kind==='custom'?'шт.':egg?'шт.':LIQ.has(i.id)?'мл':'г',amount=egg?Math.ceil(i.need/EGG):i.need;
  return `<div class="purchase-finish-item" data-finish-key="${esc(i.key)}"><b>${esc(i.name)}</b><select class="field" data-finish-choice aria-label="Что сделать: ${esc(i.name)}"><option value="keep">Оставить на потом</option><option value="home">Уже есть дома</option><option value="omit">Не покупать в этот раз</option>${i.kind==='catalog'?'<option value="exclude">Мы это не едим</option>':''}</select><label class="purchase-finish-stock" hidden>Всего дома, ${unit}<input class="field" data-finish-amount type="number" min="0" max="1000000" inputmode="decimal" value="${amount}" data-finish-factor="${egg?EGG:1}"></label></div>`;
 }).join('')}</div>`:''}<p class="foot" id="purchase-finish-error" role="alert"></p><button class="btn household-action" data-finish-commit>Завершить покупки</button><button class="btn soft household-action" data-act="closeSheet">Продолжить покупки</button></div>`);
}
function omittedPurchasesButton(){const n=Object.keys(S.basketOmitted||{}).filter(id=>PROD[id]).length+(S.householdRemoved||[]).length;
 return n?`<button class="pill household-action" data-household="omitted">Убрано из списка: ${n} · Посмотреть</button>`:'';
}
document.addEventListener('change',e=>{if(!e.target.matches('[data-finish-choice]'))return;const row=e.target.closest('[data-finish-key]');row.querySelector('.purchase-finish-stock').hidden=e.target.value!=='home'});
document.addEventListener('click',e=>{
 const bulk=e.target.closest('[data-finish-bulk]');if(bulk){document.querySelectorAll('[data-finish-choice]').forEach(s=>{s.value=bulk.dataset.finishBulk;s.dispatchEvent(new Event('change',{bubbles:true}))});return}
 const commit=e.target.closest('[data-finish-commit]');if(commit){
  if(!S.shopMode||commit.disabled)return;
  if(PURCHASE_FINISH_SIGNATURE!==purchaseFinishSignature()){sheetFinishPurchases();toast('Список изменился. Проверьте оставшиеся товары');return}
  const decisions={};document.querySelectorAll('[data-finish-key]').forEach(row=>{const amount=row.querySelector('[data-finish-amount]');decisions[row.dataset.finishKey]={action:row.querySelector('[data-finish-choice]').value,amount:amount.value===''?NaN:Number(amount.value)*Number(amount.dataset.finishFactor)}});
  try{if(!applyPurchaseFinish(decisions))return;commit.disabled=true;SH=null;save();closeSheet();render(true);toast(S.menuDirty?'Покупки завершены. Обновите меню с учётом исключений':'Покупки завершены')}catch(error){$('#purchase-finish-error').textContent=error.message}
  return;
 }
 const action=e.target.closest('[data-household]');if(!action)return;
 if(action.dataset.household==='omitted')openSheet(`${householdHead('Убрано из покупок')}<div class="list">${Object.keys(S.basketOmitted||{}).filter(id=>PROD[id]).map(id=>`<button class="row" data-household="restore-catalog" data-pid="${id}"><span class="rl">${esc(PROD[id].n)}</span><span>Вернуть</span></button>`).join('')}${(S.householdRemoved||[]).map(i=>`<button class="row" data-household="restore-custom" data-id="${esc(i.id)}"><span class="rl">${esc(i.name)}${i.reason==='home'?'<div>Уже есть дома</div>':''}</span><span>Вернуть</span></button>`).join('')}</div>`);
 if(action.dataset.household==='restore-catalog'){delete S.basketOmitted?.[action.dataset.pid];householdChanged()}
 if(action.dataset.household==='restore-custom'){const item=(S.householdRemoved||[]).find(i=>i.id===action.dataset.id);if(!item)return;const {reason,at,...rest}=item;S.householdItems=[...householdItems().filter(i=>i.id!==item.id),rest];S.householdRemoved=S.householdRemoved.filter(i=>i.id!==item.id);delete S.householdStock?.[item.id];householdChanged()}
 if(action.dataset.household==='forget-stock'){delete S.householdStock?.[action.dataset.id];save();rerenderBody()}
});
/* поиск в сервисах доставки. Целую корзину передать нельзя — открываем поиск по каждому товару.
   Самокат: samokat.ru/search?value=…; Лавка: lavka.yandex.ru/<код города>/search?text=… (213 — Москва, 2 — Петербург);
   Ozon fresh: раздел supermarket-25000 с поиском text=… */
const DLV_IN={samokat:'в Самокате',lavka:'в Яндекс Лавке',ozon:'в Ozon fresh'};
const dlvQ=pid=>PROD[pid].n.replace(/\s*\d+([,.]\d+)?%/,'').replace(/\s+С1$/,'')+(isHalalItem(pid)?' халяль':'');
const DLV_URL={samokat:q=>`https://samokat.ru/search?value=${encodeURIComponent(q)}`,
  lavka:q=>`https://lavka.yandex.ru/${{'Москва':'213/','Санкт-Петербург':'2/'}[S.city]||''}search?text=${encodeURIComponent(q)}`,
  ozon:q=>`https://www.ozon.ru/category/supermarket-25000/?miniapp=supermarket&text=${encodeURIComponent(q)}`};
/* халяль с маркировкой: мясо и курицу в покупках подписываем «халяль» */
const halalMark=()=>!!S.prefs.halal&&S.halalMode!=='pork';
const isHalalItem=id=>halalMark()&&ptags(id).some(t=>t==='chicken'||t==='beef');
const pname=id=>PROD[id].n+(isHalalItem(id)?' · халяль':'');
/* ---- приложение на телефон: работа без интернета и установка на экран «Домой» ---- */
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let INSTALL=null; // событие установки (Android, Chrome) — показываем системное окно по кнопке
addEventListener('beforeinstallprompt',e=>{e.preventDefault();INSTALL=e});
addEventListener('appinstalled',()=>{INSTALL=null;toast('TOBI на экране телефона','sparkles')});
if('serviceWorker' in navigator&&location.protocol!=='file:')addEventListener('load',()=>{
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>reg.update()).catch(()=>{});
  /* картинки блюд текущего меню заранее сохраняем — без интернета меню будет с фото */
  setTimeout(()=>{if(!S.plan)return;[...new Set(S.plan.days.flatMap(d=>d.meals.map(x=>x.rid).filter(Boolean)))].forEach(id=>fetch(`img2/dish/${id}.jpg`).catch(()=>{}))},4000);
});
addEventListener('offline',()=>toast('Нет интернета, показываем сохранённое','gear'));
const copyTxt=t=>{if(!navigator.clipboard){toast('В этом браузере копирование недоступно','gear');return}
  navigator.clipboard.writeText(t).then(()=>toast('Список скопирован, вставьте его в мессенджер','shopping_cart'),()=>toast('Не удалось скопировать','gear'))};

/* #PLAN_CONSISTENCY — период, оставшиеся дни и причина неполного меню — разные состояния. */
const calendarDay=d=>{const x=new Date(d);return Date.UTC(x.getFullYear(),x.getMonth(),x.getDate())/864e5};
const elapsedPlanDays=(plan,now=new Date())=>plan?.start?Math.max(0,calendarDay(now)-calendarDay(plan.start)):0;
function planInputSignature(){return JSON.stringify([S.days,S.family.map(target),S.snack,S.cook,S.prep,S.prepB,S.prefs,S.dislikes,S.nodish,S.eatOff,S.kit,S.halalMode])}
function planPriceSignature(){return JSON.stringify([priceContext(),S.stores,S.tiers,S.maxStores,S.storeMode,S.storeOrder,S.productChoice,S.productBrands,S.prices,S.ext,S.pantry,S.baseOut,S.bought,S.paid,S.householdNeed,S.householdItems,FEED?.prices||null])}
function completeMeals(plan){return !!plan?.days?.length&&plan.days.every(d=>d.meals.length&&d.meals.every(x=>!!x.rid))}
function planCompatible(plan){
 if(!plan?.days?.length||plan.partial)return false;
 if(plan.meta?.inputs)return plan.meta.inputs===planInputSignature();
 const sig=a=>JSON.stringify((a||[]).map(t=>t&&[t.kcal,t.p,t.f,t.c]));
 return sig(plan.targets)===sig(S.family.map(target))&&(plan.short?.want??plan.days.length)===S.days&&plan.days.every(d=>d.meals.some(x=>x.meal==='s')===!!S.snack&&d.meals.every(x=>{const r=plannedRecipe(plan,x.rid);return x.rid&&r&&!r.blocked&&kitOk(r)&&!(S.nodish||[]).includes(r.id)&&!Object.keys(r.ing).some(badProd)}));
}
function stampPlan(plan,cheapest){
 plan.meta={version:1,requestedDays:S.days,budget:S.budget,inputs:planInputSignature(),prices:planPriceSignature(),generatedAt:Date.now()};
 if(plan.short){plan.short.reason=Number.isFinite(cheapest)&&cheapest>S.budget?'budget':'constraints';plan.short.budget=S.budget}
 return plan;
}
function changeBudget(value){S.budget=Math.max(0,Math.round(Number(value)||0));SH=null;S.budgetDirty=!!S.plan;save()}
// Добавляем только недостающие дни. Начало периода, существующие блюда, покупки и дневник не сбрасываются.
function reconcileBudgetPlan(){
 const old=S.plan,want=old?.meta?.requestedDays||old?.short?.want||old?.days?.length;
 if(!old||S.repeatPurchase||!planCompatible(old)||elapsedPlanDays(old)>=want)return false;
 if(old.days.length>=want){S.budgetDirty=false;save();return true}
 let best=null,cheapest=Infinity;
 for(const weight of [1,2,4,8,16,32,64,128,256]){
  const template=buildPlan(weight,S.seed),candidate={...old,days:[...old.days,...template.days.slice(old.days.length,want)]};
  const rec=shopping(candidate).recommended;
  if(completeMeals(candidate)&&!rec.missing.length)cheapest=Math.min(cheapest,effTotal(rec));
  if(completeMeals(candidate)&&!rec.missing.length&&Math.round(effTotal(rec)*100)<=Math.round(S.budget*100)){best=candidate;break}
 }
 if(best){delete best.short;delete best.partial;const ids=new Set(best.days.flatMap(d=>d.meals.map(x=>x.rid).filter(Boolean)));best.recipes={...old.recipes,...Object.fromEntries([...ids].filter(id=>!old.recipes?.[id]).map(id=>[id,structuredClone(RID[id])]))};S.plan=stampPlan(best,cheapest)}
 else{old.short={want,full:Number.isFinite(cheapest)?cheapest:null};stampPlan(old,cheapest)}
 S.budgetDirty=false;S.dirty=S.menuDirty=false;SH=null;save();return true;
}
function planCoverage(){
 const p=S.plan,sh=p?.short;if(!sh||S.repeatPurchase||S.dirty||S.menuDirty||elapsedPlanDays(p)>=sh.want)return null;
 const fresh=p.meta?.budget===S.budget&&p.meta.inputs===planInputSignature()&&p.meta.prices===planPriceSignature()&&!S.budgetDirty;
 return {partial:!!p.partial,saved:p.days.length,requested:sh.want,remaining:Math.max(0,p.days.length-elapsedPlanDays(p)),reason:fresh?sh.reason:'stale'};
}

function fitsBudget(rec){
  return !rec.missing.length&&Number.isFinite(rec.total)&&Math.round(rec.total*100)<=Math.round(S.budget*100);
}
function partialDay(template){
  const day={meals:template.days[0].meals.map(({meal,who})=>({meal,who,rid:null,limited:true})),extra:[]};
  const plan={days:[day],targets:template.targets,partial:true};
  const allowed=allowedRecipes();
  for(const x of day.meals){
    const pool=mealPool(allowed,x.meal);
    let best=null,cost=Infinity;
    for(const r of pool){
      x.rid=r.id;x.fac=facX(x,plan.targets);
      const rec=shopping(plan).recommended;
      if(fitsBudget(rec)&&rec.total<cost){best={rid:x.rid,fac:x.fac};cost=rec.total}
    }
    Object.assign(x,best?{...best,limited:false}:{rid:null,fac:undefined,limited:!!pool.length});
  }
  return plan;
}

function longestAffordablePrefix(plan,minDays){
  let lo=minDays,hi=plan.days.length-1;
  let best=null;
  // With the same recipes and portions, adding days cannot reduce the checkout total.
  while(lo<=hi){
    const n=Math.floor((lo+hi)/2),prefix={...plan,days:plan.days.slice(0,n)};
    if(completeMeals(prefix)&&fitsBudget(shopping(prefix).recommended)){best=prefix;lo=n+1}
    else hi=n-1;
  }
  return best;
}

/* Остатки: при новой сборке меню переносим в «Что есть дома» то, что лежит дома после старого плана.
   Купленное (отмечено в корзине) + бывшее дома − съеденное за прошедшие дни старого плана.
   Неделя кончилась — съедено всё по плану, остаются хвосты упаковок (300 г сметаны − 150 г = 150 г).
   Меню пересобрали посреди недели — купленное целиком минус съеденное до сегодня. Повторная сборка в тот же
   день ничего не добавит: отметки «куплено» сбрасываются, начало нового плана — сегодня. База на кухне не учитывается. */
function settlePantry(old){
  if(!old?.days?.length||!old.start)return[];
  const N=old.days.length,E=clamp(elapsedPlanDays(old),0,N);
  const ate={};
  old.days.slice(0,E).forEach(d=>{d.meals.forEach(x=>{if(!x.rid)return;const r=plannedRecipe(old,x.rid),f=(x.fac||[1]).reduce((a,b)=>a+b,0);
    for(const[id,g] of Object.entries(r.ing))ate[id]=(ate[id]||0)+g*f});(d.extra||[]).forEach(e=>ate[e.pid]=(ate[e.pid]||0)+e.g)});
  const moved=[],today=new Date().setHours(0,0,0,0);S.pantryAt||={};
  const purchase=shopping(old),allocated=new Map(Object.values(purchase.recommended.alloc).flat().map(i=>[i.pid,i]));
  purchase.items.forEach(i=>{
    if(i.base||!PROD[i.pid])return;
    const row=allocated.get(i.pid),got=S.bought?.[i.pid]&&row?row.packs*(row.pk||PROD[i.pid].pack):0,was=S.pantry[i.pid]||0;
    if(!got&&!was)return;
    let v=Math.max(0,was+got-(ate[i.pid]||0));
    v=i.pid==='yaytsa'?Math.round(v/EGG)*EGG:Math.round(v/5)*5;
    if(got)S.pantryAt[i.pid]=old.start; // остаток считаем от свежей покупки
    if(v<10)delete S.pantry[i.pid];else S.pantry[i.pid]=v;
    if(got&&v>=10&&(today-old.start)/864e5<=shelf(i.pid))moved.push(`${PROD[i.pid].n} ${fmtQty(i.pid,v)}`);
  });
  /* испорченное (дольше срока хранения) из «Что есть дома» убираем; соль и всё, что человек внёс сам без даты, не трогаем */
  for(const id of Object.keys(S.pantry)){const at=S.pantryAt[id];
    if(at&&(today-at)/864e5>shelf(id)){delete S.pantry[id];delete S.pantryAt[id]}}
  for(const id of Object.keys(S.pantryAt))if(!S.pantry[id])delete S.pantryAt[id];
  return moved;
}
let MOVED=null; // что перенесли в «Что есть дома» при последней сборке (для подсказки)
function generate(reseed){
  if(!TabiPlans.require('menu'))return false;
  if(!TabiPlans.canPlanFamily(S.family.length)){TabiPlans.show('family');return false;}
  // #FREE_CORE — существующий длинный план сохраняется, новая сборка учитывает тариф.
  S.days=TabiPlans.planningDays(S.days);
  if(!activeStores().length){toast('Включите хотя бы один магазин','shopping_cart');return false}
  if(!S.family.length){toast('Добавьте хотя бы одного человека','smiling_face');return false}
  MOVED=S.plan?settlePantry(S.plan):[];
  resub();
  if(reseed)S.seed++;
  let p=null,cheapest=Infinity,template;
  for(const w of [1,2,4,8,16,32,64,128,256]){
    template=buildPlan(w,S.seed);
    const options=[template];
    if(template.days.some(d=>d.extra.length)){
      options.push({...template,days:template.days.map(d=>({...d,extra:[]}))});
    }
    for(const candidate of options){
      const rec=shopping(candidate).recommended;
      if(!rec.missing.length&&candidate.days.every(d=>d.meals.every(x=>x.rid)))cheapest=Math.min(cheapest,rec.total);
      if(completeMeals(candidate)&&fitsBudget(rec)){p=candidate;break}
      p=longestAffordablePrefix(candidate,(p?.days.length||0)+1)||p;
    }
    if(p?.days.length===S.days)break;
  }
  p=p||partialDay(template);
  if(p.partial||p.days.length<S.days){
    p.short={want:S.days,full:Number.isFinite(cheapest)?cheapest:null};
  }
  const recipeIds=new Set(p.days.flatMap(d=>d.meals.map(x=>x.rid).filter(Boolean)));
  p.recipes=Object.fromEntries([...recipeIds].map(id=>[id,structuredClone(RID[id])]));
  p.start=new Date().setHours(0,0,0,0);S.budgetDirty=false;
  delete S.repeatPurchase;delete S.shoppingFinishedAt;S.basketOmitted={};S.plan=p;S.bought={};S.paid={};stampPlan(p,cheapest);S.day=0;S.dayAt=new Date().toDateString();S.dirty=false;S.menuDirty=false;SH=null;save();return true;
}
function swapMeal(di,mi){
  const d=S.plan.days[di],x=d.meals[mi],bt=batchOf(di,mi);
  let pool=mealPool(allowedRecipes(),x.meal).filter(r=>!d.meals.some((y,j)=>j!==mi&&y.who===x.who&&y.rid===r.id));
  if(bt)pool=pool.filter(r=>r.keeps);
  pool.sort((a,b)=>cpk(a)-cpk(b));
  const i=pool.findIndex(r=>r.id===x.rid);
  const alternatives=[...pool.slice(i+1),...pool.slice(0,Math.max(0,i))];
  for(const nr of alternatives){
    const days=[...S.plan.days];
    for(const [dd,k] of bt?bt.items:[[di,mi]]){
      const D=structuredClone(days[dd]);
      D.meals[k].rid=nr.id;
      D.meals[k].fac=facX(D.meals[k],S.plan.targets);
      days[dd]=D;
    }
    const recipes={...S.plan.recipes,[nr.id]:structuredClone(nr)};
    const rec=shopping({...S.plan,days,recipes}).recommended;
    if(fitsBudget(rec)){S.plan={...S.plan,days,recipes};SH=null;save();return nr}
  }
  toast(alternatives.length?'Замены не укладываются в бюджет или недоступны':'Других подходящих блюд нет','fork_and_knife_with_plate');
  return null;
}
function dayTotals(d){
  const tot=S.family.map(()=>({k:0,p:0,f:0,c:0}));
  d.meals.forEach(x=>{if(!x.rid)return;const r=plannedRecipe(S.plan,x.rid);x.fac.forEach((f,j)=>{if(!tot[j])return;tot[j].k+=r.kcal*f;tot[j].p+=r.p*f;tot[j].f+=r.f*f;tot[j].c+=r.c*f})});
  (d.extra||[]).forEach(e=>{const P=PROD[e.pid],t=tot[e.j];if(!t)return;t.k+=P.k*e.g/100;t.p+=P.p*e.g/100;t.f+=P.f*e.g/100;t.c+=P.c*e.g/100});
  return tot;
}

/* ------------------------------ UI-кирпичики ------------------------------ */
function ring(pct,size,sw,color,track,inner=''){
  const r=(size-sw)/2,c=2*Math.PI*r,o=c*(1-clamp(pct,0,1));
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}"><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${track}" stroke-width="${sw}"/><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${o}" style="transition:stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)"/></svg><div class="rv">${inner}</div></div>`;
}
const tbadge=s=>`<span class="tier t-${ST(s)}">${TIERS[ST(s)].n}</span>`;
const tierPills=()=>`<div class="pills wrapc">${TK.map(t=>`<button class="pill tap ${S.tiers[t]?'on':''}" data-act="tier" data-v="${t}">${TIERS[t].n}</button>`).join('')}</div>`;
// #STORE_MARKS — настоящие фирменные знаки, локальные файлы и исходные цвета брендов.
const smark=s=>!SK.includes(s)?'':`<img class="smark brand" src="img2/store/${s}.webp" alt="${esc(SN(s))}" width="32" height="32" decoding="async" draggable="false">`;
const seg=(act,cur,opts)=>`<div class="seg">${opts.map(([v,n])=>`<button data-act="${act}" data-v="${v}" class="${String(cur)===String(v)?'on':''}">${n}</button>`).join('')}</div>`;
const dish=(rid,cls)=>RID[rid]?.photoGenerated===false?`<div class="ph ${cls} recipe-photo-placeholder" aria-hidden="true">${I.fork}</div>`:`<img class="ph ${cls}" src="img2/dish/${rid}.jpg" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${IMG(RIMG[rid]||'pot_of_food')}';this.classList.add('emo')">`;
const rubN=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2});
const ini=s=>esc((s||'?').trim().charAt(0).toUpperCase()||'?');
const thumb=(rid,size)=>`<div class="thumb" style="background:${TINT[RID[rid].m[0]]};${size?`width:${size}px;height:${size}px`:''}"><img src="${IMG(RIMG[rid])}" alt=""></div>`;
function toast(t,img){
  document.querySelectorAll('.toast').forEach(e=>e.remove());clearTimeout(toast.t);
  const el=document.createElement('div');el.className='toast';el.setAttribute('role','status');el.innerHTML=I.ok+esc(t);
  document.body.appendChild(el);toast.t=setTimeout(()=>toastOut(el),2600);
}
const MONTHS=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const WDN=['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'];
const todayLabel=()=>{const d=new Date();return `${WDN[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`};
const greet=()=>{const h=new Date().getHours();return h<5?'Доброй ночи':h<12?'Доброе утро':h<18?'Добрый день':'Добрый вечер'};
const WD=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
const WDF=['воскресенье','понедельник','вторник','среду','четверг','пятницу','субботу'];
/* какой день плана сегодня (может быть за пределами плана: неделя кончилась) */
const todayIdx=()=>elapsedPlanDays(S.plan);
const planOver=()=>!!S.plan&&todayIdx()>=S.plan.days.length;
/* при открытии приложения (и каждый новый день) лента дней встаёт на сегодня; выбор внутри дня запоминаем */
function syncToday(){if(!S.plan)return;const k=new Date().toDateString();if(S.dayAt===k)return;
  S.dayAt=k;S.day=clamp(todayIdx(),0,S.plan.days.length-1);save()}
/* выбранный день — в центр ленты (только сама лента, страница не прокручивается) */
function centerDay(smooth){const d=$('.days'),c=d?.querySelector('.dchip.on');if(!d||!c)return;
  d.scrollTo({left:c.offsetLeft-(d.clientWidth-c.offsetWidth)/2,behavior:smooth&&!CALM.matches?'smooth':'auto'})}
const dayDate=i=>{const d=new Date(S.plan?.start||Date.now());d.setDate(d.getDate()+i);return d};
function planPeriodCaption(){if(!S.plan?.days?.length)return '';const n=S.plan.days.length,left=Math.max(0,n-elapsedPlanDays(S.plan)),fmt=d=>d.toLocaleDateString('ru-RU',{day:'numeric',month:'short'});return `<div class="plan-period-caption">${fmt(dayDate(0))} — ${fmt(dayDate(n-1))} · осталось ${left} ${plural(left,'день','дня','дней')}</div>`}

/* ------------------------------ экраны ------------------------------ */
/* #PLAN_COVERAGE — сумма вверху относится к собранным дням; старую оценку полного периода не показываем. */
function shortNote(total,compact=false){
 const c=planCoverage();if(!c)return '';
 const budget=c.reason==='budget',title=c.partial?'Пока удалось подобрать только часть блюд.':budget?`При сборке бюджета хватило на ${c.saved} ${plural(c.saved,'день','дня','дней')}.`:`Меню пока на ${c.saved} ${plural(c.saved,'день','дня','дней')} из ${c.requested}.`;
 const text=c.partial?'Проверьте бюджет и ограничения в настройках.':budget?'Можно изменить бюджет и дополнить меню.':'Можно дополнить меню до выбранного срока.';
 const act=c.partial||budget?'editBudget':'completeMenu',label=c.partial?'Настройки меню':budget?'Изменить бюджет':'Дополнить меню';
 if(compact)return `<div class="basket-coverage-note" role="note"><span><b>${title}</b><small>${text}</small></span><button class="tap" data-act="${act}">${label}</button></div>`;
 return `<div class="short"><b>${title}</b><span>${text}</span><button class="tap" data-act="${act}">${label}</button></div>`;
}
const missingNote=rec=>rec.missing.length?`<div class="warn">В сумму не входят недоступные товары: ${rec.missing.map(id=>PROD[id].n).join(', ')}</div>`:'';
/* день готовки: что варим впрок, сколько порций и контейнеров */
function cookRows(di){
  const d=S.plan.days[di];if(!d)return[];
  return d.meals.map((x,k)=>[x,k]).filter(([x])=>x.prep&&x.rid).map(([x,k])=>{
    const bt=batchOf(di,k),n=bt?bt.items.length:1;if(n<2)return null;
    /* порции = тарелки: сколько раз это блюдо съедят за все дни; контейнеры — всё, кроме сегодняшнего */
    let por=0,box=0;bt.items.forEach(([dd,kk])=>{const y=S.plan.days[dd].meals[kk],n=y.fac.filter(f=>f>.05).length;por+=n;if(dd!==di)box+=n});
    return{x,k,n,por,box};
  }).filter(Boolean);
}
function cookCard(){
  if(!S.plan)return '';
  const di=clamp(S.day,0,S.plan.days.length-1),rows=cookRows(di);
  if(!rows.length)return '';
  const box=rows.reduce((a,r)=>a+r.box,0),n=Math.max(...rows.map(r=>r.n));
  return `<div class="cook"><div class="ch"><span class="ci">${I.fork}</span><div><b>Сегодня день готовки</b><span>варим сразу на ${n} ${plural(n,'день','дня','дней')}</span></div></div>
    ${rows.map(r=>`<button class="row tap" data-act="recipe" data-v="${r.x.rid}" data-di="${di}" data-mi="${r.k}">${dish(r.x.rid,'dp sm')}<span class="rl">${esc(plannedRecipe(S.plan,r.x.rid).n)}<div>${MEAL[r.x.meal]} · на ${r.n} ${plural(r.n,'день','дня','дней')} · ${Math.round(r.por)} ${plural(Math.round(r.por),'порция','порции','порций')}</div></span><span class="chev">${I.chev}</span></button>`).join('')}
    <div class="cf">Понадобится контейнеров: <b>${box}</b>. Остудите и уберите в холодильник в течение 2 часов, съешьте за 3 дня. ${kit().micro?'Порцию из контейнера разогрейте в микроволновке 2–3 минуты, перемешав на середине.':'Порцию из контейнера разогрейте на сковороде или в кастрюле под крышкой.'}</div></div>`;
}
/* накануне дня готовки: что разморозить, что замочить, что ещё не куплено и сколько нужно контейнеров */
const THAW_SKIP=new Set(['sosiski','sosiski_kur','pelmeni','pelmeni_kur','tunets']); // варятся из морозилки или консервы
const SOAK={goroh:'горох на 2–3 часа или на ночь',perlovka:'перловку на ночь'};
function prepTip(){
  if(!S.plan)return '';
  const di=clamp(S.day,0,S.plan.days.length-1),rows=cookRows(di+1);
  if(!rows.length)return '';
  const ids=[...new Set(rows.flatMap(r=>Object.keys(plannedRecipe(S.plan,r.x.rid).ing)))];
  const thaw=ids.filter(id=>!THAW_SKIP.has(id)&&ptags(id).some(t=>['chicken','pork','beef','fish'].includes(t)));
  const soak=ids.filter(id=>SOAK[id]);
  const need=shop().toBuy.filter(i=>ids.includes(i.pid)&&!S.bought[i.pid]);
  const box=rows.reduce((a,r)=>a+r.box,0),dt=dayDate(di+1);
  const L=[];
  if(thaw.length)L.push(`<b>Разморозить.</b> Если ${thaw.map(id=>PROD[id].n.toLowerCase()).join(', ')} в морозилке, вечером переложите в холодильник. ${kit().micro?'Если забыли, утром разморозьте в микроволновке в режиме «Разморозка».':'Если забыли, разморозьте в закрытом пакете в холодной воде, меняя воду каждые полчаса.'}`);
  if(soak.length)L.push(`<b>Замочить на ночь.</b> ${cap(soak.map(id=>SOAK[id]).join(', '))}. Так сварится быстрее.`);
  if(need.length)L.push(`<b>Докупить.</b> Ещё не отмечено купленным: ${need.slice(0,5).map(i=>PROD[i.pid].n.toLowerCase()).join(', ')}${need.length>5?` и ещё ${need.length-5}`:''}.`);
  if(box)L.push(`<b>Контейнеры.</b> Понадобится ${box} ${plural(box,'штука','штуки','штук')}, проверьте, что они чистые.`);
  if(!L.length)return '';
  return `<div class="cook tip"><div class="ch"><span class="ci">${I.bolt}</span><div><b>${di+1<S.plan.days.length?'Завтра':''} день готовки</b><span>${WD[dt.getDay()]}, ${dt.getDate()} · что сделать сегодня вечером</span></div></div>
    <ul class="tipl">${L.map(x=>`<li>${x}</li>`).join('')}</ul></div>`;
}
/* «Съел»: отметки хранятся по дате и человеку — S.ate['2026-11-20|0'] = [индексы приёмов, 'e0' — добавки] */
const dkey=i=>{const t=dayDate(i);return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`};
const ateKey=m=>dkey(clamp(S.day,0,(S.plan?.days.length||1)-1))+'|'+clamp(m??S.member,0,S.family.length-1);
const ateList=m=>(S.ate||{})[ateKey(m)]||[];
function eaten(d,mi,di){
  const L=di==null?ateList(mi):((S.ate||{})[dkey(di)+'|'+mi]||[]),t={k:0,p:0,f:0,c:0,n:0};
  L.forEach(k=>{
    if(String(k).startsWith('e')){const e=d.extra?.[+String(k).slice(1)];if(!e||e.j!==mi)return;const P=PROD[e.pid],q=e.g/100;t.k+=P.k*q;t.p+=P.p*q;t.f+=P.f*q;t.c+=P.c*q;t.n++;return}
    const x=d.meals[+k];if(!x?.rid)return;const r=plannedRecipe(S.plan,x.rid),f=x.fac[mi]||0;if(!f)return;
    t.k+=r.kcal*f;t.p+=r.p*f;t.f+=r.f*f;t.c+=r.c*f;t.n++});
  return t;
}
const ateBtn=(k,m)=>{const on=ateList(m).map(String).includes(String(k));
  return `<span class="atec ${on?'on':''}" data-act="ate" data-v="${k}"${m!=null?` data-m="${m}"`:''} role="checkbox" tabindex="0" aria-checked="${on}" aria-label="Съел">${I.check}</span>`};
function homeBudgetDetails(progress,budget){
 const available=Math.round((budget-progress.spent)*100)/100;
 const remaining=(progress.unknown?'от ':progress.remainingEstimated&&progress.remaining>0?'≈ ':'')+rub(progress.remaining)+(progress.unknown?' + '+progress.unknown+' без цены':'');
 const after=available-progress.remaining;
 return `<div class="home-budget-details"><span>Ещё купить<b data-home-remaining>${remaining}</b></span><span>${available>=0?'Сейчас в бюджете':'Бюджет превышен'}<b data-home-available>${progress.spentUnknown?'Неизвестен: неполный чек':(progress.estimated?'≈ ':'')+rub(Math.abs(available))}</b></span><span>${after>=0?'После покупок останется':'После покупок сверх бюджета'}<b data-home-forecast>${progress.unknown||progress.spentUnknown?'Неизвестен: есть товары без цены':'≈ '+rub(Math.abs(after))}</b></span></div>`;
}
function vHome(){
  if(!TabiPlans.has('menu'))return TabiPlans.freeHome();
  if(!S.plan)return `<div class="empty screen"><h2 class="lt" style="font-size:28px">Меню ещё не собрано</h2><p>Ответьте на пару вопросов, и приложение соберёт продукты под ваш бюджет.</p><button class="btn" data-act="wizard">Начать настройку</button></div>`;
  const sh=shop(),rec=sh.recommended,tot=effTotal(rec),progress=purchaseSummary(sh),showBought=progress.done>0||!!S.shoppingFinishedAt,heroSum=showBought?progress.spent:tot,pct=S.budget?heroSum/S.budget:0;
  const me=S.family[0]||{name:''};
  const d=S.plan.days[clamp(S.day,0,S.plan.days.length-1)];
  const mi=clamp(S.member,0,S.family.length-1),t=S.plan.targets[mi]||target(S.family[mi]),v=dayTotals(d)[mi]||{k:0,p:0,f:0,c:0};
  const nd=S.plan.days.length,per=nd===7?'неделю':nd===30?'месяц':nd+' '+plural(nd,'день','дня','дней');
  const m=S.family[mi]||me,goal=m.goal==='lose'?'худеет':m.goal==='gain'?'набирает':'держит вес';
  let h=`<div class="screen home-screen">
  <div class="top"><button class="ava tap" data-act="tab" data-v="profile" aria-label="Профиль">${TabiPersonal.avatar(me)}</button>
    <div class="who"><span>${greet()}${me.name&&me.name!=='Я'?', '+esc(me.name):''}</span><b>${todayLabel()}</b></div>
    ${planOver()?'':`<button class="rb tap" data-act="${S.dirty?'regen':'fab'}" aria-label="${S.dirty?'Обновить меню':'Другой вариант меню'}" title="${S.dirty?'Обновить меню':'Другой вариант меню'}">${I.spark}</button>`}</div>
  ${planOver()?`<div class="banner"><div class="t">Меню закончилось ${dayDate(S.plan.days.length-1).toLocaleDateString('ru-RU',{day:'numeric',month:'long'})}. Собрать на ${per}?</div><button data-act="fab">Собрать</button></div>`
   :''}
  <button class="hero balance-card balance-home tap" data-act="tab" data-v="basket">
   <div class="balance-face">
    <div class="balance-heading"><span class="k">${showBought?(progress.spentUnknown?'Известные расходы':progress.estimated?'Уже потратили · примерно':'Уже потратили'):S.repeatPurchase?'Повтор: '+esc(S.repeatPurchase.name):'Корзина на '+per}</span>${S.budget?`<span class="balance-percent">${Math.round(pct*100)}% ${showBought?'потрачено':'бюджета'}</span>`:''}</div>
    <div class="balance-amount"><div class="big"><span class="cn" data-ck="${showBought?'boughtH':'sumH'}" data-n="${heroSum}">${rubN(heroSum)}</span><small>₽</small></div>
    <span class="balance-limit">Бюджет ${rub(S.budget)}</span></div>
    <div class="bar"><i style="transform:scaleX(${Math.min(pct,1)})"></i></div>
    <div class="chips">${rec.set.filter(s=>rec.alloc[s]).map(s=>`<span>${smark(s)}${SN(s)}</span>`).join('')}</div>
   </div>
   ${homeBudgetDetails(progress,S.budget)}
   <span class="hero-cta">Список покупок <i>${I.chev}</i></span>
  </button>
  ${S.repeatPurchase?'':planPeriodCaption()}
  ${shortNote(rec.total)}
  ${missingNote(rec)}
  ${BasketUpdates.banner()}
  <div class="days">${S.plan.days.map((_,i)=>{const dt=dayDate(i);const ck=S.plan.days[i].meals.some(x=>x.prep),ti=todayIdx();return `<button class="dchip tap ${i===S.day?'on':''} ${ck?'ck':''} ${i<ti?'past':''} ${i===ti?'today':''}" data-act="day" data-v="${i}" ${ck?'title="День готовки"':''}>${WD[dt.getDay()]}<b>${dt.getDate()}</b>${ck?'<i class="pot"></i>':''}</button>`}).join('')}</div>
  ${S.family.length>1?`<div class="ctl">${seg('member',mi,S.family.map((x,i)=>[i,esc(x.name||'Без имени')]))}</div>`:''}
  ${(()=>{const e=hTotals(dkey(S.day)),pc=(a,b)=>Math.min(a/Math.max(b,1),1)*100,mini=(l,a,b,col)=>`<div class="km"><span>${l} <b>${Math.round(a)}</b>/${b} г</span><div class="mb"><i style="width:${pc(a,b)}%;background:${col}"></i></div></div>`;
    return `<div class="kcard" role="group" aria-label="Съедено за день"><div class="kc1"><span class="kt">${e.n?'Съедено':'Отмечайте съеденное ✓'}</span><span class="kv"><b class="cn" data-ck="ate" data-n="${Math.round(e.k)}">${Math.round(e.k).toLocaleString('ru-RU')}</b> / ${t.kcal.toLocaleString('ru-RU')} ккал</span></div>
    <div class="kb2"><i style="width:${pc(e.k,t.kcal)}%"></i><s style="left:${pc(v.k,t.kcal)}%" title="по меню"></s></div>
    <div class="kms">${mini('Б',e.p,t.p,'var(--pro)')}${mini('Ж',e.f,t.f,'var(--fat)')}${mini('У',e.c,t.c,'var(--carb)')}</div></div>`})()}
  ${cookCard()}${prepTip()}
  <div class="h2">Меню на день<small>${S.family.length>1?'порция: '+esc(m.name):''}</small></div><div class="dayx">`;
  d.meals.forEach((x,j)=>{
    if(x.who!=null&&x.who!==mi)return;
    if(!x.rid){h+=`<div class="meal empty">${MEAL[x.meal]} · ${x.limited?'не вошло в бюджет':'нет подходящих блюд'}</div>`;return}
    const r=plannedRecipe(S.plan,x.rid),f=x.fac[mi]||1;
    h+=`<button class="meal tap" data-act="recipe" data-v="${r.id}" data-di="${S.day}" data-mi="${j}">
      ${dish(r.id,'dp')}<div class="mt"><span class="badge">${MEAL[x.meal]}</span>${x.prep?`<span class="badge pk">Готовим на ${batchOf(S.day,j)?.items.length||PREP()} ${plural(batchOf(S.day,j)?.items.length||PREP(),'день','дня','дней')}</span>`:x.from!=null?`<span class="badge fr">Из контейнера</span>`:''}<div class="mn">${esc(r.n)}</div>
      <div class="mm"><b>${Math.round(r.kcal*f)}</b> ккал · Б ${Math.round(r.p*f)} г · ≈ ${rubR(rCost(r)*f)}</div></div>
      ${ateBtn(j)}</button>`;
  });
  h+=`</div>`;
  const ex=(d.extra||[]).filter(e=>S.family[e.j]&&(!sepMode()||e.j===mi));
  if(ex.length)h+=`<div class="h2">${sepMode()?'Добавка к меню':'Лично для каждого'}<small>для белка</small></div><div class="list dayx">${ex.map(e=>{const mm=S.family[e.j],P=PROD[e.pid];
    return `<div class="row">${pthumb(e.pid)}<span class="rl">${esc(mm.name||'Без имени')}: ${P.n.toLowerCase()}, ${fmtQty(e.pid,e.g)}<div>${ADDWHEN[e.pid]} · ${mm.goal==='lose'?'худеет':mm.goal==='gain'?'набирает':'держит вес'}</div></span><span class="badge">+${Math.round(P.p*e.g/100)} г</span>${ateBtn('e'+d.extra.indexOf(e),e.j)}</div>`}).join('')}</div>`;
  return h+'</div>';
}

function vPlanNutrition(di,mi){
  if(!TabiPlans.has('menu'))return '';
  if(!S.plan?.days?.[di]||!S.family[mi])return '';
  const d=S.plan.days[di],m=S.family[mi],t=S.plan.targets[mi]||target(m),v=dayTotals(d)[mi]||{k:0,p:0,f:0,c:0};
  const goal=m.goal==='lose'?'худеет':m.goal==='gain'?'набирает':'держит вес';
  /* «План на день»: сколько даст меню, если съесть всё, — рядом с нормой человека. Статус словами, а не «100 %» */
  const st=(a,b,tol)=>{const d=(a-b)/Math.max(b,1);return Math.abs(d)<=tol?['ok','в норме']:d>0?['hi',`на ${Math.round(d*100)} % больше нормы`]:['lo',`на ${Math.round(-d*100)} % меньше нормы`]};
  const ks=st(v.k,t.kcal,.05),dl=dayDate(di).toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
  const sp=(lab,val,tg,col)=>{const[c]=st(val,tg,.1);return `<div><span><i style="background:${col}"></i>${lab}</span><b>${Math.round(val)}<small> г</small></b><div class="nrm ${c}">норма ${tg} г</div><div class="mb"><i style="width:${Math.min(val/tg,1)*100}%;background:${col}"></i></div></div>`};
  return `<div class="h2" id="nut">План на день<small>${esc(m.name)} · ${goal}</small></div>
  <div class="nut-date"><label for="nutrition-day">День меню</label><select id="nutrition-day" aria-label="День запланированного меню">${S.plan.days.map((_,i)=>`<option value="${i}" ${i===di?'selected':''}>${dayDate(i).toLocaleDateString('ru-RU',{day:'numeric',month:'long'})}</option>`).join('')}</select></div>
  <div class="card nut"><div class="bigk"><div><div class="cap" style="margin-bottom:6px">Меню на ${dl} даст</div><div class="v"><span class="cn" data-ck="plan" data-n="${Math.round(v.k)}">${Math.round(v.k).toLocaleString('ru-RU')}</span><small> ккал</small></div><div class="cap" style="margin-top:4px">норма ${t.kcal.toLocaleString('ru-RU')} ккал${t.custom?' · своя':''}</div></div>
    <span class="badge st-${ks[0]}">${ks[1]}</span></div>
    <div class="kbar"><i style="width:${Math.min(v.k/t.kcal,1)*100}%"></i></div>
    <div class="split">${sp('Белки',v.p,t.p,'var(--pro)')}${sp('Жиры',v.f,t.f,'var(--fat)')}${sp('Углеводы',v.c,t.c,'var(--carb)')}</div>
    <p class="foot" style="margin:12px 2px 0">Расчёт для всего меню дня. Съеденное учитывается отдельно в дневнике.</p></div>
  `;
}

/* фото товара из магазина (расширение, закладка, скрипт), иначе — иллюстрация */
function photoOf(pid,s){
  const ok=u=>typeof u==='string'&&/^https:\/\//.test(u);
  const pick=st=>{for(const[img,nm] of [[S.extImg,S.extName],[S.pasteImg,S.pasteName],[feedCurrent(st)?FEED?.images:null,feedCurrent(st)?FEED?.names:null]]){const u=img?.[pid]?.[st];if(ok(u))return{u,st,name:nm?.[pid]?.[st]||''}}return null};
  /* только фото этого же магазина; своего нет — наша нарисованная картинка товара (img2/prod), чужие фото не берём */
  const own=pick(s);return own?{...own,own:true}:null;
}
const pthumb=(pid,s)=>{const p=photoOf(pid,s),m=pimg(pid),fb=`this.onerror=null;this.removeAttribute('referrerpolicy');this.parentNode.className='pi ${m.k}';this.parentNode.removeAttribute('style');this.src='${m.src}'`;
  if(!p)return `<div class="pi ${m.k}"><img src="${m.src}" alt="" loading="lazy" decoding="async"></div>`;
  return `<div class="pi photo${p.own?'':' ex'}" title="${p.own?'Фото товара из магазина':'Фото для примера из другого магазина'}"><img src="${esc(p.u)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="${fb}"></div>`};
const pnote=(pid,s)=>{const p=photoOf(pid,s);if(!p)return '';
  return p.own?(p.name?`<div class="pn">${esc(p.name)}</div>`:''):`<div class="pn ex">фото из ${SNgen(p.st)}</div>`};
const pic=id=>{const m=pimg(id);return `<img class="pic ${m.k}" src="${m.src}" alt="" loading="lazy" decoding="async">`};
const SNgen=s=>({chizhik:'Чижика',svetofor:'Светофора',magnit:'Магнита',dixy:'Дикси',pyat:'Пятёрочки',perek:'Перекрёстка',vkusvill:'ВкусВилла',azbuka:'Азбуки вкуса',samokat:'Самоката',lavka:'Яндекс Лавки',ozon:'Ozon fresh',lenta:'Ленты',auchan:'Ашана',metro:'METRO'}[s]||SN(s));
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);

function vBasket(){
  if(!TabiPlans.has('budget'))return TabiPlans.basicBasket();
  // #BASKET_SAVINGS — экономия относительно самой дорогой полной корзины.
  if(!S.plan&&!S.repeatPurchase)return vHome();
  const sh=shop(),rec=sh.recommended,st=activeStores(),tot=effTotal(rec);
  const singles=sh.singles.slice().sort((a,b)=>a.missing.length-b.missing.length||a.total-b.total);
  const complete=singles.filter(s=>!s.missing.length);
  const worst=complete[complete.length-1];
  const save_=worst&&!rec.missing.length?worst.total-rec.total:0;
  const all=sh.toBuy.length+householdItems().length,done=sh.toBuy.filter(i=>S.bought[i.pid]).length+householdItems().filter(i=>i.bought).length;
  const progress=purchaseSummary(sh),showBought=done>0||!!S.shoppingFinishedAt,heroSum=showBought?progress.spent:tot;
  const unpriced=householdUnpriced();
  const approximate=Object.entries(rec.alloc).some(([s,items])=>items.some(i=>S.paid?.[i.pid]==null&&validPrice(S.prices?.[i.pid]?.[s])==null&&validPrice(S.ext?.[i.pid]?.[s])==null&&feedPrice(i.pid,s)==null));
  const catalogPrices=Object.entries(rec.alloc).some(([s,items])=>items.some(i=>['catalog','delivery_catalog'].includes(FEED?.observations?.[i.pid]?.[s]?.scope)));
  const basketStores=rec.set.filter(id=>rec.alloc[id]?.length),deliveryBasket=basketStores.length>0&&basketStores.every(id=>ST(id)==='dlv');
  const finishShopping=deliveryBasket?'Закончить сборку':'Закончить покупки';
  let h=`<div class="screen basket-screen" role="region" aria-label="Корзина">

  ${S.shopMode&&all?`<div class="smode">${I.bag}<span>${deliveryBasket?'Сборка корзины: отмеченное уходит вниз':'Режим магазина: купленное уходит вниз'}</span></div>`:''}
  <div class="hero dark balance-card balance-basket"><div class="balance-face"><div class="basket-hero-head"><div class="k">${showBought?(progress.spentUnknown?'Известные расходы':progress.estimated?'Уже потратили · примерно':'Уже потратили'):!all?'Покупки не нужны':!sh.toBuy.length?'Покупки для дома':rec.missing.length?'Доступные покупки':approximate?'Примерная стоимость':catalogPrices?'По ценам каталога':'План покупок'}</div>
    ${save_>0&&!showBought?`<span class="badge basket-saving" title="По сравнению с самым дорогим магазином">Экономия ${rub(save_)}</span>`:''}<button class="rb tap basket-hero-more" data-act="basketMore" aria-label="Ещё действия с корзиной" aria-haspopup="dialog">${I.more}</button></div>
    <div class="balance-amount"><div class="big"><span class="cn" data-ck="${showBought?'boughtB':'sumB'}" data-n="${heroSum}">${rubN(heroSum)}</span><small>₽</small></div>
    <span class="balance-limit">Бюджет ${rub(S.budget)}</span></div>
    <div class="bar"><i style="transform:scaleX(${all?done/all:0})"></i></div>
    <div class="chips">${rec.set.filter(s=>rec.alloc[s]).map(s=>`<span>${smark(s)}${SN(s)}</span>`).join('')}<span>Куплено ${done} из ${all}</span></div>
   </div>
   <div class="basket-purchase-totals"><span>Ещё купить<b data-basket-remaining>${progress.unknown?'от ':progress.remainingEstimated&&progress.remaining>0?'≈ ':''}${rub(progress.remaining)}${progress.unknown?' + '+progress.unknown+' без цены':''}</b></span><span>${progress.spentUnknown?'Часть чеков без цены':progress.spent>S.budget?'Бюджет превышен':'Сейчас в бюджете'}<b>${progress.spentUnknown?'—':(progress.estimated?'≈ ':'')+rub(Math.abs(S.budget-progress.spent))}</b></span><span>${S.budget-progress.total>=0?'После покупок останется':'После покупок сверх бюджета'}<b>${progress.unknown||progress.spentUnknown?'Есть товары без цены':'≈ '+rub(Math.abs(S.budget-progress.total))}</b></span></div>
   <p class="balance-delivery">Доставка и сборы не включены</p>${shortNote(rec.total,true)}</div>
  ${missingNote(rec)}
  ${BasketUpdates.banner()}
  ${all?`<button class="btn ${S.shopMode?'lime':'soft'} tap basket-main-action" data-act="shopMode" aria-pressed="${!!S.shopMode}">${I.bag}${S.shopMode?finishShopping:deliveryBasket?'Собрать':'Я в магазине'}</button>
  ${S.shopMode?`<p class="foot">${deliveryBasket?'Добавляйте продукты в приложении сервиса доставки. Здесь отмечайте купленные товары; цену можно уточнить нажатием на неё.':'Положили в корзину, нажмите на товар. Если на ценнике другая цена, нажмите на цену и впишите свою. Остаток бюджета пересчитается.'}</p>`:''}`:''}
  ${S.shopMode?'':`<button class="basket-settings-entry tap" data-act="basketSettings" aria-haspopup="dialog"><span><b>Подбор корзины</b><small>${basketSetupLabel()}</small></span><span>Изменить ${I.chev}</span></button>`}`;
  if(S.shopMode&&all)h+=`<div class="shopbar" role="status"><div class="sbt"><span><b>${done}</b> из ${all} в корзине</span><span>Набрано <b>${progress.estimated?'≈ ':''}${rub(spentNow(rec))}</b></span></div><div class="sbb"><i style="width:${done/all*100}%"></i></div></div>`;
  h+=`<div class="basket-list-heading"><span>Список покупок</span><button class="pill tap" data-household="add">${I.plus} Добавить</button></div>`;
  rec.set.filter(s=>rec.alloc[s]).forEach(s=>{
    const list=S.shopMode?rec.alloc[s].slice().sort((a,b)=>!!S.bought[a.pid]-!!S.bought[b.pid]):rec.alloc[s],t=list.reduce((a,i)=>a+icost(i),0);
    h+=`<details class="sgd" data-k="b:${s}" ${dOpen('b:'+s,true)?'open':''}><summary class="sh">${smark(s)}<span class="shn">${SN(s)}${nearOn()&&S.near[s]?`<small>${fmtD(S.near[s].d)}${S.near[s].addr?' · '+esc(S.near[s].addr):''}</small>`:''}</span><span class="t">${rub(t)}</span><span class="chev">${I.chev}</span></summary><div class="sgroup">
      ${S.shopMode?shopList(list,s):list.map(i=>itemRow(i,s)).join('')}
      ${DLV_URL[s]?`<button class="dlvgo tap" data-act="dlvList" data-v="${s}">${I.cart}Заказать ${DLV_IN[s]}<span class="chev">${I.chev}</span></button>`:''}</div></details>`;
  });
  h+=householdRows()+omittedPurchasesButton();
  if(S.shopMode)return h+`<button class="btn soft tap" style="margin-top:18px" data-act="shopMode">${finishShopping}</button></div>`;
  /* «если всё в одном»: сначала обычные магазины, ниже — доставка */
  if(!done){
  const srow=o=>`<div class="row">${smark(o.set[0])}<span class="rl">${SN(o.set[0])}${o.missing.length?`<div class="pstl">нет ${o.missing.length} ${plural(o.missing.length,'товара','товаров','товаров')}</div>`:''}</span><span class="rp">${rub(o.total)}</span></div>`;
  const off=singles.filter(o=>ST(o.set[0])!=='dlv'),dlv=singles.filter(o=>ST(o.set[0])==='dlv');
  if(off.length)h+=`<div class="h2">Магазины<small>если всё в одном</small></div><div class="list">${off.map(srow).join('')}</div>`;
  if(dlv.length)h+=`<div class="h2">Доставка<small>без стоимости доставки</small></div><div class="list">${dlv.map(o=>srow(o).replace('</span><span class="rp">',`</span><button class="dlvs tap" data-act="dlvList" data-v="${o.set[0]}" data-all="1">Заказать</button><span class="rp">`)).join('')}</div>`;
  h+=`<details class="glass"><summary>Цены по каждому товару <span class="chev">${I.chev}</span></summary><div class="tsc"><table><tr><th>Товар</th>${st.map(s=>`<th>${smark(s)}</th>`).join('')}</tr>
    ${sh.toBuy.map(i=>{const os=st.map(s=>sh.offers[i.pid]?.[s]),mn=Math.min(...os.filter(Boolean).map(o=>o.cost)),bs=Object.keys(rec.alloc).find(x=>rec.alloc[x].some(y=>y.pid===i.pid));
      return `<tr><td>${PROD[i.pid].n}<div class="cap">нужно ${fmtQty(i.pid,i.buy)}</div></td>${os.map((o,k)=>!o?'<td class="muted">нет</td>':`<td class="num ${o.cost===mn?'best':''} ${st[k]===bs?'pick':''}">${rub(o.cost)}<div class="cap">${o.packs} × ${o.pl}</div>${st[k]===bs?'<div class="cap in">в списке</div>':''}</td>`).join('')}</tr>`}).join('')}</table></div></details>`;
  }
  const home=sh.items.filter(i=>i.have>0&&i.need>0&&!i.base),base=sh.items.filter(i=>i.base),left=confirmedLeftovers(sh);
  const plist=arr=>`<div class="list">${arr.map(([id,q])=>`<div class="row">${pic(id)}<span class="rl">${PROD[id].n}</span><span class="rv">${q}</span></div>`).join('')}</div>`;
  if(home.length)h+=`<div class="h2">Берём из дома</div>${plist(home.map(i=>[i.pid,fmtQty(i.pid,Math.min(i.have,i.need))]))}`;
  if(base.length)h+=`<div class="h2">База на кухне<small>не входит в сумму</small></div><div class="list">${base.map(i=>`<div class="row">${pic(i.pid)}<span class="rl">${PROD[i.pid].n}<div>нужно ${fmtQty(i.pid,i.need)}</div></span><button class="addb tap" data-act="baseOut" data-v="${i.pid}" aria-label="Купить: ${PROD[i.pid].n}">${I.plus}</button></div>`).join('')}</div><p class="foot">Считаем, что это у вас есть. Если закончилось, нажмите «+», и продукт попадёт в покупки.</p>`;
  if(left.length)h+=`<div class="h2">Запас после меню</div>${plist(left.map(i=>[i.pid,'~'+fmtQty(i.pid,i.left)]))}`;
  return h+'</div>';
}

/* #BASKET_SIMPLE_CONTROLS — на экране покупки; редкие действия и подбор — в отдельных шторках. */
function basketSetupLabel(){return `${S.maxStores===1?'1 магазин':S.maxStores===2?'2 магазина':'Где дешевле'} · ${productChoiceLabel()}`}
function basketSettingsBody(){return `<div class="lbl">Сколько магазинов</div>${seg('basketMaxStores',S.maxStores>2?9:S.maxStores,[[1,'1 магазин'],[2,'2 магазина'],[9,'Где дешевле']])}
 <div class="lbl">Какие магазины учитывать</div><div class="pills fill">${TK.map(t=>`<button class="pill tap ${S.tiers[t]?'on':''}" data-act="basketTier" data-v="${t}" aria-pressed="${!!S.tiers[t]}">${TIERS[t].n}</button>`).join('')}</div>
 <div class="lbl">Какие продукты выбирать</div><div class="list"><button class="row tap" data-act="productChoices"><span class="rl">${productChoiceLabel()}</span><span class="chev">${I.chev}</span></button></div>`}
function sheetBasketSettings(){openSheet(`<div id="basket-settings"><div class="shead"><h2 class="lt" style="font-size:26px">Подбор корзины</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div><div id="basket-settings-body">${basketSettingsBody()}</div><button class="btn" data-act="closeSheet">Готово</button></div>`)}
function refreshBasketSettings(){const body=document.getElementById('basket-settings-body');if(body){morph(body,basketSettingsBody());afterRender(body)}}
function sheetBasketMore(){openSheet(`<div id="basket-more"><div class="shead"><h2 class="lt" style="font-size:26px">Корзина</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>
 ${typeof ShoppingPlus!=='undefined'?ShoppingPlus.toolbar():''}
 ${S.dirty?`<button class="btn tap" data-act="regen">Обновить меню</button>`:''}
 <div class="list"><button class="row tap" data-price-update="refresh">${I.refresh||I.cart}<span class="rl">Проверить цены</span><span class="chev">${I.chev}</span></button><button class="row tap" data-act="share">${I.copy}<span class="rl">Поделиться списком</span><span class="chev">${I.chev}</span></button><button class="row tap" data-act="basketSettings">${I.cart}<span class="rl">Подбор корзины</span><span class="chev">${I.chev}</span></button></div></div>`)}

/* ---- время готовки: считаем из шагов рецепта ----
   Есть в тексте «варить 20 минут», «1,5 часа» — берём (диапазон — верхнюю границу; «по 3 минуты с каждой стороны» ×4:
   две стороны и две партии). Нет — оцениваем по действию и продукту: отварить свёклу ~50 мин, рис ~20 и т. п.
   Замачивание не считаем (оно накануне, есть в подсказке дня готовки). Плюс подготовка: 3 мин + по минуте на продукт. */
const BOIL=[[/свекл|свёкл/,50],[/говяд/,90],[/горох/,60],[/перлов/,50],[/кур/,30],[/картоф/,25],[/гречк|рис|пшен|чечевиц/,20],[/макарон/,12],[/яйц|яйко/,10],[/лапш/,7]];
const RTIME={};
function rTime(r){
  if(Number.isFinite(r.minutes)&&r.minutes>0)return r.minutes;
  if(RTIME[r.id]!=null)return RTIME[r.id];
  const st=(r.st||'').toLowerCase();let t=0;
  if(/готовить не нужно/.test(st))return RTIME[r.id]=2;
  for(const sent of st.split(/\.\s+/)){
    if(/замоч/.test(sent))continue;
    let e=0,has=false;
    for(const m of sent.matchAll(/(\d+(?:,\d+)?)(?:\s*[–-]\s*(\d+(?:,\d+)?))?\s*(минут|мин|час)/g)){
      let v=parseFloat((m[2]||m[1]).replace(',','.'));if(m[3]==='час')v*=60;
      if(/кажд[а-я]* сторон/.test(sent.slice(m.index)))v*=4;e+=v;has=true}
    if(/полчаса/.test(sent)){e+=30;has=true}
    if(/по минуте/.test(sent)){e+=/блин/.test(sent)?20:4;has=true}
    if(!has){
      if(/отвар|свар|варить/.test(sent))e=Math.max(15,...BOIL.filter(([re])=>re.test(sent)).map(([,v])=>v));
      else if(/туш/.test(sent))e=25;
      else if(/запе[кч]|духовк/.test(sent))e=30;
      else if(/напеч|блин/.test(sent))e=20;
      else if(/жар|подсуш/.test(sent))e=8;
    }
    t+=e;
  }
  t+=Math.min(12,3+Object.keys(r.ing||{}).length);
  return RTIME[r.id]=Math.max(5,Math.ceil(t/5)*5);
}
const fmtTime=m=>m<60?`${m} мин`:`${Math.floor(m/60)} ч${m%60?' '+m%60+' мин':''}`;

/* ---- рецепты: поиск, избранное, сортировка ---- */
let RQ=''; // строка поиска — не сохраняем, живёт до перезагрузки
const RSORT=[['def','Как обычно','избранное сверху'],['cheap','Сначала дешевле','по цене порции'],['kcal','Меньше калорий','по калориям порции'],['fast','Быстрее готовить','по времени']];
function rList(){
  /* тот же разбор слов, что у «пожеланий своими словами»: начало слова, по названию и по составу */
  const q=norm(RQ).split(/\s+/).filter(w=>w.length>1).map(stem);
  const hit=r=>{if(!q.length)return true;const t=(rText(r)+' '+rIng(r)).split(/\s+/);return q.every(w=>t.some(x=>x.startsWith(w)))};
  if(RLC)return RLC.list;
  const L=TabiPlans.recipes(RECIPES).filter(r=>(S.rf==='all'||(S.rf==='fav'?S.likes.includes(r.id):r.m.includes(S.rf)))&&hit(r));
  /* один проход: цена и «исключено» на каждое блюдо, цены продуктов один раз (раньше сотни повторов при сортировке) */
  const st=activeStores(),um={},ex={},co={};
  const umin=pid=>pid in um?um[pid]:(um[pid]=(()=>{let b=Infinity;st.forEach(s=>{const p=price(pid,s);if(p!=null)b=Math.min(b,p/PROD[pid].pack)});return b===Infinity?null:b})());
  L.forEach(r=>{ex[r.id]=excluded(r);co[r.id]=Object.entries(r.ing).reduce((a,[id,g])=>a+(umin(id)??0)*g,0)});
  const key={cheap:r=>recipePriceKnown(r)?co[r.id]:Infinity,kcal:r=>r.kcal,fast:r=>rTime(r)}[S.rs];
  L.sort((a,b)=>ex[a.id]-ex[b.id]||(key?key(a)-key(b):S.likes.includes(b.id)-S.likes.includes(a.id)));
  RLC={list:L,ex,co};queueMicrotask(()=>{RLC=null});
  return L;
}
let RLC=null; // кэш списка рецептов на одну отрисовку
function recipeSettingNote(r){
  if(r.blocked||Object.keys(r.ing).some(badProd))return 'Не подходит ограничениям';
  if((S.nodish||[]).includes(r.id))return 'Вы исключили это блюдо';
  if(!kitOk(r))return 'Нужна другая техника';
  return '';
}
// #RECIPE_BATCHES — сначала 12 карточек, затем по 24; поиск и сортировка работают по всему каталогу.
const RECIPE_PAGES=new Map();
const recipePageKey=()=>JSON.stringify([S.rf,S.rs,RQ.trim().toLowerCase()]);
function rGrid(){
  const list=rList(),shown=Math.min(list.length,RECIPE_PAGES.get(recipePageKey())||12);
  if(!list.length)return `<div class="rempty">${S.rf==='fav'&&!RQ.trim()
    ?`<b>В избранном пока пусто</b><span>Нажмите ${I.star} на карточке блюда, и оно появится здесь и будет чаще попадать в меню.</span>`
    :`<b>Ничего не нашли</b><span>Попробуйте другое слово. Ищем по названию блюда и продуктам.</span>${RQ.trim()?`<button class="btn soft tap" data-act="rqClear">Очистить поиск</button>`:''}`}</div>`;
  const C=RLC||{ex:{},co:{}};
  return `<div class="rgrid">${list.slice(0,shown).map(r=>{const off=C.ex[r.id]??excluded(r),on=S.likes.includes(r.id);return `<article data-motion-key="recipe:${r.id}" class="rc ${off?'off':''}"><button class="rc-open tap" data-act="recipe" data-v="${r.id}">
    ${dish(r.id,'rt')}<span class="badge white kb">${Math.round(r.kcal)} ккал</span>
    <div class="rn">${esc(r.n)}</div><div class="rm"><span class="rtm">${I.clock}${fmtTime(rTime(r))}</span><b>${recipePriceLabel(r,C.co[r.id]??rCost(r))}</b></div><div class="rk">${MEAL[r.m[0]]}${recipeSettingNote(r)?`<span class="recipe-setting-note">${recipeSettingNote(r)}</span>`:''}</div></button><button class="star ${on?'on':''}" data-act="like" data-v="${r.id}" aria-label="${on?'Убрать из избранного':'В избранное'}">${I.star}</button></article>`}).join('')}${shown<list.length?`<button class="more tap" data-act="recipesMore">Показать ещё · ${Math.min(24,list.length-shown)}</button>`:''}</div>`;
}
const rHead=()=>{const n=rList().length,so=RSORT.find(x=>x[0]===S.rs)||RSORT[0];
  return `${n} ${plural(n,'блюдо','блюда','блюд')}${n===TabiPlans.recipes(RECIPES).length?'':' из '+TabiPlans.recipes(RECIPES).length}${S.rs!=='def'?' · '+so[1].toLowerCase():''}`};
function vRecipes(){
  const F=[['all','Все'],['fav',`Избранное${S.likes.length?' · '+S.likes.length:''}`],['b','Завтраки'],['l','Обеды'],['d','Ужины'],['s','Перекусы']];
  const so=RSORT.find(x=>x[0]===S.rs)||RSORT[0];
  return `<div class="screen recipes-screen" role="region" aria-label="Рецепты"><div class="recipe-count" id="rcount">${rHead()}</div>
  <div class="recipe-search-row"><label class="rsearch">${I.search}<input id="rq" type="search" enterkeyhint="search" autocomplete="off" placeholder="Блюдо или продукт" value="${esc(RQ)}" aria-label="Поиск рецептов"><button type="button" class="rqx tap" data-act="rqClear" aria-label="Очистить поиск" ${RQ?'':'hidden'}>${I.x}</button></label><button class="rb tap sortb ${S.rs!=='def'?'on':''}" data-act="rsort" aria-label="Сортировка: ${so[1]}">${I.sort}</button></div>
  <div class="pills ctl recipe-filters" role="group" aria-label="Категории рецептов">${F.map(([v,n])=>`<button class="pill tap ${S.rf===v?'on':''}" data-act="rf" data-v="${v}" aria-pressed="${S.rf===v}">${v==='fav'?I.star:''}${n}</button>`).join('')}</div>
  <div id="rbox">${rGrid()}</div>
  ${TabiPlans.snapshot().plan.recipeLimit!==null?TabiPlans.offer('catalog'):''}
  <p class="foot" style="text-align:center;margin-top:16px">Калории и цена указаны на одну стандартную порцию, время примерное, по шагам рецепта. «Цена уточняется» — пока нет цен на весь состав. Пищевые ограничения учитываем при составлении меню.</p></div>`;
}
/* поиск перерисовывает только сетку — поле не теряет фокус и клавиатура не прячется */
function rRefresh(){const b=$('#rbox');if(!b)return;morph(b,rGrid());if(typeof clampAll==='function')clampAll(b);
  const c=$('#rcount');if(c)c.textContent=rHead();
  const x=$('.rqx');if(x)x.hidden=!RQ}
document.addEventListener('input',e=>{if(e.target.id==='rq'){RQ=e.target.value;rRefresh()}});

/* ----- панели настроек (используются и в мастере, и в профиле) ----- */
function pFamily(){
  const o=(v,arr)=>arr.map(([k,n])=>`<option value="${k}"${String(v)===String(k)?' selected':''}>${n}</option>`).join('');
  return S.family.map((m,i)=>{const t=target(m);return `<div class="member">
    <div class="mh"><button type="button" class="mava avatar-button tap" data-personal="avatar-open" data-member="${i}" aria-label="Изменить аватар ${esc(m.name||'участника семьи')}">${TabiPersonal.avatar(m)}</button>
      <input data-f="${i}" data-k="name" value="${esc(m.name)}" placeholder="Имя">
      ${S.family.length>1?`<button class="rb" data-act="delMember" data-v="${i}" aria-label="Удалить: ${esc(m.name||'без имени')}">${I.x}</button>`:''}</div>
    ${seg('sex:'+i,m.sex,[['m','Мужчина'],['f','Женщина']])}
    <div class="g3" style="margin-top:10px">
      <label><span class="mini">Возраст</span><input class="field num" data-f="${i}" data-k="age" type="number" min="1" max="100" inputmode="numeric" value="${m.age}"></label>
      <label><span class="mini">Вес, кг</span><input class="field num" data-f="${i}" data-k="weight" type="number" min="5" step="any" inputmode="numeric" value="${m.weight}"></label>
      <label><span class="mini">Рост, см</span><input class="field num" data-f="${i}" data-k="height" type="number" min="50" step="any" inputmode="numeric" value="${m.height}"></label></div>
    <div class="g2" style="margin-top:10px">
      <label><span class="mini">Активность</span><select class="field" data-f="${i}" data-k="act">${o(m.act,[[1.2,'Сидячая'],[1.375,'Лёгкая'],[1.55,'Средняя'],[1.725,'Высокая']])}</select></label>
      <label><span class="mini">Цель</span><select class="field" data-f="${i}" data-k="goal">${o(m.goal,[['keep','Держать вес'],['lose','Похудеть'],['gain','Набрать']])}</select></label></div>
    <button type="button" class="mk tap" id="kc${i}" data-act="kbju" data-v="${i}" aria-label="Изменить норму КБЖУ">${kcLine(m,t)}</button></div>`}).join('')+`<p class="foot">${S.family.length} из ${TabiPlans.familyLimit()} участников${S.family.length>TabiPlans.familyLimit()?' · Для нового меню выберите подходящий тариф или уменьшите состав семьи.':''}</p><button class="add tap" data-act="addMember">${I.plus} Добавить человека</button>`+
  (S.family.length>1?`<span class="lbl" style="margin-top:18px">Как готовите</span>${seg('cook',S.cook==='sep'?'sep':'shared',[['shared','Общие блюда'],['sep','Каждому своё']])}
  <div class="note" style="margin-top:8px">${S.cook==='sep'?'У каждого своё меню под его цель. Кто худеет, получит больше белка и меньше жира, кто набирает, сытнее.':'Одно блюдо на всех, но у каждого своя порция в граммах под его калории и цель.'}</div>`:'');
}
const kcLine=(m,t)=>`<span class="k">${t.custom?'Своя норма':'Норма'} <b>${t.kcal.toLocaleString('ru-RU')}</b> ккал</span><span>Б <b>${t.p}</b> г</span><span>Ж <b>${t.f}</b> г</span><span>У <b>${t.c}</b> г</span>${+m.age<15&&!t.custom?'<span>детская норма</span>':''}<span class="ed">${I.pen||'Изменить'}</span>`;
/* быстрые суммы и предел ползунка — под выбранный срок (для недели 3–12 тыс, для месяца 15–45 тыс) */
const BPRE=()=>({3:[1500,2000,3000,5000],5:[2000,3000,5000,8000],7:[3000,5000,8000,12000],14:[6000,10000,15000,20000],30:[15000,20000,30000,45000]}[S.days]||[3000,5000,8000,12000]);
const BMAX=()=>S.days>=30?100000:S.days>=14?60000:40000;
const bfmt=v=>(+v||0).toLocaleString('ru-RU').replace(/\s/g,'\u00a0');
const bk=v=>(v/1000).toLocaleString('ru-RU')+' тыс';
// #PRODUCT_PREFERENCES — выбор товаров доступен в корзине и первой настройке.
const PRODUCT_CHOICES=[['economy','Экономия','Самые доступные из найденных товаров.'],['balanced','Средний сегмент','Средняя цена среди найденных вариантов.'],['brands','Свои бренды','Сначала бренды, которые вы укажете.']];
const productChoiceMode=()=>PRODUCT_CHOICES.some(x=>x[0]===S.productChoice)?S.productChoice:'economy';
const productChoiceLabel=()=>PRODUCT_CHOICES.find(x=>x[0]===productChoiceMode())[1];
function productChoicePanel(){
  return `<section class="product-choice"><div class="lbl">Какие продукты выбирать</div><div class="product-choice-options" role="radiogroup" aria-label="Подбор продуктов">${PRODUCT_CHOICES.map(([id,name,desc])=>`<button class="product-choice-option tap ${productChoiceMode()===id?'on':''}" role="radio" tabindex="${productChoiceMode()===id?0:-1}" aria-checked="${productChoiceMode()===id}" data-act="productChoice" data-v="${id}"><span><b>${name}</b><small>${desc}</small></span><span class="product-choice-check" aria-hidden="true">${productChoiceMode()===id?I.check:''}</span></button>`).join('')}</div>
  ${productChoiceMode()==='brands'?`<label class="product-brand-input"><span class="lbl">Бренды через запятую</span><textarea class="field" data-product-brands maxlength="200" rows="2" placeholder="Например: Простоквашино, Увелка">${esc(S.productBrands||'')}</textarea></label><button class="btn soft tap" data-act="productBrandsSave">Сохранить бренды</button><p class="foot">Если бренд не найден, выберем средний по цене вариант.</p>`:''}
  <p class="foot">Цена не определяет качество. Если найден один товар, покажем его.</p></section>`;
}
function sheetProductChoices(){openSheet(`<div class="shead"><h2 class="lt" style="font-size:26px">Ваш выбор продуктов</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>${productChoicePanel()}`)}
// #PRODUCT_CHOICE_LOCKS — сохраняем уже купленные товары и ручные цены.
function productChoiceLocks(){
  const locks={};for(const [pid,stores] of Object.entries(FEED?.observations||{}))for(const [store,row] of Object.entries(stores))if(S.bought[pid]||validPrice(S.prices[pid]?.[store])!=null)((locks[pid]||={})[store]=row);return locks;
}
function applyProductChoice(){
  BasketUpdates.ensure();
  FEED=TabiPriceFeed.chooseProducts(FEED,productChoiceMode(),S.productBrands,Date.now(),productChoiceLocks(),typeof ShoppingPlus!=='undefined'?ShoppingPlus.preferences():{});
  BasketUpdates.keep();markBasketChanged();rerenderBody();
}
document.addEventListener('keydown',e=>{
  const option=e.target.closest?.('[data-act="productChoice"]');
  if(!option||!['ArrowDown','ArrowRight','ArrowUp','ArrowLeft','Home','End'].includes(e.key))return;
  e.preventDefault();const options=[...option.closest('[role="radiogroup"]').querySelectorAll('[data-act="productChoice"]')];
  const index=options.indexOf(option),next=e.key==='Home'?0:e.key==='End'?options.length-1:(index+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)+options.length)%options.length;
  const value=options[next].dataset.v,modal=!!option.closest('.sheet');options[next].click();
  (modal?document.querySelector('.sheet'):document).querySelector(`[data-act="productChoice"][data-v="${value}"]`)?.focus();
});
function pBudget(){
  if(!TabiPlans.has('budget'))return TabiPlans.offer('budget');
  const p=clamp((S.budget-1000)/(BMAX()-1000),0,1)*100;
  return `<div class="card" style="text-align:center;padding-top:18px">
    <span class="cap2">Бюджет на продукты</span>
    <div class="money"><input id="budgetIn" class="num" type="text" inputmode="numeric" autocomplete="off" aria-label="Бюджет, рублей" value="${bfmt(S.budget)}"><span>₽</span></div>
    <input id="budgetRange" type="range" min="1000" max="${BMAX()}" step="500" value="${clamp(S.budget,1000,BMAX())}" style="--p:${p}%" aria-label="Бюджет">
    <div class="pills fill">${BPRE().map(v=>`<button class="pill tap ${S.budget===v?'on':''}" data-act="budget" data-v="${v}">${bk(v)}</button>`).join('')}</div></div>
  <span class="lbl ico" style="margin-left:4px"><img src="img2/ui/calendar.webp" alt="">Срок от дня сборки</span>${seg('days',S.days,[[3,'3 дня'],[5,'5 дней'],[7,'7 дней'],[14,'14 дней'],[30,'30 дней']])}
  <span class="lbl" style="margin-left:4px">Сколько магазинов обходить</span>${seg('maxStores',S.maxStores>2?9:S.maxStores,[[1,'Один'],[2,'Два'],[9,'Сколько угодно']])}
  ${productChoicePanel()}
  <div class="list" style="margin-top:20px"><label class="row"><span class="ri">${I.fork}</span><span class="rl">Перекус<div>Четвёртый приём пищи</div></span><input type="checkbox" class="sw" data-act="snack" ${S.snack?'checked':''}></label></div>`;
}
function pStores(){
  if(!TabiPlans.has('budget'))return TabiPlans.offer('budget');
 const available=S.home?orderedStores():[],enabled=available.filter(id=>S.stores[id]&&S.tiers[ST(id)]),priority=S.storeMode==='priority';
 return `${geoPanel()}<div class="h2">Ваши магазины</div><p class="foot">Включите магазины, в которых готовы покупать.</p>
 ${seg('storeMode',priority?'priority':'price',[['price','Дешевле'],['priority','Любимые магазины']])}
 <p class="foot">${priority?'Поднимите любимые магазины выше. Выберем их, если хватает бюджета.':'Сравним включённые магазины и выберем более выгодную корзину.'}</p>
 <div class="list store-options" data-noclamp>${available.map(id=>{const on=S.stores[id]&&S.tiers[ST(id)],rank=enabled.indexOf(id);return `<div class="row store-option"><label class="store-choice">${smark(id)}<span class="rl">${SN(id)}<div>${nearOn()&&S.near[id]?fmtD(S.near[id].d)+(S.near[id].addr?' · '+esc(S.near[id].addr):''):ST(id)==='dlv'?'Работает в городе · адрес уточнит сервис':''}</div></span><input type="checkbox" class="sw" data-act="store" data-v="${id}" ${on?'checked':''} aria-label="Покупать в ${SN(id)}"></label>${priority&&on?`<div class="store-rank"><span aria-label="Приоритет ${rank+1}">${rank+1}</span><button class="rb" data-act="storeMove" data-v="${id}" data-dir="-1" aria-label="Покупать в ${SN(id)} в первую очередь" ${rank===0?'disabled':''}>↑</button><button class="rb" data-act="storeMove" data-v="${id}" data-dir="1" aria-label="Понизить приоритет ${SN(id)}" ${rank===enabled.length-1?'disabled':''}>↓</button></div>`:''}</div>`}).join('')}</div>
 ${!available.length?'<p class="note">Пока нет подтверждённых магазинов. Выберите город или адрес из подсказок. Если поиск не удался, повторите его.</p>':''}
 <details class="store-advanced"><summary>Дополнительные настройки ${I.chev}</summary><span class="lbl">Класс магазинов</span><div class="tiers">${TK.map(t=>`<button class="tcard tap ${S.tiers[t]?'on':''}" data-act="tier" data-v="${t}"><b>${TIERS[t].n}</b><span>${available.filter(id=>ST(id)===t).map(SN).join(', ')||'Нет доступных сетей'}</span><i class="chk">${I.check}</i></button>`).join('')}</div><div class="list"><label class="row"><span class="rl">Только с обновлёнными ценами<div>Без встроенных примерных цен</div></span><input type="checkbox" class="sw" data-act="hideApprox" ${S.hideApprox?'checked':''}></label></div></details>`;
}
/* ---------- пожелания своими словами: «не люблю каши на воде», «морковный салат» ---------- */
let WQ='';
const norm=t=>t.toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9 ]/g,' ');
const STOP=new Set('не на с и в из по со для без люблю хочу ем ешь нравится нравятся очень совсем блюдо блюда еда'.split(' '));
/* грубая основа слова: «морковный» → «морко», «каши» → «каш», «яблоком» → «яблок» */
const stem=w=>w.slice(0,Math.min(5,Math.max(3,w.length-2)));
/* к названию блюда добавляем общие слова, которыми его могут назвать */
const rText=r=>{const n=norm(r.n);return n+(/каш|овсян/.test(n)?' каша':'')+(/суп|борщ|щи|уха|рассольн/.test(n)?' суп':'')+(/салат/.test(n)?' салат':'')
  +(/котлет|фрикадел|фарш|гуляш|свинин|говяд|флотск/.test(n)?' мясо':'')+(/минтай|хек|тунец|тунц|уха/.test(n)?' рыба':'')};
const rIng=r=>Object.keys(r.ing).map(id=>norm(PROD[id].n)).join(' ');
function wishFind(q){
  const ws=norm(q).split(/\s+/).filter(w=>w.length>1&&!STOP.has(w)).map(stem);
  if(!ws.length)return{rs:[],ps:[]};
  /* слово запроса должно совпасть с НАЧАЛОМ слова в блюде: «печень» не цепляет «запечённый» */
  const has=(txt,w)=>txt.split(/\s+/).some(x=>x.startsWith(w));
  /* сначала по названию блюда; если так не нашлось — по составу («всё с печенью») */
  let rs=RECIPES.filter(r=>{const t=rText(r);return ws.every(w=>has(t,w))});
  if(!rs.length)rs=RECIPES.filter(r=>{const t=rText(r)+' '+rIng(r);return ws.every(w=>has(t,w))});
  rs=uniqueDishes(rs.filter(r=>!r.blocked&&!Object.keys(r.ing).some(badProd)));
  const ps=preferenceProducts().filter(p=>ws.every(w=>has(norm(p.n),w)));
  return{rs,ps};
}
function wishRes(){
  if(norm(WQ).trim().length<2)return '';
  const{rs,ps}=wishFind(WQ);
  if(!rs.length&&!ps.length)return `<div class="cap" style="padding:8px 4px">Не нашли такого блюда. Попробуйте одним словом: «каша», «салат», «печень».</div>`;
  const nd=S.nodish||[];const allOff=rs.length&&rs.every(r=>nd.includes(r.id));
  return `<div class="list wres" data-noclamp>${rs.length>1?`<button class="row tap" data-act="nodishAll"><span class="rl"><b>${allOff?'Снова предлагать все':'Не предлагать все'} (${rs.length})</b></span></button>`:''}
    ${rs.map(r=>`<label class="row">${dish(r.id,'dp sm')}<span class="rl">${esc(r.n)}<div>${nd.includes(r.id)?'не предлагаем':MEAL[r.m[0]]||''}</div></span><input type="checkbox" class="sw no" data-act="nodish" data-v="${r.id}" ${nd.includes(r.id)?'checked':''}></label>`).join('')}
    ${ps.map(p=>`<label class="row"><span class="ri">${I.fork}</span><span class="rl">${p.n}<div>уберём из всех блюд</div></span><input type="checkbox" class="sw no" data-act="dislikeSw" data-v="${p.id}" ${S.dislikes.includes(p.id)?'checked':''}></label>`).join('')}</div>`;
}
function preferenceProducts(){
  const children=Object.values(FOOD_GROUPS).flat().filter(id=>!FOOD_GROUPS[id]);
  return Object.values(PROD).filter(p=>!['sol','sahar'].includes(p.id)&&(!children.includes(p.id)||S.dislikes.includes(p.id)))
    .filter(p=>S.dislikes.includes(p.id)||(FOOD_GROUPS[p.id]||[p.id]).some(id=>!dietProduct(id)))
    .map(p=>({...p,n:FOOD_NAMES[p.id]||p.n}))
    .sort((a,b)=>Number(S.dislikes.includes(b.id))-Number(S.dislikes.includes(a.id))||a.n.localeCompare(b.n,'ru'));
}
// #FAVORITES_PREVIEW — пять блюд до раскрытия; поиск показывает совпадения.
let FQ='',FAV_EXPANDED=false;
const FOOD_CATEGORIES=[['Овощи','Овощи'],['Фрукты','Фрукты'],['Мясо','Мясо и птица'],['Рыба','Рыба'],['Молочное','Молочные продукты'],['Яйца','Яйца'],['Крупы','Крупы и макароны'],['Хлеб','Хлеб'],['Бакалея','Бакалея и консервы']];
function preferenceProductGroups(prods){
  return FOOD_CATEGORIES.map(([cat,title])=>{
    const items=prods.filter(p=>p.cat===cat);if(!items.length)return '';
    const selected=items.filter(p=>S.dislikes.includes(p.id)).length,key='food:'+cat;
    return `<details class="food-group" data-k="${key}" ${dOpen(key,true)?'open':''}><summary><span>${title}</span><small>${selected?'Исключено '+selected+' из ':''}${items.length}</small><span class="chev">${I.chev}</span></summary><div class="pills wrapc">${items.map(p=>`<button class="pill no tap ${S.dislikes.includes(p.id)?'on':''}" data-act="dislike" data-v="${p.id}" aria-pressed="${S.dislikes.includes(p.id)}">${esc(p.n)}</button>`).join('')}</div></details>`;
  }).join('');
}
function favoriteChoices(){
 const list=uniqueDishes(TabiPlans.recipes(RECIPES).filter(r=>!excluded(r))).filter(r=>norm(r.n).includes(norm(FQ))).sort((a,b)=>Number(S.likes.includes(b.id))-Number(S.likes.includes(a.id)));
 if(!list.length)return '<p class="foot">Блюд не найдено. Измените поиск.</p>';
 const visible=FQ.trim()||FAV_EXPANDED?list:list.slice(0,5);
 return visible.map(r=>`<button class="pill tap ${S.likes.includes(r.id)?'on':''}" data-act="like" data-v="${r.id}" aria-pressed="${S.likes.includes(r.id)}"><img src="img2/dish/${r.id}.jpg" alt="" style="width:26px;height:26px;border-radius:50%;object-fit:cover;margin-left:-10px">${esc(r.n)}</button>`).join('')+(!FQ.trim()&&list.length>5?`<button class="more tap favorite-more" data-act="favoriteMore" aria-expanded="${FAV_EXPANDED}">${FAV_EXPANDED?'Свернуть':'Показать ещё '+(list.length-5)}<span class="chev ${FAV_EXPANDED?'up':''}">${I.chev}</span></button>`:'');
}
function pPrefs(){
  const prods=preferenceProducts();
  const nd=(S.nodish||[]).filter(id=>RID[id]);
  return `  <span class="lbl">Ограничения</span><div class="pills wrapc" style="margin-bottom:18px">${PREFS.map(p=>`<button class="pill tap ${S.prefs[p.id]?'on':''}" data-act="pref" data-v="${p.id}">${p.n}</button>`).join('')}</div>
  ${S.prefs.halal?`<span class="lbl">Халяль</span><div class="ctl" style="margin-bottom:8px">${seg('halalMode',halalMark()?'mark':'pork',[['mark','С маркировкой «Халяль»'],['pork','Просто без свинины']])}</div>`:''}
  ${PREFS.filter(p=>S.prefs[p.id]&&p.note).map(p=>`<p class="foot" style="margin:${p.id==='halal'?'0':'-8px'} 4px 14px"><b>${p.n}.</b> ${p.id==='halal'?(halalMark()?'Свинину убрали. Мясо и курицу в списке покупок помечаем «халяль» и ищем в доставке с этим словом. Такое мясо бывает дороже, поэтому сумма примерная.':'Только убираем свинину, а мясо и курица обычные.'):p.note}</p>`).join('')}
<span class="lbl">Не люблю блюда</span>
  <div class="wish"><input class="field" id="wishIn" type="text" autocomplete="off" enterkeyhint="search" placeholder="Что не любите? Например: каши на воде" value="${esc(WQ)}">
  <div id="wishRes">${wishRes()}</div></div>
  ${nd.length?`<span class="lbl">Не предлагаем</span><div class="pills wrapc" style="margin-bottom:18px">${nd.map(id=>`<button class="pill tap" data-act="nodishDel" data-v="${id}" title="Снова предлагать">${esc(RID[id].n)} <span style="color:var(--ink3)">✕</span></button>`).join('')}</div>`:''}
  <span class="lbl">Не ем продукты</span><p class="foot">Эти продукты не попадут в меню.</p><div class="food-groups">${preferenceProductGroups(prods)}</div>
  <span class="lbl">Любимые блюда, будут чаще</span>
  <p class="foot">Будем чаще включать их в меню с учётом ограничений.</p>
  <input class="field" id="favoriteIn" type="search" aria-label="Поиск любимых блюд" placeholder="Найти любимое блюдо" value="${esc(FQ)}">
  <div id="favoriteChoices" class="pills wrapc">${favoriteChoices()}</div>`;
}
const MEALN={b:'Завтрак',l:'Обед',d:'Ужин'};
function pEat(){
  const off=S.eatOff||[],al=allowedRecipes(),CNT={};
  /* сколько блюд в каждом виде: один проход по рецептам вместо прохода на каждую плитку */
  Object.keys(EAT).forEach(m=>al.forEach(r=>{if(r.m.includes(m)){const k=m+':'+eatCat(r,m);CNT[k]=(CNT[k]||0)+1}}));
  return Object.entries(EAT).map(([m,L])=>{
    const on=L.filter(c=>CNT[m+':'+c[0]]&&!off.includes(m+':'+c[0])).length;
    return `<span class="lbl">${MEALN[m]}<em>${on} выбрано · ${L.filter(c=>CNT[m+':'+c[0]]).length} доступно</em></span>
    <div class="eat">${L.map(([id,n,d,rid])=>{const k=m+':'+id,cnt=CNT[k]||0;
      const sample=al.find(r=>r.m.includes(m)&&eatCat(r,m)===id);
      return `<button ${cnt?'':'disabled'} class="ecard tap ${cnt&&!off.includes(k)?'on':''}" data-act="eat" data-v="${k}" aria-pressed="${!!cnt&&!off.includes(k)}">${sample?dish(sample.id,'eph'):'<div class="eph" style="opacity:.25">'+I.fork+'</div>'}<i class="chk">${I.check}</i><b>${n}</b><span>${cnt?cnt+' '+plural(cnt,'блюдо','блюда','блюд'):'Не подходит под настройки'}</span></button>`}).join('')}</div>${on?'':'<p class="foot">Для этого приёма пищи ничего не выбрано. Включите подходящий вариант или измените ограничения.</p>'}`}).join('')
  +`<p class="foot">Отметки можно поменять потом в профиле, меню пересоберётся само.</p>`;
}
function pKitchen(){
  const k=kit(),off=RECIPES.filter(r=>!kitOk(r)).length,P=PREP();
  return `<span class="lbl">Как часто готовите</span>${seg('prep',P,[[1,'Каждый день'],[2,'Раз в 2 дня'],[3,'Раз в 3 дня']])}
  ${P>1?`<div class="list" style="margin-top:10px"><label class="row"><span class="ri">${I.fork}</span><span class="rl">Завтраки тоже впрок<div>Иначе завтрак готовите утром, он быстрый</div></span><input type="checkbox" class="sw" data-act="prepB" ${S.prepB?'checked':''}></label></div>`:''}
  <div class="note" style="margin:8px 4px 18px">${P>1?`Обед и ужин варим один раз на ${P} ${plural(P,'день','дня','дней')} и раскладываем по контейнерам. В меню только блюда, которые хорошо хранятся: супы, каши, рагу, котлеты. Яичницу и свежие салаты впрок не ставим.`:'Каждый день свежие блюда. Если готовите сразу на несколько дней, выберите «Раз в 2 дня» или «Раз в 3 дня».'}</div>
  <span class="lbl">Техника на кухне</span>
  <div class="tiers kit">${KIT.map(([id,n,d])=>`<button class="tcard tap ${k[id]?'on':''}" data-act="kit" data-v="${id}"><b>${n}</b><span>${d}</span><i class="chk">${I.check}</i></button>`).join('')}</div>
  <div class="cap" style="margin:8px 4px 18px">${off?`Без нужной техники не получится ${off} ${plural(off,'блюдо','блюда','блюд')}, их не предложим.`:'Все блюда можно приготовить.'}</div>`;
}
function pPantry(){
  const ids=Object.keys(S.pantry).filter(id=>S.pantry[id]>0&&PROD[id]);
  return pKitchen()+`<span class="lbl">База на кухне</span>
  <div class="pills wrapc">${BASE.map(id=>{const out=(S.baseOut||[]).includes(id);return `<button class="pill tap ${out?'':'on'}" data-act="baseOut" data-v="${id}" aria-pressed="${!out}">${PROD[id].n}${out?' · закончилось':''}</button>`}).join('')}</div>
  <p class="foot" style="margin-bottom:18px">Это есть дома почти всегда, поэтому в покупки не попадает и бюджет не тратит. Закончилось, нажмите, и добавим в корзину.</p>
  <span class="lbl">Продукты дома</span><div class="card"><div class="g2" style="grid-template-columns:1.6fr 1fr">
    <label><span class="mini">Продукт</span><select class="field" id="panP">${Object.values(PROD).map(p=>`<option value="${p.id}">${p.n}</option>`).join('')}</select></label>
    <label><span class="mini" id="panU">Сколько, г</span><input class="field num" id="panA" type="number" min="0" inputmode="numeric" placeholder="500"></label></div>
    <button class="btn gray tap" style="margin-top:12px" data-act="panAdd">${I.plus} Добавить</button></div>
  <div class="pills wrapc">${ids.length?ids.map(id=>`<button class="pill tap" data-act="panDel" data-v="${id}" title="Убрать">${PROD[id].n} · ${fmtQty(id,S.pantry[id])} <span style="color:var(--ink3)">✕</span></button>`).join(''):'<span class="cap">Пока ничего</span>'}</div>
  ${Object.keys(S.householdStock||{}).length?`<span class="lbl">Другие продукты дома</span><div class="list">${Object.entries(S.householdStock).map(([id,i])=>`<div class="row"><span class="rl">${esc(i.name)}<div>${esc(i.qty)} шт.</div></span><button class="rb" data-household="forget-stock" data-id="${esc(id)}" aria-label="Убрать запас: ${esc(i.name)}">${I.x}</button></div>`).join('')}</div>`:''}
  <p class="foot">Эти продукты вычитаются из покупок, а блюда с ними попадают в меню чаще.</p>`;
}

const PROFILE_PANELS={fam:['Семья',pFamily],bud:['Бюджет',pBudget],st:['Магазины',pStores],eat:['Что едите',pEat],taste:['Вкусы',pPrefs],pan:['Кухня и запасы',pPantry]};
function sheetProfilePanel(key){
 const panel=PROFILE_PANELS[key];if(!panel)return;
 openSheet(`<section class="profile-panel"><div class="shead"><h2 class="lt">${panel[0]}</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div><div id="profile-settings-body" data-panel="${key}">${panel[1]()}</div><button class="btn" data-act="closeSheet">Готово</button></section>`);
 bindInputs();afterRender($('#profile-settings-body'));
}
function vProfile(){
 const art=name=>`<img class="service-image" src="img2/services/tobi-${name}-v1.webp" width="280" height="280" alt="" loading="lazy" decoding="async">`;
 const action=(key,title,hint,image,cls='')=>`<button class="profile-service ${cls} tap" data-act="profilePanel" data-v="${key}" aria-haspopup="dialog"><span class="service-art"><span class="service-copy"><b>${title}</b>${hint?`<small>${hint}</small>`:''}</span>${art(image)}</span></button>`;
 const stores=activeStores();
 return `<div class="screen profile-screen" role="region" aria-label="Профиль"><div class="top"><span class="brand-lockup"><img class="brand-mascot" src="brand/tobi-logo-transparent.webp" width="40" height="40" alt=""><img class="brand-signature" src="brand/tobi-wordmark.svg" alt="TOBI"></span></div>
 ${TabiPersonal.profileCard(S.family[0])}
 ${TabiPlans.card()}
 <div class="profile-services" aria-label="Настройки и сервисы">
  ${action('fam','Семья',S.family.length+' '+plural(S.family.length,'человек','человека','человек'),'family','service-family service-tall')}
  ${action('bud','Бюджет',rub(S.budget),'wallet','service-budget service-wide')}
  <div class="service-pair service-tools">
   <button class="profile-service service-compact tap" data-act="profilePanel" data-v="st" aria-haspopup="dialog"><span class="service-art service-store-art"><span class="service-store-marks">${stores.slice(0,3).map(s=>smark(s)).join('')||I.pin}</span></span><b>Магазины</b></button>
   <button class="profile-service service-compact tap" data-personal="appearance-open" aria-haspopup="dialog"><span class="service-art">${art('appearance')}</span><b>Оформление</b></button>
  </div>
  <button class="profile-service service-purchases service-wide tap" data-plus="open" aria-haspopup="dialog"><span class="service-art"><span class="service-copy"><b>Мои покупки</b><small>${TabiPlans.has('savedProducts')?'Списки':'TOBI Плюс'}</small></span>${art('groceries')}</span></button>
  ${action('pan','Кухня','И запасы','pantry','service-pantry service-tall')}
  <div class="service-pair service-food">
   <button class="profile-service service-compact tap" data-act="profilePanel" data-v="eat" aria-haspopup="dialog"><span class="service-art service-menu-art"><strong>${S.days}</strong><small>${plural(S.days,'день меню','дня меню','дней меню')}</small></span><b>Что едите</b></button>
   <button class="profile-service service-compact tap" data-act="profilePanel" data-v="taste" aria-haspopup="dialog"><span class="service-art">${art('bowl')}</span><b>Вкусы</b></button>
  </div>
 </div>
 ${TabiPlans.shopping().length?'<button class="btn soft" data-plan="basic-list">Мой список продуктов</button>':''}
 <div class="profile-utilities">
  <button class="profile-utility tap" data-quick="widgets">${I.widgets}<span>Виджет iPhone<small>TOBI Плюс</small></span>${I.chev}</button>
  ${standalone()?'':`<button class="profile-utility tap" data-act="install">${I.install}<span>На экран телефона<small>Сохранённое меню офлайн</small></span>${I.chev}</button>`}
  <button class="profile-utility tap" data-act="wizard">${I.restart}<span>Настроить заново</span>${I.chev}</button>
 </div>
 </div>`;
}

/* ------------------------------ шторки ------------------------------ */
function openSheet(html){
  const cur=$('#layer .sheet:not(.out) .pnl');
  if(cur){const sc=cur.scrollTop;morph(cur,`<div class="grab"></div>${html}`);clampAll(cur);cur.scrollTop=sc;return}
  $('#layer').innerHTML=`<div class="sheet" data-act="closeSheet"><div class="pnl"><div class="grab"></div>${html}</div></div>`;
  clampAll($('#layer .pnl'));
  $('#app').style.transformOrigin=`50% ${scrollY+innerHeight/2}px`;document.body.classList.add('sheet-on');
  document.body.style.overflow='hidden';
}
function closeSheet(){
  const refreshProfile=!!$('#profile-settings-body')&&WIZ==null&&S.tab==='profile';
  const sh=$('#layer .sheet');
  if(sh){sh.classList.add('out');sheetOut(()=>{if(sh.isConnected)sh.remove();if(refreshProfile&&!$('#layer .sheet:not(.out)'))render(true)})}
  document.body.classList.remove('sheet-on');
  document.body.style.overflow='';
}
let SLOT=null;
let RMEM=null,RARGS=null;   // чью порцию показывать в рецепте
function sheetRecipe(rid,di,mi){
  if(!TabiPlans.canRecipe(rid)&&!(di!=null&&mi!=null&&S.plan?.days?.[+di]?.meals?.[+mi]?.rid===rid)){TabiPlans.show();return}
  RARGS=[rid,di,mi];
  SLOT=di!=null?{di:+di,mi:+mi}:null;
  let x=SLOT?S.plan?.days[SLOT.di]?.meals[SLOT.mi]:null;
  if(x?.rid!==rid){SLOT=null;x=null}
  const r=SLOT?plannedRecipe(S.plan,rid):RID[rid];
  if(x&&x.who!=null)RMEM=x.who;else if(RMEM!=null&&(!x||!x.fac[RMEM]))RMEM=null;
  const facOf=y=>RMEM!=null?(y.fac[RMEM]||0):y.fac.reduce((a,b)=>a+b,0);
  const bt=x&&x.prep?batchOf(SLOT.di,SLOT.mi):null,bn=bt?bt.items.length:1;
  const fs=x?(bt&&bn>1?bt.items.reduce((a,[d,k])=>a+facOf(S.plan.days[d].meals[k]),0):facOf(x)):1;
  const fam=S.family.length;
  const prepNote=bt&&bn>1?`<div class="subs">${I.fork}<span><b>Готовим сразу на ${bn} ${plural(bn,'день','дня','дней')}</b>. Продукты и цена ниже на все дни. Остудите, разложите по контейнерам и уберите в холодильник в течение 2 часов. Съешьте за 3 дня, разогревайте до горячего.</span></div>`
    :x&&x.from!=null?`<div class="subs">${I.fork}<span>Приготовлено ${dayDate(x.from).getDay()===2?'во':'в'} ${WDF[dayDate(x.from).getDay()]}. Достаньте порцию из холодильника и разогрейте до горячего.</span></div>`:'';
  openSheet(`<div class="rhero">${r.photoGenerated===false?`<div class="recipe-photo-placeholder" aria-hidden="true">${I.fork}</div>`:`<img src="img2/dish/${r.id}.jpg" alt="${esc(r.n)}">`}<button class="x" data-act="closeSheet" aria-label="Закрыть">${I.x}</button><button class="lk ${S.likes.includes(r.id)?'on':''}" data-act="like" data-v="${r.id}" data-keep="1" aria-label="В любимые">${I.star}</button></div>
   <div class="rbody">${r.approxNutrition?'<p class="foot recipe-estimate">КБЖУ примерные, по составу и весу продуктов.</p>':''}<span class="badge">${r.m.map(m=>MEAL[m]).join(' · ')}</span><span class="cap2" hidden>${r.m.map(m=>MEAL[m]).join(' · ')}</span>
   <h2 class="lt" style="font-size:28px;margin:10px 0 6px">${esc(r.n)}</h2>
   <div class="cap">${I.clock.replace('class="tobi-icon"','class="tobi-icon ic"')} ${fmtTime(rTime(r))} · ${recipePriceLabel(r,rCost(r)*fs)} ${x?((fam>1&&RMEM==null?'на всех':'за порцию')+(bt&&bn>1?' на '+bn+' '+plural(bn,'день','дня','дней'):'')):'за порцию'}${recipeSettingNote(r)?` · <b style="color:var(--ink2)">${recipeSettingNote(r)}</b>`:''}</div>
   ${prepNote}
   ${r.preparationNote?`<p class="foot">${esc(r.preparationNote)}</p>`:''}
   ${kitNote(r)?`<div class="subs">${I.fork}<span>${kitNote(r)}</span></div>`:''}
   ${r.subs&&r.subs.length?`<div class="subs">${I.swap}<span>Заменили под ваши предпочтения: ${r.subs.map(([a,b])=>`${PROD[a].n.toLowerCase()} → <b>${PROD[b].n.toLowerCase()}</b>`).join(', ')}</span></div>`:''}
   ${(()=>{/* КБЖУ: из меню — на порцию конкретного человека, иначе — на 1 стандартную порцию */
     const pf=x&&(fam===1||RMEM!=null)?(x.fac[RMEM!=null?RMEM:0]||1):1,who=x&&(fam===1||RMEM!=null);
     return `<div class="flab">${who?(fam===1?'Ваша порция':'Порция: '+esc(S.family[RMEM].name)):'1 порция'}${who&&Math.abs(pf-1)>.05?` <span>· ${(Math.round(pf*10)/10).toString().replace('.',',')} станд. порции</span>`:''}</div>
     <div class="facts">${[['Ккал',r.kcal,''],['Белки',r.p,' г'],['Жиры',r.f,' г'],['Углев.',r.c,' г']].map(([n,v,u])=>`<div class="fact${n==='Ккал'?' k':''}"><b>${Math.round(v*pf)}${u?`<small>${u.trim()}</small>`:''}</b><span>${n}</span></div>`).join('')}</div>
     <div class="per100">${(()=>{const cg=cookedG(r),q=100/cg,d1=v=>(Math.round(v*10)/10).toLocaleString('ru-RU');return `На 100 г готового: <b>${Math.round(r.kcal*q)}</b> ккал · Б ${d1(r.p*q)} · Ж ${d1(r.f*q)} · У ${d1(r.c*q)} г${who?` · ваша порция ≈ ${Math.round(cg*pf/5)*5} г`:''}`})()}</div>`})()}
   ${x&&fam>1&&x.who==null?`<div class="pills" style="margin-bottom:6px"><button class="pill tap ${RMEM==null?'on':''}" data-act="rmem" data-v="all" data-keep="1">На всех</button>${x.fac.map((f,j)=>S.family[j]?`<button class="pill tap ${RMEM===j?'on':''}" data-act="rmem" data-v="${j}" data-keep="1">${esc(S.family[j].name)} · ${Math.round(r.kcal*f)} ккал</button>`:'').join('')}</div>`:''}
   ${(()=>{/* «кастрюля» — сырой вес на всех (и на все дни, если готовим впрок); «тарелка» — готовый вес каждому */
     const all=y=>y.fac.reduce((a,b)=>a+b,0);
     const pot=x?(bt&&bn>1?bt.items.reduce((a,[d,k])=>a+all(S.plan.days[d].meals[k]),0):all(x)):1;
     const cg=cookedG(r),raw=Object.values(r.ing).reduce((a,g)=>a+g,0);
     const plates=x?x.fac.map((f,j)=>f>0&&S.family[j]?[S.family[j].name||'Без имени',f]:null).filter(Boolean):[['1 стандартная порция',1]];
     return `<div class="h2" style="margin-top:20px">Ингредиенты (сырой вес) <small>${x?(fam>1?'на всю семью':'на вас'):'на 1 порцию'}${bt&&bn>1?' на '+bn+' '+plural(bn,'день','дня','дней'):''}</small></div>
   <div class="list" data-noclamp style="padding:2px 0">${Object.entries(r.ing).map(([id,g])=>`<div class="ing">${pic(id)}<span class="n">${PROD[id].n}</span><span class="q">${fmtQty(id,g*pot)}</span></div>`).join('')}</div>
   <div class="h2">Накладываем в тарелку <small>готовый вес${bt&&bn>1?' · на один раз':''}</small></div>
   <div class="list plates" data-noclamp>${plates.map(([n,f])=>`<div class="row"><span class="mava sm">${esc(String(n).trim().charAt(0).toUpperCase()||'?')}</span><span class="rl">${esc(n)}<div>${Math.round(r.kcal*f)} ккал · Б ${Math.round(r.p*f)} г · Ж ${Math.round(r.f*f)} г · У ${Math.round(r.c*f)} г</div></span><span class="rv"><b>${Math.round(cg*f/5)*5}</b> г</span></div>`).join('')}</div>
   ${Math.abs(cg-raw)<raw*.1?`<p class="foot">Вес при приготовлении почти не меняется: около ${cg} г на стандартную порцию.</p>`:`<p class="foot">Готовый вес примерный: крупы при варке тяжелеют почти втрое, мясо теряет около четверти${SOUP.test(r.n0||r.n)?', в суп добавили ~200 мл воды на порцию':''}. Сырого ${Math.round(raw)} г, готового ≈ ${cg} г на стандартную порцию.</p>`}`})()}
   <div class="h2">Как готовить</div>
   <ol class="steps">${r.st.split(/(?<=\.)\s+/).filter(Boolean).map(s=>`<li>${esc(s)}</li>`).join('')}</ol>
   ${!TabiPlans.has('budget')?`<button class="btn" data-basic-recipe="${r.id}">${I.cart} Добавить продукты в список</button>`:''}
   <div class="acts">
     <button class="btn soft tap" data-act="like" data-v="${r.id}" data-keep="1">${I.star}${S.likes.includes(r.id)?'В любимых':'В любимые'}</button>
     ${SLOT?`<button class="btn tap" data-act="swap">${I.swap} Заменить</button>`:`<button class="btn tap" data-act="closeSheet">Готово</button>`}
   </div>
   <button class="nodish tap" data-act="nodishR" data-v="${r.id}">${(S.nodish||[]).includes(r.id)?'Снова предлагать это блюдо':'Не люблю, больше не предлагать'}</button></div>`);
}
function applyPrices(j){
  const prices=readPrices(j?.prices||j),stores=new Set();
  let n=0;
  for(const [pid,row] of Object.entries(prices)){
    S.prices[pid]||={};
    for(const [s,p] of Object.entries(row)){
      S.prices[pid][s]=String(p);stores.add(s);n++;
      const name=j.names?.[pid]?.[s],image=j.images?.[pid]?.[s];
      if(typeof name==='string')((S.pasteName||={})[pid]||={})[s]=name;
      if(typeof image==='string'&&/^https:\/\//.test(image))((S.pasteImg||={})[pid]||={})[s]=image;
    }
  }
  if(!n){toast('В файле не нашлось подходящих цен','gear');return 0}
  S.priceSrc||={};
  stores.forEach(s=>S.priceSrc[s]={date:priceDate(j.date||j.updated)||new Date().toISOString().slice(0,10),how:j.source==='korzinka-collector'?'закладка':'файл'});
  markBasketChanged();sheetPrices();render(true);toast(`Обновлено цен: ${n}`,'money_bag');return n;
}
const priceDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)?d:'';
function readPrices(src){
  const result={};
  if(!src||typeof src!=='object')return result;
  for(const [pid,row] of Object.entries(src)){
    if(!Object.hasOwn(PROD,pid)||!row||typeof row!=='object')continue;
    for(const [s,value] of Object.entries(row)){
      if(!SK.includes(s))continue;
      const p=validPrice(value);
      if(p!=null)(result[pid]||={})[s]=p;
    }
  }
  return result;
}
/* цены из расширения «TOBI — сборщик цен» (папка extension): оно присылает их через postMessage */
function extPrices(d){
  const prices=readPrices(d.prices);
  const sig=JSON.stringify([prices,d.images||{},d.names||{},d.dates||{}]);
  if(sig===S.extSig)return;
  const first=S.extSig==null;S.extSig=sig;S.ext=prices;S.extImg=d.images||{};S.extName=d.names||{};
  const n=Object.values(prices).reduce((sum,row)=>sum+Object.keys(row).length,0);
  S.priceSrc=S.priceSrc||{};
  for(const[s,dt] of Object.entries(d.dates||{}))if(SK.includes(s)&&priceDate(dt))S.priceSrc[s]={date:dt,how:'расширение'};
  markBasketChanged();
  if(WIZ==null&&S.onb){
    if($('.pt'))sheetPrices();
    else render(true);
  }
  if(n)toast(`${first?'Расширение подключено':'Расширение обновило цены'}: ${n} ${plural(n,'цена','цены','цен')}`,'money_bag');
}
window.addEventListener('message',e=>{if(e.source===window&&e.origin===location.origin&&e.data?.source==='korzinka-ext')extPrices(e.data)});
if(location.protocol!=='file:')window.postMessage({source:'korzinka-app',ask:'prices'},location.origin);
function srcLine(){
  const fd=d=>priceDate(d).split('-').reverse().slice(0,2).join('.');
  return STORES.map(s=>{const u=S.priceSrc?.[s.id],f=feedCurrent(s.id)?FEED?.sources?.[s.id]:null;
    const t=u&&(!f||u.date>=f.date)?`${fd(u.date)} · ${u.how}`:f?`${fd(f.date)} · ${f.scope==='regional'?(f.channel==='locc'?'самовывоз':f.channel==='delivery'?'доставка':'онлайн')+' · '+f.city:f.scope==='catalog'?'автосбор витрины':'скрипт'}`:Object.values(PROD).some(p=>validPrice(p.base[s.id])!=null)?'примерные':'нет цен';
    return `<span class="pill" style="padding:6px 11px" title="${esc(s.n)}" aria-label="${esc(s.n+' · '+t)}">${smark(s.id)}${esc(t)}</span>`}).join('');
}
let PRICE_STATUS=null,REGIONAL_STATUS={};
function collectionStatus(){
  if(PRICE_STATUS?.status==='error'&&!PRICE_STATUS.stores)return '<div class="note" role="status">Сбор цен прерван. Показаны последние сохранённые данные.</div>';
  if(!PRICE_STATUS?.stores&&!Object.values(REGIONAL_STATUS).some(r=>r?.store))return '';
  const productCount=Object.values(PROD).filter(p=>p.collectable!==false).length;
  const statuses={...PRICE_STATUS?.stores};
  for(const [key,r] of Object.entries(REGIONAL_STATUS))if(r?.store&&TabiPriceFeed.sameContext(r.context,priceContext()))statuses[key]={status:r.status,available:Object.keys(r.observations||{}).length,total:r.total||productCount};
  const labels={pending:'В очереди',running:'Собираем',regional:'По городу и адресу',ready:'Обновлено',done:'Обновлено',partial:'Частично',blocked:'Сайт ограничил доступ',error:'Ошибка связи',unavailable:'Нет открытого каталога цен'};
  return `<details style="margin-bottom:16px"><summary>Автосбор · ${Object.keys(statuses).length} сетей</summary><div class="list">${STORES.map(s=>{const r=statuses[s.id];return r?`<div class="row"><span>${smark(s.id)} ${esc(s.n)}</span><span class="cap">${esc(labels[r.status]||'Ожидаем')} · ${Number(r.available)||0}/${Number(r.total)||productCount}</span></div>`:''}).join('')}</div></details>`;
}
function sheetPrices(){
  const k=CITY[S.city].k;let cat='';
  let rows=`<tr><th>Товар</th>${STORES.map(s=>`<th>${smark(s.id)}</th>`).join('')}</tr>`;
  Object.values(PROD).forEach(p=>{
    if(p.cat!==cat){cat=p.cat;rows+=`<tr><td colspan="${1+STORES.length}" class="cap2" style="padding-top:16px">${cat}</td></tr>`}
    rows+=`<tr><td>${p.n}<div class="cap">${p.pl}</div></td>${STORES.map(s=>{const o=S.prices[p.id]?.[s.id],e=validPrice(S.ext?.[p.id]?.[s.id]),f=feedPrice(p.id,s.id),b=p.base[s.id];
      const ph=e!=null?e:f!=null?f:(b==null?'':Math.round(b*k));
      return `<td><input data-pp="${p.id}" data-ps="${s.id}" value="${esc(o??'')}" placeholder="${ph}" inputmode="decimal"></td>`}).join('')}</tr>`;
  });
  openSheet(`<div class="shead"><h2 class="lt" style="font-size:28px">Цены</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>
   <div class="note" style="margin-bottom:12px">Серые числа это встроенные примерные цены или цены из обновления${S.city!=='Москва'?` с поправкой на город (×${k})`:''}${FEED?' или цены из prices.json'+(FEED.updated?` от ${esc(FEED.updated)}`:''):''}. Впишите цену с ценника или из приложения магазина, расчёт сразу обновится. «-» значит, что товара нет в магазине. Пустое поле вернёт встроенную цену.</div>
   ${Object.values(FEED?.sources||{}).some(s=>s.scope==='catalog')?'<div class="note" style="margin-bottom:12px">Цены витрин собираются автоматически. Город и магазин пока не подтверждены — используйте их как ориентир.</div>':''}
   ${['lenta','auchan','perek','svetofor','lavka','pyat'].filter(id=>feedCurrent(id)&&FEED?.sources?.[id]?.scope==='regional').map(id=>{const f=FEED.sources[id];return `<div class="note" style="margin-bottom:12px">${esc(f.how)}<br>${esc(f.city)}, ${esc(f.address)}. Обычные цены.</div>`}).join('')}
   <span class="lbl">Откуда цены</span><div class="pills wrapc" style="margin-bottom:16px">${srcLine()}</div>
   ${collectionStatus()}
   <button class="btn lime tap" style="margin-bottom:10px" data-act="pasteOpen">Вставить цены из закладки</button>
   <div id="pasteBox" style="display:none;margin-bottom:12px"><textarea id="pasteTxt" class="field" rows="4" placeholder="Вставьте сюда текст, скопированный закладкой «TOBI: собрать цены»" style="resize:vertical;font-size:13px"></textarea>
     <button class="btn tap" style="margin-top:8px;height:48px" data-act="pasteApply">Применить</button></div>
   ${document.documentElement.dataset.korzinkaExt?'<div class="note ok" style="margin-bottom:10px">Расширение подключено. Цены, которые оно собирает на сайтах магазинов, появляются здесь сами.</div>':''}
   <a class="btn soft tap" style="margin-bottom:10px;text-decoration:none" href="collector.html">Как обновлять цены: расширение, закладка, скрипты</a>
   <div class="g2" style="margin-bottom:12px"><button class="btn soft tap" data-act="exportPrices">Сохранить в файл</button><button class="btn soft tap" data-act="importPrices">Загрузить файл</button></div>
   <input type="file" id="priceFile" accept=".json,application/json" hidden>
   <div class="tsc pt"><table>${rows}</table></div>
   <button class="btn soft tap" style="margin-top:14px;color:var(--redT)" data-act="resetPrices">Сбросить мои цены</button>`);
}

/* ------------------------------ онбординг и мастер ------------------------------ */
let WIZ_MOVING=false;
function wizMove(update,dir='fwd'){
  if(WIZ_MOVING)return;
  WIZ_MOVING=true;
  transition(()=>{try{update();render();const pane=$('.wiz');if(pane){pane.scrollTop=0;pane.querySelector('h1')?.focus({preventScroll:true})}}finally{WIZ_MOVING=false}},dir);
}
function wizError(message,field){
  const box=$('#wizError');
  if(box){box.textContent=message;box.hidden=false}
  if(field){field.focus({preventScroll:true});field.scrollIntoView({block:'center',behavior:'instant'})}
  else if(box)box.scrollIntoView({block:'nearest',behavior:'instant'});
}
let REPLAY_INTRO=false; // #REPLAY_INTRO — повторное приветствие не очищает профиль.
function vOnb(){
 // #TOBI_FIRST_VISIT — приветствие по ролику, без имитации системных панелей iPhone.
 const logos=['magnit','pyat','lenta','perek','vkusvill','samokat'];
 return `<div class="onb tobi-intro"><div class="in">
   <div class="intro-brand"><img src="brand/tobi-wordmark-white.svg" width="116" height="40" alt="TOBI"></div>
   <div class="intro-scene" aria-hidden="true">${logos.map((id,i)=>`<span class="intro-store intro-store-${i}"><img src="img2/store/${id}.webp" alt="" decoding="async" width="64" height="64"></span>`).join('')}<img class="intro-mascot" src="brand/tobi-intro-mascot.webp" width="640" height="640" alt="" decoding="async"></div>
   <div class="intro-copy"><h1>Меню на неделю</h1><p>Блюда и список покупок под ваш бюджет.</p></div>
   <div class="intro-actions"><button class="intro-start tap" data-act="start">Собрать меню</button><small>6 шагов. Точный адрес не нужен.</small></div>
 </div></div>`;
}
// #ONBOARDING_ORDER — адрес и магазины выбираются последними, до сборки меню.
const WSTEPS=[
 {id:'family',t:'Кто в семье?',s:'Ориентировочный расчёт калорий и БЖУ для каждого.',img:'smiling_face',ui:'family',b:pFamily},
 {id:'budget',t:'Какой бюджет?',s:'Укажите сумму на продукты и на сколько дней составить меню.',img:'money_bag',ui:'money',b:pBudget},
 {id:'prefs',t:'Что вы любите?',s:'Учтём вкусы и ограничения.',img:'red_heart',ui:'heart',b:pPrefs},
 {id:'eat',t:'Что вы едите?',s:'Выберите привычные завтраки, обеды и ужины.',img:'fork_and_knife_with_plate',ui:'plate',b:pEat},
 {id:'pantry',t:'Что есть на кухне?',s:'Учтём технику и продукты дома.',img:'house',ui:'house',b:pPantry},
 {id:'stores',t:'Где покупаете?',s:'Выберите город или адрес и магазины.',img:'shopping_cart',ui:'cart',b:pStores}
];
/* Первое меню только после проверки ограничений и вкусов. */
function vPreview(){
  const rec=shop().recommended,tot=effTotal(rec),d=S.plan.days[0],nd=S.plan.days.length,left=S.budget-tot;
  const meals=d.meals.filter(x=>x.rid).slice(0,4);
  const partial=!!S.plan.partial,short=!!S.plan.short;
  const title=partial?'Меню собрано частично':short?'Меню на часть периода':'Меню и покупки готовы';
  const detail=partial?'Не все блюда удалось подобрать. Измените бюджет или настройки, чтобы попробовать снова.':short?`Удалось собрать меню на ${nd} из ${S.plan.short.want} дней. Можно открыть его или изменить настройки.`:`Меню на ${nd} ${plural(nd,'день','дня','дней')}. Цены ориентировочные и могут отличаться в магазине.`;
  return `<div class="wiz"><div class="in">
    <div class="wbar"><button class="rb tap" data-act="wizBack" aria-label="Назад">${I.back}</button><div class="wprog">${WSTEPS.map(()=>'<i class="on"></i>').join('')}</div><span class="badge ${short?'':'lime'}">${short?'Не весь период':'Готово'}</span></div>
    <div class="whead"><h1 class="lt" tabindex="-1">${title}</h1><img class="wico" src="img2/ui/plate.webp" alt=""></div>
    <p class="sub">${detail}</p>
    <div class="hero dark pv"><div class="k">Корзина на ${nd} ${plural(nd,'день','дня','дней')}</div>
      <div class="big"><span class="cn" data-ck="sumW" data-n="${tot}">${rubN(tot)}</span><small>₽</small></div>
      <div class="sub" style="color:rgba(255,255,255,.7)">${left>=0?`из ${rub(S.budget)} · останется <b style="color:var(--lime)">${rub(left)}</b>`:`<b>Не хватает ${rub(-left)}</b>`}</div></div>
    ${meals.length?'<div class="h2">Так выглядит первый день</div>':'<p class="note">Подходящих блюд не найдено.</p>'}
    ${meals.map(x=>{const r=plannedRecipe(S.plan,x.rid);return `<div class="meal">${dish(r.id,'dp')}<div class="mt"><span class="badge">${MEAL[x.meal]}</span><div class="mn">${esc(r.n)}</div><div class="mm"><b>${Math.round(r.kcal)}</b> ккал · ≈ ${rubR(rCost(r))}</div></div></div>`}).join('')}
    </div>
    <div class="wfoot"><button class="btn go tap" data-act="wizDone">Открыть меню<span class="arr">${I.arrows}</span></button>
      <button class="wskip tap" data-act="wizMore">Изменить настройки</button></div></div>`;
}
function vWiz(){
  if(WPV)return vPreview();
  const st=WSTEPS[WIZ],last=WIZ===WSTEPS.length-1;
  return `<div class="wiz"><div class="in">
    <div class="wbar"><button class="rb tap" data-act="wizBack" aria-label="Назад">${I.back}</button><div class="wprog">${WSTEPS.map((_,i)=>`<i class="${i<=WIZ?'on':''}"></i>`).join('')}</div><span class="badge">${WIZ+1} из ${WSTEPS.length}</span></div>
    <div class="whead"><h1 class="lt" tabindex="-1">${st.t}</h1>${st.ui?`<img class="wico" src="img2/ui/${st.ui}.webp" alt="">`:''}</div><p class="sub">${st.s}</p>
    <div id="wbody">${st.b()}</div><p class="wiz-error" id="wizError" role="alert" hidden></p></div>
    <div class="wfoot"><button class="btn go tap" data-act="wizNext">${last?'Собрать меню и покупки':'Дальше'}<span class="arr">${I.arrows}</span></button>${['eat','pantry'].includes(st.id)?'<button class="wskip tap" data-act="wizSkip">Пропустить</button>':''}</div></div>`;
}
function bindSlide(){
  const sl=$('#slide'),kn=$('#knob');if(!sl)return;
  let x0=null,max=0;
  const go=()=>{S.onb=true;save();WIZ=0;render()};
  kn.addEventListener('pointerdown',e=>{x0=e.clientX;max=sl.clientWidth-kn.offsetWidth-12;kn.setPointerCapture(e.pointerId);kn.style.transition='none'});
  kn.addEventListener('pointermove',e=>{if(x0==null)return;kn.style.transform=`translateX(${clamp(e.clientX-x0,0,max)}px)`});
  kn.addEventListener('pointerup',e=>{if(x0==null)return;const dx=e.clientX-x0;x0=null;kn.style.transition='transform .35s cubic-bezier(.2,.8,.2,1)';
    if(dx>max*.6||Math.abs(dx)<6){kn.style.transform=`translateX(${max}px)`;setTimeout(go,260)}else kn.style.transform=''});
  sl.querySelector('.lab').addEventListener('click',go);
}

/* ------------------------------ отрисовка ------------------------------ */
const TABS=[['home','Сегодня',I.home],['basket','Корзина',I.cart],['recipes','Рецепты',I.book],['health','КБЖУ',I.camera],['profile','Профиль',I.user]];
// #MENU_UPDATE_NOTIFICATION — одна верхняя карточка на изменение, без сдвига страницы.
let menuNoticeKey='',menuNoticeDismissed='',menuNoticeTimer=null;
function syncMenuNotice(){
 let el=document.getElementById('menu-update-notice');
 const pending=S.onb&&WIZ==null&&S.plan&&S.dirty;
 if(!pending){if(el)el.remove();clearTimeout(menuNoticeTimer);menuNoticeKey=menuNoticeDismissed='';return}
 if(!['home','basket'].includes(S.tab)){if(el)el.hidden=true;return}
 const key=planInputSignature();if(key===menuNoticeDismissed)return;
 if(!el){el=document.createElement('aside');el.id='menu-update-notice';el.className='menu-update-notice';el.setAttribute('role','status');el.setAttribute('aria-live','polite');document.body.appendChild(el)}
 if(menuNoticeKey===key){return}
 menuNoticeKey=key;el.hidden=false;
 el.innerHTML=`<img src="icons/tobi-192.png" width="36" height="36" alt=""><span><b>Настройки сохранены</b><small>Обновить меню с учётом изменений?</small></span><button class="notice-action" data-act="regen">Обновить</button><button class="notice-close" data-act="dismissMenuNotice" aria-label="Скрыть уведомление">${I.x}</button>`;
 clearTimeout(menuNoticeTimer);menuNoticeTimer=setTimeout(dismissMenuNotice,8000);
}
function dismissMenuNotice(){menuNoticeDismissed=menuNoticeKey;clearTimeout(menuNoticeTimer);document.getElementById('menu-update-notice')?.remove()}
function render(keepScroll){ resub();
  const dockBefore=dockCapture(),y=scrollY,innerY=$('#app').scrollTop;
  const app=$('#app'),tb=$('#tabbar');
  if((!S.onb||REPLAY_INTRO)&&WIZ==null){app.innerHTML='';tb.style.display='none';$('#layer').innerHTML=vOnb();bindSlide();return}
  if(WIZ!=null){app.innerHTML='';tb.style.display='none';$('#layer').innerHTML=vWiz();bindInputs();afterRender($('#layer'));return}
  if($('#layer .onb,#layer .wiz'))$('#layer').innerHTML='';
  tb.style.display='';
  const html={home:vHome,basket:vBasket,recipes:vRecipes,health:vHealth,profile:vProfile}[S.tab]();
  /* тот же экран — меняем только изменившееся (переходы кнопок и переключателей проигрываются);
     другой экран — рисуем заново с появлением блоков */
  if(keepScroll&&app.dataset.tab===S.tab&&app.firstElementChild){morph(app,html.replace('class="screen','class="screen still'))}
  else{app.innerHTML=html;app.dataset.tab=S.tab;if(keepScroll)app.firstElementChild?.classList.add('still')}
  const tabs=`<div class="tw">${TABS.map(t=>`<button class="tab ${S.tab===t[0]?'on':''}" data-act="tab" data-v="${t[0]}" aria-label="${t[1]}" ${S.tab===t[0]?'aria-current="page"':''}>${t[2]}<span class="tl">${t[1]}</span></button>`).join('')}</div>`;
  // #DOCK_PERSISTENT_BUTTONS — фоновые обновления не заменяют кнопки под пальцем.
  if(tb.querySelectorAll('.tab').length===TABS.length){for(const b of tb.querySelectorAll('.tab')){const on=b.dataset.v===S.tab;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}}else tb.innerHTML=tabs;
  dockPlay(dockBefore);
  clampAll(app);
  bindInputs();
  if(keepScroll){scrollTo(0,y);app.scrollTop=innerY}else app.scrollTop=0;
  if(S.tab==='home')centerDay(false);
  afterRender(app);
  TabiPlans.updateLabels();syncMenuNotice();
  if(typeof ShoppingPlus!=='undefined')ShoppingPlus.checkPrices();
}
function rerenderBody(){ // перерисовать текущий экран/шаг без прыжка прокрутки
  const profileBody=$('#profile-settings-body');if(profileBody){const panel=PROFILE_PANELS[profileBody.dataset.panel];if(panel){morph(profileBody,panel[1]());bindInputs();afterRender(profileBody);if(WIZ==null&&S.tab==='profile')render(true)}return}
  if(WIZ!=null&&WPV)render();
  else if(WIZ!=null){const w=$('.wiz'),y=w?w.scrollTop:0;morph($('#wbody'),WSTEPS[WIZ].b());bindInputs();afterRender($('#wbody'));if(w)w.scrollTop=y}
  else render(true);
}
function markDirty(){S.likes=S.likes.filter(id=>!(S.nodish||[]).includes(id));S.menuDirty=S.dirty=!!S.plan;SH=null;save()}
// #BASKET_AUTO_UPDATE — цена, товары и магазины пересчитываются без пересборки меню.
function markBasketChanged(){
  SH=null;
  // Old releases marked basket switches as menu changes. Clear only a legacy
  // flag when the existing menu still matches the people and food settings.
  if(S.dirty&&!S.menuDirty&&S.plan&&WIZ==null&&S.tab!=='profile'){
    const sig=a=>JSON.stringify((a||[]).map(t=>t&&[t.kcal,t.p,t.f,t.c]));
    const validMeal=x=>{const r=plannedRecipe(S.plan,x.rid);return !x.rid||r&&!r.blocked&&kitOk(r)&&!(S.nodish||[]).includes(r.id)&&!Object.keys(r.ing).some(badProd)};
    const valid=sig(S.plan.targets)===sig(S.family.map(target))&&(S.plan.short?.want??S.plan.days.length)===S.days&&S.plan.days.every(d=>d.meals.some(x=>x.meal==='s')===!!S.snack&&d.meals.every(validMeal));
    if(valid)S.dirty=false;
  }
  save();
}
function autoRegen(){if(generate(false))toast(movedNote()||'Меню пересобрано под новые настройки',movedNote()?'house':'sparkles')}
const movedNote=()=>MOVED?.length?'В «Что есть дома» перенесли: '+MOVED.slice(0,3).join(', ')+(MOVED.length>3?` и ещё ${MOVED.length-3}`:''):'';

/* ------------------------------ ввод ------------------------------ */
function bindInputs(){
  geoBind();
  document.querySelectorAll('[data-f]').forEach(el=>{
    el.oninput=el.onchange=()=>{const i=+el.dataset.f,k=el.dataset.k,m=S.family[i];
      m[k]=['age','weight','height','act'].includes(k)?+el.value:el.value;if(k==='name')save();else markDirty();
      const kc=$('#kc'+i);if(kc)kc.innerHTML=kcLine(m,target(m));
      if(k==='name'){const av=el.parentNode.querySelector('.mava');if(av&&!TabiPersonal.avatarSrc(m.avatar))av.textContent=(el.value.trim().charAt(0)||'?').toUpperCase()}};
  });
  const bi=$('#budgetIn'),br=$('#budgetRange');
  const setB=(v,src)=>{changeBudget(v);
    if(src!=='in'&&bi)bi.value=bfmt(S.budget);
    if(br){if(src!=='range')br.value=clamp(S.budget,1000,BMAX());br.style.setProperty('--p',clamp((S.budget-1000)/(BMAX()-1000),0,1)*100+'%')}
    document.querySelectorAll('[data-act=budget]').forEach(b=>b.classList.toggle('on',+b.dataset.v===S.budget))};
  /* поле с пробелами между разрядами: «20 000» — берём только цифры и сразу форматируем */
  if(bi)bi.oninput=()=>{const d=bi.value.replace(/\D/g,'').slice(0,7);setB(d,'in');bi.value=d?bfmt(+d):''};
  if(br){br.oninput=()=>setB(br.value,'range');br.onchange=()=>reconcileBudgetPlan()}
  if(bi)bi.onchange=()=>reconcileBudgetPlan();
  const fi=$('#favoriteIn');if(fi)fi.oninput=()=>{FQ=fi.value;FAV_EXPANDED=false;$('#favoriteChoices').innerHTML=favoriteChoices()};
  const wi=$('#wishIn');if(wi)wi.oninput=()=>{WQ=wi.value;$('#wishRes').innerHTML=wishRes()};
  const pp=$('#panP');if(pp)pp.onchange=()=>{$('#panU').textContent=pp.value==='yaytsa'?'Сколько, шт':LIQ.has(pp.value)?'Сколько, мл':'Сколько, г'};
}
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.dataset.pp){const v=t.value.trim().replace(',','.'),p=validPrice(v),pid=t.dataset.pp,s=t.dataset.ps;
    if(v&&v!=='-'&&p==null){t.value=S.prices[pid]?.[s]??'';toast('Введите положительную цену или «-»','gear');return}
    S.prices[pid]||={};
    if(v==='')delete S.prices[pid][s];else S.prices[pid][s]=v==='-'?'-':String(p);
    if(!Object.keys(S.prices[pid]).length)delete S.prices[pid];markBasketChanged();render(true)}
  if(t.id==='priceFile'&&t.files[0]){const fr=new FileReader();fr.onload=()=>{try{applyPrices(JSON.parse(fr.result))}catch(err){toast('Не получилось прочитать файл','gear')}};fr.readAsText(t.files[0])}
});

/* ------------------------------ действия ------------------------------ */
const toggleIn=(arr,v)=>arr.includes(v)?arr.filter(x=>x!==v):[...arr,v];
const A={
  recipesMore:()=>{const key=recipePageKey(),box=$('#rbox'),before=layoutBefore(box),count=box.querySelectorAll('.rc').length,y=scrollY;RECIPE_PAGES.set(key,(RECIPE_PAGES.get(key)||12)+24);if(RECIPE_PAGES.size>32)RECIPE_PAGES.delete(RECIPE_PAGES.keys().next().value);rRefresh();scrollTo(0,y);playLayout(before);fadeIn([...box.querySelectorAll('.rc')].slice(count))},
  favoriteMore:()=>{FAV_EXPANDED=!FAV_EXPANDED;$('#favoriteChoices').innerHTML=favoriteChoices()},
  // #BUDGET_SHORTCUT — сразу открываем нужную настройку, без поиска в профиле.
  profilePanel:a=>sheetProfilePanel(a.dataset.v),
  editBudget:()=>{S.tab='profile';save();render();sheetProfilePanel('bud')},
  completeMenu:()=>{if(!reconcileBudgetPlan())toast('Изменились параметры меню. Проверьте настройки перед пересборкой.');render(true)},
  basketMore:()=>sheetBasketMore(),
  basketSettings:()=>sheetBasketSettings(),
  basketMaxStores:a=>{A.maxStores(a);refreshBasketSettings()},
  basketTier:a=>{A.tier(a);refreshBasketSettings()},
  productChoices:()=>sheetProductChoices(),
  productChoice:a=>{if(!PRODUCT_CHOICES.some(x=>x[0]===a.dataset.v))return;const modal=!!a.closest('.sheet');S.productChoice=a.dataset.v;applyProductChoice();if(modal)sheetProductChoices()},
  productBrandsSave:a=>{S.productBrands=(a.closest('.product-choice').querySelector('[data-product-brands]')?.value||'').trim().slice(0,200);applyProductChoice();toast('Бренды сохранены','shopping_cart')},
  tab:a=>{const was=S.tab;if(was===a.dataset.v){scrollTo({top:0,behavior:CALM.matches?'auto':'smooth'});return}
    S.tab=a.dataset.v;save();if(was==='profile'&&S.budgetDirty)reconcileBudgetPlan();if(was==='profile'&&S.dirty&&S.plan)autoRegen();
    if(S.tab==='profile')Object.keys(DK).forEach(k=>{if(k.startsWith('p:'))delete DK[k]});
    scrollTo(0,0);render()},
  day:a=>{const n=+a.dataset.v;if(n===S.day)return;const dir=n>S.day?1:-1;S.day=n;save();
    daySwap(dir);centerDay(true)},
  member:a=>{S.member=+a.dataset.v;save();render(true)},
  /* #RECIPE_FILTER_POSITION — после выбора категория остаётся видимой в своей строке. */
  rf:a=>{const x=a.parentElement.scrollLeft;S.rf=a.dataset.v;save();render(true);const strip=document.querySelector('.recipe-filters');if(strip){strip.scrollLeft=x;const on=strip.querySelector('.on');if(on){const r=on.getBoundingClientRect(),p=strip.getBoundingClientRect();if(r.right>p.right-16)strip.scrollLeft+=r.right-p.right+16;else if(r.left<p.left+16)strip.scrollLeft-=p.left-r.left+16}}},
  rqClear:()=>{RQ='';const i=$('#rq');if(i){i.value='';i.focus()}rRefresh()},
  rsort:()=>openSheet(`<div class="shead"><h2 class="lt" style="font-size:26px">Сортировка</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>
    <div class="list" data-noclamp>${RSORT.map(([v,n,d])=>`<button class="row tap" data-act="rsortSet" data-v="${v}"><span class="rl">${n}<div>${d}</div></span>${S.rs===v?`<span class="sok">${I.check}</span>`:''}</button>`).join('')}</div>`),
  rsortSet:a=>{S.rs=a.dataset.v;save();closeSheet();render(true)},
  recipe:(a,e)=>{if(e.target.closest('[data-act=like]'))return;RMEM=null;sheetRecipe(a.dataset.v,a.dataset.di,a.dataset.mi)},
  like:a=>{const before=keyedBefore(document.querySelector('.rgrid'));const id=a.dataset.v;
    if(!S.likes.includes(id)&&excluded(RID[id])){toast('Это блюдо не подходит под ваши настройки. Сначала измените ограничения.');return}
    S.likes=toggleIn(S.likes,id);save();
    if($('.sheet')&&a.dataset.keep){const s=SLOT;sheetRecipe(a.dataset.v,s?.di,s?.mi)}
    if(WIZ!=null)rerenderBody();else render(true);keyedPlay(before)},
  swap:()=>{if(!SLOT)return;
    if(S.dirty){toast('Сначала обновите меню','gear');return}
    const many=(batchOf(SLOT.di,SLOT.mi)?.items.length||1)>1;const nr=swapMeal(SLOT.di,SLOT.mi);if(nr){sheetRecipe(nr.id,SLOT.di,SLOT.mi);render(true);toast('Заменили на «'+nr.n+'»'+(many?' во всех днях':''),RIMG[nr.id])}},
  closeSheet:(a,e)=>{if(e.target.closest('.pnl')&&!a.closest('.pnl'))return;closeSheet()},
  bought:a=>{const before=S.shopMode?keyedBefore(document.querySelector('.basket-screen')):null;const id=a.dataset.v;S.bought[id]=!S.bought[id];if(!S.bought[id])delete S.paid[id];save();render(true);keyedPlay(before)},
  /* поделиться списком: что ещё купить, по магазинам, простым текстом */
  share:()=>{const rec=shop().recommended,L=[];
    rec.set.filter(s=>rec.alloc[s]).forEach(s=>{const rest=rec.alloc[s].filter(i=>!S.bought[i.pid]);if(!rest.length)return;
      L.push(`${SN(s)}:\n`+rest.map(i=>`- ${pname(i.pid)}, ${i.packs} × ${i.pl||PROD[i.pid].pl}`).join('\n'))});
    const extra=householdItems().filter(i=>!i.bought);if(extra.length)L.push('Дополнительно:\n'+extra.map(i=>`- ${i.name}, ${i.qty} шт.`).join('\n'));
    if(!L.length){toast('Всё уже куплено','shopping_cart');return}
    if(rec.missing.length)L.push('Нет в выбранных магазинах: '+rec.missing.map(id=>PROD[id].n).join(', '));
    const done=Object.values(rec.alloc).flat().filter(i=>S.bought[i.pid]).length;
    const txt=`Список покупок\n\n${L.join('\n\n')}\n\nПримерно ${rub(effTotal(rec)-spentNow(rec))}${done?` · уже куплено ${done} ${plural(done,'товар','товара','товаров')}`:''}`.replace(/\u00a0/g,' ');
    if(navigator.share)navigator.share({title:'Список покупок',text:txt}).catch(e=>{if(e?.name!=='AbortError')copyTxt(txt)});else copyTxt(txt)},
  dlvList:a=>{if(typeof ShoppingPlus!=='undefined'&&TabiPlans.has('repeatShopping')){ShoppingPlus.delivery(a.dataset.v,!!a.dataset.all);return}const s=a.dataset.v,sh=shop(),rec=sh.recommended;
    const list=(a.dataset.all?sh.toBuy:(rec.alloc[s]||[])).filter(i=>!S.bought[i.pid]);
    openSheet(`<div class="shead"><h2 class="lt" style="font-size:26px">${smark(s)} ${SN(s)}</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>
    <p class="note" style="margin-bottom:12px">Корзину целиком сервисы принять не умеют. Нажмите на товар, откроется поиск ${DLV_IN[s]}, добавьте нужное в корзину там и вернитесь сюда. Купленное отмечайте в «Корзине».</p>
    ${list.length?`<div class="list">${list.map(i=>`<a class="row tap" href="${DLV_URL[s](dlvQ(i.pid))}" target="_blank" rel="noopener noreferrer">${pic(i.pid)}<span class="rl">${pname(i.pid)}<div>${i.packs} × ${i.pl||PROD[i.pid].pl}</div></span><span class="go">${I.chev}</span></a>`).join('')}</div>`:'<p class="note">Всё уже куплено.</p>'}
    <p class="foot">Если откроется общий каталог, а не поиск, наберите название в поиске сервиса. Цены там могут отличаться от наших примерных.</p>`)},
  halalMode:a=>{S.halalMode=a.dataset.v;save();rerenderBody()},
  install:()=>{
    if(INSTALL){INSTALL.prompt();INSTALL.userChoice.finally(()=>{INSTALL=null});return}
    const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
    openSheet(`<div class="shead"><h2 class="lt" style="font-size:26px">На экран телефона</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>
    <div class="list">${(ios?[['1','Откройте TOBI в Safari'],['2','Нажмите «Поделиться», это квадрат со стрелкой вверх внизу экрана'],['3','Выберите «На экран „Домой“» и нажмите «Добавить»']]
      :[['1','Откройте TOBI в Chrome'],['2','Нажмите ⋮ в правом верхнем углу'],['3','Выберите «Добавить на главный экран» или «Установить приложение»']]).map(([n,t])=>`<div class="row"><span class="ri lime">${n}</span><span class="rl">${t}</span></div>`).join('')}</div>
    <p class="foot">Появится значок TOBI. Открывается без строки браузера, а меню, корзина и рецепты работают без интернета. Он нужен только для обновления цен.</p>`)},
  shopMode:()=>{if(S.shopMode){sheetFinishPurchases();return}S.shopMode=true;save();render(true);},
  paid:a=>{const id=a.dataset.v,it=Object.values(shop().recommended.alloc).flat().find(i=>i.pid===id);if(!it)return;const plan=it.price*it.packs;
    openSheet(`<div class="shead"><h2 class="lt" style="font-size:24px">${PROD[id].n}</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>
    <p class="note" style="margin-bottom:12px">${it.packs} × ${it.pl||PROD[id].pl} · по плану ${rub(plan)}. Впишите, сколько вышло на самом деле, и остаток бюджета пересчитаем.</p>
    <label><span class="mini">Цена с чека, ₽</span><input id="paidIn" class="field num" type="text" inputmode="decimal" autocomplete="off" placeholder="${Math.round(plan)}" value="${S.paid[id]??''}" style="font-size:22px;height:56px"></label>
    <button class="btn go tap" style="margin-top:12px" data-act="paidSave" data-v="${id}">Сохранить</button>
    ${S.paid[id]!=null?`<button class="btn soft tap" style="margin-top:8px" data-act="paidClear" data-v="${id}">Вернуть цену из плана</button>`:''}`);
    setTimeout(()=>$('#paidIn')?.focus(),280)},
  paidSave:a=>{const v=parseFloat(String($('#paidIn').value).replace(/\s/g,'').replace(',','.'));
    if(!(v>=0)||v>200000){toast('Впишите сумму в рублях, например 89,90','gear');return}
    S.paid[a.dataset.v]=Math.round(v*100)/100;S.bought[a.dataset.v]=true;save();closeSheet();render(true);toast('Цена учтена, остаток пересчитан','shopping_cart')},
  paidClear:a=>{delete S.paid[a.dataset.v];save();closeSheet();render(true)},
  fab:a=>{a.classList.add('spin');if(!S.plan&&!S.onb)return;if(generate(true)){render();toast(movedNote()||'Новый вариант меню',movedNote()?'house':'sparkles')}},
  regen:a=>{if(a?.closest('.sheet'))closeSheet();autoRegen();render(true)},
  /* чипс магазина на карточке бюджета → корзина, раскрытая на этом магазине */
  toStore:(a,e)=>{e?.stopPropagation();const s=a.dataset.v;DK['b:'+s]=true;S.tab='basket';save();
    transition(()=>{render();const d=document.querySelector(`[data-k="b:${s}"]`);if(d)scrollTo(0,d.getBoundingClientRect().top+scrollY-12);else scrollTo(0,0)},'fwd')},
  ate:(a,e)=>{e?.stopPropagation();S.ate||={};const k=ateKey(a.dataset.m!=null?+a.dataset.m:null),v=a.dataset.v,L=(S.ate[k]||[]).map(String);
    S.ate[k]=L.includes(v)?L.filter(x=>x!==v):[...L,v];if(!S.ate[k].length)delete S.ate[k];
    /* храним отметки за последние 60 дней */
    const old=Object.keys(S.ate).filter(x=>(Date.now()-new Date(x.split('|')[0]))/864e5>60);old.forEach(x=>delete S.ate[x]);
    save();render(true)},
  /* своя норма КБЖУ: вписать вручную или вернуть авторасчёт */
  kbju:a=>{const i=+a.dataset.v,m=S.family[i];if(!m)return;const t=target(m),au=autoTarget(m);
    const f=(k,l,u)=>`<label><span class="mini">${l}, ${u}</span><input class="field num" id="kb_${k}" type="text" inputmode="numeric" autocomplete="off" value="${t[k]}" placeholder="${au[k]}"></label>`;
    openSheet(`<div class="shead"><h2 class="lt" style="font-size:24px">Норма ${esc(m.name||'')}</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>
    <p class="note" style="margin-bottom:12px">Авторасчёт: ${au.kcal.toLocaleString('ru-RU')} ккал · Б ${au.p} г · Ж ${au.f} г · У ${au.c} г. Если врач или тренер дал свои цифры, впишите их, и меню соберём под них.</p>
    <div class="g2">${f('kcal','Калории','ккал')}${f('p','Белки','г')}${f('f','Жиры','г')}${f('c','Углеводы','г')}</div>
    <p class="foot" id="kb_hint" style="margin:10px 4px 0"></p>
    <button class="btn go tap" style="margin-top:12px" data-act="kbjuSave" data-v="${i}">Сохранить</button>
    ${m.custom?`<button class="btn soft tap" style="margin-top:8px" data-act="kbjuReset" data-v="${i}">Сбросить на авторасчёт</button>`:''}`);
    const hint=()=>{const g=k=>+($('#kb_'+k)?.value||'').replace(/\D/g,'')||0,kc=g('p')*4+g('f')*9+g('c')*4,h=$('#kb_hint');
      if(h)h.textContent=kc?`По белкам, жирам и углеводам выходит ${kc.toLocaleString('ru-RU')} ккал${Math.abs(kc-g('kcal'))>g('kcal')*.1?', это заметно расходится с калориями, проверьте цифры':''}.`:''};
    ['kcal','p','f','c'].forEach(k=>{const el=$('#kb_'+k);if(el)el.oninput=hint});hint()},
  kbjuSave:a=>{const i=+a.dataset.v,m=S.family[i];if(!m)return;const g=k=>+($('#kb_'+k)?.value||'').replace(/\D/g,'')||0;
    const c={kcal:g('kcal'),p:g('p'),f:g('f'),c:g('c')};
    if(c.kcal<800||c.kcal>6000){toast('Калории можно от 800 до 6 000','gear');return}
    m.custom=c;markDirty();closeSheet();rerenderBody();toast('Своя норма сохранена','sparkles')},
  kbjuReset:a=>{const m=S.family[+a.dataset.v];if(!m)return;delete m.custom;markDirty();closeSheet();rerenderBody();toast('Норма снова по авторасчёту','sparkles')},
  toNut:()=>{S.tab='health';save();render(true);requestAnimationFrame(()=>{const n=$('#nut');if(n)scrollTo({top:n.getBoundingClientRect().top+scrollY-12,behavior:'smooth'})})},
  tier:a=>{const t=a.dataset.v;S.tiers[t]=!S.tiers[t];if(!TK.some(k=>S.tiers[k])){S.tiers[t]=true;toast('Нужен хотя бы один класс магазинов','shopping_cart');return}markBasketChanged();rerenderBody()},
  rmem:a=>{RMEM=a.dataset.v==='all'?null:+a.dataset.v;sheetRecipe(...RARGS)},
  maxStores:a=>{S.maxStores=+a.dataset.v;markBasketChanged();rerenderBody()},
  cook:a=>{S.cook=a.dataset.v;markDirty();rerenderBody()},
  days:a=>{const days=+a.dataset.v;if(!TabiPlans.canPlanDays(days)){TabiPlans.show('planning');return}S.days=days;markDirty();rerenderBody()},
  budget:a=>{changeBudget(a.dataset.v);reconcileBudgetPlan();rerenderBody()},
  snack:a=>{S.snack=a.checked;markDirty()},
  storeMode:a=>{S.storeMode=a.dataset.v;markBasketChanged();rerenderBody()},
  storeMove:a=>{const order=orderedStores(),enabled=order.filter(id=>S.stores[id]&&S.tiers[ST(id)]),i=enabled.indexOf(a.dataset.v),j=i+Number(a.dataset.dir);if(i<0||j<0||j>=enabled.length)return;const ai=order.indexOf(enabled[i]),bi=order.indexOf(enabled[j]);[order[ai],order[bi]]=[order[bi],order[ai]];S.storeOrder=order;markBasketChanged();rerenderBody()},
  store:a=>{const v=a.dataset.v;S.stores[v]=a.checked;if(a.checked)S.tiers[ST(v)]=true;if(ST(v)==='dlv'&&!dlvKnown(v)){S.dlvOn=Object.assign({},S.dlvOn,{[v]:a.checked})}markBasketChanged();rerenderBody()},
  geoLocate:()=>geoLocate(),
  retryNear:()=>{if(!GBUSY&&S.home){findNear();rerenderBody()}},
  retryCity:()=>findCityStores(),
  clearHome:()=>{const h=S.home;setHome(h?.lat,h?.lon,{scope:'city',city:h?.town||S.city,region:h?.region})},
  prep:a=>{S.prep=+a.dataset.v;markDirty();rerenderBody()},
  prepB:a=>{S.prepB=a.checked;markDirty();rerenderBody()},
  kit:a=>{const k=kit();k[a.dataset.v]=!k[a.dataset.v];S.kit=k;markDirty();rerenderBody()},
  pref:a=>{S.prefs[a.dataset.v]=!S.prefs[a.dataset.v];markDirty();resub();rerenderBody()},
  dislike:a=>toggleFood(a.dataset.v),
  dislikeSw:a=>toggleFood(a.dataset.v),
  eat:a=>{const k=a.dataset.v,m=k.split(':')[0],off=S.eatOff||[];
    if(!off.includes(k)&&new Set(allowedRecipes().filter(r=>r.m.includes(m)&&!off.includes(m+':'+eatCat(r,m))).map(r=>eatCat(r,m))).size<=1){toast('Хотя бы что-то одно на '+MEALN[m].toLowerCase()+' оставьте');return}
    S.eatOff=toggleIn(off,k);markDirty();rerenderBody()},
  baseOut:a=>{const id=a.dataset.v;S.baseOut=toggleIn(S.baseOut||[],id);
    /* из корзины: продукт сразу в покупках, меню не пересобираем — меняется только список */
    if(S.tab==='basket'&&WIZ==null){SH=null;save();render(true);toast(`Добавили в покупки: ${PROD[id].n.toLowerCase()}`,'shopping_cart');return}
    markDirty();rerenderBody()},
  hideApprox:a=>{S.hideApprox=a.checked;if(!activeStores().length){S.hideApprox=false;a.checked=false;toast('Тогда не останется ни одного магазина','shopping_cart');return}markBasketChanged();rerenderBody()},
  nodish:a=>{S.nodish=toggleIn(S.nodish||[],a.dataset.v);markDirty();rerenderBody()},
  nodishDel:a=>{S.nodish=(S.nodish||[]).filter(x=>x!==a.dataset.v);markDirty();rerenderBody()},
  nodishAll:()=>{const{rs}=wishFind(WQ),nd=new Set(S.nodish||[]),off=rs.every(r=>nd.has(r.id));rs.forEach(r=>off?nd.delete(r.id):nd.add(r.id));S.nodish=[...nd];markDirty();rerenderBody();
    if(!off)toast('Больше не предложим: '+rs.length+' '+plural(rs.length,'блюдо','блюда','блюд'),'sparkles')},
  nodishR:a=>{const id=a.dataset.v,was=(S.nodish||[]).includes(id);S.nodish=toggleIn(S.nodish||[],id);markDirty();
    if(!was){closeSheet();if(S.plan&&S.tab!=='profile')generate(false);render(true);toast('Больше не предложим «'+RID[id].n+'»','sparkles')}else{sheetRecipe(id);render(true)}},
  addMember:()=>{if(!TabiPlans.canAddMember(S.family.length)){TabiPlans.show('family');return}S.family.push({name:'',sex:'f',age:30,weight:62,height:165,act:1.375,goal:'keep'});markDirty();rerenderBody();
    const ins=document.querySelectorAll('[data-k=name]');ins[ins.length-1]?.focus()},
  /* удаление человека — только после подтверждения; последнего удалить нельзя */
  delMember:a=>{const i=+a.dataset.v,m=S.family[i];if(!m)return;
    if(S.family.length<2){toast('В семье должен остаться хотя бы один человек','gear');return}
    openSheet(`<div class="shead"><h2 class="lt" style="font-size:24px">${m.name&&m.name.trim()?'Удалить '+esc(m.name)+'?':'Удалить этого человека?'}</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>
    <p class="note" style="margin-bottom:14px">Порции и меню пересчитаем на ${S.family.length-1} ${plural(S.family.length-1,'человека','человек','человек')}. Вернуть можно, добавив человека заново.</p>
    <button class="btn tap" style="background:var(--red);color:#fff" data-act="delMemberOk" data-v="${i}">Удалить</button>
    <button class="btn soft tap" style="margin-top:8px" data-act="closeSheet">Отмена</button>`)},
  delMemberOk:a=>{if(S.family.length<2)return;S.family.splice(+a.dataset.v,1);S.member=0;markDirty();closeSheet();rerenderBody()},
  panAdd:()=>{const id=$('#panP').value;let v=+$('#panA').value;if(!Number.isFinite(v)||v<=0){$('#panA').focus();return}if(id==='yaytsa')v*=EGG;S.pantry[id]=(S.pantry[id]||0)+v;(S.pantryAt||={})[id]=new Date().setHours(0,0,0,0);markDirty();rerenderBody()},
  panDel:a=>{delete S.pantry[a.dataset.v];delete S.pantryAt?.[a.dataset.v];markDirty();rerenderBody()},
  prices:()=>sheetPrices(),
  resetPrices:()=>{if(confirm('Удалить все цены, которые вы вписали вручную?')){S.prices={};markBasketChanged();sheetPrices();render(true)}},
  exportPrices:()=>{const out={};Object.keys(PROD).forEach(pid=>{out[pid]={};SK.forEach(s=>{const p=price(pid,s);if(p!=null)out[pid][s]=p})});
    const blob=new Blob([JSON.stringify({city:S.city,updated:new Date().toISOString().slice(0,10),prices:out},null,1)],{type:'application/json'});
    const l=document.createElement('a');l.href=URL.createObjectURL(blob);l.download='prices.json';l.click();URL.revokeObjectURL(l.href)},
  importPrices:()=>$('#priceFile').click(),
  pasteOpen:async()=>{const box=$('#pasteBox');box.style.display='block';try{const t=await navigator.clipboard.readText();if(t&&t.includes('"prices"'))$('#pasteTxt').value=t}catch(e){}$('#pasteTxt').focus()},
  pasteApply:()=>{const t=$('#pasteTxt').value.trim();if(!t){toast('Вставьте текст из закладки','gear');return}try{applyPrices(JSON.parse(t))}catch(e){toast('Это не похоже на цены из закладки','gear')}},
  wizard:()=>{REPLAY_INTRO=true;WIZ=null;WPV=false;closeSheet();transition(render,'fwd')},
  start:()=>welcomeTransition(()=>{save();WIZ=0;render()}),
  wizBack:()=>wizMove(()=>{if(WPV){WPV=false;return}if(WIZ>0)WIZ--;else{WIZ=null;if(!S.plan)S.onb=false;save()}},'back'),
  wizNext:()=>{
    if(WIZ_MOVING||WIZ==null||WPV)return;
    const err=$('#wizError');if(err)err.hidden=true;
    const step=WSTEPS[WIZ]?.id;
    if(step==='family'){
      const invalid=[...document.querySelectorAll('#wbody input[type=number]')].find(x=>!x.value.trim()||!x.validity.valid);
      if(invalid){wizError('Проверьте возраст, вес и рост. Эти поля нельзя оставлять пустыми.',invalid);return}
    }
    if(step==='budget'&&!(S.budget>0)){wizError('Укажите бюджет больше 0 ₽.',$('#budgetIn'));return}
    if(WSTEPS[WIZ]?.id==='family'&&!S.family.length){toast('Добавьте хотя бы одного человека','smiling_face');return}
    if(WSTEPS[WIZ]?.id==='family')S.family.forEach((m,i)=>{if(!m.name.trim())m.name=i?'Человек '+(i+1):'Я'});
    if(WSTEPS[WIZ]?.id==='stores'&&(!S.home||nrm($('#addrIn')?.value)!==nrm(S.home.label))){wizError('Выберите город или адрес из подсказок. Достаточно города.',$('#addrIn'));return}
    if(step==='stores'&&GBUSY&&!activeStores().length){wizError('Пока ищем магазины для этого адреса. Можно выбрать город целиком.');return}
    if(WSTEPS[WIZ]?.id==='stores'&&!activeStores().length){toast('Включите хотя бы один магазин','shopping_cart');return}
    if(!TabiPlans.has('menu')){WIZ=null;WPV=false;S.onb=true;S.tab='home';save();render();return}
    if(WIZ<WSTEPS.length-1){wizMove(()=>{WIZ++});return}
    if(generate(false))wizMove(()=>{WPV=true})},
  wizSkip:()=>{if(['eat','pantry'].includes(WSTEPS[WIZ]?.id))wizMove(()=>{WIZ++})},
  wizMore:()=>wizMove(()=>{WPV=false;WIZ=0}),
  /* закончить мастер сейчас: меню пересобираем, только если на шагах что-то поменяли */
  wizDone:()=>{if(!S.home||!activeStores().length){WPV=false;WIZ=WSTEPS.findIndex(s=>s.id==='stores');render();toast('Выберите адрес и хотя бы один магазин','shopping_cart');return}
    if((!S.plan||S.dirty)&&!generate(false))return;
    transition(()=>{REPLAY_INTRO=false;WIZ=null;WPV=false;S.onb=true;S.tab='home';save();render();scrollTo(0,0)},'fade');toast(S.plan?.short?'Открыто меню на доступный период':'Меню и список покупок готовы','sparkles')},
  reset:()=>{if(confirm('Удалить все данные приложения и начать заново?')){localStorage.removeItem(KEY);localStorage.removeItem(HKEY);location.reload()}}
};
A.dismissMenuNotice=dismissMenuNotice;
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-act]');if(!a)return;
  if(a.type==='checkbox'||a.tagName==='LABEL')return; // переключатели обрабатываются в change
  const k=a.dataset.act;
  if(k.startsWith('sex:')){S.family[+k.slice(4)].sex=a.dataset.v;markDirty();rerenderBody();return}
  A[k]?.(a,e);
});
document.addEventListener('change',e=>{const a=e.target;if(a.type==='checkbox'&&a.dataset.act)A[a.dataset.act]?.(a,e)});
document.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&e.target.matches?.('.atec[data-act]')){e.preventDefault();A.ate(e.target,e);return}
  if(e.key==='Escape'&&$('.sheet'))closeSheet();if(e.key==='Enter'&&e.target.id==='paidIn')$('[data-act="paidSave"]')?.click()});

/* ------------------------------ старт ------------------------------ */
syncToday();
/* норма посчитана по-новому (обновили формулу или вписали свою) — меню собрано под старую: предлагаем пересобрать */
if(S.plan&&!S.dirty){const sig=a=>JSON.stringify((a||[]).map(t=>t&&[t.kcal,t.p,t.f,t.c]));
  if(sig(S.plan.targets)!==sig(S.family.map(target))){S.menuDirty=S.dirty=true;save()}}
addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.plan&&S.dayAt!==new Date().toDateString()){syncToday();if(WIZ==null&&S.onb)render(true)}});
if(S.plan&&S.dirty&&!S.menuDirty)markBasketChanged();
let feedLoading=null,regionalTimer=null;
function refreshPrices(){
  if(feedLoading)return feedLoading;
  feedLoading=(async()=>{
  try{
    const local=['localhost','127.0.0.1'].includes(location.hostname);
    const api=typeof PRICE_API_BASE==='string'&&/^https:\/\//.test(PRICE_API_BASE)?PRICE_API_BASE.replace(/\/$/,''):local?'':null;
    const get=async url=>{try{const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(35000)});return r.ok?await r.json():null}catch(e){return null}};
    const context=priceContext(),query=new URLSearchParams({city:context.city});
    if(context.lat!=null&&context.lon!=null){query.set('lat',context.lat);query.set('lon',context.lon)}
    const fallbackTask=api!==null?Promise.all(['pyat','azbuka','perek','magnit'].map(key=>get(api+'/api/fallback-prices?store='+key+'&'+query))):[];
    const [base,reference,status,lenta,auchan,perek,svetofor,lavka,pyat]=await Promise.all([get('prices.json'),api!==null?get(api+'/api/price-reference'):Promise.resolve(null),api!==null?get(api+'/api/price-status'):Promise.resolve(null),api!==null?get(api+'/api/regional-prices?store=lenta&'+query):Promise.resolve(null),api!==null?get(api+'/api/regional-prices?store=auchan&'+query):Promise.resolve(null),api!==null?get(api+'/api/regional-prices?store=perek&'+query):Promise.resolve(null),api!==null?get(api+'/api/regional-prices?store=svetofor&'+query):Promise.resolve(null),api!==null?get(api+'/api/regional-prices?store=lavka&'+query):Promise.resolve(null),api!==null?get(api+'/api/regional-prices?store=pyat&'+query):Promise.resolve(null)]);
    if(!TabiPriceFeed.sameContext(context,priceContext())){clearTimeout(regionalTimer);regionalTimer=setTimeout(refreshPrices,0);return}
    const fallbacks=await fallbackTask;
    if(!TabiPriceFeed.sameContext(context,priceContext())){clearTimeout(regionalTimer);regionalTimer=setTimeout(refreshPrices,0);return}
    if(status)PRICE_STATUS=status;
    REGIONAL_STATUS={lenta,auchan,perek,svetofor,lavka,pyat};
    for(const result of fallbacks)if(result?.fallback&&result.storeKey)REGIONAL_STATUS[result.storeKey]=result;
    clearTimeout(regionalTimer);
    if([lenta,auchan,perek,svetofor,lavka,pyat,...fallbacks].some(r=>r&&['pending','running'].includes(r.status)))regionalTimer=setTimeout(refreshPrices,3000);
    // A failed API request must not replace a good quote with bundled examples.
    const regionalReady=[lenta,auchan,perek,svetofor,lavka,pyat,...fallbacks].some(r=>r?.prices&&Object.keys(r.prices).length&&TabiPriceFeed.sameContext(r.context,context));
    if(api!==null&&!reference?.prices&&!regionalReady)return false;
    if(!base?.prices&&!reference?.prices)return false;
    const direct=[lenta,auchan,perek,svetofor,lavka,pyat].reduce((feed,r)=>TabiPriceFeed.mergeRegional(feed,r,Object.keys(PROD),context),TabiPriceFeed.merge(reference?.prices?base:(FEED||base),reference,Object.keys(PROD),SK));
    const merged=fallbacks.reduce((feed,r)=>TabiPriceFeed.mergeFallback(feed,r,Object.keys(PROD),context),direct);
    const j=TabiPriceFeed.chooseProducts(merged,productChoiceMode(),S.productBrands,Date.now(),productChoiceLocks(),typeof ShoppingPlus!=='undefined'?ShoppingPlus.preferences():{});
    if(!j?.prices)return false;
    if(JSON.stringify(j)===JSON.stringify(FEED))return true;
    BasketUpdates.receive(j);SH=null;
    if(WIZ==null&&S.onb)render(true);
    return true;
  }catch(e){return false}finally{feedLoading=null}
  })();
  return feedLoading;
}
addEventListener('focus',refreshPrices);
addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshPrices()});
setInterval(()=>{if(document.visibilityState==='visible')refreshPrices()},60000);
refreshPrices();
render();
// #LEGACY_BUDGET_REPAIR — старое предупреждение не является доказательством текущего дефицита.
if(S.plan&&!S.plan.meta&&S.plan.short&&Number.isFinite(S.plan.short.full)&&S.budget>=S.plan.short.full&&planCompatible(S.plan)){
 queueMicrotask(()=>{if(reconcileBudgetPlan())render(true)});
}

// #PLAN_CHANGED — скрываем платные экраны без удаления меню и дневника.
document.addEventListener('tabi:plan-change',event=>{if(event.detail.changed){SH=null;RLC=null;if(WIZ==null&&S.onb)render(true);if(!TabiPlans.has('menu')&&document.querySelector('.rhero'))closeSheet()}});
