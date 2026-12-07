/* TOBI offline cache. Carry these routing rules into the cache generator. */
const PREFIX='tobi:'+self.registration.scope+':';
const VER=PREFIX+'core-b2aab25ff3',MEDIA=PREFIX+'media';
const CORE=["./", "index.html", "ui-icons.js", "app.js", "price-feed.js", "data.js", "config.js", "geo.js", "motion.js", "prices.json", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "brand/tobi-wordmark.svg", "brand/tobi-wordmark-white.svg", "brand/tobi-mascot.webp", "brand/tobi-logo-transparent.webp", "brand/tobi-intro-mascot.webp", "icons/tobi-192.png", "icons/tobi-512.png", "icons/tobi-maskable-512.png", "icons/tobi-apple-touch.png", "appearance.js", "personalization.js", "personalization.css", "glass-ui.css", "health.js", "health.css", "product-ui.css", "quick-actions.js", "quick-actions.css", "plans.json", "plans-config.js", "plans.js", "plans.css", "shopping-plus.js", "shopping-plus.css", "basket-updates.js", "basket-updates.css", "gel-ui.css", "liquid-ui.css", "motion-ui.css", "img2/ui/bags.webp", "img2/ui/calendar.webp", "img2/ui/cart.webp", "img2/ui/coin.webp", "img2/ui/family.webp", "img2/ui/gem.webp", "img2/ui/heart.webp", "img2/ui/house.webp", "img2/ui/middle.webp", "img2/ui/money.webp", "img2/ui/plate.webp", "img2/store/auchan.webp", "img2/store/azbuka.webp", "img2/store/chizhik.webp", "img2/store/dixy.webp", "img2/store/lavka.webp", "img2/store/lenta.webp", "img2/store/magnit.webp", "img2/store/metro.webp", "img2/store/ozon.webp", "img2/store/perek.webp", "img2/store/pyat.webp", "img2/store/samokat.webp", "img2/store/svetofor.webp", "img2/store/vkusvill.webp", "img2/prod/ananas.webp", "img2/prod/arahi_pasta.webp", "img2/prod/avokado.webp", "img2/prod/baklazhan.webp", "img2/prod/banany.webp", "img2/prod/bazilik.webp", "img2/prod/bekon.webp", "img2/prod/brokkoli.webp", "img2/prod/bulon.webp", "img2/prod/chechevitsa.webp", "img2/prod/chesnok.webp", "img2/prod/chesnok_suh.webp", "img2/prod/chia.webp", "img2/prod/chili.webp", "img2/prod/farsh.webp", "img2/prod/farsh_ind.webp", "img2/prod/farsh_kur.webp", "img2/prod/fasol.webp", "img2/prod/fasol_str.webp", "img2/prod/feta.webp", "img2/prod/funchoza.webp", "img2/prod/gorchitsa.webp", "img2/prod/goroh.webp", "img2/prod/goroshek.webp", "img2/prod/goroshek_zam.webp", "img2/prod/govyadina.webp", "img2/prod/granola.webp", "img2/prod/grechka.webp", "img2/prod/grusha.webp", "img2/prod/hek.webp", "img2/prod/hleb.webp", "img2/prod/hleb_r.webp", "img2/prod/humus.webp", "img2/prod/imbir.webp", "img2/prod/indeyka.webp", "img2/prod/izyum.webp", "img2/prod/kabachok.webp", "img2/prod/kakao.webp", "img2/prod/kapusta.webp", "img2/prod/kapusta_cv.webp", "img2/prod/kapusta_pekin.webp", "img2/prod/karri.webp", "img2/prod/kartofel.webp", "img2/prod/kefir.webp", "img2/prod/kokos_moloko.webp", "img2/prod/kokos_struzh.webp", "img2/prod/kolbaski.webp", "img2/prod/koritsa.webp", "img2/prod/krahmal.webp", "img2/prod/krevetki.webp", "img2/prod/kukuruza.webp", "img2/prod/kukuruza_hlop.webp", "img2/prod/kukuruza_krupa.webp", "img2/prod/kunzhut.webp", "img2/prod/kuraga.webp", "img2/prod/kurica_bedro.webp", "img2/prod/kurica_file.webp", "img2/prod/kurica_golen.webp", "img2/prod/kurkuma.webp", "img2/prod/kuskus.webp", "img2/prod/lavash.webp", "img2/prod/lavr.webp", "img2/prod/limon.webp", "img2/prod/limon_sok.webp", "img2/prod/luk.webp", "img2/prod/luk_kras.webp", "img2/prod/makarony.webp", "img2/prod/mango.webp", "img2/prod/manka.webp", "img2/prod/masliny.webp", "img2/prod/maslo_oliva.webp", "img2/prod/maslo_podsoln.webp", "img2/prod/maslo_sliv.webp", "img2/prod/med.webp", "img2/prod/mintay.webp", "img2/prod/mocarella.webp", "img2/prod/moloko.webp", "img2/prod/morkov.webp", "img2/prod/muka.webp", "img2/prod/muka_ovsyan.webp", "img2/prod/muka_ris.webp", "img2/prod/muskat.webp", "img2/prod/myata.webp", "img2/prod/nut.webp", "img2/prod/ogurcy.webp", "img2/prod/ogurcy_sol.webp", "img2/prod/orehi.webp", "img2/prod/ovoshi_smes.webp", "img2/prod/ovsyanka.webp", "img2/prod/paprika.webp", "img2/prod/pechen.webp", "img2/prod/pechen_treski.webp", "img2/prod/pechene.webp", "img2/prod/pelmeni.webp", "img2/prod/perec.webp", "img2/prod/perec_chern.webp", "img2/prod/perlovka.webp", "img2/prod/persik.webp", "img2/prod/pita.webp", "img2/prod/pomidory.webp", "img2/prod/psheno.webp", "img2/prod/quinoa.webp", "img2/prod/razryhlitel.webp", "img2/prod/rediska.webp", "img2/prod/ris.webp", "img2/prod/rozmarin.webp", "img2/prod/sahar.webp", "img2/prod/salat_list.webp", "img2/prod/selderey.webp", "img2/prod/semechki.webp", "img2/prod/shamp.webp", "img2/prod/shpinat.webp", "img2/prod/slivki.webp", "img2/prod/smetana.webp", "img2/prod/soba.webp", "img2/prod/sol.webp", "img2/prod/sosiski.webp", "img2/prod/soya_sous.webp", "img2/prod/suhari.webp", "img2/prod/suhariki.webp", "img2/prod/svekla.webp", "img2/prod/svin_rebro.webp", "img2/prod/svinina.webp", "img2/prod/syr.webp", "img2/prod/syr_plav.webp", "img2/prod/syr_tvor.webp", "img2/prod/tomat_sous.webp", "img2/prod/tomatnaya_pasta.webp", "img2/prod/tomaty_banka.webp", "img2/prod/tortilya.webp", "img2/prod/trav.webp", "img2/prod/treska.webp", "img2/prod/tunets.webp", "img2/prod/tvorog.webp", "img2/prod/tykva.webp", "img2/prod/udon.webp", "img2/prod/ukrop.webp", "img2/prod/vanil.webp", "img2/prod/vetchina.webp", "img2/prod/voda.webp", "img2/prod/yabloki.webp", "img2/prod/yagody.webp", "img2/prod/yaytsa.webp", "img2/prod/yogurt.webp", "img2/prod/yogurt_greek.webp", "img2/prod/zelen.webp", "img2/prod/zelen_luk.webp", "img2/prod/zira.webp", "avatars/blue.webp", "avatars/lime.webp", "avatars/mint.webp", "avatars/peach.webp", "avatars/pink.webp", "avatars/tobi.webp", "avatars/violet.webp"];
const scope=new URL(self.registration.scope);
const entry=new URL('index.html',scope).href;
self.addEventListener('install',e=>e.waitUntil(
  caches.open(VER).then(c=>c.addAll(CORE.map(path=>new Request(new URL(path,scope),{cache:'reload'})))).then(()=>self.skipWaiting())
));
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==VER&&k!==MEDIA).map(k=>caches.delete(k)))).then(()=>self.clients.claim())
));
async function cached(name,req,options){
  return (await caches.open(name)).match(req,options);
}
async function remember(name,req,res){
  if(res.ok||res.type==='opaque'){
    try{const copy=res.clone();await (await caches.open(name)).put(req,copy)}catch{}
  }
  return res;
}
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET')return;
  if(u.origin===scope.origin&&u.pathname.startsWith(scope.pathname)){
    const rel=u.pathname.slice(scope.pathname.length);
    // Keep requests for changing data and user sessions out of the service worker cache.
    if(rel.startsWith('api/'))return;
    if(/\.(?:jpeg|jpg|png|webp|svg)$/i.test(rel)){
      const name=/^(?:img2\/dish|img)\//.test(rel)?MEDIA:VER;
      e.respondWith((async()=>await cached(name,r)||await cached(VER,r)||remember(name,r,await fetch(r)))());
      return;
    }
    const nav=r.mode==='navigate';
    e.respondWith((async()=>{
      try{
        const res=await fetch(r,{cache:'no-cache'});
        if(res.status<500)return remember(VER,r,res);
      }catch{}
      const allowVersionFallback=!u.search||u.searchParams.size===1&&u.searchParams.has('v');
      const hit=await cached(VER,r)||(!nav&&allowVersionFallback&&await cached(VER,r,{ignoreSearch:true}));
      if(hit)return hit;
      if(nav&&(rel===''||rel==='index.html')){
        const fallback=await cached(VER,entry);
        if(fallback)return fallback;
      }
      return new Response('TOBI: ресурс недоступен без интернета.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    })());
    return;
  }
  if(/^(fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname))
    e.respondWith((async()=>await cached(MEDIA,r)||remember(MEDIA,r,await fetch(r)))());
});
