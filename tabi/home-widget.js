/* Opt-in automatic snapshots for the first-party TOBI WidgetKit extension. */
(function(){
 'use strict';
 let source='';
 function snapshot(){
  const member=Math.min(Math.max(0,S.member||0),Math.max(0,S.family.length-1));
  const days=(S.plan?.days||[]).map((day,di)=>({date:dkey(di),meals:day.meals.flatMap(meal=>{
   if(!meal.rid||(meal.who!=null&&meal.who!==member)||!(meal.fac?.[member]>0))return [];
   const recipe=plannedRecipe(S.plan,meal.rid);return recipe&&!excluded(recipe)?[{label:MEAL[meal.meal]||'Блюдо',name:recipe.n}]:[];
  })}));
  const p=S.plan?purchaseSummary():null;
  return {version:1,updatedAt:new Date().toISOString(),days,budget:Number(S.budget)||0,
   purchases:p?{spent:p.spent,remaining:p.remaining,unknown:p.unknown,spentUnknown:p.spentUnknown,
    estimated:p.estimated,remainingEstimated:p.remainingEstimated}:null};
 }
 function preview(data){
  const date=new Date().toLocaleDateString('en-CA'),day=data.days.find(d=>d.date===date);
  return `<section class="home-widget-preview" aria-label="Пример виджета с вашими данными"><b>TOBI <span>Сегодня</span></b>${day?.meals.length?day.meals.slice(0,3).map(m=>`<div><small>${esc(m.label)}</small><strong>${esc(m.name)}</strong></div>`).join(''):'<p>На сегодня меню нет</p>'}<footer>Сейчас в TOBI · ${new Date(data.updatedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}</footer></section>`;
 }
 const key='tobi_widget_sync_v2';let timer=null,job=null,lastSignature='',suspended=false,queued=false,lastAccount=null;
 function settings(){try{return JSON.parse(localStorage.getItem(key))||{}}catch(e){return {}}}
 function status(message){const p=document.getElementById('home-widget-status');if(p)p.textContent=message}
 async function post(action,payload,keepalive=false){
  const access=keepalive?TabiPlans.session():await TabiPlans.refresh();
  if(!access?.token)throw Error('Не удалось подтвердить подключение. Откройте TOBI в Telegram и повторите.');
  const response=await fetch(hApi('api/widget/'+action),{method:'POST',headers:{'Content-Type':'application/json','X-Korzinka-Token':access.token,...TabiPlans.headers()},body:JSON.stringify(payload),keepalive,signal:keepalive?undefined:AbortSignal.timeout(15000)});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Виджет не обновлён. Повторим при следующем открытии TOBI.');return data;
 }
 function revision(){const prior=Number(settings().revision),n=Math.max(Date.now(),(Number.isSafeInteger(prior)?prior:0)+1);localStorage.setItem(key,JSON.stringify({...settings(),revision:n}));return n}
 async function sync(keepalive=false){
  const cfg=settings(),account=TabiPlans.snapshot().account?.id;
  if(suspended||!cfg.enabled||!account||account!==cfg.account)return;
  if(job)return job;
  let data,signature,rev;
  try{data=snapshot();delete data.updatedAt;signature=JSON.stringify(data);if(signature===lastSignature)return;rev=revision()}
  catch(e){status('Не удалось подготовить данные виджета. Проверьте свободную память и откройте TOBI ещё раз.');return}
  job=post('publish',{revision:rev,snapshot:data},keepalive).then(()=>{lastSignature=signature;status('Изменения переданы виджету. Время обновления на экране определяет iOS.')}).catch(e=>{status(e.message)}).finally(()=>{job=null;if(queued){queued=false;schedule()}});return job;
 }
 function schedule(){if(job){queued=true;return}clearTimeout(timer);if(settings().enabled&&!suspended)timer=setTimeout(()=>sync(),600)}
 async function open(){
  if(!TabiPlans.require('iphoneWidgets'))return;
  const cfg=settings();
  openSheet(`<div id="home-widget-panel"><div class="shead"><h2 class="lt">Виджет iPhone</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div><p class="foot">Меню и бюджет прямо на главном экране iPhone.</p>${preview(snapshot())}<p class="foot">После одного подключения изменения передаются автоматически. Регистрация и сторонние приложения не нужны. На iPhone потребуется установить TOBI и добавить его виджет.</p><div class="home-widget-actions" id="widget-connection"><p class="foot">Проверяем доступность…</p></div><p id="home-widget-status" role="status" class="foot"></p><details class="quick-alternatives"><summary>Обычные команды iPhone</summary><button class="btn soft" data-widget="shortcuts">Настроить команды</button></details></div>`);
  try{
   const response=await fetch(hApi('api/widget/info'),{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!response.ok&&response.status!==404)throw Error();const info=response.status===404?{available:false,appUrl:null}:await response.json();
   const connection=document.getElementById('widget-connection');if(!connection)return;
   if(!info.available||!/^https:\/\/(apps\.apple\.com|testflight\.apple\.com)\//.test(info.appUrl||'')){connection.innerHTML='<p class="note">Приложение TOBI для iPhone ещё не выпущено. Подключение виджета появится после его установки.</p>';return}
   connection.innerHTML=`<a class="btn soft" href="${esc(info.appUrl)}" target="_blank" rel="noopener">Установить TOBI</a>${cfg.enabled?'<p class="foot">Автоматическая передача включена</p><button class="btn soft" data-widget="disconnect">Отключить виджет</button>':'<p class="foot">При подключении на сервер TOBI будут передаваться названия блюд, даты и суммы покупок. Фото, адрес и параметры здоровья не передаются.</p><button class="btn go" data-widget="connect">Подключить установленный TOBI</button>'}`;
   if(cfg.enabled)schedule();
  }catch(e){status('Не удалось проверить виджет. Проверьте интернет и откройте этот экран ещё раз.')}
 }
 document.addEventListener('click',async e=>{
  const button=e.target.closest('[data-widget]');if(!button)return;
  if(button.dataset.widget==='shortcuts'){window.TabiQuick.shortcuts();return}
  if(!['connect','disconnect'].includes(button.dataset.widget))return;
  button.disabled=true;
  try{
   if(button.dataset.widget==='disconnect'){
    suspended=true;clearTimeout(timer);if(job)await job;await post('disconnect',{});localStorage.removeItem(key);lastSignature='';await open();status('Передача отключена. Данные и доступ виджета удалены с сервера.');return;
   }
   const link=await post('link',{}),account=TabiPlans.snapshot().account?.id;
   if(!account||!/^[-_A-Za-z0-9]{43}$/.test(link.code))throw Error('Не удалось подготовить подключение. Откройте TOBI в Telegram.');
   localStorage.setItem(key,JSON.stringify({enabled:true,account}));suspended=false;lastSignature='';await sync();
   // Only a short-lived, single-use pairing code leaves the Mini App, never Telegram credentials.
   const actions=document.getElementById('widget-connection');if(actions)actions.innerHTML=`<a class="btn go" href="${esc(hApi('widget-connect'))}?code=${encodeURIComponent(link.code)}">Открыть TOBI и подключить виджет</a><p class="foot">Ссылка действует пять минут. Если приложение не открылось, сначала установите TOBI.</p><button class="btn soft" data-widget="disconnect">Отменить подключение</button>`;
  }catch(err){status(err.message||'Не удалось подключить виджет. Повторите попытку.')}finally{button.disabled=false}
 });
 document.addEventListener('tobi:data-saved',schedule);
 document.addEventListener('tabi:plan-change',()=>{const account=TabiPlans.snapshot().account?.id;if(account!==lastAccount){lastAccount=account;schedule()}});
 addEventListener('online',schedule);
 addEventListener('pagehide',()=>{clearTimeout(timer);sync(true)});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')schedule()});
 window.TobiHomeWidget=Object.freeze({open,snapshot,sync});
 schedule();
})();
