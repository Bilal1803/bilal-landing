/* URL actions open a task; recording food always requires an explicit tap. */
(function(){
 'use strict';
 const mealCodes={breakfast:'b',lunch:'l',dinner:'d'};
 const mealForHour=hour=>hour>=5&&hour<11?'b':hour>=11&&hour<17?'l':'d';
 const names={lunch:'Что на обед',eat:'Отметить приём пищи',budget:'Бюджет на еду'};
 let pending=null,selected=null,options=[],flow=false,observer=null;
 function readAction(url){
  const raw=url.searchParams.get('quick'),quick=raw?.trim().toLowerCase();
  if(raw!==null&&(!quick||['breakfast','lunch','dinner','now','eat','budget'].includes(quick)))return quick||'now';
  return url.searchParams.get('action')==='log-meal'?'eat':null;
 }
 function actionURL(action){const url=new URL(location.href);url.search='';url.hash='';url.username='';url.password='';url.searchParams.set('quick',action);return url.href}
 function context(){
  const member=hPerson(),mi=S.family.indexOf(member),date=hToday();
  const di=S.plan?.days?.findIndex((_,i)=>dkey(i)===date)??-1;
  return {member,mi,date,di};
 }
 function todayMeals(ctx=context()){
  if(!TabiPlans.has('menu'))return [];
  if(ctx.di<0||!ctx.member)return [];
  return S.plan.days[ctx.di].meals.flatMap((meal,index)=>{
   if(!meal.rid||(meal.who!=null&&meal.who!==ctx.mi)||!(meal.fac?.[ctx.mi]>0))return [];
   const r=plannedRecipe(S.plan,meal.rid);if(!r||excluded(r))return [];
   const factor=meal.fac[ctx.mi];
   return [{kind:'plan',plan:S.plan,date:ctx.date,member:ctx.member.healthId,mi:ctx.mi,di:ctx.di,index,rid:meal.rid,meal:meal.meal,
    name:r.n,grams:Math.round(cookedG(r)*factor),kcal:r.kcal*factor,p:r.p*factor,f:r.f*factor,c:r.c*factor,
    ingredients:Object.entries(r.ing).map(([id,g])=>[PROD[id].n,fmtQty(id,g*factor)])}];
  });
 }
 function recentMeals(ctx){
  const rows=HLOG.filter(x=>x.member===ctx.member?.healthId&&x.date<=ctx.date&&x.grams>0).map(x=>({...x,kind:'recent'}));
  if(ctx.member&&S.plan)S.plan.days.forEach((day,di)=>{
   const date=dkey(di);if(date>=ctx.date)return;
   const ate=(S.ate?.[date+'|'+ctx.mi]||[]).map(String);
   day.meals.forEach((x,index)=>{if(!ate.includes(String(index))||!x.rid||!(x.fac?.[ctx.mi]>0))return;
    const r=plannedRecipe(S.plan,x.rid),factor=x.fac[ctx.mi];if(!r)return;
    rows.push({kind:'recent',date,name:r.n,grams:Math.round(cookedG(r)*factor),kcal:r.kcal*factor,p:r.p*factor,f:r.f*factor,c:r.c*factor});
   });
  });
  const seen=new Set();return rows.sort((a,b)=>b.date.localeCompare(a.date)).filter(x=>{
   const key=x.name.toLocaleLowerCase('ru')+'|'+x.grams;if(seen.has(key))return false;seen.add(key);return true;
  }).slice(0,5).map(x=>({...x,member:ctx.member.healthId,date:ctx.date}));
 }
 function marked(ref){return ref.kind==='plan'&&(S.ate?.[ref.date+'|'+ref.mi]||[]).map(String).includes(String(ref.index))}
 function go(tab,ctx=context()){
  S.tab=tab;if(ctx.di>=0)S.day=ctx.di;
  try{save()}catch(e){}render();scrollTo(0,0);
 }
 function sheet(title,body,attrs=''){
  flow=true;openSheet(`<div id="quick-panel" ${attrs}><div class="shead"><h2 class="lt" id="quick-title" tabindex="-1">${title}</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>${body}</div>`);
  const panel=document.querySelector('#quick-panel').closest('.pnl');panel.scrollTop=0;
  panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','quick-title');
  document.getElementById('quick-title').focus({preventScroll:true});
 }
 function memberControl(ctx){return S.family.length>1?`<label class="quick-person"><span class="mini">Для кого</span><select id="quick-person" class="field">${S.family.map((m,i)=>`<option value="${i}" ${i===ctx.mi?'selected':''}>${esc(m.name||'Участник '+(i+1))}</option>`).join('')}</select></label>`:''}
 function row(ref,index){return `<button class="row tap" data-quick="dish" data-index="${index}"><span class="ri">${marked(ref)?I.check:I.fork}</span><span class="rl"><b>${esc(ref.name)}</b><div>${ref.meal?MEAL[ref.meal]+' · ':''}${Math.round(ref.kcal)} ккал · ${Math.round(ref.grams)} г${marked(ref)?' · уже учтено':''}</div></span><span class="chev">${I.chev}</span></button>`}
 function eat(){
  const ctx=context();if(!ctx.member)return;
  hSetDate(ctx.date);selected=null;const meals=todayMeals(ctx),recent=recentMeals(ctx);options=[...meals,...recent];
  sheet('Отметить, что поел',`${memberControl(ctx)}<p class="foot">Сегодня · ${esc(ctx.member.name||'Мой дневник')}</p><h3 class="quick-heading">Сегодняшнее меню</h3>${meals.length?`<div class="list" data-noclamp>${meals.map(row).join('')}</div>`:'<p class="note">На сегодня нет подходящих блюд в меню. Можно внести еду вручную.</p>'}<h3 class="quick-heading">Недавние блюда</h3>${recent.length?`<div class="list" data-noclamp>${recent.map((r,i)=>row(r,meals.length+i)).join('')}</div>`:'<p class="foot">Здесь появятся блюда из ваших записей.</p>'}<button class="btn go quick-main" data-quick="manual">Ввести вручную</button>`);
 }
 function dish(ref){
  selected=ref;const already=marked(ref);
  sheet(esc(ref.name),`<p class="foot">Сегодня · ${esc(context().member.name||'Мой дневник')}${ref.kind==='recent'?' · новая порция':''}</p><div class="quick-facts"><b>${Math.round(ref.kcal)}<small>ккал</small></b><span>${Math.round(ref.grams)} г</span><div>Б ${Math.round(ref.p)} · Ж ${Math.round(ref.f)} · У ${Math.round(ref.c)} г</div></div><button class="btn go quick-main" data-quick="record" ${already?'disabled':''}>${already?'Уже учтено в дневнике':'Добавить в дневник'}</button><p id="quick-error" class="health-error" role="alert"></p>${ref.ingredients?`<h3 class="quick-heading">Состав вашей порции</h3><div class="list" data-noclamp>${ref.ingredients.map(([name,qty])=>`<div class="row"><span class="rl">${esc(name)}</span><span class="rv">${esc(qty)}</span></div>`).join('')}</div><button class="btn soft quick-main" data-quick="recipe">Открыть полный рецепт</button>`:'<p class="foot">Значения взяты из предыдущей записи. Порцию можно уточнить.</p><button class="btn soft quick-main" data-quick="edit-recent">Уточнить порцию</button>'}<button class="quick-back" data-quick="eat">Выбрать другое блюдо</button>`,`data-quick-meal="${esc(ref.meal||'recent')}"`);
 }
 function meal(action){
  if(!TabiPlans.require('menu'))return;
  const ctx=context(),code=mealCodes[action]||mealForHour(new Date().getHours());go('home',ctx);hSetDate(ctx.date);
  const ref=todayMeals(ctx).find(x=>x.meal===code);
  if(ref){dish(ref);return}
  sheet(MEAL[code],`<p class="note">На сегодня нет подходящего блюда на ${code==='b'?'завтрак':code==='l'?'обед':'ужин'}.</p><button class="btn go quick-main" data-quick="eat">Отметить другую еду</button><button class="btn soft quick-main" data-act="wizard">Настроить меню</button>`);
 }
 function record(){
  const ref=selected,ctx=context();if(!ref||ref.date!==ctx.date||ref.member!==ctx.member?.healthId){eat();return}
  if(ref.kind==='plan'){
   if(ref.plan!==S.plan||!todayMeals(ctx).some(x=>x.index===ref.index&&x.rid===ref.rid)){eat();return}
   if(marked(ref))return;
   const before=S.ate,key=ref.date+'|'+ref.mi;
   S.ate={...S.ate,[key]:[...(S.ate?.[key]||[]),String(ref.index)]};
   try{save()}catch(e){S.ate=before;document.getElementById('quick-error').textContent='Не удалось сохранить. Освободите память браузера и попробуйте ещё раз.';return}
  }else{
   const entry={id:crypto.randomUUID(),member:ctx.member.healthId,date:ctx.date,source:'quick',name:ref.name};
   for(const k of ['grams','kcal','p','f','c'])entry[k]=Math.round(ref[k]*10)/10;
   if(!hSave([...HLOG,entry]))return;
  }
  selected=null;hSetDate(ctx.date);flow=false;closeSheet();go('health',ctx);toast('Добавлено в дневник');
 }
 function nativeLabel(){const p=document.querySelector('#layer .pnl');if(p){p.removeAttribute('aria-labelledby');p.setAttribute('aria-label',p.querySelector('h2')?.textContent||'Приём пищи')}}
 function manual(entry){selected=null;const ctx=context();hSetDate(ctx.date);go('health',ctx);hEditor(entry);nativeLabel();document.getElementById('h-name')?.focus();flow=true}
 function widgets(){
  if(!TabiPlans.require('iphoneWidgets'))return;
  const urls=Object.keys(names).map((id,index)=>`<article class="quick-command"><h3>${names[id]}</h3><label class="mini" for="quick-url-${index}">Ссылка для команды</label><input class="field" id="quick-url-${index}" readonly value="${esc(actionURL(id))}"><div class="quick-link-actions"><button class="pill tap" data-quick="copy" data-index="${index}">Скопировать</button><a class="pill" href="${esc(actionURL(id))}">Проверить</a></div></article>`).join('');
  const local=location.protocol==='file:'||['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname);
  sheet('Виджеты и команды для iPhone',`<p class="foot">Три кнопки на главном экране iPhone — для меню, дневника и покупок.</p>${local?'<p class="note">Этот адрес работает только на компьютере. Откройте опубликованное приложение на iPhone и скопируйте ссылки там.</p>':''}<div class="quick-commands">${urls}</div><h3 class="quick-heading">Настройка за 4 шага</h3><ol class="quick-instructions"><li>Скопируйте ссылку нужного действия.</li><li>В «Быстрых командах» нажмите «+», добавьте действие «URL» и вставьте ссылку.</li><li>Добавьте действие «Открыть URL» и назовите команду.</li><li>Добавьте на главный экран виджет «Быстрые команды» и выберите команду или папку команд.</li></ol><details class="quick-alternatives"><summary>Lock Launcher и Scriptable</summary><p class="foot">Используйте те же ссылки как URL действия или виджета. Например, в Scriptable ссылку можно задать в свойстве <code>widget.url</code>.</p></details><p class="foot">Команда открывает сайт. Настройте меню в том браузере iPhone, где будете пользоваться ссылками: данные сохраняются в браузере.</p><a class="quick-source" href="https://support.apple.com/ru-ru/guide/shortcuts/apd029b36d05/ios" target="_blank" rel="noopener">Инструкция Apple по виджету «Быстрые команды»</a>`);
 }
 function dispatch(action){
  if(action==='budget'){
   go('basket');if(TabiPlans.has('budget')&&!S.plan)sheet('Бюджет на еду',`<div class="quick-facts"><b>${rub(S.budget)}</b><span>Бюджет на продукты</span></div><p class="foot">Настройте меню, чтобы получить список покупок.</p><button class="btn go quick-main" data-act="wizard">Настроить меню</button>`);
  }else if(action==='eat'){go('health');eat()}else meal(action);
 }
 function flush(){if(!pending||!S.onb||WIZ!=null)return;const action=pending;pending=null;observer?.disconnect();dispatch(action)}
 function capture(){
  const url=new URL(location.href),action=readAction(url);if(!action)return false;
  const quick=url.searchParams.get('quick');
  if(quick!==null&&(!quick.trim()||['breakfast','lunch','dinner','now','eat','budget'].includes(quick.trim().toLowerCase())))url.searchParams.delete('quick');
  if(url.searchParams.get('action')==='log-meal')url.searchParams.delete('action');
  try{history.replaceState(history.state,'',url.pathname+url.search+url.hash)}catch(e){}
  pending=action;observer?.disconnect();observer=new MutationObserver(flush);observer.observe(document.getElementById('app'),{childList:true,subtree:true});flush();return true;
 }
 document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-quick]');if(!button)return;const action=button.dataset.quick;
  if(action==='widgets')widgets();else if(action==='eat')eat();else if(action==='dish'){const ref=options[Number(button.dataset.index)];if(ref)dish(ref)}
  else if(action==='record')record();else if(action==='manual')manual();
  else if(action==='edit-recent'&&selected){const ref=selected;manual({name:ref.name,grams:ref.grams,kcal:ref.kcal,p:ref.p,f:ref.f,c:ref.c,source:'manual'})}
  else if(action==='recipe'&&selected?.kind==='plan'){RMEM=selected.mi;sheetRecipe(selected.rid,selected.di,selected.index);nativeLabel()}
  else if(action==='copy'){
   const input=document.getElementById('quick-url-'+button.dataset.index);if(!input)return;
   try{await navigator.clipboard.writeText(input.value);toast('Ссылка скопирована')}catch(e){input.focus();input.select();toast('Выделили ссылку — скопируйте её вручную')}
  }
 });
 document.addEventListener('change',event=>{if(event.target.id==='quick-person'){const i=Number(event.target.value);if(Number.isInteger(i)&&S.family[i]){S.member=i;try{save()}catch(e){}render(true);eat()}}});
 document.addEventListener('click',event=>{
  if(!flow)return;const a=event.target.closest('[data-act]');if(!a)return;
  if(a.dataset.act==='closeSheet'&&(a.closest('.pnl')||!event.target.closest('.pnl'))){flow=false;selected=null}
  else if(['tab','wizard'].includes(a.dataset.act)){flow=false;selected=null;closeSheet()}
 },true);
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){flow=false;selected=null}
  const panel=document.getElementById('quick-panel');if(event.key!=='Tab'||!panel)return;
  const controls=[...panel.querySelectorAll('button:not(:disabled),a[href],input,select,summary')].filter(e=>e.getClientRects().length);
  const first=controls[0],last=controls.at(-1);if(!first)return;
  if(event.shiftKey&&(document.activeElement===first||!controls.includes(document.activeElement))){event.preventDefault();last.focus()}
  else if(!event.shiftKey&&(document.activeElement===last||!controls.includes(document.activeElement))){event.preventDefault();first.focus()}
 });
 addEventListener('popstate',()=>{if(!capture()&&flow){selected=null;flow=false;closeSheet()}});
 addEventListener('pageshow',event=>{if(event.persisted&&!capture()&&flow){selected=null;flow=false;closeSheet()}});
 window.TabiQuick=Object.freeze({mealForHour,actionURL,readAction});
 capture();
})();
