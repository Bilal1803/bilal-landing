/* #MOTION_SYSTEM — быстрые переходы без покадровой перерисовки размеров.
   FLIP измеряет раскладку до/после один раз; дальше движутся transform/opacity/clip-path. */
const CALM=matchMedia('(prefers-reduced-motion: reduce)');
const EASE='cubic-bezier(.2,.8,.2,1)';
const MOTION={press:140,enter:220,exit:180,slide:240};
const LIVE_MOTION=new Set(),LAYOUT_MOTION=new WeakMap();
function animateUI(el,frames,options={}){
 if(CALM.matches||!el?.isConnected)return null;
 const a=el.animate(frames,{duration:MOTION.enter,easing:EASE,...options});LIVE_MOTION.add(a);
 a.finished.then(()=>LIVE_MOTION.delete(a),()=>LIVE_MOTION.delete(a));return a;
}
CALM.addEventListener('change',()=>{if(CALM.matches)for(const a of LIVE_MOTION)a.cancel()});
function visibleMotionNode(el){const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>-80&&r.top<innerHeight+80}
// #LAYOUT_FLIP — пакетные чтения, затем пакетная анимация; в кадрах нет измерений/изменения height.
function layoutBefore(el){const rows=new Map();let node=el;
 while(node&&rows.size<24){for(const next of [...(node.parentElement?.children||[])].slice([...node.parentElement.children].indexOf(node)+1)){
  if(rows.size>=24)break;if(visibleMotionNode(next))rows.set(next,next.getBoundingClientRect());
 }if(node.matches('.screen,.pnl'))break;node=node.parentElement;if(!node||node.matches('#app,#layer,body'))break}
 return rows;
}
function playLayout(before,duration=MOTION.enter){
 const live=[...before].filter(([el])=>el.isConnected);live.forEach(([el])=>LAYOUT_MOTION.get(el)?.cancel());
 const changes=live.map(([el,r])=>({el,dy:r.top-el.getBoundingClientRect().top}));
 for(const {el,dy} of changes){if(Math.abs(dy)<.5)continue;if(Math.abs(dy)>innerHeight*.6){if(visibleMotionNode(el))animateUI(el,{opacity:[.5,1]},{duration});continue;}
  const a=animateUI(el,{transform:[`translateY(${dy}px)`,'translateY(0px)']},{duration});if(a)LAYOUT_MOTION.set(el,a);
 }
}


// #ROW_REORDER — сохраняем визуальное положение товаров и избранного при смене порядка.
function keyedBefore(root){if(!root||CALM.matches)return null;const rows=new Map();for(const el of root.querySelectorAll('[data-motion-key]')){if(visibleMotionNode(el))rows.set(el.dataset.motionKey,el.getBoundingClientRect());if(rows.size>=24)break}return rows}
function keyedPlay(before){if(!before||CALM.matches)return;const layout=new Map();for(const el of document.querySelectorAll('#app [data-motion-key]')){const old=before.get(el.dataset.motionKey);if(old&&visibleMotionNode(el))layout.set(el,old)}playLayout(layout,200)}

/* ---------- 1. точечное обновление DOM ---------- */
function morph(live,html){
  const t=document.createElement(live.tagName==='TBODY'?'table':'div');t.innerHTML=html;
  morphKids(live,t);
}
function morphKids(a,b){
  const an=[...a.childNodes].filter(x=>!x.classList?.contains('member-glide')),bn=[...b.childNodes];
  bn.forEach((y,i)=>{if(i<an.length)patch(an[i],y);else a.appendChild(y)});
  for(let i=bn.length;i<an.length;i++)an[i].remove();
}
function patch(x,y){
  if(x.nodeType!==y.nodeType||x.nodeName!==y.nodeName||(x.nodeType===1&&(x.dataset.v!==y.dataset.v||x.dataset.act!==y.dataset.act))){x.replaceWith(y);return}
  if(x.nodeType!==1){if(x.nodeValue!==y.nodeValue)x.nodeValue=y.nodeValue;return}
  const tag=x.tagName;
  for(const{name,value}of y.attributes)if(x.getAttribute(name)!==value)x.setAttribute(name,value);
  for(const{name}of[...x.attributes])if(!y.hasAttribute(name)&&!(tag==='DETAILS'&&name==='open'))x.removeAttribute(name);
  if(tag==='INPUT'||tag==='TEXTAREA'){
    if(document.activeElement!==x&&x.value!==y.value)x.value=y.value;
    if(x.checked!==y.checked)x.checked=y.checked;
    return}
  if(x.id==='map'||x.classList.contains('keep'))return; // карту и живые виджеты не трогаем
  if(x.isEqualNode(y))return;
  morphKids(x,y);
  if(tag==='SELECT'){const s=[...y.options].findIndex(o=>o.selected);if(s>=0&&x.selectedIndex!==s)x.selectedIndex=s}
}

