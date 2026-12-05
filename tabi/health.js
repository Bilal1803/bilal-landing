/* Food journal is local. Photos leave the device only after explicit analysis. */
let HDATE=new Date().toLocaleDateString('en-CA'),HREADY=null,HSCAN=null,HIMAGE=null,HBUSY=false,HREQUEST=0,HXHR=null;
// #JOURNAL_WEEKS — выбранный день и видимая неделя независимы.
function hWeekStart(date){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()-(d.getDay()+6)%7);return d.toLocaleDateString('en-CA')}
let HWEEK=hWeekStart(HDATE),HSWIPE=null,HSWIPED=-1000;
function hSetDate(date,follow=true){if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>hToday())return;HDATE=date;if(follow)HWEEK=hWeekStart(date)}
function hMoveWeek(step){const d=new Date(HWEEK+'T12:00:00');d.setDate(d.getDate()+step*7);const next=d.toLocaleDateString('en-CA');if(next>hWeekStart(hToday()))return;HWEEK=next;hRefresh()}
function hHistory(t){
 const end=new Date(HWEEK+'T12:00:00');end.setDate(end.getDate()+6);
 const label=d=>d.toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
 return `<section class="health-history" aria-labelledby="health-history-title"><div class="h2" id="health-history-title">История питания</div>
 <div class="health-week-nav"><button class="rb tap" data-health="week" data-step="-1" aria-label="Предыдущая неделя">${I.back}</button><span class="health-week-range" aria-live="polite">${label(new Date(HWEEK+'T12:00:00'))} — ${label(end)}</span><button class="rb tap" data-health="week" data-step="1" aria-label="Следующая неделя" ${HWEEK>=hWeekStart(hToday())?'disabled':''}>${I.chev}</button><button class="pill tap" data-health="today">Сегодня</button></div>
 <div class="health-chart-caption"><span>Калории за день</span><span>Пунктир — цель</span></div><div class="health-week" data-week="${HWEEK}" aria-label="Неделя питания, можно листать влево и вправо">${Array.from({length:7},(_,i)=>{const dt=new Date(HWEEK+'T12:00:00');dt.setDate(dt.getDate()+i);const date=dt.toLocaleDateString('en-CA'),sum=hTotals(date),future=date>hToday();return `<button data-health="date" data-date="${date}" ${future?'disabled':''} aria-pressed="${date===HDATE}" aria-label="${dt.toLocaleDateString('ru-RU',{day:'numeric',month:'long'})}: ${Math.round(sum.k)} ккал" class="${date===HDATE?'on':''}"><b>${future?'—':Math.round(sum.k)}</b><i><s style="height:${Math.min(100,100*sum.k/Math.max(1,t.kcal)/1.2)}%"></s></i><span>${dt.toLocaleDateString('ru-RU',{day:'numeric',month:'numeric'})}</span></button>`}).join('')}</div></section>`;
}
// Вертикальная прокрутка страницы сохраняется; горизонтальный жест меняет неделю.
document.addEventListener('pointerdown',e=>{if(e.isPrimary===false||(e.pointerType==='mouse'&&e.button!==0)||!e.target.closest('.health-week'))return;HSWIPE={x:e.clientX,y:e.clientY,id:e.pointerId}});
document.addEventListener('pointercancel',()=>{HSWIPE=null});
document.addEventListener('pointerup',e=>{if(!HSWIPE||HSWIPE.id!==e.pointerId)return;const dx=e.clientX-HSWIPE.x,dy=e.clientY-HSWIPE.y;HSWIPE=null;if(Math.abs(dx)>=48&&Math.abs(dx)>Math.abs(dy)*1.3){HSWIPED=performance.now();hMoveWeek(dx<0?1:-1)}});
const HKEY='tabi_health_v1';
function hApi(path){
 const configured=typeof HEALTH_API_BASE==='string'&&HEALTH_API_BASE?HEALTH_API_BASE:typeof PRICE_API_BASE==='string'?PRICE_API_BASE:'';
 const base=/^https:\/\//.test(configured)?configured.replace(/\/$/,''):'';
 return base?base+'/'+path.replace(/^\//,''):path;
}
let HLOG=[];
try{const v=JSON.parse(localStorage.getItem(HKEY)||'[]');if(Array.isArray(v))HLOG=v.filter(x=>x&&typeof x.id==='string'&&typeof x.member==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&['kcal','p','f','c','grams'].every(k=>Number.isFinite(x[k])&&x[k]>=0)&&typeof x.name==='string')}catch(e){}
const hToday=()=>new Date().toLocaleDateString('en-CA');
function hPerson(){const m=S.family[clamp(S.member||0,0,S.family.length-1)];if(m&&!m.healthId){m.healthId=crypto.randomUUID?crypto.randomUUID():'h'+Date.now()+Math.random().toString(36).slice(2);save()}return m}
function hSave(next){try{localStorage.setItem(HKEY,JSON.stringify(next));HLOG=next;return true}catch(e){toast('Не удалось сохранить запись. Возможно, память браузера заполнена.');return false}}
function hTotals(date){
  const m=hPerson(),v={k:0,p:0,f:0,c:0,n:0},plan=S.plan;
  if(plan?.start){const di=Math.round((new Date(date+'T12:00:00')-new Date(new Date(plan.start).toLocaleDateString('en-CA')+'T12:00:00'))/864e5);if(plan.days[di])Object.assign(v,eaten(plan.days[di],S.family.indexOf(m),di))}
  HLOG.filter(e=>e.date===date&&e.member===m?.healthId).forEach(e=>{v.k+=e.kcal;v.p+=e.p;v.f+=e.f;v.c+=e.c;v.n++});return v;
}
function hPlannedEntries(date){
 const person=hPerson(),mi=S.family.indexOf(person),di=S.plan?.days?.findIndex((_,i)=>dkey(i)===date)??-1;if(di<0)return [];
 const day=S.plan.days[di],keys=(S.ate?.[date+'|'+mi]||[]).map(String);
 return keys.flatMap(key=>{
  if(key.startsWith('e')){const x=day.extra?.[Number(key.slice(1))],p=x&&PROD[x.pid];if(!p||x.j!==mi)return [];const fac=x.g/100;return [{key,name:p.n,grams:x.g,kcal:p.k*fac,p:p.p*fac,f:p.f*fac,c:p.c*fac}]}
  const x=day.meals[Number(key)];if(!x?.rid||!(x.fac?.[mi]>0))return [];const r=plannedRecipe(S.plan,x.rid);if(!r)return [];const fac=x.fac[mi];return [{key,name:r.n,grams:Math.round(cookedG(r)*fac),kcal:r.kcal*fac,p:r.p*fac,f:r.f*fac,c:r.c*fac}];
 });
}
function vHealth(){
 const m=hPerson();if(!m)return '<div class="screen"><h1>Добавьте участника семьи в профиле</h1></div>';
 const t=target(m),v=hTotals(HDATE),planned=hPlannedEntries(HDATE),entries=HLOG.filter(e=>e.date===HDATE&&e.member===m.healthId),pct=Math.min(100,100*v.k/Math.max(t.kcal,1));
 return `<div class="screen health-screen"><div class="top"><div class="who"><span>Питание, дневник и сканер еды</span><b class="lt">КБЖУ</b></div><span class="health-mark">${I.camera}</span></div>
 <div class="health-workspace"><aside class="health-scan-column"><section class="scanner-hero"><div class="scanner-heading"><span class="scanner-badge">Фото → калории и БЖУ</span><span class="scanner-spark">✦</span></div><div class="scanner-visual" aria-hidden="true"><div class="scanner-plate"><span>${I.camera}</span></div><i></i><i></i><i></i><i></i></div><h1>Что на тарелке?</h1><p>Добавьте фото блюда — оценим состав, калории и размер порции.</p><div class="scan-plan-access"><span data-plan-quota>${TabiPlans.summary()}</span><button data-plan="open">Тариф</button></div><button class="scanner-primary tap" data-health="photo">${I.camera}<span data-scan-caption>Сканировать еду</span><span>↗</span></button>${TabiPlans.snapshot().allowed?'<button class="scanner-gallery tap" data-health="photo-gallery">Выбрать из галереи</button>':'<button class="scanner-gallery tap" data-health="manual">Ввести блюдо и граммовку</button>'}</section><section class="health-connections" aria-label="Меню и покупки"><h2>От тарелки к покупкам</h2><p>Планируйте питание и собирайте продукты в рамках своего бюджета.</p><button data-act="tab" data-v="home"><span>${I.book}</span><span><b>Меню на сегодня</b><small>${S.plan?'Посмотреть запланированные блюда':'Подобрать блюда для семьи'}</small></span>${I.chev}</button><button data-act="tab" data-v="basket"><span>${I.cart}</span><span><b>Список покупок</b><small>${TabiPlans.has('budget')&&S.budget?'Бюджет на продукты · '+rub(S.budget):'Ваш список продуктов'}</small></span>${I.chev}</button></section></aside><div class="health-journal">
 <div class="health-section-heading"><h2>Моё питание</h2><span>Дневник и ориентиры</span></div>
 <div class="health-controls"><label><span class="mini">Для кого</span><select class="field" id="health-member">${S.family.map((p,i)=>`<option value="${i}" ${p===m?'selected':''}>${esc(p.name||'Участник '+(i+1))}</option>`).join('')}</select></label><label><span class="mini">День дневника</span><span class="field health-date-field"><span aria-hidden="true">${new Date(HDATE+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'}).replace(/\s*г\.$/,'')}</span><span class="health-date-chevron" aria-hidden="true">${I.chev}</span><input type="date" id="health-date" aria-label="День дневника" value="${HDATE}" max="${hToday()}"></span></label></div>
 <section class="health-summary"><div class="health-ring" style="--progress:${pct}%"><div><b>${Math.round(v.k)}</b><span>ккал записано</span></div></div><div class="health-summary-copy"><span class="mini">Ориентир из профиля</span><b>${t.kcal} ккал</b><span>за день · ${esc(m.name||'участник семьи')}</span><button class="pill tap" data-act="kbju" data-v="${S.family.indexOf(m)}">Изменить ориентир</button></div></section>
 <div class="health-macros">${[['Белки',v.p,t.p,'pro'],['Жиры',v.f,t.f,'fat'],['Углеводы',v.c,t.c,'carb']].map(([n,a,b,col])=>`<div><span>${n}</span><b>${Math.round(a)} <small>/ ${b} г</small></b><i><s style="width:${Math.min(100,100*a/Math.max(1,b))}%;background:var(--${col})"></s></i></div>`).join('')}</div>
 <p class="foot">Учтены отметки съеденного из текущего меню и записи дневника. Если блюдо уже отмечено в меню, повторно добавлять его не нужно. Нормы и оценки — ориентиры, а не медицинские назначения.</p>

 ${vPlanNutrition(S.plan?.days?.length?clamp(S.day||0,0,S.plan.days.length-1):-1,S.family.indexOf(m))}
 <div class="h2">Дневник питания<button class="pill tap" data-health="manual">+ Добавить</button></div>
 <p class="foot">Съеденное из меню и отдельные записи. Каждая порция учитывается один раз.</p>
 <div class="list" data-noclamp>${planned.map(e=>`<div class="row health-menu-entry"><span class="ri">${I.fork}</span><span class="rl"><b>${esc(e.name)}</b><div>Из меню · ${Math.round(e.grams)} г · Б ${Math.round(e.p)} · Ж ${Math.round(e.f)} · У ${Math.round(e.c)}</div></span><span class="rv">${Math.round(e.kcal)} ккал</span><button class="rb" data-health="unmark" data-value="${e.key}" aria-label="Убрать отметку: ${esc(e.name)}" aria-pressed="true">${I.check}</button></div>`).join('')}${entries.length?entries.map(e=>`<div class="row"><span class="ri">${e.source==='photo'?I.camera:I.fork}</span><span class="rl"><b>${esc(e.name)}</b><div>${e.grams} г · Б ${e.p} · Ж ${e.f} · У ${e.c}${e.source==='photo'?' · оценка по фото':''}</div></span><span class="rv">${Math.round(e.kcal)} ккал</span><button class="rb tap" data-health="edit" data-id="${e.id}" aria-label="Изменить ${esc(e.name)}">${I.pen||I.gear}</button></div>`).join(''):planned.length?'':'<div class="row"><span class="rl">Пока нет записей за этот день<div>Добавьте блюдо вручную, из меню или по фотографии.</div></span></div>'}</div>
 ${hHistory(t)}
 <!-- #NUTRITION_ADVICE — короткие ориентиры, один уровень карточки и спокойная подача. -->
 <details class="health-advice"><summary><span class="health-advice-heading"><b>Советы по питанию</b><small>Два простых ориентира</small></span><span class="health-advice-chevron" aria-hidden="true">${I.chev}</span></summary>
 <div class="health-tips"><article><span class="health-tip-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4c-9-1-15 2-15 8a6 6 0 0 0 6 6c6 0 9-6 9-14Z"/><path d="M4 21 15 10"/></svg></span><div><h3>Разнообразие на тарелке</h3><p>Чередуйте овощи, фрукты, крупы и источники белка с учётом ваших ограничений.</p></div></article>
 <article><span class="health-tip-icon" aria-hidden="true">${I.book}</span><div><h3>Продолжайте в своём темпе</h3><p>Пропустили запись — начните со следующего приёма пищи. Дневник помогает замечать привычки.</p></div></article></div>
 <div class="health-source"><a href="https://www.who.int/news-room/fact-sheets/detail/healthy-diet" target="_blank" rel="noopener">Принципы питания · ВОЗ <span aria-hidden="true">↗</span></a><p>Общие советы, без учёта заболеваний и индивидуальных назначений.</p></div></details></div></div></div>`;
}
function hRefresh(){if(['health','home'].includes(S.tab)&&WIZ==null)render(true)}
// #FOOD_QUICK_ENTRY — название и граммы; КБЖУ подставляются из каталога.
let HFOODS=[],HEDIT_BASE=null,HGRAMS_EDITED=false;
function hScaleEditor(){if(!HEDIT_BASE)return;const g=+document.getElementById('h-grams').value;if(!(g>0))return;for(const k of ['kcal','p','f','c'])document.getElementById('h-'+k).value=Math.round(HEDIT_BASE[k]*g/HEDIT_BASE.grams*10)/10}
function hFoodSuggest(q){
 const box=document.getElementById('health-food-choices');if(!box)return;
 const query=norm(q).trim();HFOODS=[];if(!TabiPlans.has('foodCalculation')||query.length<2){box.innerHTML='';return}
 const products=Object.values(PROD).filter(p=>norm(p.n).includes(query)).slice(0,2).map(p=>({name:p.n,grams:100,kcal:p.k/(p.edible||1),p:p.p/(p.edible||1),f:p.f/(p.edible||1),c:p.c/(p.edible||1),kind:'Продукт'}));
 const recipes=uniqueDishes(RECIPES.filter(r=>norm(r.n).includes(query))).slice(0,5-products.length).map(r=>({name:r.n,grams:Math.round(cookedG(r)),kcal:r.kcal,p:r.p,f:r.f,c:r.c,kind:'Блюдо'}));
 HFOODS=[...products,...recipes];box.innerHTML=HFOODS.map((x,i)=>`<button class="row" data-health="pick-food" data-index="${i}"><span class="rl"><b>${esc(x.name)}</b><div>${x.kind} · ${x.grams} г</div></span><span class="chev">${I.chev}</span></button>`).join('');
}
function hEditor(entry){
 const e=entry||{name:'',grams:100,kcal:TabiPlans.has('foodCalculation')?'':0,p:0,f:0,c:0},id=e.id||'',factor=e.source==='photo';
 HEDIT_BASE=entry?{...e}:null;HGRAMS_EDITED=!!entry;HFOODS=[];
 openSheet(`<div id="health-editor" data-entry="${id}" data-source="${e.source||'manual'}"><div class="shead"><h2 class="lt">${id?'Изменить запись':'Добавить еду'}</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>
 <label class="lbl" for="h-name">Блюдо или продукт</label><input id="h-name" class="field" maxlength="120" autocomplete="off" value="${esc(e.name)}" placeholder="Например, овсянка"><div id="health-food-choices" class="list manual-food-choices"></div>
 <label class="lbl" for="h-grams">Вес порции, г</label><input class="field" id="h-grams" type="number" min="1" max="5000" step="0.1" inputmode="decimal" value="${e.grams}">
 <details class="manual-nutrients" ${entry?'open':''}><summary>Калории и БЖУ<span class="chev">${I.chev}</span></summary><div class="health-editor-grid">${[['kcal','Калории, ккал'],['p','Белки, г'],['f','Жиры, г'],['c','Углеводы, г']].map(([k,n])=>`<label><span class="mini">${n}</span><input class="field" id="h-${k}" type="number" min="0" max="${k==='kcal'?10000:1500}" step="0.1" inputmode="decimal" value="${e[k]}"></label>`).join('')}</div></details>
 <p class="foot" id="food-entry-hint">${entry?'Значения на всю порцию.':TabiPlans.has('foodCalculation')?'Выберите вариант из поиска или укажите калории.':'Укажите название и вес. Калории и БЖУ можно вписать вручную.'}</p>${!TabiPlans.has('foodCalculation')?TabiPlans.offer('foodCalculation'):''}<p id="health-edit-error" class="health-error" role="alert"></p><button class="btn go" data-health="save">Добавить в дневник</button>${id?'<button class="btn soft" data-health="delete">Удалить запись</button>':''}</div>`);
 document.getElementById('h-name').oninput=e=>{if(HEDIT_BASE?.picked&&e.target.value!==HEDIT_BASE.name){HEDIT_BASE=null;for(const k of ['kcal','p','f','c'])document.getElementById('h-'+k).value=k==='kcal'?'':0}hFoodSuggest(e.target.value)};
 document.getElementById('h-grams').oninput=()=>{HGRAMS_EDITED=true;hScaleEditor()};
 for(const k of ['kcal','p','f','c'])document.getElementById('h-'+k).oninput=()=>{const grams=+document.getElementById('h-grams').value;if(grams>0)HEDIT_BASE=Object.fromEntries(['kcal','p','f','c'].map(x=>[x,+document.getElementById('h-'+x).value]).concat([['grams',grams]]))};
}
async function hOpenPhoto(){
 const opening=++HREQUEST;
 if(!TabiPlans.snapshot().testing){openSheet(`<div id="plan-check"><div class="shead"><h2 class="lt">Фото-скан</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div><p role="status">Проверяем тариф…</p></div>`);const verified=await TabiPlans.refresh();if(opening!==HREQUEST||!document.getElementById('plan-check'))return;if(!verified){TabiPlans.show('scanner');return}}
 if(!TabiPlans.snapshot().allowed){TabiPlans.show('scanner');return}

 if(S.tab==='home')hSetDate(dkey(S.day)<=hToday()?dkey(S.day):hToday());
 ++HREQUEST;HXHR?.abort();HBUSY=false;HSCAN=null;HIMAGE=null;HREADY=null;
 openSheet(`<div id="health-scanner"><div class="shead"><h2 class="lt">Сканер еды</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div><p class="foot scan-intro">Снимите блюдо целиком при хорошем свете.</p>
 <div class="health-upload"><div id="health-preview"><span>${I.camera}</span><b>Что у вас на тарелке?</b><small>JPG, PNG или WebP · до 10 МБ</small></div><div class="health-upload-buttons"><button class="pill" data-health="camera">Снять фото</button><button class="pill" data-health="gallery">Из галереи</button></div></div>
 <input id="health-camera" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden><input id="health-gallery" type="file" accept="image/jpeg,image/png,image/webp" hidden>
 <label class="lbl" for="health-note">Уточнение, если знаете</label><input id="health-note" class="field" maxlength="500" placeholder="Например: 250 г, жарилось на масле">
 <section id="scan-progress" class="scan-progress" hidden aria-label="Этапы обработки фото"><div class="scan-progress-head"><div><span id="scan-progress-label">Готовим фото</span><b id="scan-percent">0%</b></div><span id="scan-progress-icon" class="scan-progress-icon">${I.camera}</span></div><div class="scan-track" id="scan-track" role="progressbar" aria-label="Подготовка фото" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="scan-progress-fill"></i></div></section><p id="health-scan-status" class="health-status" role="status" aria-live="polite">Проверяем подключение…</p><button class="btn go" id="health-analyze" data-health="analyze" disabled>Оценить калории и БЖУ</button><div id="health-scan-result" aria-live="polite"></div><button class="btn soft" data-health="manual">Внести вручную</button></div>`);
 const scanner=document.getElementById('health-scanner');
 if(location.protocol==='file:'){hScanStatus('Для ИИ откройте приложение через локальный сервер. Ручной дневник работает и здесь.');return}
 HREADY=TabiPlans.snapshot().allowed;hScanStatus(HREADY?'Выберите фото и нажмите «Оценить калории и БЖУ».':'Сканер недоступен.');hUpdateAnalyze();
}
function hScanStatus(text){const el=document.getElementById('health-scan-status');if(el)el.textContent=text}
function hUpdateAnalyze(){const b=document.getElementById('health-analyze');if(b)b.disabled=HBUSY||!HREADY||!HIMAGE;const scanner=document.getElementById('health-scanner');scanner?.classList.toggle('is-processing',HBUSY);scanner?.classList.toggle('has-result',!!HSCAN);if(b)b.hidden=HBUSY||!!HSCAN}
function hProgress(stage,percent){
 const box=document.getElementById('scan-progress');if(!box)return;box.hidden=stage==='ready'||stage==='done';box.dataset.stage=stage;
 const labels={prepare:'Готовим фото',ready:'Фото готово к анализу',upload:'Отправляем фото',analyze:'Анализируем блюдо…',done:'Оценка готова',error:'Нужно попробовать ещё раз'};
 document.getElementById('scan-progress-label').textContent=labels[stage];
 const number=document.getElementById('scan-percent'),track=document.getElementById('scan-track'),fill=document.getElementById('scan-progress-fill');
 const waiting=stage==='analyze',value=Math.max(0,Math.min(100,Math.round(percent||0)));
 number.textContent=waiting||stage==='error'?'':value+'%';
 track.setAttribute('aria-label',labels[stage]);if(waiting||stage==='error')track.removeAttribute('aria-valuenow');else track.setAttribute('aria-valuenow',value);
 fill.style.transform=`scaleX(${(waiting?100:value)/100})`;box.classList.toggle('is-waiting',waiting);
 document.getElementById('scan-progress-icon').innerHTML=stage==='done'?I.check:I.camera;
}
async function hLoadPhoto(file){
 const request=++HREQUEST;HXHR?.abort();HBUSY=false;HIMAGE=null;HSCAN=null;document.getElementById('health-scan-result').innerHTML='';hUpdateAnalyze();
 if(!file)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){hProgress('error',0);hScanStatus('Выберите JPG, PNG или WebP размером до 10 МБ.');return}
 hProgress('prepare',0);hScanStatus('Подготавливаем снимок…');
 try{const source=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onprogress=e=>{if(request===HREQUEST&&e.lengthComputable)hProgress('prepare',e.loaded/e.total*80)};reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});
 const img=new Image();img.src=source;await img.decode();if(img.width*img.height>40_000_000)throw Error();const scale=Math.min(1,1280/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',.82);if(request!==HREQUEST||!document.getElementById('health-preview'))return;HIMAGE=data;const preview=document.getElementById('health-preview');preview.replaceChildren(Object.assign(new Image(),{src:data,alt:'Выбранное фото блюда'}));hProgress('ready',100);document.getElementById('scan-progress')?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});hScanStatus(HREADY?'Снимок готов. Можно уточнить порцию и начать анализ.':'Снимок готов. Подключение ИИ пока недоступно.');hUpdateAnalyze()
 }catch(e){if(request===HREQUEST){hProgress('error',0);hScanStatus('Не удалось прочитать изображение. Попробуйте другую фотографию.')}}
}
function hUpload(payload,token,request){return new Promise((resolve,reject)=>{
 const xhr=new XMLHttpRequest();HXHR=xhr;xhr.open('POST',hApi('api/health/analyze'));xhr.setRequestHeader('Content-Type','application/json');xhr.setRequestHeader('X-Korzinka-Token',token);for(const [key,value] of Object.entries(TabiPlans.headers()))xhr.setRequestHeader(key,value);xhr.timeout=60000;
 xhr.upload.onprogress=e=>{if(request===HREQUEST&&e.lengthComputable)hProgress('upload',e.loaded/e.total*100)};
 xhr.upload.onload=()=>{if(request===HREQUEST)hProgress('analyze',100)};
 xhr.onload=()=>{try{const data=JSON.parse(xhr.responseText);if(xhr.status<200||xhr.status>=300)throw Error(data.error||'Не удалось обработать фото.');resolve(data)}catch(e){reject(e)}};
 xhr.onerror=()=>reject(Error('Нет связи. Проверьте интернет и попробуйте ещё раз.'));xhr.ontimeout=()=>reject(Error('ИИ долго отвечает. Попробуйте ещё раз.'));xhr.onabort=()=>reject(new DOMException('Отменено','AbortError'));
 xhr.send(JSON.stringify(payload));
})}
async function hAnalyze(){
 if(HBUSY||!HIMAGE||!HREADY)return;
 HBUSY=true;hUpdateAnalyze();hProgress('upload',0);hScanStatus('Оцениваем состав и порцию…');const request=HREQUEST,photo=HIMAGE,note=document.getElementById('health-note').value;
 try{let data;if(TabiPlans.snapshot().testing){TabiPlans.consumeTest();data={is_food:true,items:[{name:'Тестовая порция',grams:200,kcal:300,p:15,f:10,c:37.5}],notes:'Локальный тест: фото не отправлялось, значения демонстрационные.'}}else{const access=await TabiPlans.refresh();if(!access)throw Error('Не удалось проверить тариф. Попробуйте позже.');if(!TabiPlans.snapshot().allowed){TabiPlans.show('scanner');return}if(request!==HREQUEST||!document.getElementById('health-scanner'))return;data=await hUpload({image:photo,note,consent:true},access.token,request);await TabiPlans.refresh()}if(request!==HREQUEST||!document.getElementById('health-scanner'))return;if(!data.is_food){hProgress('error',0);hScanStatus(data.message);return}
 if(!Array.isArray(data.items)||!data.items.length||data.items.some(x=>typeof x.name!=='string'||['grams','kcal','p','f','c'].some(k=>!Number.isFinite(x[k])||x[k]<0)))throw Error('Сервис вернул непонятную оценку.');
 HSCAN={source:'photo',items:data.items.map(x=>({...x})),notes:data.notes||''};hScanTotals();hRenderResult();hProgress('done',100);hScanStatus('');

 }catch(e){if(request===HREQUEST){hProgress('error',0);hScanStatus(e.name==='TimeoutError'?'Сервис долго отвечает. Попробуйте позже.':e.message||'Не удалось связаться с ИИ.')}}finally{if(!TabiPlans.snapshot().testing)TabiPlans.refresh();if(request===HREQUEST){HBUSY=false;hUpdateAnalyze()}}
}
function hScanTotals(){
 if(!HSCAN)return;HSCAN.name=HSCAN.items.length===1?HSCAN.items[0].name:'Блюдо по фото';
 for(const k of ['grams','kcal','p','f','c'])HSCAN[k]=Math.round(HSCAN.items.reduce((sum,x)=>sum+x[k],0)*10)/10;
}
function hRenderResult(){
 if(!HSCAN)return;const result=document.getElementById('health-scan-result'),wasOpen=result.querySelector('.scan-ingredients')?.open;
 result.innerHTML=`<div class="health-result"><span class="mini">Оценка по фото · вся порция</span><h3>${esc(HSCAN.name)}</h3><b>≈ ${Math.round(HSCAN.kcal)} ккал</b><p class="scan-nutrients">≈ ${HSCAN.grams} г · Б ${HSCAN.p} · Ж ${HSCAN.f} · У ${HSCAN.c}</p><details class="scan-ingredients" ${wasOpen?'open':''}><summary>Состав блюда <span>${HSCAN.items.length} · ${I.chev}</span></summary><div>${HSCAN.items.map((x,i)=>`<div class="scan-ingredient"><span>${esc(x.name)}</span><label><span class="sr-only">Вес: ${esc(x.name)}, г</span><input type="number" min="1" max="5000" step="0.1" inputmode="decimal" data-scan-grams="${i}" value="${x.grams}"><small>г</small></label><button class="rb" data-health="remove-ingredient" data-index="${i}" ${HSCAN.items.length===1?'disabled':''} aria-label="Убрать ${esc(x.name)}">${I.x}</button></div>`).join('')}</div><p class="foot">Измените вес или уберите лишнее — итог пересчитается.</p></details><details class="scan-notes"><summary>Подробнее об оценке ${I.chev}</summary><p>${esc(HSCAN.notes||'Вес и состав по фото приблизительны. При необходимости уточните порцию перед сохранением.')}</p></details><button class="btn go" data-health="add-photo">Добавить в дневник</button><button class="btn soft" data-health="confirm-photo">Уточнить</button><button class="scan-replace" data-health="photo">Другое фото</button></div>`;
 hUpdateAnalyze();
}
function hAddScan(){
 if(!HSCAN||!HSCAN.items.length)return;
 if(HSCAN.grams<1||HSCAN.grams>5000||HSCAN.kcal>10000||['p','f','c'].some(k=>HSCAN[k]>1500)){hEditor(HSCAN);return}
 const entry={id:crypto.randomUUID(),member:hPerson().healthId,date:HDATE,source:'photo',name:HSCAN.name};
 for(const k of ['grams','kcal','p','f','c'])entry[k]=HSCAN[k];
 if(hSave([...HLOG,entry])){HSCAN=null;++HREQUEST;closeSheet();hRefresh();toast('Добавлено в дневник')}
}
document.addEventListener('change',event=>{
 const input=event.target;if(!input.matches('[data-scan-grams]')||!HSCAN)return;
 const item=HSCAN.items[+input.dataset.scanGrams];if(!item)return;
 const grams=+input.value;if(!input.value||!input.checkValidity()||grams<=0){input.value=item.grams;toast('Укажите вес от 1 до 5 000 г');return}
 const factor=grams/Math.max(item.grams,.1);for(const k of ['kcal','p','f','c'])item[k]*=factor;item.grams=grams;hScanTotals();
 const result=document.getElementById('health-scan-result');result.querySelector('.health-result>b').textContent='≈ '+Math.round(HSCAN.kcal)+' ккал';result.querySelector('.scan-nutrients').textContent='≈ '+HSCAN.grams+' г · Б '+HSCAN.p+' · Ж '+HSCAN.f+' · У '+HSCAN.c;
});

