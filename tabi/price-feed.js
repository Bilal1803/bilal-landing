/* Fresh public catalogue observations are estimates until a local store is verified. */
(function(root){
  function merge(base,reference,products,stores,now){
    var out=JSON.parse(JSON.stringify(base||{prices:{}}));
    out.prices=out.prices||{};out.sources=out.sources||{};
    now=now==null?Date.now():now;
    for(var store of stores){
      var changed=0,latest='';
      for(var pid of products){
        var item=reference?.observations?.[pid]?.[store];
        if(!item||item.scope!=='catalog'||item.regionalVerified!==false)continue;
        var at=Date.parse(item.observedAt),price=item.per;
        if(!Number.isFinite(at)||at>now||now-at>72*3600000||!Number.isFinite(price)||price<=0||price>=50000)continue;
        var previous=Date.parse(out.observations?.[pid]?.[store]?.observedAt||out.sources[store]?.date||'');
        if(Number.isFinite(previous)&&previous>at)continue;
        (out.prices[pid]||={})[store]=price;
        ((out.names||={})[pid]||={})[store]=String(item.n||'').slice(0,500);
        ((out.observations||={})[pid]||={})[store]=item;
        if(typeof item.img==='string'&&item.img.startsWith('https://'))((out.images||={})[pid]||={})[store]=item.img;
        else if(out.images?.[pid])delete out.images[pid][store];
        latest=latest>item.observedAt?latest:item.observedAt;changed++;
      }
      if(changed)out.sources[store]={date:latest.slice(0,10),items:changed,scope:'catalog',regionalVerified:false,how:'автосбор витрины'};
    }
    return out;
  }
  const normalCity=v=>String(v||'').trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
  function sameContext(a,b){return !!a&&!!b&&normalCity(a.city)===normalCity(b.city)&&(a.lat??null)===(b.lat??null)&&(a.lon??null)===(b.lon??null)}
  function mergeRegional(base,regional,products,context,now){
    const out=JSON.parse(JSON.stringify(base));now=now??Date.now();
    const key=regional?.storeKey||'lenta',channels={pyat:'online',lenta:'locc',auchan:'online',perek:'online',svetofor:'online',lavka:'delivery'};
    if(!channels[key]||!sameContext(regional?.context,context)||regional.scope!=='regional'||regional.regionalVerified!==true||regional.channel!==channels[key]||normalCity(regional.store?.cityName)!==normalCity(context.city))return out;
    let count=0,latest='';
    for(const pid of products){
      const item=regional.observations?.[pid]?.[key],at=Date.parse(item?.observedAt);
      if(!item||item.scope!=='regional'||item.regionalVerified!==true||item.channel!==channels[key]||item.priceType!=='regular'||normalCity(item.city)!==normalCity(context.city)||String(item.storeId)!==String(regional.store.id)||!Number.isFinite(at)||at>now||now-at>72*3600000||!Number.isFinite(item.per)||item.per<=0||item.per>=50000)continue;
      (out.prices[pid]||={})[key]=item.per;
      ((out.names||={})[pid]||={})[key]=item.n;
      ((out.observations||={})[pid]||={})[key]=item;
      if(typeof item.img==='string'&&item.img.startsWith('https://'))((out.images||={})[pid]||={})[key]=item.img;
      latest=latest>item.observedAt?latest:item.observedAt;count++;
    }
    if(count){out.regionalContext=context;out.sources[key]={scope:'regional',regionalVerified:true,city:context.city,storeId:regional.store.id,address:regional.store.address,distance:regional.store.distance,channel:channels[key],priceType:'regular',date:latest.slice(0,10),items:count,how:({pyat:'Онлайн-каталог Пятёрочки',lenta:'Самовывоз Лента Онлайн',auchan:'Онлайн-каталог Ашана',perek:'Онлайн-каталог Перекрёстка',svetofor:'Каталог Светофор Онлайн',lavka:'Доставка Яндекс Лавки'})[key]};}
    return out;
  }
  function mergeFallback(base,data,products,context,now){
    const out=JSON.parse(JSON.stringify(base));now=now??Date.now();const key=data?.storeKey;
    if(!['pyat','azbuka','perek','magnit'].includes(key)||!data?.fallback||data.scope!=='delivery_catalog'||data.regionalVerified!==false||data.channel!=='delivery'||!sameContext(data.context,context)||normalCity(data.store?.cityName)!==normalCity(context.city))return out;
    let count=0,latest='';
    for(const pid of products){
      const item=data.observations?.[pid]?.[key],at=Date.parse(item?.observedAt),direct=out.observations?.[pid]?.[key];
      if(direct&&['catalog','regional'].includes(direct.scope)&&now-Date.parse(direct.observedAt)<72*3600000)continue;
      if(!item||item.scope!=='delivery_catalog'||item.regionalVerified!==false||item.channel!=='delivery'||item.priceType!=='regular'||item.locationBinding!=='requested_coordinates'||String(item.storeId)!==String(data.store.id)||normalCity(item.city)!==normalCity(context.city)||item.latitude!==data.store.lat||item.longitude!==data.store.long||!Number.isFinite(at)||at>now||now-at>72*3600000||!Number.isFinite(item.per)||item.per<=0||item.per>=50000||!Number.isFinite(item.g)||item.g<=0)continue;
      (out.prices[pid]||={})[key]=item.per;((out.names||={})[pid]||={})[key]=item.n;((out.observations||={})[pid]||={})[key]=item;
      if(typeof item.img==='string'&&item.img.startsWith('https://avatars.mds.yandex.net/'))((out.images||={})[pid]||={})[key]=item.img;
      latest=latest>item.observedAt?latest:item.observedAt;count++;
    }
    if(count){out.regionalContext=context;out.sources[key]={scope:'delivery_catalog',regionalVerified:false,city:context.city,storeId:data.store.id,channel:'delivery',date:latest.slice(0,10),items:count,how:'Онлайн-каталог магазина',locationMode:data.locationMode};}
    return out;
  }
  root.TabiPriceFeed={merge:merge,mergeRegional:mergeRegional,mergeFallback:mergeFallback,sameContext:sameContext};
  if(typeof module!=='undefined')module.exports=root.TabiPriceFeed;
})(globalThis);