/* ---------- 2. плавные <details> ---------- */
const DK={}; // открыт ли блок с data-k (переживает перерисовку)
const dOpen=(k,def)=>k in DK?DK[k]:def;
function fadeIn(nodes,shift=4){
 if(CALM.matches)return;
 nodes.filter(n=>n.isConnected&&visibleMotionNode(n)).slice(0,8).forEach(n=>animateUI(n,{opacity:[.5,1],transform:[`translateY(${shift}px)`,'translateY(0px)']}));
}
// #DISCLOSURE_FLIP — раскрытие не анимирует высоту; закрытие до конца сохраняет текущую раскладку.
document.addEventListener('click',e=>{
 const sm=e.target.closest('summary');if(!sm)return;const d=sm.parentElement;if(d.tagName!=='DETAILS')return;e.preventDefault();
 const before=layoutBefore(d),oldHeight=d.getBoundingClientRect().height,clip=getComputedStyle(d).clipPath;
 const opening=!(d._motionTarget??d.open),seq=(d._motionSeq||0)+1;d._motionSeq=seq;d._motionTarget=opening;
 d._motionAnimations?.forEach(a=>a.cancel());d._motionAnimations=[];
 if(d.dataset.k)DK[d.dataset.k]=opening;
 const finish=()=>{if(d._motionSeq!==seq)return;d.open=opening;delete d._motionTarget;d._motionAnimations.forEach(a=>a.cancel());d._motionAnimations=[];if(opening)d.dispatchEvent(new Event('opened'))};
 if(CALM.matches){finish();return}
 if(opening){
  d.open=true;const full=d.getBoundingClientRect().height;
  playLayout(before);const a=animateUI(d,{clipPath:[clip!=='none'?clip:`inset(0px 0px ${Math.max(0,full-oldHeight)}px 0px)`,'inset(0px 0px 0px 0px)']});
  fadeIn([...d.children].filter(c=>c!==sm));if(a){d._motionAnimations.push(a);a.finished.then(finish,finish)}else finish();
 }else{
  d.open=false;const closed=d.getBoundingClientRect().height;
  const after=[...before].map(([el,r])=>({el,dy:el.getBoundingClientRect().top-r.top}));d.open=true;
  for(const {el,dy} of after){LAYOUT_MOTION.get(el)?.cancel();if(Math.abs(dy)<.5)continue;const a=animateUI(el,{transform:['translateY(0px)',`translateY(${dy}px)`]},{duration:MOTION.exit,fill:'forwards'});if(a){d._motionAnimations.push(a);LAYOUT_MOTION.set(el,a)}}
  const a=animateUI(d,{clipPath:[clip!=='none'?clip:'inset(0px 0px 0px 0px)',`inset(0px 0px ${Math.max(0,oldHeight-closed)}px 0px)`]},{duration:MOTION.exit,fill:'forwards'});
  if(a){d._motionAnimations.push(a);a.finished.then(finish,finish)}else finish();
 }
});

document.addEventListener('toggle',e=>{const d=e.target;if(d.dataset&&d.dataset.k)DK[d.dataset.k]=d._motionTarget??d.open},true);

/* ---------- 3. длинные списки ---------- */
const EXP=new Set();
/* data-clamp="N" — показать N пунктов (плюс выбранные .on), остальное под кнопкой.
   Автоматически: .list длиннее 7 строк (список покупок не режем — магазин и так сворачивается). data-ck — ключ для запоминания. */
