/* #BASKET_PRICE_REVIEW — обновление источника не меняет принятую пользователем корзину. */
const BasketUpdates=(()=>{
 const KEY='tabi_basket_prices_v1';let initialized=false,context=null,latestFeed=null,pending=false,revision=0,reviewed=-1,reviewSignature=null,warned=false,savedAt=null;
 // #PRICE_OFFER_POLICY — только платная priceWatch, экономия > 500 ₽, одно предложение за 24 часа.
 const NOTICE_KEY='tabi_price_offer_notice_v1',NOTICE_INTERVAL=24*60*60*1000,MIN_SAVING=500;
 let visibleOffer=null,lastNoticeAt=0;
 try{lastNoticeAt=Number(JSON.parse(localStorage.getItem(NOTICE_KEY)||'null')?.at)||0}catch(e){}
 const active=()=>!!(S.plan||S.repeatPurchase);
 const same=(a,b)=>TabiPriceFeed.sameContext(a,b);
 const clone=x=>x==null?null:JSON.parse(JSON.stringify(x));
 function persist(){savedAt=new Date().toISOString();try{const raw=JSON.stringify({context,feed:FEED,at:savedAt});if(raw.length>1800000)throw Error();localStorage.setItem(KEY,raw)}catch(e){if(!warned){warned=true;toast('Не удалось сохранить цены для следующего открытия.')}}}
 function ensure(){const ctx=priceContext();if(initialized&&same(context,ctx))return;
  const previous=context;initialized=true;context=clone(ctx);latestFeed=null;pending=false;visibleOffer=null;revision++;reviewed=-1;
  try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved&&same(saved.context,ctx)&&(saved.feed===null||typeof saved.feed?.prices==='object')){FEED=saved.feed;savedAt=saved.at;SH=null;return}}catch(e){}
  if(previous&&!same(previous,ctx)){FEED=null;SH=null}persist();
 }
 function choose(feed){return TabiPriceFeed.chooseProducts(feed,productChoiceMode(),S.productBrands,Date.now(),productChoiceLocks(),typeof ShoppingPlus!=='undefined'?ShoppingPlus.preferences():{})}
 function candidate(){if(!latestFeed)return null;const next=choose(latestFeed);
  // #PAID_PRICE_LOCK — обновления не заменяют уже отмеченные и вручную оценённые позиции.
  for(const pid of Object.keys(S.bought||{}).filter(pid=>S.bought[pid]))for(const key of ['prices','observations','names','images']){if(FEED?.[key]?.[pid]){next[key]||={};next[key][pid]=clone(FEED[key][pid])}else if(next[key])delete next[key][pid]}
  return next;
 }
 function quote(feed){const beforeFeed=FEED,beforeShop=SH,beforeCity=CITY_CACHE;try{
  FEED=feed;SH=null;CITY_CACHE=null;const sh=shopping(S.repeatPurchase?{days:[],purchaseNeed:S.repeatPurchase.need}:S.plan,{omissions:true}),rows=[];
  for(const i of sh.toBuy)for(const store of activeStores()){const o=sh.offers[i.pid]?.[store];rows.push({pid:i.pid,store,name:storeName(i.pid,store)||PROD[i.pid].n,price:o?.price??null,packs:o?.packs??null,pl:o?.pl||'',img:photoOf(i.pid,store)?.u||'',url:feed?.observations?.[i.pid]?.[store]?.url||''})}
  rows.sort((a,b)=>(a.pid+'|'+a.store).localeCompare(b.pid+'|'+b.store));
  const rec=sh.recommended,allocation=Object.entries(rec.alloc).flatMap(([store,items])=>items.map(i=>({pid:i.pid,store,name:storeName(i.pid,store)||PROD[i.pid].n,price:i.price,packs:i.packs,pl:i.pl,cost:icost(i)}))).sort((a,b)=>a.pid.localeCompare(b.pid));
  return {total:effTotal(rec),rows,allocation,missing:[...rec.missing].sort()};
 }finally{FEED=beforeFeed;SH=beforeShop;CITY_CACHE=beforeCity}}
 function comparison(){if(!active()||!latestFeed||!same(context,priceContext()))return null;const next=candidate();if(!next)return null;const before=quote(FEED),after=quote(next);return {before,after,next,changed:JSON.stringify(before)!==JSON.stringify(after)}}
 function receive(feed){ensure();const previous=comparison();latestFeed=clone(feed);const incoming=comparison();if(JSON.stringify(previous?.after)!==JSON.stringify(incoming?.after)){revision++;reviewed=-1;}
  if(!active()){FEED=choose(feed);SH=null;persist();pending=false;return}
  const diff=comparison();pending=!!diff?.changed;
 }
 function banner(){ensure();if(!pending||!latestFeed)return '';const diff=comparison();if(!diff?.changed){pending=false;return ''}
  const saving=Math.round((diff.before.total-diff.after.total)*100)/100;
  if(!TabiPlans.has('priceWatch')||saving<=MIN_SAVING||diff.after.missing.some(pid=>!diff.before.missing.includes(pid))){visibleOffer=null;return ''}
  const signature=JSON.stringify({context,before:diff.before,after:diff.after});
  if(!visibleOffer){
   // Повторная отрисовка не считается новым показом; перезагрузка и другой вариант соблюдают паузу.
   try{lastNoticeAt=Math.max(lastNoticeAt,Number(JSON.parse(localStorage.getItem(NOTICE_KEY)||'null')?.at)||0)}catch(e){}
   if(Date.now()-lastNoticeAt<NOTICE_INTERVAL){visibleOffer=null;return ''}
   visibleOffer=signature;lastNoticeAt=Date.now();
   try{localStorage.setItem(NOTICE_KEY,JSON.stringify({at:lastNoticeAt}))}catch(e){}
  }
  return `<div class="price-update-note" role="status"><span><b>Нашли вариант дешевле на ${rub(saving)}</b><small>Текущая корзина пока без изменений</small></span><button data-price-update="review">Посмотреть</button></div>`;
 }
 function review(){const diff=comparison();if(!diff?.changed){pending=false;toast('Новых изменений для этой корзины нет');return}visibleOffer=null;reviewed=revision;reviewSignature=JSON.stringify({before:diff.before,after:diff.after});document.querySelectorAll('.price-update-note').forEach(el=>el.remove());
  const old=Object.fromEntries(diff.before.allocation.map(x=>[x.pid,x])),next=Object.fromEntries(diff.after.allocation.map(x=>[x.pid,x]));
  const changes=[...new Set([...Object.keys(old),...Object.keys(next)])].filter(pid=>JSON.stringify(old[pid])!==JSON.stringify(next[pid]));
  openSheet(`<div id="basket-price-review"><div class="shead"><h2 class="lt">Обновление корзины</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div><div class="price-review-total"><span>Сейчас<b>${rub(diff.before.total)}</b></span><span>После обновления<b>${rub(diff.after.total)}</b></span></div><p class="foot">Проверьте товары, фасовки и магазины. Замены применятся только после подтверждения.</p><div class="list">${changes.map(pid=>{const a=old[pid],b=next[pid];return `<div class="row"><span class="rl"><b>${PROD[pid].n}</b><div>Сейчас: ${a?esc(a.name)+' · '+a.packs+' × '+esc(a.pl)+' · '+SN(a.store)+' · '+rub(a.cost):'нет в корзине'}</div><div>Новый вариант: ${b?esc(b.name)+' · '+b.packs+' × '+esc(b.pl)+' · '+SN(b.store)+' · '+rub(b.cost):'не найден в выбранных магазинах'}</div></span></div>`}).join('')||'<div class="row"><span class="rl">Изменились цены сравнения в других магазинах. Рекомендованная корзина остаётся прежней.</span></div>'}</div><button class="btn" data-price-update="apply">Применить просмотренные изменения</button><button class="btn soft" data-act="closeSheet">Оставить текущую корзину</button><p class="foot">Это расчёт корзины. Окончательная цена и наличие проверяются в магазине.</p></div>`);
 }
 function apply(){ensure();const current=comparison();if(reviewed!==revision||reviewSignature!==JSON.stringify({before:current?.before,after:current?.after})){review();toast('Данные обновились. Проверьте новый расчёт.');return}const diff=comparison();if(!diff?.changed){closeSheet();return}
  FEED=diff.next;SH=null;CITY_CACHE=null;pending=false;latestFeed=null;reviewed=-1;persist();closeSheet();render(true);toast('Изменения применены');
 }
 document.addEventListener('click',async e=>{const b=e.target.closest('[data-price-update]');if(!b)return;if(b.dataset.priceUpdate==='review')review();else if(b.dataset.priceUpdate==='apply')apply();else if(b.dataset.priceUpdate==='refresh'){
  if(b.disabled)return;b.disabled=true;b.setAttribute('aria-busy','true');
  const label=b.querySelector('.rl'),text=label?.textContent;if(label)label.textContent='Проверяем цены…';
  try{const loaded=await refreshPrices();if(loaded&&latestFeed)review();else if(loaded)toast('Новых изменений для этой корзины нет');else toast('Не удалось загрузить цены. Текущая корзина сохранена.')}finally{b.disabled=false;b.removeAttribute('aria-busy');if(label)label.textContent=text}
 }});
 return Object.freeze({ensure,receive,banner,keep:()=>{ensure();persist();},latest:()=>latestFeed,key:KEY});
})();
