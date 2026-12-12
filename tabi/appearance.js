/* Apply the saved palette before first paint. Independent of menus and family data. */
(function(){
  'use strict';
  const KEY='tabi_appearance_v1';
  const THEMES=['system','light','dark'],ACCENTS=['green','blue','pink'];
  const BACKGROUNDS=Object.freeze([{"id":"clear","name":"Чистое стекло","image":null,"tone":null},{"id":"glass-garden","name":"Стеклянный сад","image":"img2/services/tobi-budget-background-v1.webp","tone":null},{"id":"carpet","name":"Ковёр","image":"img2/budget/carpet-v1.webp","tone":"dark"},{"id":"pink-fur","name":"Розовый мех","image":"img2/budget/pink-fur-v1.webp","tone":"light"},{"id":"rose-paper","name":"Розовые слои","image":"img2/budget/rose-paper-v1.webp","tone":"light"},{"id":"contours","name":"Контуры","image":"img2/budget/contours-v1.webp","tone":"light"},{"id":"blue-paper","name":"Голубые слои","image":"img2/budget/blue-paper-v1.webp","tone":"light"},{"id":"mist","name":"Туман","image":"img2/budget/mist-v1.webp","tone":"light"},{"id":"ribbon","name":"Лента","image":"img2/budget/ribbon-v1.webp","tone":"light"},{"id":"linen","name":"Лён","image":"img2/budget/linen-v1.svg","tone":"light"}].map(Object.freeze));
  const validBackground=id=>BACKGROUNDS.some(style=>style.id===id);
  let state={theme:'system',accent:'green',budgetBackground:'glass-garden'};
  try{const value=JSON.parse(localStorage.getItem(KEY)||'null');if(value&&typeof value==='object'){
    if(THEMES.includes(value.theme))state.theme=value.theme;
    if(ACCENTS.includes(value.accent))state.accent=value.accent;
    if(validBackground(value.budgetBackground))state.budgetBackground=value.budgetBackground;
  }}catch(e){}
  const media=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
  function apply(animate){
    const root=document.documentElement;
    if(animate)root.classList.add('theme-changing');
    const theme=state.theme==='system'?(media?.matches?'dark':'light'):state.theme;
    root.dataset.theme=theme;root.dataset.accent=state.accent;root.dataset.themePreference=state.theme;
    const background=BACKGROUNDS.find(style=>style.id===state.budgetBackground);
    root.dataset.budgetBackground=background.id;
    root.style.setProperty('--budget-background-image',background.image?`url("${background.image}")`:'none');
    const textured=!['clear','glass-garden'].includes(background.id),darkGlass=background.tone==='dark';
    const ink=textured?(darkGlass?'#ffffff':'#141b25'):'var(--ink)';
    root.style.setProperty('--budget-card-ink',ink);
    root.style.setProperty('--budget-card-label',ink);
    root.style.setProperty('--budget-card-text-shadow',textured?'0 1px 2px '+(darkGlass?'rgba(0,0,0,.24)':'rgba(255,255,255,.4)'):'none');
    root.style.setProperty('--budget-data-surface',textured?(darkGlass?'rgba(22,16,20,.18)':'rgba(255,255,255,.38)'):'transparent');
    root.style.setProperty('--budget-caption-surface',textured?(darkGlass?'rgba(22,16,20,.28)':'rgba(255,255,255,.48)'):'rgba(255,255,255,.05)');
    root.style.setProperty('--budget-data-blur',textured?'blur(16px)':'none');
    root.style.setProperty('--budget-data-edge',textured?'rgba(255,255,255,.32)':'transparent');
    root.style.setProperty('--budget-art-opacity',background.id==='glass-garden'?(theme==='dark'?'.22':'.52'):background.id==='clear'?'0':'1');
    root.style.colorScheme=theme;
    const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=theme==='dark'?'#101217':'#EEF0F3';
    if(animate){void root.offsetHeight;requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.remove('theme-changing')))}
    window.dispatchEvent(new CustomEvent('tabi:appearance',{detail:{...state,resolvedTheme:theme}}));
  }
  const systemChange=()=>{if(state.theme==='system')apply(true)};
  if(media?.addEventListener)media.addEventListener('change',systemChange);
  else if(media?.addListener)media.addListener(systemChange);
  window.addEventListener('storage',event=>{
    if(event.key!==KEY)return;
    try{const next=JSON.parse(event.newValue||'{}');state={theme:THEMES.includes(next.theme)?next.theme:'system',accent:ACCENTS.includes(next.accent)?next.accent:'green',budgetBackground:validBackground(next.budgetBackground)?next.budgetBackground:'glass-garden'};apply(true)}catch(e){}
  });
  window.TabiAppearance={
    get:()=>({...state}),
    budgetBackgrounds:BACKGROUNDS,
    set:(key,value)=>{
      if(!(key==='theme'?THEMES:key==='accent'?ACCENTS:key==='budgetBackground'?BACKGROUNDS.map(style=>style.id):[]).includes(value))return false;
      state={...state,[key]:value};let stored=true;
      try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){stored=false}
      apply(key!=='budgetBackground');return stored;
    }
  };
  apply(false);
})();