function clampAll(root){
  root.querySelectorAll('.list:not([data-noclamp])').forEach(el=>{if(!el.dataset.clamp&&el.children.length>7)el.dataset.clamp=5});
  let n=0;
  root.querySelectorAll('[data-clamp]').forEach(el=>{
    const key=el.dataset.ck||(S.tab+':'+(n++));el.dataset.ck=key;
    el.querySelectorAll(':scope>.more').forEach(b=>b.remove());
    const kids=[...el.children],lim=+el.dataset.clamp;
    const hide=kids.filter((c,i)=>i>=lim&&!c.classList.contains('on'));
    if(hide.length<2){kids.forEach(c=>c.classList.remove('cx'));return}
    const open=EXP.has(key);
    kids.forEach(c=>c.classList.toggle('cx',!open&&hide.includes(c)));
    const b=document.createElement('button');b.type='button';b.className='more tap';b.dataset.more=key;
    b.innerHTML=open?`Свернуть <span class="chev up">${I.chev}</span>`:`Показать все · ещё ${hide.length} <span class="chev">${I.chev}</span>`;
    el.appendChild(b);
  });
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-more]');if(!b)return;e.stopPropagation();
 const el=b.parentElement,key=b.dataset.more,before=layoutBefore(el),top=el.getBoundingClientRect().top;
 if(!EXP.has(key)){EXP.add(key);const was=[...el.querySelectorAll(':scope>.cx')];clampAll(el.parentElement);playLayout(before);fadeIn(was)}
 else{EXP.delete(key);clampAll(el.parentElement);playLayout(before);if(top<0)scrollBy({top:top-90,behavior:CALM.matches?'auto':'smooth'})}
},true);

/* ---------- 4. переходы экранов ---------- */
/* Важно: экран обязан смениться, даже если браузер пропустит анимацию (вкладка в фоне, быстрые нажатия,
   старый браузер). Поэтому fn выполняется ровно один раз при любом исходе. */
let VT=null;
function transition(fn,dir){
  let ran=false;const run=()=>{if(ran)return;ran=true;fn()};
  if(CALM.matches||!document.startViewTransition||document.visibilityState!=='visible'){run();return}
  try{VT&&VT.skipTransition()}catch(e){}
  document.documentElement.dataset.vt=dir||'fade';
  let t;
  try{t=document.startViewTransition(run)}catch(e){run();return}
  VT=t;
  t.updateCallbackDone.catch(()=>{}).finally(run);           // пропущена — всё равно переключаем
  t.finished.catch(()=>{}).finally(()=>{if(VT===t){VT=null;delete document.documentElement.dataset.vt}});
  t.ready.catch(()=>{});
  setTimeout(run,240);                                        // страховка: браузер завис с анимацией
}

/* #WELCOME_HANDOFF — реальный экран остаётся поверх настройки до конца короткого
   проявления: фон не вспыхивает, переход работает и без View Transitions. */
let WELCOME_LEAVING=false;
function welcomeTransition(run){
 if(WELCOME_LEAVING)return;
 const intro=document.querySelector('#layer>.tobi-intro');
 if(!intro||CALM.matches||document.visibilityState!=='visible'){run();return}
 WELCOME_LEAVING=true;intro.querySelectorAll('button').forEach(b=>b.disabled=true);
 intro.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()},true);
 intro.remove();document.body.appendChild(intro);
 let done=false;
 const finish=()=>{if(done)return;done=true;intro.remove();WELCOME_LEAVING=false;const h=document.querySelector('.wiz h1');if(h&&document.activeElement===document.body){h.tabIndex=-1;h.focus({preventScroll:true})}};
 try{run()}catch(error){finish();throw error}
 const next=document.querySelector('#layer>.wiz');
 if(next)animateUI(next,{opacity:[0,1],transform:['translateY(8px)','translateY(0px)']},{duration:240});
 const out=animateUI(intro,{opacity:[1,0]},{duration:200,fill:'forwards'});
 if(out)out.finished.then(finish,finish);else finish();
 setTimeout(finish,320);
}

