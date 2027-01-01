/* Hasta bazlı tedavi planı. İşlem fiyatları yöneticiye özel dosyada
   hesaplanır; plan oluşturmak yapılan tedavi veya tahsilat iddiası değildir. */
const TP_DISLER = [18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28,48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38];
let _tpHasta='', _tpId='', _tpRev=0, _tpDuzenle=false, _tpIslem='', _tpKalemler=[], _tpIndirimTip='yuzde', _tpIndirimMetin='0', _tpTarih='', _tpDisKaydir=null, _tpIslemKaydir=0, _tpPlanKaydir=0, _tpHedef=null, _tpAnimDisler=new Set(), _tpOncekiDisler=new Map(), _tpAnimNesil=0;
let _tpEksik=new Set(), _tpEksikMod=false; // v140: eksik dişler ve işaretleme modu
function tpBugun(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function tpKapsamDisleri(k) {
  if (k.kapsam==='tum') return TP_DISLER;
  if (k.kapsam==='ust') return TP_DISLER.filter(n=>n>=11 && n<=28);
  if (k.kapsam==='alt') return TP_DISLER.filter(n=>n>=31 && n<=48);
  if (k.kapsam==='dis' && TP_DISLER.includes(Number(k.dis))) return [Number(k.dis)];
  throw Error('Geçersiz diş veya çene seçimi.');
}
function tpKalemEkle(liste, islem, kapsam, dis, kurus) {
  const ad=String(islem||'').trim();
  if (!ad) throw Error('Önce sağdaki listeden bir işlem seçin.');
  if (!Number.isSafeInteger(kurus) || kurus<0) throw Error('İşlemin fiyatı geçersiz.');
  if (!Array.isArray(liste) || liste.length>=100) throw Error('Bir plana en fazla 100 satır eklenebilir.');
  const k={islem:ad,kapsam,dis:kapsam==='dis'?Number(dis):null,birimKurus:kurus};
  const alan=tpKapsamDisleri(k);
  if (liste.some(x=>x.islem===ad && tpKapsamDisleri(x).some(n=>alan.includes(n))))
    throw Error('Bu işlem seçilen diş veya çene için zaten planda. Önce mevcut satırı silin.');
  return [...liste,k];
}
function tpBrut(liste) {
  if (!Array.isArray(liste)) throw Error('Plan satırları geçersiz.');
  let brut=0;
  for (const k of liste) {
    tpKapsamDisleri(k);
    if (!k.islem || !Number.isSafeInteger(k.birimKurus) || k.birimKurus<0) throw Error('Geçersiz plan satırı.');
    brut+=k.birimKurus;
    if (!Number.isSafeInteger(brut) || brut>Math.floor(Number.MAX_SAFE_INTEGER/10000)) throw Error('Plan toplamı çok büyük.');
  }
  return brut;
}
function tpHesapla(liste,tip,metin) {
  const brut=tpBrut(liste);
  if (tip!=='yuzde' && tip!=='tutar') throw Error('İndirim türü geçersiz.');
  const deger=hdKurus(String(metin||'0').trim() || '0');
  if (tip==='yuzde' && deger>10000) throw Error('İndirim yüzdesi 100’ü aşamaz.');
  const indirim=tip==='yuzde'?Math.round(brut*deger/10000):deger;
  if (indirim>brut) throw Error('İndirim toplam tutarı aşamaz.');
  return {brut,indirim,net:brut-indirim,deger};
}
function tpDogrula(plan) {
  if (!Array.isArray(plan.kalemler) || !plan.kalemler.length || plan.kalemler.length>100) throw Error('Plan satırları geçersiz.');
  const tip=plan.indirimTip, val=plan.indirimDeger;
  if (!Number.isSafeInteger(val) || val<0) throw Error('Plan indirimi geçersiz.');
  const hesap=tpHesapla(plan.kalemler,tip,(val/100).toFixed(2));
  if (hesap.brut!==plan.brutKurus || hesap.indirim!==plan.indirimKurus || hesap.net!==plan.kurus) throw Error('Tedavi planı tutarları uyuşmuyor.');
  return hesap;
}
function tpKapsamAd(k) {
  return k.kapsam==='tum'?'Tüm ağız':k.kapsam==='ust'?'Üst çene':k.kapsam==='alt'?'Alt çene':'Diş '+k.dis;
}
function tpBaslat(plan) {
  if (!_hdHasta || !window.fb?.getCurrentUser?.()?.isAdmin) return;
  if (typeof window.fb?.hdYeniPlanId!=='function') { alert('Plan servisi henüz hazır değil. Sayfayı yenileyin.'); return; }
  _tpHasta=_hdHasta; _tpEksikMod=false; _tpIslem=''; _tpDisKaydir=null; _tpIslemKaydir=0; _tpPlanKaydir=0; _tpHedef=null; _tpAnimDisler.clear(); _tpOncekiDisler.clear(); _tpAnimNesil++; _tpTarih=plan?.tarih||tpBugun();
  if (plan) {
    try { tpDogrula(plan); } catch(e) { alert('Plan açılamadı: '+e.message); return; }
    _tpId=plan.id; _tpRev=Number(plan.rev)||1; _tpDuzenle=true;
    _tpKalemler=plan.kalemler.map(x=>({...x})); _tpIndirimTip=plan.indirimTip; _tpIndirimMetin=(plan.indirimDeger/100).toFixed(2); _tpEksik=new Set(tpEksikDogrula(plan.eksikDisler));
  } else {
    _tpId=window.fb.hdYeniPlanId(_tpHasta); _tpRev=0; _tpDuzenle=false;
    _tpKalemler=[]; _tpIndirimTip='yuzde'; _tpIndirimMetin='0'; _tpEksik=new Set(tpSonEksikDisler());
  }
  tpEskiEksikleriAl();
  _hdMod='plan'; render();
}
function tpTemizle() { _tpEksik=new Set();_tpEksikMod=false;_tpHasta='';_tpId='';_tpRev=0;_tpDuzenle=false;_tpIslem='';_tpKalemler=[];_tpIndirimTip='yuzde';_tpIndirimMetin='0';_tpTarih='';_tpHedef=null;_tpAnimDisler.clear();_tpOncekiDisler.clear();_tpAnimNesil++; }
// v140: Eksik dişler hastanın ağzını tanımlar; ücret satırı değildir, planla birlikte saklanır.
function tpEksikDogrula(a){return Array.isArray(a)?[...new Set(a.map(Number).filter(n=>TP_DISLER.includes(n)))].sort((x,y)=>TP_DISLER.indexOf(x)-TP_DISLER.indexOf(y)):[];}
function tpEksikListe(){return tpEksikDogrula([..._tpEksik]);}
// v157: Eski cihaz içi eksik diş kayıtları (js/hekim-ozellikleri-v1.js) plana aktarılır; plan kaydedilince silinir.
const TP_ESKI_EKSIK='nurdis_eksik_disler_v1';
function tpEskiEksikleriAl(){try{const m=JSON.parse(localStorage.getItem(TP_ESKI_EKSIK)||'{}')||{};tpEksikDogrula(m[_tpHasta]).forEach(n=>_tpEksik.add(n));}catch(e){}}
function tpEskiEksikleriTemizle(hasta){try{const m=JSON.parse(localStorage.getItem(TP_ESKI_EKSIK)||'{}')||{};if(m[hasta]){delete m[hasta];localStorage.setItem(TP_ESKI_EKSIK,JSON.stringify(m));}}catch(e){}}
// v157: Eksik dişin köşesindeki × dişi geri ekler; boşluğun kendisine dokununca işlem (implant, köprü…) seçilir.
function tpEksikGeriRozet(n,x,y,w){
  if(!_tpEksik.has(n)||_tpEksikMod)return '';
  const top=n<30?y+1.4:y+23.4, left=x+w*0.36;
  return `<button type="button" class="tp-eksik-geri" style="left:${left.toFixed(2)}%;top:${top.toFixed(2)}%" data-action="tp-eksik-geri" data-dis="${n}" aria-label="${n} numaralı dişi geri ekle (eksik değil)" title="${n} numaralı dişi geri ekle">×</button>`;
}
function tpEksikPencereNotu(){
  if(!_tpHedef||_tpHedef.kapsam!=='dis')return '';
  const n=Number(_tpHedef.dis);if(!_tpEksik.has(n))return '';
  return `<div class="tp-eksik-pencere"><span>${n} numaralı diş hastada eksik. İmplant veya köprü ekleyebilirsiniz.</span><button type="button" data-action="tp-eksik-geri" data-dis="${n}">Dişi geri ekle</button></div>`;
}
function tpSonEksikDisler(){
  const zaman=o=>{try{return o.guncellemeZamani?.toDate?.().toISOString()||o.zaman||'';}catch(_){return o.zaman||'';}};
  const planlar=(typeof _hdOlaylar!=='undefined'?_hdOlaylar:[]).filter(o=>o.tip==='tedavi_plani'&&Array.isArray(o.eksikDisler)).sort((a,b)=>String(zaman(b)).localeCompare(String(zaman(a))));
  return tpEksikDogrula(planlar[0]?.eksikDisler);
}
// v140: Tedavi listesi ve ödeme bilgisi WhatsApp'ta hastanın numarasına hazır mesaj olarak açılır.
function tpWaNumara(tel){
  if(typeof waTelNormal==='function')return waTelNormal(tel);
  let d=String(tel||'').replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);
  if(d.length===13&&d.startsWith('900'))d='90'+d.slice(3);
  if(d.length===11&&d.startsWith('0'))d='90'+d.slice(1);else if(d.length===10&&d.startsWith('5'))d='90'+d;
  if(d.length===12&&d.startsWith('90'))return d;if(d.length>=11&&d.length<=15&&!d.startsWith('0'))return d;return '';
}
function tpWaAc(tel,metin){
  // v157: numara her biçimde +90'a çevrilir; kayıtlı/uygun numara yoksa sorulur. Uygulama sayfası yerinde kalır.
  let num=tpWaNumara(tel);
  if(!num){
    const giris=prompt((tel?'Kayıtlı telefon ('+tel+') WhatsApp için uygun değil.':'Hastanın telefonu kayıtlı değil.')+' WhatsApp numarasını girin (örn. 0532 123 45 67):',tel||'');
    if(giris===null)return;
    num=tpWaNumara(giris);
    if(!num){alert('Geçerli bir telefon numarası girin (örn. 0532 123 45 67).');return;}
  }
  const a=document.createElement('a');a.href='https://wa.me/'+num+'?text='+encodeURIComponent(metin);a.target='_blank';a.rel='noopener';
  document.body.appendChild(a);a.click();a.remove();
}
function tpTarihYaz(t){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t||''));return m?m[3]+'.'+m[2]+'.'+m[1]:new Date().toLocaleDateString('tr-TR');}
function tpWhatsappMetni(p,o){
  const satirlar=o.kalemler.map((k,i)=>(i+1)+'. '+k.islem+' — '+tpKapsamAd(k)+' — '+hdPara(k.birimKurus)+(k.tamamlandi===true?' (tamamlandı)':''));
  return ['*Diş Hekimi Ramazan Dağ*','*Tedavi Planı*','Hasta: '+[p?.ad,p?.soyad].filter(Boolean).join(' '),'Tarih: '+tpTarihYaz(o.tarih),'',...satirlar,'',
    'Ara toplam: '+hdPara(o.brut),...(o.indirim>0?['İndirim: −'+hdPara(o.indirim)]:[]),'*Plan toplamı: '+hdPara(o.net)+'*',
    ...(o.eksik&&o.eksik.length?['','Eksik dişler: '+o.eksik.join(', ')]:[]),'','Bu plan bilgilendirme amaçlıdır; kesin tedavi muayene sonrası belirlenir.','Diş Hekimi Ramazan Dağ · 0505 105 03 02'].join('\n');
}
// Ölçeklenebilir, kendi içinde çizilmiş dental simgeler; harici resim gerektirmez.
function tpSimge(tip) {
  const bas='<svg class="tp-ikon tp-ikon-'+tip+'" viewBox="0 0 64 64" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">';
  const bit='</svg>';
  const dis='<path d="M18 12c4-3 8-1 14 1 6-2 10-4 14-1 6 4 4 12 1 18-3 7-4 20-8 22-4 2-4-9-7-10-3 1-3 12-7 10-4-2-5-15-8-22-3-6-5-14 1-18Z" fill="#fff" stroke="#2a756d" stroke-width="2.8" stroke-linejoin="round"/><path d="M23 17c3-2 5-1 9 1 4-2 6-3 9-1" fill="none" stroke="#96c9bc" stroke-width="2.4" stroke-linecap="round"/>';
  const ust='<path d="M10 35C10 20 19 12 32 12s22 8 22 23" fill="none" stroke="#4b9889" stroke-width="10" stroke-linecap="round"/><path d="M11 34c1-13 9-20 21-20s20 7 21 20" fill="none" stroke="#c2e4d8" stroke-width="3" stroke-linecap="round"/><g fill="#fff" stroke="#43877c" stroke-width="1.2"><rect x="7" y="31" width="8" height="11" rx="3"/><rect x="9" y="23" width="8" height="11" rx="3" transform="rotate(22 13 28)"/><rect x="14" y="16" width="8" height="11" rx="3" transform="rotate(40 18 21)"/><rect x="21" y="12" width="8" height="11" rx="3" transform="rotate(20 25 17)"/><rect x="28" y="11" width="8" height="11" rx="3"/><rect x="35" y="12" width="8" height="11" rx="3" transform="rotate(-20 39 17)"/><rect x="42" y="16" width="8" height="11" rx="3" transform="rotate(-40 46 21)"/><rect x="47" y="23" width="8" height="11" rx="3" transform="rotate(-22 51 28)"/><rect x="49" y="31" width="8" height="11" rx="3"/></g>';
  if (tip==='dis') return bas+dis+bit;
  if (tip==='ust') return bas+ust+bit;
  if (tip==='alt') return bas+'<g transform="rotate(180 32 32)">'+ust+'</g>'+bit;
  if (tip==='tum') return bas+'<g transform="translate(0 -2) scale(1 .70)">'+ust+'</g><g transform="translate(0 66) scale(1 -.70)">'+ust+'</g>'+bit;
  if (tip==='liste') return bas+'<rect x="13" y="10" width="38" height="45" rx="7" fill="#e3f4ec" stroke="#388777" stroke-width="2.5"/><path d="M23 22h18M23 31h18M23 40h13" stroke="#397e72" stroke-width="3" stroke-linecap="round"/><path d="M19 21h.1M19 30h.1M19 39h.1" stroke="#397e72" stroke-width="4" stroke-linecap="round"/>'+bit;
  if (tip==='sil') return bas+'<path d="M19 22h26M26 22v-5h12v5m-16 4 2 23h16l2-23M29 30v14m6-14v14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'+bit;
  return '';
}
// İşlem adları yalnızca görsel simge seçimi için sınıflandırılır; kayıtlar aynen saklanır.
function tpIslemTuru(ad) {
  const t=String(ad||'').toLocaleLowerCase('tr-TR');
  // v140: Üst yapı (abutment + kron) kaplama olarak çizilir; implant satırı yalnızca vidayı gösterir.
  if(t.includes('üst yapı')||t.includes('ust yapi')||t.includes('üstyapı')||t.includes('abutment')||t.includes('implant üstü')||t.includes('implant ustu'))return 'kaplama';
  if(t.includes('implant'))return 'implant';
  if(t.includes('köprü')||t.includes('kopru'))return 'kopru';
  if(t.includes('şeffaf')||t.includes('seffaf')||t.includes('plak'))return 'plak';
  if(t.includes('kaplama')||t.includes('zirkonyum')||t.includes('lamine')||t.includes('veneer')||t.includes('kron'))return 'kaplama';
  if(t.includes('kanal'))return 'kanal';
  if(t.includes('dolgu'))return 'dolgu';
  if(t.includes('taşı')||t.includes('tasi')||t.includes('temizlik'))return 'temizlik';
  if(t.includes('beyazlat'))return 'beyazlatma';
  if(t.includes('çekim')||t.includes('cekim'))return 'cekim';
  if(t.includes('ortodonti')||t.includes('tel'))return 'ortodonti';
  if(t.includes('köprü')||t.includes('kopru')||t.includes('protez'))return 'protez';
  return 'genel';
}
// Kapsam politikası: genel simge sınıflandırmasından ayrı tutulur.
function tpIslemKapsami(ad) {
  const t=String(ad||'').trim().toLocaleLowerCase('tr-TR');
  if(t.includes('beyazlat') || ((t.includes('diş taşı') || t.includes('dis tasi')) && t.includes('temiz'))) return 'tum-otomatik';
  if(t.includes('ortodonti') || ((t.includes('şeffaf') || t.includes('seffaf')) && t.includes('plak'))) return 'cene';
  if(t.includes('köprü') || t.includes('kopru')) return 'dis';
  return 'serbest';
}
function tpIslemSimge(tip) {
  const sekiller={
    implant:'<path d="M8 3h8v3H8zM9 6h6l-1 13-2 2-2-2L9 6ZM9 9l6 2M9.5 13l5 2M10 17l4 1"/>',
    kaplama:'<path d="M5 10c-1-5 2-7 7-5 5-2 8 0 7 5l-1 3H6L5 10ZM6 13h12l-1 5c-.4 2-2 3-3 1l-2-4-2 4c-1 2-2.6 1-3-1l-1-5Z"/><path d="M7 9c3 1 7 1 10 0"/>',
    plak:'<path d="M4 9c0-4 3-6 8-4 5-2 8 0 8 4l-2 9c-.4 2-2 3-3 1l-3-4-3 4c-1 2-2.6 1-3-1L4 9Z"/><path d="M3 8c1-5 4-7 9-5 5-2 8 0 9 5M6 10c3 2 9 2 12 0"/>',
    kanal:'<path d="M5 8c0-4 3-5 7-3 4-2 7-1 7 3l-2 10c-.4 2-2 3-3 1l-2-5-2 5c-1 2-2.6 1-3-1L5 8Z"/><path d="M12 7v7M12 10l-2 3M12 10l2 3"/>',
    dolgu:'<path d="M5 8c0-4 3-5 7-3 4-2 7-1 7 3l-2 10c-.4 2-2 3-3 1l-2-5-2 5c-1 2-2.6 1-3-1L5 8Z"/><path d="M8 7h8v3H8z"/>',
    temizlik:'<path d="m6 18 8-8M12 6l6 6M13 4l7 7M3 20l3-2M18 3v4M16 5h4"/>',
    beyazlatma:'<path d="M12 3l1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3ZM19 15l.7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7L19 15Z"/>',
    cekim:'<path d="M6 7c0-3 2.7-4 6-2 3.3-2 6-1 6 2l-2 10c-.3 2-1.8 3-2.5 1l-1.5-4-1.5 4c-.7 2-2.2 1-2.5-1L6 7ZM4 20 20 4"/>',
    ortodonti:'<path d="M3 12h18M5 8h4v8H5zM10 8h4v8h-4zM15 8h4v8h-4z"/>',
    protez:'<path d="M3 10c3-3 5-3 9-1 4-2 6-2 9 1v4c-3-1-6-1-9 1-3-2-6-2-9-1v-4ZM8 10v4M12 9v5M16 10v4"/>',
    genel:'<path d="M5 8c0-4 3-5 7-3 4-2 7-1 7 3l-2 10c-.4 2-2 3-3 1l-2-5-2 5c-1 2-2.6 1-3-1L5 8Z"/>'
  };
  return '<svg class="tp-islem-simge" data-tur="'+tip+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(sekiller[tip]||sekiller.genel)+'</svg>';
}
// İşlemler kayıt sırasıyla korunur; resim yalnızca planı temsil eder.
function tpDisGorselDurumu(n, satir) {
  const tek=satir.filter(k=>k.kapsam==='dis' && Number(k.dis)===n);
  const turler=satir.map(k=>tpIslemTuru(k.islem));
  const sonYapisal=[...turler].reverse().find(t=>t==='implant'||t==='cekim'||t==='kanal');
  let ana=sonYapisal||[...turler].reverse().find(t=>['kaplama','kanal','dolgu'].includes(t))||'dogal';
  // v140: Eksik diş — implant yoksa diş/kök çizilmez; köprü gövdesi (kaplama) yine görünür.
  const eksik=_tpEksik.has(n)&&ana!=='implant';
  if(eksik)ana='eksik';
  return {ana,kaplama:turler.includes('kaplama') || turler.includes('kopru'),dolgu:!eksik&&turler.includes('dolgu'),
    tel:!eksik&&satir.some(k=>tpIslemTuru(k.islem)==='ortodonti'),
    plak:satir.some(k=>tpIslemTuru(k.islem)==='plak'),
    beyaz:satir.some(k=>tpIslemTuru(k.islem)==='beyazlatma'),tekSayisi:tek.length,eksik};
}
function tpDisTemelTip(n) { return n%10<=2?'incisor':n%10===3?'canine':'molar'; }
function tpDisResimTip(n, durum) {
  // v140: Yalnızca vida; aynı dişe üst yapı/kaplama eklenince dayanak da çizilir.
  if(durum.ana==='implant')return (durum.kaplama?'implant_dayanak':'implant')+(n%10>=4?'_molar':'');
  if(durum.ana==='kanal')return 'kanal';
  if(durum.ana==='dolgu' && n%10<=2)return 'metal';
  return tpDisTemelTip(n);
}
function tpDisResmi(n, durum) {
  if(durum.ana==='cekim')return '<span class="tp-cek-bosluk" aria-hidden="true"></span>';
  if(durum.ana==='eksik')return durum.kaplama?'':'<span class="tp-eksik-bosluk" aria-hidden="true"></span>';
  const tip=tpDisResimTip(n,durum),kok=durum.ana==='implant'||durum.ana==='kanal';
  const klasor=durum.ana==='implant'?'cene140':'cene133'; // v140: kuronsuz implant görselleri
  return `<img class="tp-cene-dis-resim ${n>=30?'alt':''} ${kok?'tp-koklu':''}" src="./assets/${klasor}/${tip}.webp" alt="" aria-hidden="true"/>`;
}
function tpYariKaplama(n,durum) {
  if(!durum.kaplama||durum.ana==='cekim')return '';
  const kok=durum.ana==='implant'||durum.ana==='kanal';
  const tip=n%10>=4?'molar':'front';
  return `<img class="tp-yari-kaplama ${n>=30?'alt':''} ${kok?'kok':''}" src="./assets/cene136/${tip}.webp" alt="" aria-hidden="true"/>`;
}
function tpAnimBaslat(k, oncekiListe) {
  const alan=tpKapsamDisleri(k), sayac=++_tpAnimNesil;
  _tpAnimDisler.clear();_tpOncekiDisler.clear();
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
  _tpAnimDisler=new Set(alan);
  for(const n of alan){const satir=oncekiListe.filter(x=>tpKapsamDisleri(x).includes(n));_tpOncekiDisler.set(n,tpDisResmi(n,tpDisGorselDurumu(n,satir)));}
  setTimeout(()=>{if(sayac!==_tpAnimNesil)return;_tpAnimDisler.clear();_tpOncekiDisler.clear();document.querySelectorAll('.tp-cene-dis.tp-gecis').forEach(el=>{el.classList.remove('tp-gecis');el.querySelector('.tp-gecis-eski')?.remove();});},700);
}
function tpDisButon(n, i) {
  const satir=_tpKalemler.filter(k=>tpKapsamDisleri(k).includes(n));
  const adlar=satir.map(k=>k.islem).join(', '), g=tpDisGorselDurumu(n,satir);
  // Numara sırası korunur; ön ve arka dişler anatomik görünüme yakın farklı genişliktedir.
  const agirlik=[.75,.88,.95,.82,.77,.88,.75,1,1,.75,.88,.77,.82,.95,.88,.75];
  const toplam=agirlik.reduce((a,b)=>a+b,0), bas=agirlik.slice(0,i).reduce((a,b)=>a+b,0);
  const w=98*agirlik[i]/toplam, x=1+98*(bas+agirlik[i]/2)/toplam;
  const ustKenar=[34.3,27.3,25.5,20.6,18.4,15.7,14.2,14.5,10.9,10.4,13.4,10.4,10.9,14.3,14,15.7,18.4,20.4,25.5,27.3,34.2];
  const altKenar=[60,72.4,76.4,79.6,83.7,83.4,87.2,87.2,87.6,89,87.9,89,87.5,87.3,87.2,83.4,83.7,79.6,76.6,72.4,60.6];
  const nokta=Math.min(19.999,Math.max(0,x/5)), z=Math.floor(nokta), f=nokta-z;
  const sinir=(a)=>a[z]*(1-f)+a[z+1]*f;
  let y=n<30?sinir(ustKenar)-2.5:sinir(altKenar)-23.5;
  const koklu=g.ana==='implant'||g.ana==='kanal';
  if(koklu)y=n<30?Math.max(14,y):Math.min(60,y);
  const sinif=[n>=30?'alt':'ust',_tpAnimDisler.has(n)?'tp-gecis':'',g.ana==='cekim'?'tp-bos':'',g.ana==='eksik'?'tp-eksik':'',koklu?'tp-koklu-dis':'',g.kaplama?'tp-kaplama':'',g.dolgu?'tp-dolgu':'',g.tel?'tp-tel':'',g.plak?'tp-plak':'',g.beyaz?'tp-beyaz':''].join(' ');
  return `<button type="button" class="tp-cene-dis ${sinif}" style="left:${x}%;top:${y}%;width:${w*.997}%" data-action="tp-dis-sec" data-dis="${n}" data-gorsel="${g.ana}" aria-label="${n} numaralı diş${_tpEksik.has(n)?' (eksik)':''}${adlar?' — planda: '+_hdAttr(adlar):''}. ${_tpEksikMod?'Eksik olarak işaretle veya kaldır':'İşlem seç'}"${_tpEksikMod?` aria-pressed="${_tpEksik.has(n)}"`:''} title="${_hdAttr(n+' numaralı diş'+(adlar?' — '+adlar:''))}">${_tpOncekiDisler.has(n)?`<span class="tp-gecis-eski" aria-hidden="true">${_tpOncekiDisler.get(n)}</span>`:''}${tpDisResmi(n,g)}${tpYariKaplama(n,g)}${g.dolgu&&g.ana!=='cekim'&&!(g.ana==='dolgu'&&n%10<=2)?'<span class="tp-restorasyon" aria-hidden="true"></span>':''}${g.tel&&g.ana!=='cekim'?'<span class="tp-braket" aria-hidden="true"></span>':''}${g.plak&&g.ana!=='cekim'?'<span class="tp-plak-katman" aria-hidden="true"></span>':''}<span class="tp-cene-dis-no">${n}</span>${g.tekSayisi>1?`<span class="tp-kac" aria-hidden="true">${g.tekSayisi}</span>`:''}</button>${tpEksikGeriRozet(n,x,y,w)}`;
}
function tpPlakGorseli() {
  const plaklar=_tpKalemler.filter(k=>tpIslemTuru(k.islem)==='plak');
  const ust=plaklar.some(k=>k.kapsam==='ust'||k.kapsam==='tum'), alt=plaklar.some(k=>k.kapsam==='alt'||k.kapsam==='tum');
  if(!ust && !alt)return '';
  const u='M 2 34 C 17 23, 31 16, 42 15 S 58 15, 68 16 S 83 23, 98 34';
  const a='M 2 66 C 17 77, 31 84, 42 85 S 58 85, 68 84 S 83 77, 98 66';
  return `<svg class="tp-plak-ark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${[ust?u:'',alt?a:''].filter(Boolean).map(d=>`<path d="${d}" class="tp-plak-dolgu"/><path d="${d}" class="tp-plak-parlak"/>`).join('')}</svg>`;
}
function tpHedefAd(h) { return h.kapsam==='dis'?h.dis+' numaralı diş':h.kapsam==='ust'?'Üst çene':h.kapsam==='alt'?'Alt çene':'Tüm ağız'; }
function tpBuyukOnizleme() {
  if(!_tpHedef || _tpHedef.kapsam!=='dis')return '';
  const n=Number(_tpHedef.dis),satir=_tpKalemler.filter(k=>tpKapsamDisleri(k).includes(n)),g=tpDisGorselDurumu(n,satir),kok=g.ana==='implant'||g.ana==='kanal';
  const dolgu=g.dolgu&&g.ana!=='cekim'&&!(g.ana==='dolgu'&&n%10<=2)?'<span class="tp-restorasyon" aria-hidden="true"></span>':'';
  return `<div class="tp-onizleme"><div class="tp-buyuk-dis ${n>=30?'alt':'ust'} ${kok?'kok':''}" aria-hidden="true">${tpDisResmi(n,g)}${tpYariKaplama(n,g)}${dolgu}${g.tel&&g.ana!=='cekim'?'<span class="tp-braket"></span>':''}${g.plak&&g.ana!=='cekim'?'<span class="tp-plak-katman"></span>':''}</div><div><b>${n} numaralı diş</b><p>Temsili görünüm${g.kaplama?' · Diş üzerine oturan kaplama':''}</p></div></div>`;
}
function tpIslemPenceresi() {
  if(!_tpHedef) return '';
  const hedef=tpHedefAd(_tpHedef), alan=tpKapsamDisleri(_tpHedef);
  const varOlan=_tpKalemler.filter(k=>tpKapsamDisleri(k).some(n=>alan.includes(n))).map(k=>`${_hdEscape(k.islem)} · ${_hdEscape(tpKapsamAd(k))}`);
  return `<div class="tp-secim-ortusu"><section class="tp-secim-pencere" role="dialog" aria-modal="true" aria-labelledby="tp-secim-baslik"><div class="tp-secim-bas"><h3 id="tp-secim-baslik">${_hdEscape(hedef)} · İşlem seç</h3><button type="button" data-action="tp-secim-kapat" aria-label="İşlem seçimini kapat">✕</button></div><p class="footnote">Bir işlem seçin. Temizlik ve beyazlatma tüm ağıza, şeffaf plak ve ortodonti seçilen çeneye eklenir.</p>${tpBuyukOnizleme()}${tpEksikPencereNotu()}${varOlan.length?`<p class="tp-mevcut"><b>Bu alandaki planlar:</b> ${varOlan.join('; ')}</p>`:''}<div class="tp-secim-liste">${Object.entries(hdFiyatlar()).map(([ad,fiyat])=>{const k=tpIslemKapsami(ad), bilgi=k==='tum-otomatik'?'Tüm ağız · tek ücret':k==='cene'?(_tpHedef.kapsam==='tum'?'Üst veya alt çene seçin':_tpHedef.kapsam==='dis'?(_tpHedef.dis<30?'Üst çene':'Alt çene')+' · tek ücret':hedef+' · tek ücret'):hedef;return `<button type="button" class="tp-islem" data-action="tp-islem-uygula" data-islem="${_hdAttr(ad)}">${tpIslemSimge(tpIslemTuru(ad))}<span class="tp-islem-metin"><b>${_hdEscape(ad)}</b><br/><span>${_hdEscape(bilgi)} · ${hdPara(Math.round(Number(fiyat)*100))}</span></span></button>`}).join('')}</div></section></div>`;
}
function tpRender(p) {
  const all=[[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28],[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]];
  let sonuc, hata='';try{sonuc=tpHesapla(_tpKalemler,_tpIndirimTip,_tpIndirimMetin);}catch(e){hata=e.message;let brut=0;try{brut=tpBrut(_tpKalemler);}catch(_){}sonuc={brut,indirim:0,net:0};}
  const fiyatlar=hdFiyatlar(), yuzde=_tpIndirimTip==='yuzde'?_tpIndirimMetin:(sonuc.brut?(sonuc.indirim/sonuc.brut*100).toFixed(2):'0'), tutar=_tpIndirimTip==='tutar'?_tpIndirimMetin:(sonuc.indirim/100).toFixed(2);
  return `<style>
    .tp-duzen{display:grid;grid-template-columns:minmax(0,1fr) minmax(132px, .55fr);gap:10px;align-items:start}.tp-disler{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}.tp-dis{border:1px solid #80cbc4;border-radius:9px;background:#e0f2f1;color:#004d40;padding:8px 2px;min-height:43px;cursor:pointer;font-weight:700}.tp-dis.secili{background:#a5d6a7;border:2px solid #2e7d32;color:#14551a}.tp-islem{display:block;width:100%;border:1px solid #b2dfdb;border-radius:9px;background:#fff;padding:8px 5px;margin:0 0 5px;text-align:left;font-size:11px;cursor:pointer}.tp-islem.aktif{background:#00695c;color:#fff;border-color:#004d40}.tp-cene{border:1px solid #9575cd;border-radius:8px;background:#ede7f6;color:#4527a0;padding:7px;font-size:11px;font-weight:700;cursor:pointer}.tp-satir{display:flex;align-items:center;gap:7px;padding:7px 0;border-bottom:1px solid #dce5e2}.tp-sil{border:0;border-radius:8px;background:#ffebee;color:#b71c1c;padding:8px;cursor:pointer}@media(min-width:700px){.tp-disler{grid-template-columns:repeat(8,minmax(0,1fr));}}

    .tp-ikon{display:inline-block;flex:none;width:24px;height:24px;vertical-align:middle}.tp-cene{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:48px;background:#e6f4ed;border-color:#a5d1c0;color:#215c50;border-radius:12px}.tp-cene .tp-ikon{width:37px;height:37px;border-radius:11px;background:#f8fffc;box-shadow:inset 0 0 0 1px #cbe5d9}.tp-cene.tp-tum{margin-top:10px;width:100%;background:#d8f1e9;border-color:#8dc5b3;color:#14594f}.tp-cene.tp-tum .tp-ikon{width:43px;height:43px}.tp-dis{display:flex;align-items:center;justify-content:center;gap:2px}.tp-dis .tp-ikon{width:18px;height:18px}.tp-dis{font-size:11px}.tp-dis:focus-visible,.tp-cene:focus-visible,.tp-islem:focus-visible,.tp-sil:focus-visible{outline:3px solid #1a7467;outline-offset:2px}.tp-baslik-ikon{width:32px;height:32px;margin-right:5px}.tp-sil{display:inline-flex;align-items:center;gap:2px}.tp-sil .tp-ikon{width:21px;height:21px}

    .tp-duzen{grid-template-columns:minmax(0,1fr) minmax(125px,.6fr)}.tp-panel{min-width:0}.tp-ark-kaydir{overflow-x:auto;overscroll-behavior-x:contain;border:1px solid #b7dce7;background:#e1f3f9;border-radius:14px;padding:8px 6px;scrollbar-width:thin;scrollbar-color:#70aec1 #d3ebf2}.tp-ark{width:max-content;min-width:100%}.tp-disler{display:grid;grid-template-columns:repeat(16,39px);gap:2px}.tp-dis{position:relative;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:0;width:39px;min-height:68px;padding:3px 1px;background:#edf9fc;border:1px solid #b5dce8;border-radius:10px;color:#25596b;font-size:10px}.tp-dis.secili{background:#ffe8e8;border:2px solid #bd3d46;color:#8c202b}.tp-dis-cizim{width:33px;height:40px;display:block;object-fit:contain}.tp-dis-cizim.tp-dis-ust{transform:rotate(180deg)}.tp-dis-no{line-height:14px}.tp-dis-rozet{position:absolute;top:14px;left:50%;transform:translateX(-50%);display:grid;place-items:center;background:rgba(231,249,255,.96);border:1px solid #63a6b9;border-radius:50%;width:22px;height:22px;color:#10576c}.tp-dis-rozet .tp-islem-simge{width:16px;height:16px}.tp-dis-rozet-ikinci{top:29px;left:72%;width:18px;height:18px;background:#d2edf5}.tp-dis-rozet-ikinci .tp-islem-simge{width:13px;height:13px}.tp-dis-ek{position:absolute;right:-1px;top:0;border-radius:7px;background:#345f70;color:white;font-size:8px;padding:1px 3px}.tp-ark-ayirici{width:654px;height:9px;border-radius:50%;border-bottom:2px solid #b1d3dd;margin:2px 0 7px}.tp-kaydirma{display:flex;align-items:center;justify-content:space-between;gap:4px;margin:5px 0;font-size:10px;color:#396679}.tp-kaydirma button{border:1px solid #a7d0dd;color:#195c6b;background:#d8eff5;border-radius:8px;min-width:35px;min-height:32px;font-weight:bold}.tp-islem{display:flex;align-items:center;gap:6px;background:#e4f3f9;border-color:#abd4e3;color:#173f50;padding:7px 5px}.tp-islem .tp-islem-simge{width:27px;height:27px;padding:3px;box-sizing:border-box;border-radius:8px;background:#d2ebf3;color:#246678;flex:none}.tp-islem.aktif{background:#b83e49;color:#fff;border-color:#a7323e}.tp-islem.aktif .tp-islem-simge{background:#ffe5e5;color:#9c2835}.tp-islem-metin{min-width:0;overflow-wrap:anywhere}.tp-islem-alan{max-height:470px;overflow-y:auto}.tp-cene{background:#d9f0f6;border-color:#a5d1df;color:#205669}.tp-cene.tp-tum{background:#ccebf3;border-color:#8abecf;color:#174f5d}.tp-ozet-kutu{background:#e0f2f8!important;border:1px solid #b7dce7}.tp-ozet-kutu .input{min-width:0;width:100%;box-sizing:border-box}.tp-legenda{font-size:10px;line-height:1.4;color:#426a78;margin:6px 0}
    .tp-cene-resim{display:block;width:100%;max-height:180px;object-fit:contain;background:#073a43;border-radius:12px}.tp-cene-not{font-size:10px;color:#426a78;margin:3px 0 6px}.tp-tamekran{position:fixed;inset:0;z-index:10000;overflow-y:auto;overflow-x:hidden;background:#e7f4f1;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));box-sizing:border-box}.tp-tamekran .tp-kart{max-width:1400px;margin:0 auto;padding:10px;box-sizing:border-box}.tp-tamekran .tp-duzen{grid-template-columns:minmax(0,1fr);gap:8px}.tp-tamekran .tp-ark-kaydir{overflow:visible;padding:5px 3px}.tp-tamekran .tp-ark{width:100%;min-width:0}.tp-tamekran .tp-disler{grid-template-columns:repeat(8,minmax(0,1fr));gap:2px}.tp-tamekran .tp-dis{width:auto;min-width:0;min-height:56px;padding:2px 0;align-self:stretch}.tp-tamekran .tp-dis-cizim{width:min(100%,30px);height:35px}.tp-tamekran .tp-dis-no{line-height:12px}.tp-tamekran .tp-dis-rozetler{display:flex;justify-content:center;flex-wrap:wrap;width:100%;gap:1px}.tp-tamekran .tp-dis-rozet{position:static;transform:none;display:grid;flex:none;place-items:center;width:12px;height:12px;border-radius:50%;border:1px solid #63a6b9;background:#e7f9ff;color:#10576c}.tp-tamekran .tp-dis-rozet .tp-islem-simge{width:10px;height:10px}.tp-tamekran .tp-ark-ayirici{width:100%;margin:2px 0 5px}.tp-tamekran .tp-islem-alan{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:4px;max-height:200px;overflow-y:auto}.tp-tamekran .tp-islem{margin:0}.tp-tamekran .tp-kaydirma{display:none}.tp-tamekran .tp-legend-kapsam{font-size:11px;font-weight:700;color:#7c3036;margin:5px 0}.tp-tamekran .tp-cene{min-height:38px;padding:3px 6px}.tp-tamekran .tp-cene .tp-ikon{width:30px;height:30px}.tp-tamekran .tp-cene.tp-tum{margin-top:5px}.tp-tamekran h3{margin:5px 0}.tp-tamekran .tp-aciklama{margin:3px 0 5px}.tp-tamekran .tp-legenda{margin:4px 0}@media(min-width:900px){.tp-tamekran .tp-duzen{grid-template-columns:minmax(0,1fr) minmax(190px,.35fr)}.tp-tamekran .tp-disler{grid-template-columns:repeat(16,minmax(0,1fr))}.tp-tamekran .tp-islem-alan{display:block;max-height:65vh}.tp-tamekran .tp-islem{margin-bottom:4px}}
    .tp-tamekran .tp-duzen{grid-template-columns:minmax(0,1fr)}.tp-cene-sahne{max-width:900px;margin:0 auto;position:relative;width:100%;aspect-ratio:16/10;overflow:hidden;background:#073a43 url('./assets/cene130/diseti.webp') center/100% 100% no-repeat;border-radius:14px;isolation:isolate}.tp-tamekran .tp-cene-dis{position:absolute;transform:translateX(-50%);width:6.15%;height:25%;min-width:0;min-height:0;margin:0;padding:0;border:0;border-radius:3px;background:transparent;color:#174e54;cursor:pointer;box-shadow:none;display:block;z-index:1}.tp-tamekran .tp-cene-dis:focus-visible{outline:2px solid #ffdd45;outline-offset:1px;z-index:5}.tp-cene-dis-resim{display:block;position:absolute;left:0;top:0;width:100%;height:100%;object-fit:fill;filter:drop-shadow(0 1px 1px rgba(0,0,0,.4))}.tp-cene-dis-resim.alt{transform:rotate(180deg)}.tp-cene-dis-no{position:absolute;top:39%;left:50%;transform:translate(-50%,-50%);background:rgba(2,45,50,.82);color:#fff;border-radius:5px;padding:0 1px;font-size:clamp(7px,1.5vw,11px);line-height:1.2;font-weight:800}.tp-cene-dis.secili .tp-cene-dis-no{background:#b42131}.tp-cene-rozetler{position:absolute;left:0;right:0;top:57%;display:flex;flex-wrap:wrap;justify-content:center;gap:0;pointer-events:none}.tp-cene-rozet{display:grid;place-items:center;width:clamp(11px,3vw,16px);height:clamp(11px,3vw,16px);border-radius:50%;background:#fff0be;border:1px solid #a35a09;color:#9a3412;box-sizing:border-box}.tp-cene-rozet .tp-islem-simge{width:80%;height:80%}.tp-cene-dis.tp-cekili .tp-cene-dis-resim{opacity:.62}.tp-cene-dis.tp-cekili:after{content:"×";position:absolute;left:50%;top:8%;transform:translateX(-50%);color:#b20d21;font-size:clamp(16px,4vw,26px);font-weight:900;line-height:1;text-shadow:0 1px 2px white;pointer-events:none}.tp-cene-tuslari{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:8px 0}.tp-cene-tuslari .tp-cene{width:100%;font-size:10px}.tp-numara-alan{display:flex;gap:6px;align-items:center;margin:7px 0}.tp-numara-alan select{min-width:0;flex:1}.tp-numara-alan button{border:1px solid #84b9c5;border-radius:9px;padding:10px;background:#d4edf1;font-weight:700}.tp-secim-ortusu{position:fixed;inset:0;z-index:10010;background:rgba(3,32,34,.68);display:flex;align-items:center;justify-content:center;padding:12px}.tp-secim-pencere{box-sizing:border-box;background:#edf7f2;border-radius:15px;padding:14px;width:min(100%,560px);max-height:88dvh;overflow:auto;box-shadow:0 10px 35px #0018}.tp-secim-bas{display:flex;justify-content:space-between;align-items:center;gap:8px}.tp-secim-bas h3{margin:0}.tp-secim-bas button{border:0;border-radius:8px;background:#c9e4df;padding:9px 12px}.tp-secim-liste{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:5px}.tp-secim-liste .tp-islem{margin:0}.tp-secim-liste .tp-islem-metin span{font-size:10px}.tp-mevcut{font-size:11px;line-height:1.5;color:#245947;background:#dcefe8;padding:7px;border-radius:8px}
    .tp-cene-sahne{background-color:#103d45;box-shadow:inset 0 0 0 1px rgba(0,35,39,.22)}.tp-cene-dis-resim{height:78%;object-fit:fill;filter:drop-shadow(0 1px 1px rgba(0,0,0,.25))}.tp-cene-dis-resim.alt{top:22%}.tp-cene-dis-resim.tp-koklu{height:155%;top:-55%}.tp-cene-dis-resim.alt.tp-koklu{top:0}.tp-cene-dis-no{top:75%;background:rgba(13,53,60,.58);color:white;border-radius:4px;font-size:clamp(6px,1.3vw,10px);padding:0 1px}.tp-cene-dis.alt .tp-cene-dis-no{top:25%}.tp-cene-dis.secili .tp-cene-dis-no{background:rgba(13,53,60,.58)}.tp-cene-dis.tp-beyaz .tp-cene-dis-resim{filter:brightness(1.08) drop-shadow(0 1px 1px rgba(0,0,0,.25))}.tp-kac{position:absolute;right:0;top:0;background:#1d7380;color:white;font-size:7px;line-height:11px;min-width:11px;border-radius:50%;font-weight:800}.tp-cek-bosluk{position:absolute;left:20%;right:20%;top:48%;height:18%;border-radius:50%;background:#9c5458;box-shadow:inset 0 2px 5px #582f35;border:1px solid #d28b8d}.tp-braket{position:absolute;left:25%;right:25%;top:47%;height:13%;border-radius:2px;border:1px solid #62777f;background:linear-gradient(120deg,#f4f9f9,#8299a0,#f2f4f3);box-shadow:0 1px 2px #35474a}.tp-braket:before{content:"";position:absolute;left:-60%;right:-60%;top:45%;border-top:1px solid #a5b9bd}.tp-plak-katman{position:absolute;inset:8% 8%;border:1px solid rgba(93,194,220,.8);border-radius:35% 35% 22% 22%;background:rgba(125,210,230,.10)}.tp-porselen{position:absolute;left:14%;right:14%;top:17%;border-top:1.5px solid #dce8e7;border-radius:50%;filter:drop-shadow(0 1px 1px #697d7d)}.tp-restorasyon{position:absolute;right:20%;top:56%;width:22%;height:18%;border:1px solid rgba(135,145,139,.8);border-radius:40%;background:rgba(245,245,237,.78)}
    .tp-diseti-on{position:absolute;inset:0;z-index:2;pointer-events:none;background:url('./assets/cene130/diseti.webp') center/100% 100% no-repeat}.tp-diseti-on.ust{clip-path:polygon(0 0,100% 0,100% 34.2%,95% 27.3%,90% 25.5%,85% 20.4%,80% 18.4%,75% 15.7%,70% 14%,65% 14.3%,60% 10.9%,55% 10.4%,50% 13.4%,45% 10.4%,40% 10.9%,35% 14.5%,30% 14.2%,25% 15.7%,20% 18.4%,15% 20.6%,10% 25.5%,5% 27.3%,0 34.3%)}.tp-diseti-on.alt{clip-path:polygon(0 100%,100% 100%,100% 60.6%,95% 72.4%,90% 76.6%,85% 79.6%,80% 83.7%,75% 83.4%,70% 87.2%,65% 87.3%,60% 87.5%,55% 89%,50% 87.9%,45% 89%,40% 87.6%,35% 87.2%,30% 87.2%,25% 83.4%,20% 83.7%,15% 79.6%,10% 76.4%,5% 72.4%,0 60%)}.tp-tamekran .tp-cene-dis.tp-koklu-dis{z-index:3}.tp-porselen{left:9%;right:9%;top:3%;bottom:20%;border:1px solid rgba(173,135,48,.25);border-radius:40% 40% 25% 25%;background:rgba(213,176,73,.19);mix-blend-mode:multiply;filter:none}.tp-cene-dis.alt .tp-porselen{top:21%;bottom:3%}.tp-cene-dis.tp-koklu-dis.ust .tp-porselen{top:27%;bottom:3%}.tp-cene-dis.tp-koklu-dis.alt .tp-porselen{top:3%;bottom:27%}.tp-restorasyon{left:23%;right:23%;top:30%;width:auto;height:37%;border:1px solid #5c676b;border-radius:35%;background:linear-gradient(120deg,#dbe1e1 0%,#778386 40%,#bfc7c9 62%,#626e73 100%);box-shadow:inset 0 0 2px #f2f7f7}.tp-plak-ark{position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none;overflow:visible}.tp-plak-dolgu{fill:none;stroke:#b7eaf4;stroke-opacity:.23;stroke-width:7;stroke-linecap:round;stroke-linejoin:round}.tp-plak-parlak{fill:none;stroke:#e5fbff;stroke-opacity:.65;stroke-width:.35;stroke-linecap:round}
    .tp-yari-kaplama{position:absolute;left:0;top:0;width:100%;height:78%;object-fit:fill;clip-path:inset(0 0 0 50%);filter:sepia(.45) saturate(1.15) brightness(1.02);pointer-events:none}.tp-yari-kaplama.alt{top:22%;transform:rotate(180deg)}.tp-yari-kaplama.kok{top:30%;height:70%}.tp-yari-kaplama.alt.kok{top:0}.tp-yari-sinir{position:absolute;pointer-events:none;left:50%;top:8%;height:62%;border-left:1px solid rgba(151,119,58,.35)}.tp-yari-sinir.alt{top:30%}.tp-yari-sinir.kok{top:37%;height:55%}.tp-yari-sinir.alt.kok{top:8%}@keyframes tp-dogal-gecis{from{opacity:0}to{opacity:1}}@keyframes tp-eski-gecis{from{opacity:1}to{opacity:0}}.tp-gecis-eski{position:absolute;inset:0;pointer-events:none;animation:tp-eski-gecis .55s ease-in-out both}.tp-cene-dis.tp-gecis > .tp-cene-dis-resim,.tp-cene-dis.tp-gecis > .tp-yari-kaplama,.tp-cene-dis.tp-gecis > .tp-cek-bosluk,.tp-cene-dis.tp-gecis > .tp-restorasyon,.tp-cene-dis.tp-gecis > .tp-braket,.tp-cene-dis.tp-gecis > .tp-plak-katman{animation:tp-dogal-gecis .55s ease-in-out both}@media(prefers-reduced-motion:reduce){.tp-cene-dis.tp-gecis > .tp-cene-dis-resim,.tp-cene-dis.tp-gecis > .tp-yari-kaplama,.tp-cene-dis.tp-gecis > .tp-cek-bosluk,.tp-cene-dis.tp-gecis > .tp-restorasyon,.tp-cene-dis.tp-gecis > .tp-braket,.tp-cene-dis.tp-gecis > .tp-plak-katman{animation:none!important}}
    .tp-yari-kaplama{clip-path:none;filter:sepia(.12) saturate(.8);z-index:1}
    .tp-cene-dis.tp-beyaz .tp-cene-dis-resim,.tp-cene-dis.tp-beyaz .tp-yari-kaplama{filter:grayscale(.85) brightness(1.15) contrast(.95) drop-shadow(0 0 1px #fff)}
    @keyframes tp-kron-in-ust{from{opacity:0;transform:translateY(-55%)}to{opacity:1;transform:translateY(0)}}
    @keyframes tp-kron-in-alt{from{opacity:0;transform:translateY(55%) rotate(180deg)}to{opacity:1;transform:translateY(0) rotate(180deg)}}
    .tp-cene-dis.tp-gecis > .tp-yari-kaplama{animation:tp-kron-in-ust .65s ease-out both}
    .tp-cene-dis.alt.tp-gecis > .tp-yari-kaplama{animation:tp-kron-in-alt .65s ease-out both}
    @media(prefers-reduced-motion:reduce){.tp-cene-dis.tp-gecis > .tp-yari-kaplama{animation:none!important}}
    .tp-onizleme{display:flex;align-items:center;gap:14px;margin:8px 0 10px;padding:10px 14px;border-radius:12px;background:linear-gradient(135deg,#d9ece8,#f4f9f5);border:1px solid #b9d9d1;color:#244c45}.tp-onizleme p{font-size:11px;line-height:1.4;margin:3px 0}.tp-buyuk-dis{position:relative;flex:none;width:60px;height:90px}.tp-buyuk-dis .tp-cene-dis-resim.tp-koklu{height:100%;top:0}.tp-buyuk-dis .tp-yari-kaplama.kok{top:52%;height:48%}.tp-buyuk-dis .tp-yari-kaplama.alt.kok{top:0}.tp-buyuk-dis .tp-yari-sinir.kok{top:55%;height:40%}.tp-buyuk-dis .tp-yari-sinir.alt.kok{top:4%}.tp-buyuk-dis .tp-braket:before{left:-15%;right:-15%}
  
    .tp-eksik-arac{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 8px}.tp-eksik-dugme{min-height:40px;padding:0 14px;border-radius:10px;border:1.5px solid #9c5458;background:#fff;color:#7a2f35;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer}.tp-eksik-arac.acik .tp-eksik-dugme{background:#9c5458;color:#fff}.tp-eksik-ozet{font-size:12px;font-weight:700;color:#5b3b3e}.tp-eksik-temizle{min-height:36px;padding:0 8px;border:0;background:none;color:#7a2f35;text-decoration:underline;font:inherit;font-size:12px;cursor:pointer}
    .tp-eksik-bilgi{margin:0 0 8px;padding:8px 10px;border-radius:10px;background:#fbeaea;color:#7a2f35;font-size:12px;font-weight:600}
    .tp-eksik-bosluk{position:absolute;left:16%;right:16%;top:6%;height:66%;border:2px dashed rgba(255,206,206,.9);border-radius:38% 38% 46% 46%;background:rgba(70,18,26,.35);box-sizing:border-box}.tp-cene-dis.alt .tp-eksik-bosluk{top:28%;border-radius:46% 46% 38% 38%}
    .tp-cene-sahne.tp-eksik-modu .tp-cene-dis{cursor:crosshair;outline:1px dashed rgba(255,255,255,.4);outline-offset:-2px}.tp-cene-sahne.tp-eksik-modu .tp-cene-dis.tp-eksik{outline:2px solid #ffb4b4}
    .tp-paylas{display:block;width:100%;min-height:46px;margin:0 0 8px;border:0;border-radius:12px;background:#1fa855;color:#fff;font:inherit;font-size:14px;font-weight:800;cursor:pointer}.tp-paylas:disabled{opacity:.5;cursor:not-allowed}
    .tp-eksik-geri{position:absolute;z-index:5;transform:translate(-50%,-50%);width:clamp(20px,2.5vw,28px);height:clamp(20px,2.5vw,28px);padding:0;border-radius:50%;border:2px solid #fff;background:#c62828;color:#fff;font:800 clamp(12px,1.6vw,16px)/1 system-ui,sans-serif;display:grid;place-items:center;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.4)}.tp-eksik-geri:hover{background:#8e1b1b}.tp-eksik-geri:focus-visible{outline:3px solid #ffd54f;outline-offset:2px}
    .tp-eksik-ipucu{margin:-2px 0 8px;font-size:12px;color:#7a2f35}
    .tp-eksik-pencere{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:8px 0 10px;padding:10px 12px;border-radius:12px;background:#fbeaea;color:#7a2f35;font-size:12.5px;font-weight:600}.tp-eksik-pencere button{min-height:38px;padding:0 12px;border-radius:10px;border:1.5px solid #9c5458;background:#fff;color:#7a2f35;font:inherit;font-weight:800;cursor:pointer}
  </style><div class="tp-tamekran" id="tp-tamekran" role="dialog" aria-modal="true" aria-label="Tedavi planı"><div class="card tp-kart" style="border:1px solid #80cbc4;background:linear-gradient(140deg,#f0faf8,#f5f2ff);">
    <button data-action="tp-iptal">← Dosyaya dön</button><h3 style="color:#00695c;">${tpSimge('dis')} Tedavi Planı · ${_hdEscape(p.ad)} ${_hdEscape(p.soyad)}</h3>
    <p class="footnote tp-aciklama">Çenedeki dişe dokunun ve işlem seçin. İmplant yalnızca vida olarak görünür; üst yapı için aynı dişe kaplama (ör. Zirkonyum Kaplama) ekleyin. Ağızda olmayan dişleri “Eksik dişleri işaretle” ile çıkarın. İşlemler dişin üzerinde gösterilir. Temizlik ve beyazlatma tüm ağıza, şeffaf plak ve ortodonti seçilen çeneye uygulanır.</p>
    <div class="tp-duzen"><div class="tp-panel">
      <div class="tp-eksik-arac${_tpEksikMod?' acik':''}"><button type="button" class="tp-eksik-dugme" data-action="tp-eksik-mod" aria-pressed="${_tpEksikMod}">${_tpEksikMod?'Tamam':'Eksik dişleri işaretle'}</button><span class="tp-eksik-ozet">${_tpEksik.size?'Eksik: '+tpEksikListe().join(', '):'Eksik diş işaretlenmedi'}</span>${_tpEksikMod&&_tpEksik.size?'<button type="button" class="tp-eksik-temizle" data-action="tp-eksik-temizle">Tümünü kaldır</button>':''}</div>${_tpEksikMod?'<p class="tp-eksik-bilgi" role="status">Ağızda olmayan dişlere dokunun; tekrar dokunmak geri alır. Bitince “Tamam”a basın.</p>':''}${!_tpEksikMod&&_tpEksik.size?'<p class="tp-eksik-ipucu">Eksik dişe dokunarak implant veya köprü ekleyin. Dişi geri eklemek için köşesindeki <b>×</b> işaretine dokunun.</p>':''}
      <div class="tp-cene-sahne${_tpEksikMod?' tp-eksik-modu':''}" role="group" aria-label="Üst ve alt çene, tek tek seçilebilir dişler">${all[0].map(tpDisButon).join('')}${all[1].map(tpDisButon).join('')}<div class="tp-diseti-on ust" aria-hidden="true"></div><div class="tp-diseti-on alt" aria-hidden="true"></div>${tpPlakGorseli()}</div>
      <p class="tp-legenda">Dişe dokunarak tüm işlemleri görün veya ekleyin. Kaplama, dişin üzerine oturur. Son seçilen işlemi başka bir dişe uygulamak için Ctrl tuşuna basılı tutarak dişe tıklayın. Görünüm planı temsil eder; işlemlerin tamamlandığı anlamına gelmez. Bir dişe özel birden fazla işlem varsa sayı gösterilir.</p>
      <div class="tp-numara-alan"><label for="tp-dis-numara" class="footnote">Numarayla seç:</label><select class="input" id="tp-dis-numara" aria-label="Diş numarası"><option value="">Diş numarası</option>${TP_DISLER.map(n=>`<option value="${n}">${n}</option>`).join('')}</select><button type="button" data-action="tp-numara-sec">İşlem seç</button></div>
      <div class="tp-cene-tuslari"><button class="tp-cene" data-action="tp-hedef-cene" data-kapsam="ust">Üst çene</button><button class="tp-cene" data-action="tp-hedef-cene" data-kapsam="alt">Alt çene</button><button class="tp-cene" data-action="tp-hedef-cene" data-kapsam="tum">Tüm ağız</button></div>
    </div></div>
    <h4 style="margin:16px 0 6px;">${tpSimge('liste')} Tedavi listesi (${_tpKalemler.length})</h4>
    ${_tpKalemler.map((k,i)=>`<div class="tp-satir"><span style="flex:1;font-size:11px;"><b>${_hdEscape(k.islem)}</b><br>${_hdEscape(tpKapsamAd(k))} · ${hdPara(k.birimKurus)}</span><button class="tp-sil" data-action="tp-sil" data-index="${i}" aria-label="${_hdAttr(k.islem)} satırını sil">${tpSimge('sil')} Sil</button></div>`).join('')||'<p class="footnote">Henüz işlem eklenmedi; diş veya çene seçmeden tutar eklenmez.</p>'}
    <div class="tp-ozet-kutu" style="margin-top:12px;padding:10px;border-radius:10px;">
      <p style="margin:0 0 6px;font-weight:700;">Ara toplam: <span id="tp-brut">${hdPara(sonuc.brut)}</span></p>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;"><label style="font-size:11px;min-width:0;">İndirim %<input class="input" id="tp-yuzde" inputmode="decimal" value="${_hdAttr(yuzde)}"/></label><label style="font-size:11px;min-width:0;">İndirim ₺<input class="input" id="tp-tutar" inputmode="decimal" value="${_hdAttr(tutar)}"/></label></div>
      <p style="font-size:11px;margin:8px 0;">İndirim: <b id="tp-indirim">${hdPara(sonuc.indirim)}</b></p><p style="font-size:15px;color:#00695c;font-weight:800;margin:4px 0;">Plan toplamı: <span id="tp-net">${hdPara(sonuc.net)}</span></p>
      <p id="tp-hata" role="status" style="font-size:11px;color:#b71c1c;">${_hdEscape(hata)}</p><p class="footnote">Bu özel hasta planıdır. Onaylanan plan tutarı hasta bakiyesine eklenir; işlemler tamamlandı sayılmaz. Çene seçimi tek satır ve tek fiyat ekler.</p>
      <button type="button" class="tp-paylas" data-action="tp-paylas" ${_tpKalemler.length?'':'disabled'}>WhatsApp'ta paylaş</button>
      <button class="btn-primary" data-action="tp-onay" id="tp-onay" ${hata||!_tpKalemler.length?'disabled':''}>💾 ${_tpDuzenle?'Planı Güncelle':'Planı Onayla ve Kaydet'}</button>
    </div>${tpIslemPenceresi()}</div></div>`;
}
function tpEkranYenile(duzenlenen) {
  const islemler=document.getElementById('tp-islem-kaydir'), plan=document.getElementById('tp-tamekran');
  if(plan) plan.scrollTop=_tpPlanKaydir;
  const modal=document.querySelector('.tp-secim-pencere');if(modal && !modal.contains(document.activeElement)) modal.querySelector('[data-action="tp-secim-kapat"]')?.focus({preventScroll:true});
  if(islemler) islemler.scrollTop=_tpIslemKaydir;
  const y=document.getElementById('tp-yuzde'), t=document.getElementById('tp-tutar');
  if (!y || !t) return;
  let s, hata='';try{s=tpHesapla(_tpKalemler,_tpIndirimTip,_tpIndirimMetin);}catch(e){hata=e.message;}
  if (s) {
    if (duzenlenen!=='tp-yuzde') y.value=_tpIndirimTip==='yuzde'?_tpIndirimMetin:(s.brut?(s.indirim/s.brut*100).toFixed(2):'0');
    if (duzenlenen!=='tp-tutar') t.value=_tpIndirimTip==='tutar'?_tpIndirimMetin:(s.indirim/100).toFixed(2);
    for(const [id,v] of [['tp-brut',s.brut],['tp-indirim',s.indirim],['tp-net',s.net]]) {const el=document.getElementById(id);if(el)el.textContent=hdPara(v);}
  } else { for(const id of ['tp-indirim','tp-net']){const el=document.getElementById(id);if(el)el.textContent='—';} }
  const h=document.getElementById('tp-hata'),b=document.getElementById('tp-onay');if(h)h.textContent=hata;if(b)b.disabled=!!hata||!_tpKalemler.length;
}
document.addEventListener('scroll',e=>{if(e.target?.id==='tp-tamekran')_tpPlanKaydir=e.target.scrollTop;else if(e.target?.id==='tp-islem-kaydir')_tpIslemKaydir=e.target.scrollTop;},true);
document.addEventListener('keydown',e=>{
  if(!_tpHedef || _hdMod!=='plan')return;
  const modal=document.querySelector('.tp-secim-pencere');if(!modal)return;
  if(e.key==='Escape'){e.preventDefault();_tpHedef=null;render();return;}
  if(e.key==='Tab') {const a=[...modal.querySelectorAll('button:not([disabled])')];if(!a.length)return;const first=a[0],last=a[a.length-1];if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}}
});
document.addEventListener('input',e=>{
  if (e.target?.id!=='tp-yuzde' && e.target?.id!=='tp-tutar') return;
  _tpIndirimTip=e.target.id==='tp-yuzde'?'yuzde':'tutar';_tpIndirimMetin=e.target.value;
  tpEkranYenile(e.target.id);
});
function tpAction(action,el,event) {
  if (!action.startsWith('tp-')) return false;
  if (!state.adminLoggedIn || !window.fb?.getCurrentUser?.()?.isAdmin || !_tpHasta || _tpHasta!==_hdHasta || _hdMod!=='plan') {alert('Yönetici oturumu veya hasta dosyası doğrulanamadı.');return true;}
  if (_hdMesgul) return true;
  const plan=document.getElementById('tp-tamekran'), islemler=document.getElementById('tp-islem-kaydir');
  if(plan) _tpPlanKaydir=plan.scrollTop; if(islemler) _tpIslemKaydir=islemler.scrollTop;
  if(action==='tp-iptal'){if(_tpKalemler.length && !confirm('Kaydedilmemiş plan değişikliklerinden vazgeçilsin mi?'))return true;tpTemizle();_hdMod='dosya';render();return true;}
  if(action==='tp-eksik-mod'){_tpEksikMod=!_tpEksikMod;_tpHedef=null;render();return true;}
  if(action==='tp-eksik-geri'){const n=Number(el.dataset.dis);if(TP_DISLER.includes(n)&&_tpEksik.delete(n))render();return true;}
  if(action==='tp-eksik-temizle'){if(_tpEksik.size&&confirm('Tüm eksik diş işaretleri kaldırılsın mı?')){_tpEksik.clear();render();}return true;}
  if(action==='tp-paylas'){
    try{
      if(!_tpKalemler.length)throw Error('Paylaşmak için önce plana işlem ekleyin.');
      const p=(typeof _hdHastalar!=='undefined'?_hdHastalar:[]).find(x=>x.id===_tpHasta), h=tpHesapla(_tpKalemler,_tpIndirimTip,_tpIndirimMetin);
      tpWaAc(p?.telefon,tpWhatsappMetni(p,{kalemler:_tpKalemler,brut:h.brut,indirim:h.indirim,net:h.net,tarih:_tpTarih,eksik:tpEksikListe()}));
    }catch(e){alert(e.message);}
    return true;
  }
  if(action==='tp-dis-sec' || action==='tp-numara-sec') {
    const n=Number(action==='tp-dis-sec'?el.dataset.dis:document.getElementById('tp-dis-numara')?.value);
    if(!TP_DISLER.includes(n)){alert('Önce geçerli bir diş numarası seçin.');return true;}
    if(action==='tp-dis-sec' && _tpEksikMod){if(_tpEksik.has(n))_tpEksik.delete(n);else _tpEksik.add(n);render();return true;}
    if(action==='tp-dis-sec' && event?.ctrlKey){
      try {
        const ad=_tpIslem, fiyat=hdFiyatlar()[ad];
        if(!ad || fiyat===undefined)throw Error('Önce bir işlem seçin.');
        const tur=tpIslemKapsami(ad);
        if(tur==='tum-otomatik')throw Error('Bu işlem tüm ağıza uygulanır; diş başına tekrar eklenemez.');
        const kapsam=tur==='cene'?(n<30?'ust':'alt'):'dis', dis=kapsam==='dis'?n:null;
        const onceki=_tpKalemler;_tpKalemler=tpKalemEkle(_tpKalemler,ad,kapsam,dis,hdKurus(String(fiyat)));
        tpAnimBaslat(_tpKalemler[_tpKalemler.length-1],onceki);_tpHedef=null;render();
      }catch(e){alert(e.message);}return true;
    }
    _tpHedef={kapsam:'dis',dis:n};render();return true;
  }
  if(action==='tp-hedef-cene') {
    const kapsam=el.dataset.kapsam;if(!['ust','alt','tum'].includes(kapsam))return true;
    _tpHedef={kapsam,dis:null};render();return true;
  }
  if(action==='tp-secim-kapat'){_tpHedef=null;render();return true;}
  if(action==='tp-islem-uygula') {
    try {
      if(!_tpHedef) throw Error('Önce bir diş veya çene seçin.');
      const ad=el.dataset.islem||'',fiyat=hdFiyatlar()[ad];if(fiyat===undefined)throw Error('İşlem fiyatı bulunamadı.');
      let kapsam=_tpHedef.kapsam,dis=_tpHedef.dis;const tur=tpIslemKapsami(ad);
      if(tur==='dis' && kapsam!=='dis')throw Error('Köprü için her dişi ayrı seçin; ücret diş başına hesaplanır.');
      if(tur==='tum-otomatik'){kapsam='tum';dis=null;}
      else if(tur==='cene') {
        if(kapsam==='dis'){if(!TP_DISLER.includes(Number(dis)))throw Error('Geçerli diş seçin.');kapsam=Number(dis)<30?'ust':'alt';dis=null;}
        if(kapsam!=='ust' && kapsam!=='alt')throw Error('Bu işlem için üst veya alt çeneyi ayrı seçin.');
      }
      const onceki=_tpKalemler;_tpKalemler=tpKalemEkle(_tpKalemler,ad,kapsam,dis,hdKurus(String(fiyat)));
      tpAnimBaslat(_tpKalemler[_tpKalemler.length-1],onceki);_tpIslem=ad;_tpHedef=null;render();
    }catch(e){alert(e.message);}return true;
  }
  if(action==='tp-islem'){
    const secim=el.dataset.islem||'', fiyat=hdFiyatlar()[secim];
    if(fiyat===undefined){alert('İşlem fiyatı bulunamadı.');return true;}
    _tpIslem=secim;
    if(tpIslemKapsami(secim)==='tum-otomatik' && !_tpKalemler.some(k=>k.islem===secim && k.kapsam==='tum')) {
      try{_tpKalemler=tpKalemEkle(_tpKalemler,secim,'tum',null,hdKurus(String(fiyat)));}
      catch(e){alert('Tüm ağıza eklenemedi: '+e.message);}
    }
    render();return true;
  }
  if(action==='tp-ekle'){
    try {
      const fiyat=hdFiyatlar()[_tpIslem];if(fiyat===undefined)throw Error('Önce işlem seçin.');
      const tur=tpIslemKapsami(_tpIslem);let kapsam=el.dataset.kapsam, dis=el.dataset.dis;
      if(tur==='dis' && kapsam!=='dis')throw Error('Köprü için her dişi ayrı seçin; ücret diş başına hesaplanır.');
      if(tur==='tum-otomatik') {if(_tpKalemler.some(k=>k.islem===_tpIslem && k.kapsam==='tum'))throw Error('Bu işlem zaten tüm ağıza eklendi.');kapsam='tum';dis=null;}
      if(tur==='cene') {if(kapsam==='dis'){const n=Number(dis);if(!TP_DISLER.includes(n))throw Error('Geçerli diş seçin.');kapsam=n<30?'ust':'alt';dis=null;}if(kapsam!=='ust' && kapsam!=='alt')throw Error('Bu işlem için üst veya alt çeneyi ayrı seçin.');}
      _tpKalemler=tpKalemEkle(_tpKalemler,_tpIslem,kapsam,dis,hdKurus(String(fiyat)));render();
    }catch(e){alert(e.message);}return true;
  }
  if(action==='tp-sil'){const i=Number(el.dataset.index);if(Number.isInteger(i)&&i>=0&&i<_tpKalemler.length){tpAnimBaslat(_tpKalemler[i],_tpKalemler);_tpKalemler.splice(i,1);render();}return true;}
  if(action==='tp-onay'){
    if(_hdMesgul)return true;
    let h;try{if(!_tpKalemler.length)throw Error('Önce plana diş veya çene üzerinden işlem ekleyin.');if(!_hdOlayHazir)throw Error('Hasta hareketleri sunucudan doğrulanmadı.');h=tpHesapla(_tpKalemler,_tpIndirimTip,_tpIndirimMetin);}catch(e){alert(e.message);return true;}
    // Önceden kaydedilmiş hareketler korunur; olası mükerrer borcu sessizce eklemeyin.
    const adNorm=x=>String(x||'').trim().toLocaleLowerCase('tr-TR');
    const cakisma=_hdOlaylar.some(o=>{
      if(o.id===_tpId) return false;
      let eski=[];
      if(o.tip==='tedavi_plani' && Array.isArray(o.kalemler)) eski=o.kalemler;
      else if(o.tip==='tedavi') {
        const alan=o.tumAgiz?TP_DISLER:(Array.isArray(o.disler)?o.disler.map(Number):[]);
        return _tpKalemler.some(k=>adNorm(k.islem)===adNorm(o.tedavi) && tpKapsamDisleri(k).some(n=>alan.includes(n)));
      }
      return eski.some(x=>_tpKalemler.some(k=>{try{return adNorm(k.islem)===adNorm(x.islem) && tpKapsamDisleri(k).some(n=>tpKapsamDisleri(x).includes(n));}catch(_){return false;}}));
    });
    if(cakisma && !confirm('Bu hastada aynı diş/çene ve işlem için önceden kayıt var. Yeni plan tutarı eski kayda EKLENİR ve iki kez sayılabilir. Kayıtları kontrol ettiniz mi; yine de devam edilsin mi?'))return true;
    if(_tpDuzenle && !confirm('Plan tutarı değişebilir. Önceki ödemeler aynı kalacak; devam edilsin mi?'))return true;
    const hasta=_tpHasta, id=_tpId, rev=_tpRev, isEdit=_tpDuzenle;
    const veri={tip:'tedavi_plani',kalemler:_tpKalemler.map(k=>({...k})),brutKurus:h.brut,indirimKurus:h.indirim,indirimTip:_tpIndirimTip,indirimDeger:h.deger,kurus:h.net,tarih:_tpTarih,eksikDisler:tpEksikListe()};
    _hdMesgul=true;el.disabled=true;
    Promise.resolve().then(()=>isEdit?window.fb.hdPlanGuncelle(hasta,id,rev,veri):window.fb.hdPlanEkle(hasta,id,veri)).then(()=>{
      tpEskiEksikleriTemizle(hasta);
      if(_hdHasta===hasta){
        // Sunucunun transaction onayından sonra eski snapshot yeni planı geçici olarak geri almasın.
        const i=_hdOlaylar.findIndex(x=>x.id===id), once=i>=0?_hdOlaylar[i]:{};
        const kayit={...once,...veri,id,rev:isEdit?rev+1:1,zaman:once.zaman||new Date().toISOString()};
        _hdOnaylananPlanlar.set(id,kayit);if(i>=0)_hdOlaylar[i]=kayit;else _hdOlaylar.push(kayit);
        tpTemizle();_hdMod='dosya';
        try{render();}catch(hata){console.error('Kaydedilen plan ekranı güncellenemedi',hata);alert('Plan sunucuya kaydedildi; görüntüyü yenilemek için sayfayı yenileyin.');return;}
      }
      alert('Tedavi planı sunucuya kaydedildi.');
    }).catch(e=>{alert('Plan kaydedilemedi: '+(e?.message||'Bağlantı hatası')+' Değişiklikler bu ekranda korunuyor; önce hasta dosyasındaki planları kontrol edin.');}).finally(()=>{_hdMesgul=false;el.disabled=false;});
    return true;
  }
  return true;
}
