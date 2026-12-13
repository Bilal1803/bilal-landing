/* Visual viewport keeps phone sheets above the keyboard without disabling zoom. */
(function(){
 'use strict';
 const viewport=window.visualViewport,root=document.documentElement;
 let frame=0,settling=0,baseline=viewport?.height||innerHeight,lastHeight=0,lastTop=-1,lastWidth=innerWidth;
 const editing=()=>{
  const el=document.activeElement;
  return el&&(el.tagName==='TEXTAREA'||el.isContentEditable||el.tagName==='INPUT'&&!['checkbox','radio','range','button','submit','file','hidden'].includes(el.type));
 };
 function update(){
  frame=0;if(viewport&&Math.abs(viewport.scale-1)>.02)return;
  const height=Math.round(viewport?.height||window.Telegram?.WebApp?.viewportHeight||innerHeight),top=Math.round(viewport?.offsetTop||0);
  if(innerWidth!==lastWidth){lastWidth=innerWidth;baseline=height}
  if(!editing())baseline=Math.max(baseline,height);
  const keyboard=!!editing()&&baseline-height>140;
  if(height!==lastHeight){root.style.setProperty('--tobi-viewport-height',height+'px');lastHeight=height}
  if(top!==lastTop){root.style.setProperty('--tobi-viewport-offset',top+'px');lastTop=top}
  document.body?.classList.toggle('keyboard-open',keyboard);
 }
 function queue(){if(!frame)frame=requestAnimationFrame(update)}
 function settle(){update();clearTimeout(settling);settling=setTimeout(update,160)}
 viewport?.addEventListener('resize',settle);viewport?.addEventListener('scroll',queue);
 addEventListener('resize',settle);addEventListener('orientationchange',()=>{baseline=innerHeight;settle()});
 document.addEventListener('focusin',settle);document.addEventListener('focusout',settle);
 update();
})();