/* закрытие шторки: фон гаснет, панель уезжает вниз */
function sheetOut(done){
 const sh=$('#layer .sheet');if(!sh||CALM.matches){done();return}if(sh._out)return;sh._out=true;
 const p=sh.querySelector('.pnl'),from=getComputedStyle(p).transform;
 animateUI(sh,{opacity:[getComputedStyle(sh).opacity,0]},{duration:MOTION.exit,fill:'forwards'});
 const a=animateUI(p,{opacity:[1,0],transform:[from==='none'?'translateY(0px)':from,'translateY(18px)']},{duration:MOTION.exit,fill:'forwards'});
 if(a)a.finished.then(done,done);else done();
}
// #DAY_RESPONSE — состояние меняется сразу; двигается только содержимое текущего дня.
function daySwap(dir){render(true);document.querySelectorAll('.dayx').forEach(el=>animateUI(el,{opacity:[.65,1],transform:[`translateX(${dir*8}px)`,'translateX(0px)']},{duration:200}))}

/* шторка закрывается свайпом вниз (как на iPhone): тянем, пока содержимое прокручено до верха */
(function(){
 let p=null,y0=0,dy=0,t0=0,frame=0;
 function paint(){frame=0;if(!p)return;p.style.transform=`translateY(${Math.max(0,dy)}px)`;p.parentElement.style.opacity=String(Math.max(.5,1-Math.max(0,dy)/700))}
 function reset(){if(frame)cancelAnimationFrame(frame);frame=0;if(p){p.style.transform='';p.style.transition='';p.parentElement.style.opacity=''}p=null}
 document.addEventListener('touchstart',e=>{const pn=e.target.closest('.sheet .pnl');if(!pn||pn.scrollTop>0||e.touches.length>1||e.target.closest('input,textarea,select,button,a'))return;p=pn;y0=e.touches[0].clientY;dy=0;t0=Date.now()},{passive:true});
 document.addEventListener('touchmove',e=>{if(!p)return;dy=e.touches[0].clientY-y0;if(dy<=0||p.scrollTop>0){reset();return}e.preventDefault();if(!frame)frame=requestAnimationFrame(paint)},{passive:false});
 document.addEventListener('touchend',()=>{if(!p)return;if(frame)cancelAnimationFrame(frame);frame=0;paint();const pn=p;p=null;
  if(dy>120||(dy>60&&Date.now()-t0<250)){closeSheet();return}
  const from=pn.style.transform;pn.style.transform='';pn.parentElement.style.opacity='';animateUI(pn,{transform:[from||'translateY(0px)','translateY(0px)']},{duration:MOTION.exit});
 });
 document.addEventListener('touchcancel',reset,{passive:true});
})();

/* ---------- 5. после каждой отрисовки: цифры, переключатели, картинки ---------- */
let RENDER_AT=0;
const CNT={};
/* #FINAL_NUMBERS — сразу показываем точную сумму; вместо сотен промежуточных цифр — короткое проявление. */
function countUp(root){root.querySelectorAll('.cn[data-ck]').forEach(el=>{const k=el.dataset.ck,to=+el.dataset.n,from=CNT[k];CNT[k]=to;if(from!=null&&from!==to)animateUI(el,{opacity:[.6,1],transform:['translateY(2px)','translateY(0px)']},{duration:160})})}
const BAR_VALUES=new WeakMap();
function animateBars(root){root.querySelectorAll('.bar>i,.kb2>i,.mb>i,.sbb>i,.health-macros i>s').forEach(el=>{const value=parseFloat(el.style.width),old=BAR_VALUES.get(el);BAR_VALUES.set(el,value);if(Number.isFinite(old)&&Number.isFinite(value)&&old!==value&&value>0)animateUI(el,{transform:[`scaleX(${Math.max(0,old/value)})`,'scaleX(1)']},{duration:180})})}
/* сегменты (1 магазин / 2 магазина …): тёмная плашка переезжает к выбранной кнопке */
let SEGW=null;
document.addEventListener('pointerdown',e=>{
  const b=e.target.closest('.seg button');if(!b||b.classList.contains('on'))return;
  const sg=b.parentElement,on=sg.querySelector('button.on');if(!on)return;
  // #SEGMENT_CONTINUITY — быстрый следующий тап продолжает движение с текущей позиции.
  const moving=sg.querySelector('.sgi');
  SEGW={act:b.dataset.act,r:(moving||on).getBoundingClientRect(),t:performance.now()};
},true);
function segSlide(){
  if(SEGW?.act==='member'){SEGW=null;return}
  if(!SEGW||performance.now()-SEGW.t>1500||CALM.matches){SEGW=null;return}
  const w=SEGW;SEGW=null;
  const b=document.querySelector(`.seg button.on[data-act="${w.act}"]`);if(!b)return;
  const sg=b.parentElement,r1=b.getBoundingClientRect(),rs=sg.getBoundingClientRect();
  if(Math.abs(r1.left-w.r.left)<2)return;
  sg.querySelectorAll('.sgi').forEach(x=>x.remove());
  const g=document.createElement('i');g.className='sgi';
  Object.assign(g.style,{left:(r1.left-rs.left)+'px',top:(r1.top-rs.top)+'px',width:r1.width+'px',height:r1.height+'px'});
  sg.classList.add('sliding');sg.prepend(g);
  const a=animateUI(g,{transform:[`translateX(${w.r.left-r1.left}px) scaleX(${w.r.width/r1.width})`,'none']},{duration:MOTION.slide,easing:EASE});
  const finish=()=>{g.remove();if(!sg.querySelector('.sgi'))sg.classList.remove('sliding')};if(a)a.finished.then(finish,finish);else finish();
}
/* #MEMBER_PERSISTENT_GLIDE — слой выбора живёт постоянно: при morph он не удаляется,
   кнопки не заменяются, а заливка доезжает до нового имени без мигания в конце. */
