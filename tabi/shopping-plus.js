/* #SHOPPING_PLUS — привычные товары, повтор закупки и наблюдение за ценами.
   Храним выбор и количества, никогда не используем сохранённые цены для новой корзины. */
const ShoppingPlus=(()=>{
 'use strict';
 const KEY='tabi_shopping_plus_v1';
 let state;try{state=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}state=state&&typeof state==='object'?state:{};
 state.favorites||={};state.watches||={};state.baselines||={};state.alerts=Array.isArray(state.alerts)?state.alerts.slice(0,30):[];state.baskets=Array.isArray(state.baskets)?state.baskets.slice(0,8):[];
 let tab='favorites',editing=null,options=[],checking=false;
 function persist(){try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch(e){toast('Не удалось сохранить покупки. Освободите память устройства.');return false}}
 const gate=feature=>TabiPlans.require(feature);
 const preferences=()=>TabiPlans.has('savedProducts')?state.favorites:{};
 const head=title=>`<div class="shead"><h2 class="lt">${title}</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>`;
 function toolbar(){return `${S.repeatPurchase?`<div class="plus-repeat-note"><span>Повтор: ${esc(S.repeatPurchase.name)}</span><button data-plus="end-repeat">Вернуться к меню</button></div>`:''}<div class="plus-tools"><button data-plus="save-basket">${I.copy}Сохранить корзину</button><button data-plus="open">${I.star}Мои покупки<span data-plus-alert-count></span></button></div>`}
 function render(){
  if(!gate('savedProducts'))return;
  const content=tab==='favorites'?favoriteList():tab==='baskets'?basketList():watchList();
  openSheet(`<div id="shopping-plus">${head('Мои покупки')}<div class="seg plus-tabs" role="group" aria-label="Мои покупки">${[['favorites','Товары'],['baskets','Закупки'],['watch','Цены']].map(([id,n])=>`<button data-plus="tab" data-tab="${id}" class="${tab===id?'on':''}" aria-pressed="${tab===id}">${n}</button>`).join('')}</div>${content}</div>`);
 }
 function productIds(){return [...new Set([...Object.keys(state.favorites),...Object.keys(state.watches),...(shop()?.items||[]).map(x=>x.pid)])].filter(pid=>PROD[pid])}
 function favoriteList(){return `<p class="foot">Выберите привычный товар. Если его нет, используется обычный подбор продуктов.</p><input class="field plus-search" id="plus-search" placeholder="Найти продукт" aria-label="Найти продукт"><div class="list" id="plus-product-list">${productRows('')}</div>`}
 function productRows(q){const ids=q.trim()?Object.keys(PROD).filter(pid=>norm(PROD[pid].n).includes(norm(q))):productIds();return ids.slice(0,40).map(pid=>`<button class="row" data-plus="product" data-pid="${pid}">${pic(pid)}<span class="rl"><b>${PROD[pid].n}</b><div>${esc(state.favorites[pid]?.n||'Выбрать привычный товар')}</div></span><span class="chev">${I.chev}</span></button>`).join('')||'<div class="row"><span class="rl">Найдите продукт или сначала соберите корзину.</span></div>'}
 function product(pid){
  if(!gate('savedProducts')||!PROD[pid])return;editing=pid;options=[];const seen=new Set();
  const validated=TabiPriceFeed.chooseProducts(FEED,productChoiceMode(),S.productBrands,Date.now(),productChoiceLocks(),preferences());
  for(const s of activeStores()){if(!feedCurrent(s))continue;const current=validated?.observations?.[pid]?.[s];if(!current)continue;for(const row of [current,...(current.alternatives||[])]){
   const at=Date.parse(row.observedAt),id=row.n+'|'+row.g;if(seen.has(id)||!row.n||!(row.g>0)||!(row.per>0)||!Number.isFinite(at)||at>Date.now()||Date.now()-at>72*3600000)continue;seen.add(id);options.push({...row,store:s});
  }}
  const favorite=state.favorites[pid];
  openSheet(`<div id="plus-product">${head(PROD[pid].n)}${favorite?`<div class="plan-current"><span>Ваш выбор</span><b class="plus-favorite-name">${esc(favorite.n)}</b><button class="plus-text-action" data-plus="forget" data-pid="${pid}">Вернуть обычный подбор</button></div>`:''}<div class="list">${options.map((r,i)=>`<button class="row" data-plus="pick" data-index="${i}">${pic(pid)}<span class="rl"><b>${esc(r.n)}</b><div>${SN(r.store)} · ${fmtQty(pid,r.g)}</div></span><span class="rv">${rub(r.per*r.g/PROD[pid].pack)}</span></button>`).join('')||'<div class="row"><span class="rl">Пока нет свежих вариантов товара<div>Выбор появится после обновления цен для вашего адреса.</div></span></div>'}</div><p class="foot">Сохраняется товар, а не цена. При следующей закупке цена проверяется заново.</p><button class="btn soft" data-plus="watch" data-pid="${pid}">${state.watches[pid]?'Не следить за ценой':'Следить за снижением цены'}</button><button class="btn soft" data-plus="open">Назад к покупкам</button></div>`);
 }
 function saveBasket(){
  if(!gate('repeatShopping'))return;const sh=shop();if(!sh?.items.length){toast('Сначала соберите меню и корзину');return}
  openSheet(`<div id="plus-save-basket">${head('Сохранить закупку')}<label class="lbl" for="plus-basket-name">Название</label><input id="plus-basket-name" class="field" maxlength="60" value="Моя закупка"><p class="foot">При повторе учтём актуальные цены и продукты дома. Меню и дневник сохранятся.</p><button class="btn" data-plus="confirm-save">Сохранить</button></div>`);
 }
 function basketList(){return `<button class="btn soft" data-plus="save-basket">Сохранить текущую корзину</button><div class="list">${state.baskets.map(x=>`<div class="row"><span class="rl"><b>${esc(x.name)}</b><div>${Object.keys(x.need||{}).length} ${plural(Object.keys(x.need||{}).length,'продукт','продукта','продуктов')}</div></span><button class="pill" data-plus="repeat" data-id="${x.id}">Повторить</button><button class="rb" data-plus="delete-basket" data-id="${x.id}" aria-label="Удалить закупку">${I.x}</button></div>`).join('')||'<div class="row"><span class="rl">Пока нет сохранённых закупок.</span></div>'}</div>`}
 function repeat(id){
  if(!gate('repeatShopping'))return;const basket=state.baskets.find(x=>x.id===id);if(!basket)return;
  const items=Object.entries(basket.need).filter(([pid,g])=>PROD[pid]&&Number.isFinite(g)&&g>0&&g<1000000);
  openSheet(`<div id="plus-repeat">${head('Повторить закупку')}<p class="foot">Что уже есть дома? Укажите количество — оно вычтется из покупок. Меню менять не будем.</p><div class="list plus-stock">${items.map(([pid,g])=>`<label class="row"><span class="rl">${PROD[pid].n}<div>Нужно ${fmtQty(pid,g)}</div></span><input class="field" type="number" min="0" max="1000000" step="0.1" inputmode="decimal" data-plus-stock="${pid}" value="${S.pantry[pid]||0}" aria-label="Есть дома: ${PROD[pid].n}"><small>${/шт/.test(PROD[pid].pl)?'г*':/мл|л/.test(PROD[pid].pl)?'мл':'г'}</small></label>`).join('')}</div><p class="foot">Для яиц вес указан в граммах: одно яйцо — примерно 50 г.</p><button class="btn" data-plus="confirm-repeat" data-id="${id}">Собрать по актуальным ценам</button></div>`);
 }
 const scope=()=>JSON.stringify(priceContext());
 function currentQuotes(pid){return activeStores().flatMap(store=>{const fresh=typeof BasketUpdates!=='undefined'?(BasketUpdates.latest()||FEED):FEED,row=fresh?.observations?.[pid]?.[store],at=Date.parse(row?.observedAt);return row?.regionalVerified===true&&TabiPriceFeed.sameContext({city:row.city,lat:row.latitude??null,lon:row.longitude??null},priceContext())&&row.scope!=='catalog'&&row.per>0&&row.g>0&&Number.isFinite(at)&&at<=Date.now()&&Date.now()-at<=72*3600000?[{row,store}]:[]})}
 function checkPrices(){
  if(checking||!TabiPlans.has('priceWatch'))return;checking=true;let changed=false;
  try{for(const pid of Object.keys(state.watches)){if(!PROD[pid])continue;for(const {row,store} of currentQuotes(pid)){
   const key=JSON.stringify([scope(),pid,store,row.storeId,row.n,row.g]),price=row.per*row.g/PROD[pid].pack,old=state.baselines[key];
   if(old&&Date.parse(row.observedAt)>Date.parse(old.at)&&price<old.price-.01){const event={id:crypto.randomUUID(),pid,store,name:row.n,old:old.price,price,at:row.observedAt,scope:scope(),read:false};state.alerts.unshift(event);state.alerts=state.alerts.slice(0,30);
    if('Notification' in window&&Notification.permission==='granted'&&state.notifications)try{new Notification('Цена снизилась',{body:PROD[pid].n+': '+rub(old.price)+' → '+rub(price)+' · '+SN(store),tag:'tabi-price-'+pid+'-'+store})}catch(e){}
   }
   if(!old||Date.parse(row.observedAt)>Date.parse(old.at)){state.baselines[key]={price,at:row.observedAt};changed=true}
  }}
  if(changed){state.baselines=Object.fromEntries(Object.entries(state.baselines).sort((a,b)=>b[1].at.localeCompare(a[1].at)).slice(0,500));persist()}
  document.querySelectorAll('[data-plus-alert-count]').forEach(x=>{const n=state.alerts.filter(a=>!a.read&&a.scope===scope()).length;x.textContent=n?' · '+n:''});
  }finally{checking=false}
 }
 function watchList(){checkPrices();const alerts=state.alerts.filter(x=>x.scope===scope());return `<p class="foot">Проверяем цены при открытии и обновлении приложения. Сравниваем одинаковый товар и фасовку в том же магазине для выбранного адреса.</p><div class="list">${Object.keys(state.watches).filter(pid=>PROD[pid]).map(pid=>`<div class="row"><span class="rl">${PROD[pid].n}<div>${currentQuotes(pid).length?'Следим за подтверждёнными ценами':'Ждём подтверждённую цену по адресу'}</div></span><button class="rb" data-plus="watch" data-pid="${pid}" aria-label="Убрать отслеживание">${I.x}</button></div>`).join('')||'<div class="row"><span class="rl">Откройте товар и включите наблюдение за ценой.</span></div>'}</div><div class="h2">Снижение цен</div><div class="list">${alerts.map(x=>`<div class="row"><span class="rl"><b>${esc(PROD[x.pid]?.n||x.name)}</b><div>${SN(x.store)} · ${esc(x.name)}</div></span><span class="rv"><s>${rub(x.old)}</s><b>${rub(x.price)}</b></span></div>`).join('')||'<div class="row"><span class="rl">Пока нет снижений цены.</span></div>'}</div>${alerts.some(x=>!x.read)?'<button class="btn soft" data-plus="read">Отметить просмотренными</button>':''}${'Notification' in window?'<button class="btn soft" data-plus="notifications">'+(state.notifications?'Выключить уведомления':'Уведомления при открытом приложении')+'</button>':''}`}
 // #DELIVERY_PREP — реальные карточки и готовый список; автоматический импорт не имитируем.
 let deliveryText='';
 function delivery(store,all){const sh=shop();if(!sh)return;const list=(all?sh.toBuy:(sh.recommended.alloc[store]||[])).filter(i=>!S.bought[i.pid]);
  const rows=list.map(i=>{const row=feedCurrent(store)&&FEED?.observations?.[i.pid]?.[store],o=offer(i.pid,store,i.buy),name=storeName(i.pid,store)||PROD[i.pid].n,quantity=(o?.packs||i.packs)+' × '+(o?.pl||i.pl||PROD[i.pid].pl);let url=DLV_URL[store](dlvQ(i.pid));try{const u=new URL(row?.url);const domains={lavka:'lavka.yandex.ru',samokat:'samokat.ru',ozon:'ozon.ru'},domain=domains[store];if(u.protocol==='https:'&&domain&&(u.hostname===domain||u.hostname.endsWith('.'+domain)))url=u.href}catch(e){}return {pid:i.pid,name,quantity,url}});
  deliveryText=SN(store)+'\n'+rows.map(x=>x.name+' · '+x.quantity).join('\n');
  openSheet(`<div>${head('Закупка '+DLV_IN[store])}<p class="foot">Откройте товары и добавьте их в корзину сервиса. Окончательная цена и наличие проверяются там.</p><button class="btn soft" data-plus="copy-delivery">${I.copy}Скопировать список</button><div class="list">${rows.map(x=>`<a class="row" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${pic(x.pid)}<span class="rl"><b>${esc(x.name)}</b><div>${esc(x.quantity)}</div></span><span class="chev">${I.chev}</span></a>`).join('')||'<div class="row"><span class="rl">Все покупки уже отмечены.</span></div>'}</div></div>`);
 }
 document.addEventListener('input',e=>{if(e.target.id==='plus-search')document.getElementById('plus-product-list').innerHTML=productRows(e.target.value)});
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-plus]');if(!b)return;const act=b.dataset.plus;
  if(act==='copy-delivery'){try{await navigator.clipboard.writeText(deliveryText);toast('Список скопирован')}catch(e){toast('Не удалось скопировать список')}return}
  if(act==='end-repeat'){delete S.repeatPurchase;SH=null;saveProfile();closeSheet();window.render(true);return}
  if(!gate(act.includes('basket')||act.includes('repeat')?'repeatShopping':act==='watch'||act==='notifications'||act==='read'?'priceWatch':'savedProducts'))return;
  if(act==='open')render();else if(act==='tab'){tab=b.dataset.tab;render()}else if(act==='product')product(b.dataset.pid);
  else if(act==='pick'){const row=options[+b.dataset.index];if(!row||!editing)return;state.favorites[editing]={n:row.n,g:row.g};if(persist()){applyProductChoice();product(editing);toast('Будем учитывать этот товар в следующих корзинах')}}
  else if(act==='forget'){delete state.favorites[b.dataset.pid];if(persist()){applyProductChoice();product(b.dataset.pid)}}
  else if(act==='save-basket')saveBasket();
  else if(act==='confirm-save'){const name=document.getElementById('plus-basket-name').value.trim();if(!name){toast('Назовите закупку');return}const sh=shop();if(!sh)return;const need=Object.fromEntries(sh.items.filter(x=>x.need>0).map(x=>[x.pid,x.need]));state.baskets.unshift({id:crypto.randomUUID(),name,need});state.baskets=state.baskets.slice(0,8);if(persist()){tab='baskets';render();toast('Закупка сохранена')}}
  else if(act==='repeat')repeat(b.dataset.id);
  else if(act==='confirm-repeat'){const basket=state.baskets.find(x=>x.id===b.dataset.id);if(!basket)return;if(Object.keys(S.bought||{}).some(pid=>S.bought[pid])&&!confirm('Начать новую закупку? Текущие отметки покупок будут очищены. Дневник и меню сохранятся.'))return;
   const inputs=[...document.querySelectorAll('[data-plus-stock]')];if(inputs.some(x=>!x.checkValidity()||x.value==='')){toast('Проверьте количество продуктов дома');return}inputs.forEach(x=>S.pantry[x.dataset.plusStock]=+x.value);S.repeatPurchase={id:basket.id,name:basket.name,need:Object.fromEntries(Object.entries(basket.need).filter(([pid,g])=>PROD[pid]&&Number.isFinite(g)&&g>0&&g<1000000))};S.bought={};S.paid={};S.basketOmitted={};delete S.shoppingFinishedAt;SH=null;S.tab='basket';saveProfile();closeSheet();window.render();toast('Корзина пересчитана по текущим ценам')}
  else if(act==='delete-basket'){state.baskets=state.baskets.filter(x=>x.id!==b.dataset.id);if(persist())render()}
  else if(act==='watch'){const pid=b.dataset.pid;if(!PROD[pid])return;if(state.watches[pid]){delete state.watches[pid];for(const k of Object.keys(state.baselines))if(JSON.parse(k)[1]===pid)delete state.baselines[k]}else state.watches[pid]=true;if(persist()){checkPrices();if(tab==='watch'&&document.getElementById('shopping-plus'))render();else product(pid)}}
  else if(act==='read'){state.alerts.forEach(x=>{if(x.scope===scope())x.read=true});if(persist())render()}
  else if(act==='notifications'){if(state.notifications){state.notifications=false;persist();render();return}const permission=await Notification.requestPermission();state.notifications=permission==='granted';persist();render();if(!state.notifications)toast('Уведомления не разрешены браузером')}
 });
 function saveProfile(){save()}
 document.addEventListener('tabi:plan-change',e=>{if(!e.detail.changed)return;if(!TabiPlans.has('repeatShopping')&&S.repeatPurchase){delete S.repeatPurchase;SH=null;saveProfile()}applyProductChoice();if(document.getElementById('shopping-plus')&&!TabiPlans.has('savedProducts'))closeSheet()});
 document.addEventListener('DOMContentLoaded',()=>{if(S.onb&&WIZ==null)window.render(true)});
 return Object.freeze({toolbar,preferences,checkPrices,delivery,key:KEY});
})();
