/* Live catalogue preview; delivery prices never overwrite offline estimates. */
globalThis.TabiEda=(()=>{
  let generation=0,timer=null,controller=null;
  function stop(){generation++;clearTimeout(timer);controller?.abort()}
  function open(){
    stop();const context=priceContext();
    openSheet(`<section id="edaPreview"><div class="shead"><h2 class="lt" style="font-size:27px">Яндекс Еда</h2><button class="rb" data-act="closeSheet" aria-label="Закрыть">${I.x}</button></div>
      <p class="cap">Предложения доставки · ${esc(context.city)}</p>
      <form id="edaSearch" style="display:flex;gap:8px;margin:18px 0"><input id="edaQuery" class="field" type="search" value="гречка" maxlength="80" minlength="2" aria-label="Товар" placeholder="Название продукта" style="min-width:0;flex:1"><button class="btn lime" style="width:auto;padding:0 18px;height:52px">Найти</button></form>
      <p class="cap" style="margin-bottom:18px">${context.lat==null?'Показаны предложения для центра города. Для поиска рядом укажите адрес в профиле.':'Каталог выбран по местоположению из профиля.'} Доставка и сборы оплачиваются отдельно.</p>
      <div id="edaResults" aria-live="polite"></div></section>`);
    $('#edaSearch').addEventListener('submit',e=>{e.preventDefault();search(context)});search(context);
  }
  function render(data){
    const labels={error:'Не удалось получить каталог',unavailable:'Нет доступного каталога для этой точки',ready:'',running:'Получаем предложения…',busy:'Каталог занят. Попробуйте чуть позже.'};
    const rows=(data.stores||[]).map(s=>`<section class="card eda-store" style="margin-bottom:14px"><h3 style="display:flex;align-items:center;gap:10px;margin:0 0 12px">${smark(s.id)} ${esc(s.name)}</h3>${s.status==='ready'?(s.products.length?s.products.map(p=>`<div class="eda-product"><div><b>${esc(p.name)}</b><span class="cap">${esc(p.weight)}</span></div><strong>${rub(p.price)}</strong></div>`).join(''):'<p class="cap">По этому запросу ничего не найдено</p>'):`<p class="cap">${s.status==='error'?'Каталог временно недоступен':'Не доставляет в выбранную точку или каталог недоступен'}</p>`}</section>`).join('');
    return `${data.status==='running'?'<p class="cap" role="status">Получаем предложения…</p>':''}${rows}${!rows&&data.status!=='running'?`<p class="note">${esc(data.reason==='address_required'?'Укажите улицу и дом в профиле, чтобы найти предложения в вашем городе.':labels[data.status]||'Попробуйте ещё раз.')}</p>`:''}${data.updatedAt?`<p class="cap">Обновлено ${esc(new Date(data.updatedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}))} · цены Яндекс Еды</p>`:''}`;
  }
  async function search(context){
    stop();const token=generation,query=$('#edaQuery')?.value.trim();if(!query||query.length<2)return;
    const host=typeof PRICE_API_BASE==='string'&&/^https:\/\//.test(PRICE_API_BASE)?PRICE_API_BASE.replace(/\/$/,''):['localhost','127.0.0.1'].includes(location.hostname)?'':null;
    const target=$('#edaResults');if(!target)return;
    target.innerHTML='<p class="cap" role="status">Получаем предложения…</p>';
    if(host===null){target.textContent='Сервис цен пока не подключён.';return}
    const params=new URLSearchParams({city:context.city,q:query});if(context.lat!=null&&context.lon!=null){params.set('lat',context.lat);params.set('lon',context.lon)}
    let attempts=0;
    async function poll(){
      if(token!==generation||!$('#edaPreview')||$('#edaPreview').closest('.out'))return;
      if(!TabiPriceFeed.sameContext(context,priceContext())){target.textContent='Местоположение изменилось. Откройте каталог заново.';return}
      controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),12000);
      try{
        const response=await fetch(host+'/api/eda-prices?'+params,{cache:'no-store',signal:controller.signal});if(!response.ok)throw Error();
        const data=await response.json();if(token!==generation||!target.isConnected)return;
        target.innerHTML=render(data);
        if(data.status==='running'&&++attempts<90)timer=setTimeout(poll,1500);
        else if(data.status==='running')target.insertAdjacentHTML('beforeend','<p class="cap">Каталог ещё загружается. Повторите поиск чуть позже.</p>');
      }catch(error){if(token===generation&&target.isConnected)target.innerHTML='<p class="note">Сервис обновляется или временно недоступен. Повторите поиск через минуту.</p>'}
      finally{clearTimeout(timeout)}
    }
    poll();
  }
  return {open,stop};
})();