const MEMBER_MOTION=new WeakMap();
function memberGlide(){
 for(const sg of document.querySelectorAll('.seg:has(button[data-act="member"])')){
  const on=sg.querySelector('button.on');if(!on)continue;
  let g=sg.querySelector('.member-glide'),previous=g?.getBoundingClientRect();
  if(!g){g=document.createElement('i');g.className='member-glide';g.setAttribute('aria-hidden','true');sg.prepend(g)}
  const r=on.getBoundingClientRect(),rs=sg.getBoundingClientRect();
  MEMBER_MOTION.get(g)?.cancel();
  Object.assign(g.style,{left:(r.left-rs.left-sg.clientLeft)+'px',top:(r.top-rs.top-sg.clientTop)+'px',width:r.width+'px',height:r.height+'px'});
  sg.classList.add('member-gliding');
  if(previous&&Math.abs(previous.left-r.left)>.5){const a=animateUI(g,{transform:[`translateX(${previous.left-r.left}px) scaleX(${previous.width/r.width})`,'translateX(0px) scaleX(1)']},{duration:200});if(a)MEMBER_MOTION.set(g,a)}
 }
}
/* #SCREEN_ENTER — одно движение экрана вместо каскада анимаций каждой карточки. */
let LAST_SCREEN=null;
function afterRender(root){const area=root||document;RENDER_AT=performance.now();countUp(area);animateBars(area);memberGlide();segSlide();
 const screen=document.querySelector('#app>.screen');if(screen&&screen!==LAST_SCREEN){LAST_SCREEN=screen;if(!document.documentElement.dataset.vt)animateUI(screen,{opacity:[.65,1]},{duration:160})}
}
// #DOCK_FLIP — размеры меняются один раз; плашка и иконки скользят композитными transform.
function dockCapture(){const dock=document.getElementById('tabbar');if(!dock)return null;const before=CALM.matches?null:{rows:[...dock.querySelectorAll('.tab')].map(el=>({key:el.dataset.v,rect:el.getBoundingClientRect()})),active:(dock.querySelector('.dock-glide')||dock.querySelector('.tab.on'))?.getBoundingClientRect()};
 // Декоративный слой не участвует в morph: пять кнопок сохраняют DOM-идентичность и фокус.
 dock.querySelectorAll('.dock-glide').forEach(el=>{el.getAnimations().forEach(a=>a.cancel());el.remove()});dock.classList.remove('dock-sliding');return before}

