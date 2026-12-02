(function(){

var P={"grechka":["Гречка",900,98],"ris":["Рис круглый",900,110],"ovsyanka":["Овсяные хлопья",400,68],"makarony":["Макароны",450,79],"psheno":["Пшено",800,78],"chechevitsa":["Чечевица красная",450,125],"muka":["Мука пшеничная",2000,104],"hleb":["Хлеб пшеничный",400,56],"hleb_r":["Хлеб ржаной",350,60],"moloko":["Молоко 2,5%",900,92],"kefir":["Кефир 1%",900,94],"tvorog":["Творог 5%",200,107],"smetana":["Сметана 15%",300,97],"syr":["Сыр Российский",200,224],"maslo_sliv":["Масло сливочное",180,212],"yaytsa":["Яйца С1",550,124],"kurica_file":["Куриное филе",1000,453],"kurica_bedro":["Куриное бедро",1000,296],"farsh":["Фарш свино-говяжий",400,256],"govyadina":["Говядина (гуляш)",1000,822],"svinina":["Свинина (лопатка)",1000,484],"pechen":["Печень куриная",500,156],"sosiski":["Сосиски",450,246],"mintay":["Минтай филе",500,284],"tunets":["Тунец консервированный",185,164],"kartofel":["Картофель",1000,49],"morkov":["Морковь",1000,54],"luk":["Лук репчатый",1000,48],"kapusta":["Капуста белокочанная",1000,40],"svekla":["Свёкла",1000,51],"pomidory":["Помидоры",1000,239],"ogurcy":["Огурцы",1000,194],"perec":["Перец болгарский",1000,344],"kabachok":["Кабачки",1000,134],"chesnok":["Чеснок",100,44],"ovoshi_smes":["Овощная смесь замороженная",400,128],"tomatnaya_pasta":["Томатная паста",270,100],"fasol":["Фасоль консервированная",400,104],"goroshek":["Горошек консервированный",400,93],"yabloki":["Яблоки",1000,144],"banany":["Бананы",1000,154],"maslo_podsoln":["Масло подсолнечное",900,153],"sahar":["Сахар",1000,94],"sol":["Соль",1000,28],"manka":["Манная крупа",700,64],"perlovka":["Перловка",800,64],"goroh":["Горох колотый",800,74],"pelmeni":["Пельмени",800,362],"hek":["Хек филе",500,296],"farsh_gov":["Фарш говяжий",400,316],"farsh_kur":["Фарш куриный",400,200],"sosiski_kur":["Сосиски куриные",450,230],"pelmeni_kur":["Пельмени куриные",800,349],"ogurcy_sol":["Огурцы солёные",680,153]}; 
var R={
grechka:[/греч/,/хлоп|лапш|каша с|хлебц/],ris:[/(^|[^а-я])рис([^а-я]|$)/,/лапш|хлоп|бумаг|хлебц|крекер|каша с/],ovsyanka:[/овсян|геркулес/,/печень|батонч|молоко|напит|каша с/],
makarony:[/макарон|спагетти|рожки|перья|спирал|ракушк|бантик|вермишел/,/лапша б\/п|быстр/],psheno:[/пшен/,/пшенич/],chechevitsa:[/чечевиц/,/суп|консерв/],muka:[/мука/,/блин|смесь/],
hleb:[/хлеб|батон/,/ржан|бородин|хлебц|крекер|сухар|мука|хлебопек/],hleb_r:[/ржан|бородин/,/хлебц|сухар|крекер/],
moloko:[/молоко/,/сгущ|кокос|овсян|миндал|шокол|детск|коктейл|сух|раст/],kefir:[/кефир/,/напит|бифи/],tvorog:[/творог/,/сыр[оки]|масс|запеканк|десерт|продукт/],
smetana:[/сметан/,/соус|продукт|напол/],syr:[/(^|[^а-я])сыр([^а-я]|$)|сыр российск/,/творож|плавл|сырок|сырник|колбас|соус|чипс|моцарел|фиор|рикот|маскарп|брынз|фет[аы]/],maslo_sliv:[/масло слив|сливочное масло|масло сладко-слив|масло трад/,/спред|раст|подсолн/],
yaytsa:[/яйц|яйко/,/перепел|шокол|киндер|лапш/],kurica_file:[/филе/,/бедр|индей|утк|рыб|минта|хек|в кляр|копч|гриль/],kurica_bedro:[/бедр/,/индей|филе бедр|копч|гриль/],
farsh:[/фарш/,/кур|индей|рыб|пельм|^(?!.*свин).*говяж/],govyadina:[/говяд/,/фарш|тушен|колбас|пельмен|паштет|консерв|бульон|холод/],svinina:[/свин/,/фарш|тушен|колбас|пельмен|сало|бекон|паштет|копч/],
pechen:[/печень/,/паштет|трески|говяж|печенье/],sosiski:[/сосиск/,/тесте|кур|цыпл/],mintay:[/минтай/,/палоч|кляр|котлет|жарен|на пару|копч/],tunets:[/тунец|тунца|тунц/,/салат с|корм/],
kartofel:[/картоф/,/чипс|пюре|фри|драник|дольк|запеч/],morkov:[/морков/,/корей|сок|отвар/],luk:[/лук/,/зелен|порей|жарен|сушен|чесн/],kapusta:[/капуст/,/квашен|морск|пекин|салат|цветн|брокк|брюссел/],
svekla:[/свекл|свёкл/,/варен|отвар|салат|сок/],pomidory:[/томат|помидор/,/паст|соус|сок|кетчуп|вялен|консерв|собств|\d\s*мл|по-итал/],ogurcy:[/огур/,/марин|солен|солён|консерв/],
perec:[/перец|перцы/,/молот|соус|чили|черн|горош|фарш/],kabachok:[/кабач|цукин/,/икра/],chesnok:[/чеснок/,/сушен|молот|гранул|соус|копч/],ovoshi_smes:[/смесь|рагу/,/сухая|приправ/],
tomatnaya_pasta:[/томатн[а-я]* паст|паста томат/,/x/],fasol:[/фасол/,/стручк|суп/],goroshek:[/горош/,/чипс|суп|перец/],yabloki:[/яблок/,/сок|пюре|чипс|пирог|уксус|сушен|напит|джем/],
banany:[/банан/,/чипс|йогурт|творож|сок|напит|сушен|коктейл/],maslo_podsoln:[/подсолн/,/семеч|халв/],sahar:[/сахар/,/замени|ванил|пудр|тростн|без сахар|кусков/],sol:[/(^|[^а-я])соль/,/ванн|морская для/],
manka:[/манн|манка/,/каша с/],perlovka:[/перлов/,/каша с|консерв/],goroh:[/горох/,/зелен|суп|чипс/],pelmeni:[/пельмен/,/кур|цыпл|индей/],pelmeni_kur:[/пельмен/,/индей/],farsh_gov:[/фарш/,/свин|домашн|кур|индей|рыб/],farsh_kur:[/фарш/,/индей|рыб/],sosiski_kur:[/сосиск/,/тесте|индей/],hek:[/хек/,/кляр|палоч/],ogurcy_sol:[/огур/,/свеж|гладк|теплич|короткопл|длинноп/]
};
var NEED={farsh_gov:/говяж/,farsh_kur:/кур|цыпл/,sosiski_kur:/кур|цыпл/,pelmeni_kur:/кур|цыпл/,ogurcy_sol:/марин|солен|солён|консерв/,kurica_file:/кур|цыпл|бройл/,kurica_bedro:/кур|цыпл|бройл/,pechen:/кур|цыпл|бройл/,luk:/репч/,kapusta:/белокоч/,perec:/болгар|сладк|красн|желт/,ovoshi_smes:/овощ/,goroshek:/зелен|зелён|молод|консерв/};
var h=location.hostname,store=window.__kzStore||(/magnit/.test(h)?'magnit':/5ka|pyaterochka/.test(h)?'pyat':/perekrestok/.test(h)?'perek':/dixy/.test(h)?'dixy':/vkusvill/.test(h)?'vkusvill':/(^|\.)av\.ru$|azbukavkusa/.test(h)?'azbuka':/samokat/.test(h)?'samokat':/lavka\.yandex/.test(h)?'lavka':/(^|\.)ozon\.ru$/.test(h)?'ozon':/chizhik\.club/.test(h)?'chizhik':/(^|\.)lenta\.com$/.test(h)?'lenta':/(^|\.)auchan\.ru$/.test(h)?'auchan':/(^|\.)metro-cc\.ru$/.test(h)?'metro':null);
var SN={magnit:'Магнит',pyat:'Пятёрочка',perek:'Перекрёсток',dixy:'Дикси',vkusvill:'ВкусВилл',azbuka:'Азбука вкуса',samokat:'Самокат',lavka:'Яндекс Лавка',ozon:'Ozon fresh',chizhik:'Чижик',lenta:'Лента',auchan:'Ашан',metro:'METRO'};
var PR=/(\d[\d   ]*(?:[.,]\d{1,2})?)\s*(?:₽|руб)/g;
function prices(t){var a=[],m;PR.lastIndex=0;while((m=PR.exec(t)))a.push(parseFloat(m[1].replace(/[\s  ]/g,'').replace(',','.')));return a.filter(function(x){return x>0&&x<50000})}
function nameOf(t){var best='';t.split(/\n/).forEach(function(l){l=l.trim();if(l.length>best.length&&l.length>=3&&/[а-яё]{3}/i.test(l)&&!/₽|руб|корзин|отзыв|скидк|финальн|премиум|магнит пэй|только у нас|цена|за\s*\d|^-?\d+%/i.test(l))best=l});return best}
function grams(n,id){var s=n.toLowerCase().replace(/,/g,'.'),m;
  if(/за\s*1?\s*кг|\/\s*кг|цена за кг/.test(s))return 1000;
  if((m=s.match(/(\d+)\s*(?:шт\.?\s*)?[xх×*]\s*(\d+(?:\.\d+)?)\s*(кг|мл|гр|г|л)(?![а-я])/)))return Math.round(+m[1]*+m[2]*(['кг','л'].includes(m[3])?1000:1));
  if(id==='yaytsa'&&(m=s.match(/(\d+)\s*шт/)))return +m[1]*55;
  if((m=s.match(/(\d+(?:\.\d+)?)\s*(кг|л)(?![а-я])/)))return Math.round(+m[1]*1000);
  if((m=s.match(/(\d+(?:\.\d+)?)\s*(г|гр|мл)(?![а-я])/)))return Math.round(+m[1]);
  return null}
function match(n){var s=n.toLowerCase().replace(/ё/g,'е'),hit=null;
  if(/греч|(^|[^а-я])рис([^а-я]|$)|овсян|перлов|пшен|горох/.test(s)&&/отварн|варен[а-я]|гарнир|заморож|(^|\W)готов(ая|ый|ые|ое)(?![а-я])/.test(s))return null;
  if(/ассорти\s+каш|готовое\s+(?:второе\s+|первое\s+)?блюдо|корм\s+(?:сух|влаж|для)|фрикадел|тефтел|детское\s+пюре|чипс|начос|со вкусом|сухарик/.test(s))return null;
  if(/греч/.test(s)&&/с куриц|с гриб|с говяд|пюре|смесь сухая|кр[еи]сп|гарнец/.test(s))return null;
  if(/с гречк|с рисом/.test(s))return null;
  for(var id in R){var r=R[id];if(r[0].test(s)&&!r[1].test(s)&&(!NEED[id]||NEED[id].test(s))&&ingredientKind(id,s)){hit=id;if(id==='hleb_r'||id==='ogurcy_sol'||id==='kurica_bedro')break}}
  if(hit==='hleb'&&R.hleb_r[0].test(s))hit='hleb_r';if(hit==='ogurcy'&&NEED.ogurcy_sol.test(s))hit='ogurcy_sol';return hit}

function ingredientKind(id,s){
  if(id==='grechka'&&/гречес|йогурт/.test(s))return false;
  if(id==='makarony'&&/с говядин|с куриц|с мясом|готов|фаршир|чечевиц|горох|нутов/.test(s))return false;
  if(/^(chechevitsa|goroh)$/.test(id)&&/макарон|спагетти|лапш|мука|хлебц/.test(s))return false;
  if(id==='yaytsa'&&/отвар|варен|марин|готов/.test(s))return false;
  if(id==='pechen'&&/строганов|с греч|с рис|жарен|тушен|готов/.test(s))return false;
  if(id==='farsh'&&!/свин|домашн/.test(s))return false;
  if(/^(kurica_file|kurica_bedro|pechen|farsh_kur|sosiski_kur|pelmeni_kur)$/.test(id)&&!/(^|[^а-я])(курин|куриц|цыпл|бройл)/.test(s))return false;
  if(id==='pelmeni_kur'&&/бульон/.test(s))return false;
  if(/^(farsh|farsh_gov|farsh_kur)$/.test(id)&&!/фарш(?!ир)/.test(s))return false;
  if(/^(govyadina|svinina)$/.test(id)&&/лапш|макарон|спирал|калтык|субпродукт|печень|сердц|почки|легкое|рубец|шкур|голов|кости|кость|рублен|формов|котлет/.test(s.replace(/без кост(?:и|ей)|бескостн[а-я]*/g,'')))return false;
  if(id==='mintay'&&!/филе/.test(s))return false;
  if(/^(mintay|hek)$/.test(id)&&/паниров|жарен|кляр|котлет/.test(s))return false;
  if(id==='morkov'&&/капуст|квашен|салат|маринад/.test(s))return false;
  if(/^(pomidory|yabloki|banany)$/.test(id)&&/нектар|вялен|сироп|варенье|повидл|пастил|питьев/.test(s))return false;
  if(/^(ogurcy|ogurcy_sol)$/.test(id)&&!/огур(ец|цы|чик|ч)/.test(s))return false;
  if(/^(pomidory|ogurcy|kabachok|perec|chesnok)$/.test(id)&&/марин|ассорти|консерв|солен|квашен/.test(s))return false;
  if(id==='moloko'&&/йогурт|содержащ|напит/.test(s))return false;
  if(id==='sahar'&&(!/(^|[^а-я])сахар(?![а-я])/.test(s)||/сгущ|молоч|десерт|печенье|конфет/.test(s)))return false;
  if(id==='manka'&&!/(^|[^а-я])манн|(^|[^а-я])манка/.test(s))return false;
  if(id==='hleb'&&/изделие хлебобулоч|булоч|сдоб|кекс|круассан|хлебн[а-я]* палоч/.test(s))return false;
  return true;
}


function photo(e){for(var i=0,x=e;i<4&&x&&x!==document.body;i++,x=x.parentElement){if(i&&(x.innerText||'').length>700)break;
  var im=[].slice.call(x.querySelectorAll('img')).filter(function(m){var w=+m.getAttribute('width')||m.naturalWidth||m.width||0;return !w||w>=60}).map(function(m){var s=m.getAttribute('data-src')||m.getAttribute('data-lazy-src')||m.getAttribute('data-original')||'';if(!s&&m.srcset)s=m.srcset.split(' ')[0];if(!s)s=m.currentSrc||m.src||'';return s}).filter(function(s){return /^https?:/.test(s)&&!/\.svg(\?|$)|logo|icon|sprite|badge|rating/i.test(s)});
  if(im.length)return im[0]}return ''}
var scanStats={};
function cardPrices(card){
  var rubles=Array.from(card.querySelectorAll('[data-qa="price-tag-rubles"]'));
  if(rubles.length)return rubles.filter(function(el){
    return !/старая цена/i.test(el.parentElement.textContent)&&!el.closest('del,s');
  }).map(function(el){
    var pennies=el.parentElement.querySelector('[data-qa="price-tag-pennies"]');
    return Number(el.textContent.replace(/\s/g,''))+Number((pennies&&pennies.textContent||'0').trim())/100;
  }).filter(function(p){return Number.isFinite(p)&&p>0});
  var copy=card.cloneNode(true);
  copy.querySelectorAll('del,s,[data-qa*="old-price"],[class*="old-price"],[class*="oldPrice"]').forEach(function(el){el.remove()});
  return prices(copy.textContent);
}
function scan(){
  var found=[],seen=new Set(),cards=new Set();
  scanStats={cards:0,matched:0,missingWeight:0,rejectedPrice:0};
  document.querySelectorAll('[data-qa="product-card-link"],article,[itemtype$="/Product"],.ProductCard').forEach(function(e){cards.add(e)});
  // Start at price nodes and walk up to the product title, instead of discarding
  // a whole product whenever a smaller price element also looks like a card.
  document.querySelectorAll('a,li,div').forEach(function(e){
    var t=e.innerText||'';
    if(t.length>=8&&t.length<=900&&/₽|руб/.test(t)&&match(nameOf(t)))cards.add(e);
  });
  cards.forEach(function(e){
    if(e.closest('#kz-badge,#korzinka-panel')||e.querySelectorAll('[data-qa="product-card-link"]').length>1)return;
    var title=e.querySelector('[data-qa="product-card-title"],[itemprop="name"],[class*="ProductCard__link"]');
    var t=e.innerText||'',n=title?title.textContent.trim():nameOf(t);
    var id=match(n);if(!id||!P[id]||/семена|рассада|корм для|игрушк|шампунь/i.test(n))return;
    scanStats.cards++;scanStats.matched++;
    var ps=cardPrices(e);if(!ps.length)return;
    var g=grams(n+' '+t,id);
    if(!g||g<=0){scanStats.missingWeight++;return}
    var price=Math.min.apply(null,ps),per=Math.round(price/g*P[id][1]*100)/100;
    var exp=P[id][2],k=store==='azbuka'?1.5:['vkusvill','lavka','samokat','ozon'].includes(store)?1.15:1;
    if(!Number.isFinite(per)||per<=0||exp&&(per<exp*k/3||per>exp*k*3)){scanStats.rejectedPrice++;return}
    var key=id+'|'+n+'|'+price+'|'+g;if(seen.has(key))return;seen.add(key);
    var link=e.matches('a[href]')?e:e.querySelector('a[href]');
    var url=link?new URL(link.getAttribute('href'),location.href).href:location.href;
    found.push({id:id,n:n,price:price,g:g,per:per,img:photo(e),url:url});
  });
  // Public structured data is more stable than visual card class names.
  // Accept an exact offer and explicit pack size, never an AggregateOffer's
  // "from" price or an out-of-stock item.
  function structured(item){
    if(Array.isArray(item)){item.forEach(structured);return}
    if(!item||typeof item!=='object')return;
    if(item['@type']==='Product'){
      var n=item.name,id=typeof n==='string'&&match(n),offer=Array.isArray(item.offers)?item.offers[0]:item.offers;
      if(id&&P[id]&&offer&&!/OutOfStock|SoldOut|Discontinued|PreOrder/.test(offer.availability||'')&&(!offer.priceCurrency||/^(RUB|RUR)$/.test(offer.priceCurrency))){
        var g=grams(n,id),price=Number(offer.price),per=g?Math.round(price/g*P[id][1]*100)/100:0;
        var expected=P[id][2],url=location.href,img=Array.isArray(item.image)?item.image[0]:item.image||'';
        try{if(offer.url){var target=new URL(offer.url,location.href);if(target.hostname===location.hostname)url=target.href}}catch(e){}
        if(g&&Number.isFinite(per)&&per>0&&per<50000&&(!expected||(per>=expected/3&&per<=expected*3))){
          var key=id+'|'+n+'|'+price+'|'+g;if(!seen.has(key)){seen.add(key);found.push({id:id,n:n,price:price,g:g,per:per,url:url,img:typeof img==='string'&&/^https:\/\//.test(img)?img:''})}
        }
      }
    }
    ['@graph','itemListElement','item'].forEach(function(k){structured(item[k])});
  }
  document.querySelectorAll('script[type="application/ld+json"]').forEach(function(el){try{structured(JSON.parse(el.textContent))}catch(e){}});
  return found;
}

if(!store){alert('tabi: откройте сайт Магнита, Пятёрочки, Перекрёстка, Дикси, ВкусВилла или Азбуки вкуса — страницу поиска или каталога с товарами.');return}
var found=scan();
var KEY='korzinka_collect_'+store,acc={};try{acc=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
found.forEach(function(f){if(!acc[f.id]||f.per<acc[f.id].per)acc[f.id]={per:f.per,n:f.n,img:f.img}});
localStorage.setItem(KEY,JSON.stringify(acc));
var old=document.getElementById('korzinka-panel');if(old)old.remove();
var d=document.createElement('div');d.id='korzinka-panel';
d.style.cssText='position:fixed;z-index:2147483647;top:16px;right:16px;width:340px;max-height:80vh;overflow:auto;background:rgba(255,255,255,.96);backdrop-filter:blur(20px);border-radius:22px;box-shadow:0 20px 50px rgba(0,0,0,.25);font:14px/1.35 -apple-system,Segoe UI,Roboto,sans-serif;color:#0c100d;padding:16px';
var cnt=Object.keys(acc).length,rows=found.map(function(f){return '<div style="display:flex;gap:8px;padding:6px 0;border-top:1px solid #eee"><div style="flex:1"><b>'+P[f.id][0]+'</b><div style="color:#777;font-size:12px">'+f.n.replace(/</g,'&lt;').slice(0,70)+'</div></div><div style="white-space:nowrap;font-weight:600">'+f.per+' ₽</div></div>'}).join('');
d.innerHTML='<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><b style="font-size:17px;flex:1"><svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" style="vertical-align:middle;flex:none" viewBox="0 0 256 256" role="img" aria-label="Знак tabi"><title>Знак tabi</title><rect width="256" height="256" rx="62" fill="#14161B"/><path d="M89 51H125V89H177V124H125V164C125 180 134 184 146 178L163 168L183 194L165 206C130 229 89 207 89 168V124H61V89H89Z" fill="#D6FF42"/><path d="M163 70C159 46 182 40 202 45C206 67 184 79 163 70Z" fill="#D6FF42"/></svg> tabi · '+SN[store]+'</b><button id="kz-x" style="border:0;background:#eee;border-radius:50%;width:28px;height:28px;cursor:pointer">✕</button></div>'+
 '<div style="color:#555;margin-bottom:8px">На этой странице: <b>'+found.length+'</b> подходящих товаров. Всего собрано по '+SN[store]+': <b>'+cnt+'</b> из '+Object.keys(P).length+'.</div>'+
 (rows||'<div style="color:#999;padding:8px 0">Подходящих товаров не нашлось. Откройте поиск, например «гречка», и нажмите закладку ещё раз.</div>')+
 '<div style="font-size:12px;color:#888;margin:8px 0">Цены пересчитаны на упаковку приложения. Пройдитесь по нужным товарам и нажимайте закладку на каждой странице — цены копятся.</div>'+
 '<button id="kz-copy" style="width:100%;height:44px;border:0;border-radius:14px;background:#111512;color:#fff;font-weight:600;cursor:pointer">Скопировать для tabi ('+cnt+')</button>'+
 '<button id="kz-clear" style="width:100%;height:36px;margin-top:6px;border:0;border-radius:12px;background:#f1f1f1;cursor:pointer">Очистить собранное</button>';
document.body.appendChild(d);
document.getElementById('kz-x').onclick=function(){d.remove()};
document.getElementById('kz-clear').onclick=function(){localStorage.removeItem(KEY);d.remove()};
document.getElementById('kz-copy').onclick=function(){var out={source:'korzinka-collector',store:store,date:new Date().toISOString().slice(0,10),prices:{},images:{},names:{}};
  for(var id in acc){out.prices[id]={};out.prices[id][store]=acc[id].per;if(acc[id].img){out.images[id]={};out.images[id][store]=acc[id].img}if(acc[id].n){out.names[id]={};out.names[id][store]=acc[id].n}}
  var txt=JSON.stringify(out);var b=this;
  (navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(function(){b.textContent='Скопировано ✓ Вставьте в «Профиль → Цены»'},function(){prompt('Скопируйте текст вручную:',txt)})};
})();