document.addEventListener('change',event=>{if(event.target.id==='health-date'){if(/^\d{4}-\d{2}-\d{2}$/.test(event.target.value)&&event.target.value<=hToday()){hSetDate(event.target.value);hRefresh()}}else if(event.target.id==='health-member'){S.member=+event.target.value;save();hRefresh()}else if(['health-gallery','health-camera'].includes(event.target.id))hLoadPhoto(event.target.files?.[0])});
document.addEventListener('change',event=>{
 if(event.target.id!=='nutrition-day')return;
 const day=Number(event.target.value);
 if(!Number.isInteger(day)||!S.plan?.days?.[day])return;
 S.day=day;save();hRefresh();
});
document.addEventListener('click',event=>{
 const b=event.target.closest('[data-health]');if(!b)return;const act=b.dataset.health;
 if(act==='photo')hOpenPhoto();
 else if(act==='photo-gallery')hOpenPhoto();
 else if(act==='camera'||act==='gallery')document.getElementById('health-'+act)?.click();
 else if(act==='unmark'){
  const mi=S.family.indexOf(hPerson()),key=HDATE+'|'+mi,before=S.ate,value=b.dataset.value;
  if(!hPlannedEntries(HDATE).some(x=>x.key===value))return;
  S.ate={...S.ate,[key]:(S.ate?.[key]||[]).filter(x=>String(x)!==value)};if(!S.ate[key].length)delete S.ate[key];
  try{save();hRefresh()}catch(e){S.ate=before;toast('Не удалось сохранить. Попробуйте ещё раз.')}
 }
 else if(act==='manual'){++HREQUEST;hEditor()}
 else if(act==='pick-food'){
  if(!TabiPlans.has('foodCalculation'))return;const food=HFOODS[+b.dataset.index];if(!food)return;HEDIT_BASE={...food,picked:true};document.getElementById('h-name').value=food.name;if(!HGRAMS_EDITED)document.getElementById('h-grams').value=food.grams;hScaleEditor();document.getElementById('health-food-choices').innerHTML='';document.getElementById('food-entry-hint').textContent='КБЖУ рассчитаны по выбранной порции.';
 }
 else if(act==='analyze')hAnalyze();
 else if(act==='add-photo')hAddScan();
 else if(act==='remove-ingredient'&&HSCAN){if(HSCAN.items.length>1){HSCAN.items.splice(+b.dataset.index,1);hScanTotals();hRenderResult()}}
 else if(act==='confirm-photo'&&HSCAN){++HREQUEST;hEditor(HSCAN)}
 else if(act==='edit'){const e=HLOG.find(x=>x.id===b.dataset.id&&x.member===hPerson()?.healthId);if(e)hEditor(e)}
 else if(act==='date'){if(performance.now()-HSWIPED<350)return;hSetDate(b.dataset.date,false);hRefresh()}
 else if(act==='week'){hMoveWeek(Number(b.dataset.step))}
 else if(act==='today'){hSetDate(hToday());hRefresh()}
 else if(act==='save'||act==='delete'){
  const form=document.getElementById('health-editor');if(!form)return;const id=form.dataset.entry;
  if(act==='delete'){if(hSave(HLOG.filter(x=>x.id!==id))){closeSheet();hRefresh()}return}
  const entry={id:id||crypto.randomUUID(),member:hPerson().healthId,date:HDATE,source:form.dataset.source,name:document.getElementById('h-name').value.trim()};
  for(const k of ['grams','kcal','p','f','c']){const input=document.getElementById('h-'+k);if(input.value===''||!input.checkValidity()){document.getElementById('health-edit-error').textContent='Проверьте вес и пищевую ценность порции.';const details=input.closest('details');if(details)details.open=true;input.focus();return}entry[k]=+input.value}
  if(!entry.name){document.getElementById('health-edit-error').textContent='Добавьте название блюда.';return}
  if(hSave([...HLOG.filter(x=>x.id!==id),entry])){closeSheet();hRefresh();toast('Добавлено в дневник')}
 }
});