function dockPlay(before){if(!before||CALM.matches)return;const dock=document.getElementById('tabbar'),tw=dock?.querySelector('.tw'),on=tw?.querySelector('.tab.on');if(!on||!before.active)return;
 tw.querySelectorAll('.tab').forEach(el=>el.getAnimations().forEach(a=>a.cancel()));
 const rows=[...tw.querySelectorAll('.tab')].map(el=>({el,now:el.getBoundingClientRect(),old:before.rows.find(x=>x.key===el.dataset.v)?.rect})),r=on.getBoundingClientRect(),parent=tw.getBoundingClientRect();
 if(Math.abs(r.left-before.active.left)<.5&&Math.abs(r.width-before.active.width)<.5)return;
 tw.querySelectorAll('.dock-glide').forEach(el=>el.remove());const marker=document.createElement('i');marker.className='dock-glide';marker.setAttribute('aria-hidden','true');
 const material=getComputedStyle(on);Object.assign(marker.style,{left:(r.left-parent.left)+'px',top:(r.top-parent.top)+'px',width:r.width+'px',height:r.height+'px',background:material.background,boxShadow:material.boxShadow});
 tw.prepend(marker);dock.classList.add('dock-sliding');

 const a=animateUI(marker,{transform:[`translateX(${before.active.left-r.left}px) scaleX(${before.active.width/r.width})`,'translateX(0px) scaleX(1)']},{duration:MOTION.slide});
 const finish=()=>{marker.remove();if(!tw.querySelector('.dock-glide'))dock.classList.remove('dock-sliding')};if(a)a.finished.then(finish,finish);else finish();
 animateUI(on.querySelector('.tl'),{opacity:[.4,1]},{duration:160});
}

/* ---------- 6. всплывающая подсказка уходит плавно ---------- */
function toastOut(el){
  if(CALM.matches||!el.isConnected){el.remove();return}
  const a=animateUI(el,{opacity:[1,0],transform:['translateY(0px)','translateY(-5px)']},{duration:160,fill:'forwards'});
  if(a)a.finished.then(()=>el.remove(),()=>el.remove());else el.remove();
}

/* #DOCK_INPUT_ISOLATION — вся видимая площадь дока принадлежит навигации,
   даже если браузер направил совместимый click в новый контент под ним. */
(function(){
 const dock=document.getElementById('tabbar');if(!dock)return;let gesture=null,ghost=null;
 const hit=(x,y)=>{if(document.body.classList.contains('sheet-on')||dock.style.display==='none')return false;const r=dock.getBoundingClientRect();return r.width>0&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom};
 const tabAt=(x,y)=>[...dock.querySelectorAll('.tab')].find(b=>{const r=b.getBoundingClientRect();return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom})?.dataset.v;
 const activate=tab=>{const b=[...dock.querySelectorAll('.tab')].find(el=>el.dataset.v===tab);if(b)A.tab(b)};
 window.addEventListener('pointerdown',e=>{
  ghost=null;if(!hit(e.clientX,e.clientY)||e.isPrimary===false||(e.pointerType==='mouse'&&e.button!==0))return;
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,tab:tabAt(e.clientX,e.clientY)};
  e.preventDefault();e.stopImmediatePropagation();
  try{dock.setPointerCapture(e.pointerId)}catch(err){}
 },{capture:true,passive:false});
 window.addEventListener('pointerup',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;
  ghost={x:e.clientX,y:e.clientY,at:performance.now()};e.preventDefault();e.stopImmediatePropagation();
  try{dock.releasePointerCapture(e.pointerId)}catch(err){}
  if(g.tab&&hit(e.clientX,e.clientY)&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<10)activate(g.tab);
 },{capture:true,passive:false});
 window.addEventListener('pointercancel',e=>{if(gesture?.id===e.pointerId){gesture=null;ghost=null}},true);
 window.addEventListener('click',e=>{
  const located=e.clientX!==0||e.clientY!==0,inside=dock.contains(e.target),area=located&&hit(e.clientX,e.clientY),compat=ghost&&(e.detail!==0||located)&&performance.now()-ghost.at<700&&Math.hypot(e.clientX-ghost.x,e.clientY-ghost.y)<24;
  if(!inside&&!area&&!compat)return;e.preventDefault();e.stopImmediatePropagation();
  if(inside&&e.detail===0&&!located)activate(e.target.closest('.tab')?.dataset.v);
  else if(area&&!compat)activate(tabAt(e.clientX,e.clientY));
 },true);
})();
