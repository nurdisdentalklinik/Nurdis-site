/* Hasta bazlı tedavi planı. İşlem fiyatları yöneticiye özel dosyada
   hesaplanır; plan oluşturmak yapılan tedavi veya tahsilat iddiası değildir. */
const TP_DISLER = [18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28,48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38];
let _tpHasta='', _tpId='', _tpRev=0, _tpDuzenle=false, _tpIslem='', _tpKalemler=[], _tpIndirimTip='yuzde', _tpIndirimMetin='0', _tpTarih='';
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
  _tpHasta=_hdHasta; _tpIslem=''; _tpTarih=plan?.tarih||tpBugun();
  if (plan) {
    try { tpDogrula(plan); } catch(e) { alert('Plan açılamadı: '+e.message); return; }
    _tpId=plan.id; _tpRev=Number(plan.rev)||1; _tpDuzenle=true;
    _tpKalemler=plan.kalemler.map(x=>({...x})); _tpIndirimTip=plan.indirimTip; _tpIndirimMetin=(plan.indirimDeger/100).toFixed(2);
  } else {
    _tpId=window.fb.hdYeniPlanId(_tpHasta); _tpRev=0; _tpDuzenle=false;
    _tpKalemler=[]; _tpIndirimTip='yuzde'; _tpIndirimMetin='0';
  }
  _hdMod='plan'; render();
}
function tpTemizle() { _tpHasta='';_tpId='';_tpRev=0;_tpDuzenle=false;_tpIslem='';_tpKalemler=[];_tpIndirimTip='yuzde';_tpIndirimMetin='0';_tpTarih=''; }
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
function tpRender(p) {
  const all=[[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28],[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]];
  let sonuc, hata='';try{sonuc=tpHesapla(_tpKalemler,_tpIndirimTip,_tpIndirimMetin);}catch(e){hata=e.message;let brut=0;try{brut=tpBrut(_tpKalemler);}catch(_){}sonuc={brut,indirim:0,net:0};}
  const fiyatlar=hdFiyatlar(), yuzde=_tpIndirimTip==='yuzde'?_tpIndirimMetin:(sonuc.brut?(sonuc.indirim/sonuc.brut*100).toFixed(2):'0'), tutar=_tpIndirimTip==='tutar'?_tpIndirimMetin:(sonuc.indirim/100).toFixed(2);
  return `<style>
    .tp-duzen{display:grid;grid-template-columns:minmax(0,1fr) minmax(132px, .55fr);gap:10px;align-items:start}.tp-disler{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}.tp-dis{border:1px solid #80cbc4;border-radius:9px;background:#e0f2f1;color:#004d40;padding:8px 2px;min-height:43px;cursor:pointer;font-weight:700}.tp-dis.secili{background:#a5d6a7;border:2px solid #2e7d32;color:#14551a}.tp-islem{display:block;width:100%;border:1px solid #b2dfdb;border-radius:9px;background:#fff;padding:8px 5px;margin:0 0 5px;text-align:left;font-size:11px;cursor:pointer}.tp-islem.aktif{background:#00695c;color:#fff;border-color:#004d40}.tp-cene{border:1px solid #9575cd;border-radius:8px;background:#ede7f6;color:#4527a0;padding:7px;font-size:11px;font-weight:700;cursor:pointer}.tp-satir{display:flex;align-items:center;gap:7px;padding:7px 0;border-bottom:1px solid #dce5e2}.tp-sil{border:0;border-radius:8px;background:#ffebee;color:#b71c1c;padding:8px;cursor:pointer}@media(min-width:700px){.tp-disler{grid-template-columns:repeat(8,minmax(0,1fr));}}

    .tp-ikon{display:inline-block;flex:none;width:24px;height:24px;vertical-align:middle}.tp-cene{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:48px;background:#e6f4ed;border-color:#a5d1c0;color:#215c50;border-radius:12px}.tp-cene .tp-ikon{width:37px;height:37px;border-radius:11px;background:#f8fffc;box-shadow:inset 0 0 0 1px #cbe5d9}.tp-cene.tp-tum{margin-top:10px;width:100%;background:#d8f1e9;border-color:#8dc5b3;color:#14594f}.tp-cene.tp-tum .tp-ikon{width:43px;height:43px}.tp-dis{display:flex;align-items:center;justify-content:center;gap:2px}.tp-dis .tp-ikon{width:18px;height:18px}.tp-dis{font-size:11px}.tp-dis:focus-visible,.tp-cene:focus-visible,.tp-islem:focus-visible,.tp-sil:focus-visible{outline:3px solid #1a7467;outline-offset:2px}.tp-baslik-ikon{width:32px;height:32px;margin-right:5px}.tp-sil{display:inline-flex;align-items:center;gap:2px}.tp-sil .tp-ikon{width:21px;height:21px}
  </style><div class="card p4 mb3" style="border:1px solid #80cbc4;background:linear-gradient(140deg,#f0faf8,#f5f2ff);">
    <button data-action="tp-iptal">← Dosyaya dön</button><h3 style="color:#00695c;">${tpSimge('dis')} Tedavi Planı · ${_hdEscape(p.ad)} ${_hdEscape(p.soyad)}</h3>
    <p class="footnote">Önce sağdan işlemi seç, sonra her dişe veya çene simgesine dokun. Her dokunuş bir satır ekler; kaydedilmemiş plan sayfa yenilenirse kaybolur.</p>
    <div class="tp-duzen"><div>
      ${all.map((row,i)=>`<div style="display:flex;flex-wrap:wrap;gap:4px;justify-content:space-between;align-items:center;margin:9px 0 5px;"><b style="font-size:12px;">${i?'Alt çene':'Üst çene'}</b><button class="tp-cene" data-action="tp-ekle" data-kapsam="${i?'alt':'ust'}">${tpSimge(i?'alt':'ust')} <span>${i?'Alt çene':'Üst çene'} ekle</span></button></div><div class="tp-disler">${row.map(n=>`<button class="tp-dis ${_tpKalemler.some(k=>k.islem===_tpIslem && tpKapsamDisleri(k).includes(n))?'secili':''}" data-action="tp-ekle" data-kapsam="dis" data-dis="${n}" aria-label="${n} numaralı dişe seçili işlemi ekle">${tpSimge('dis')} <span>${n}</span></button>`).join('')}</div>`).join('')}
      <button class="tp-cene tp-tum" data-action="tp-ekle" data-kapsam="tum">${tpSimge('tum')} <span>Tüm çene / ağız ekle</span></button>
    </div><div><b style="font-size:12px;color:#004d40;">İşlemler</b><p style="font-size:10px;color:#607d8b;margin:3px 0 7px;">${_tpIslem?'Seçili: '+_hdEscape(_tpIslem):'Önce işlem seç'}</p><div style="max-height:470px;overflow:auto;">${Object.entries(fiyatlar).map(([ad,fiyat])=>`<button class="tp-islem ${ad===_tpIslem?'aktif':''}" data-action="tp-islem" data-islem="${_hdAttr(ad)}">${_hdEscape(ad)}<br/><span style="font-size:10px;">${hdPara(Math.round(Number(fiyat)*100))}</span></button>`).join('')}</div></div></div>
    <h4 style="margin:16px 0 6px;">${tpSimge('liste')} Tedavi listesi (${_tpKalemler.length})</h4>
    ${_tpKalemler.map((k,i)=>`<div class="tp-satir"><span style="flex:1;font-size:11px;"><b>${_hdEscape(k.islem)}</b><br>${_hdEscape(tpKapsamAd(k))} · ${hdPara(k.birimKurus)}</span><button class="tp-sil" data-action="tp-sil" data-index="${i}" aria-label="${_hdAttr(k.islem)} satırını sil">${tpSimge('sil')} Sil</button></div>`).join('')||'<p class="footnote">Henüz işlem eklenmedi; diş veya çene seçmeden tutar eklenmez.</p>'}
    <div style="margin-top:12px;padding:10px;border-radius:10px;background:#fff;">
      <p style="margin:0 0 6px;font-weight:700;">Ara toplam: <span id="tp-brut">${hdPara(sonuc.brut)}</span></p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;"><label style="font-size:11px;">İndirim %<input class="input" id="tp-yuzde" inputmode="decimal" value="${_hdAttr(yuzde)}"/></label><label style="font-size:11px;">İndirim ₺<input class="input" id="tp-tutar" inputmode="decimal" value="${_hdAttr(tutar)}"/></label></div>
      <p style="font-size:11px;margin:8px 0;">İndirim: <b id="tp-indirim">${hdPara(sonuc.indirim)}</b></p><p style="font-size:15px;color:#00695c;font-weight:800;margin:4px 0;">Plan toplamı: <span id="tp-net">${hdPara(sonuc.net)}</span></p>
      <p id="tp-hata" role="status" style="font-size:11px;color:#b71c1c;">${_hdEscape(hata)}</p><p class="footnote">Bu özel hasta planıdır. Onaylanan plan tutarı hasta bakiyesine eklenir; işlemler tamamlandı sayılmaz. Çene seçimi tek satır ve tek fiyat ekler.</p>
      <button class="btn-primary" data-action="tp-onay" id="tp-onay" ${hata||!_tpKalemler.length?'disabled':''}>💾 ${_tpDuzenle?'Planı Güncelle':'Planı Onayla ve Kaydet'}</button>
    </div></div>`;
}
function tpEkranYenile(duzenlenen) {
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
document.addEventListener('input',e=>{
  if (e.target?.id!=='tp-yuzde' && e.target?.id!=='tp-tutar') return;
  _tpIndirimTip=e.target.id==='tp-yuzde'?'yuzde':'tutar';_tpIndirimMetin=e.target.value;
  tpEkranYenile(e.target.id);
});
function tpAction(action,el) {
  if (!action.startsWith('tp-')) return false;
  if (!state.adminLoggedIn || !window.fb?.getCurrentUser?.()?.isAdmin || !_tpHasta || _tpHasta!==_hdHasta || _hdMod!=='plan') {alert('Yönetici oturumu veya hasta dosyası doğrulanamadı.');return true;}
  if (_hdMesgul) return true;
  if(action==='tp-iptal'){if(_tpKalemler.length && !confirm('Kaydedilmemiş plan değişikliklerinden vazgeçilsin mi?'))return true;tpTemizle();_hdMod='dosya';render();return true;}
  if(action==='tp-islem'){_tpIslem=el.dataset.islem||'';render();return true;}
  if(action==='tp-ekle'){
    try {const fiyat=hdFiyatlar()[_tpIslem];if(fiyat===undefined)throw Error('Önce sağdaki listeden bir işlem seçin.');_tpKalemler=tpKalemEkle(_tpKalemler,_tpIslem,el.dataset.kapsam,el.dataset.dis,hdKurus(String(fiyat)));render();}catch(e){alert(e.message);}return true;
  }
  if(action==='tp-sil'){const i=Number(el.dataset.index);if(Number.isInteger(i)&&i>=0&&i<_tpKalemler.length){_tpKalemler.splice(i,1);render();}return true;}
  if(action==='tp-onay'){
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
    const veri={tip:'tedavi_plani',kalemler:_tpKalemler.map(k=>({...k})),brutKurus:h.brut,indirimKurus:h.indirim,indirimTip:_tpIndirimTip,indirimDeger:h.deger,kurus:h.net,tarih:_tpTarih};
    _hdMesgul=true;el.disabled=true;
    Promise.resolve().then(()=>isEdit?window.fb.hdPlanGuncelle(hasta,id,rev,veri):window.fb.hdPlanEkle(hasta,id,veri)).then(()=>{if(_hdHasta===hasta){tpTemizle();_hdMod='dosya';render();}alert('Tedavi planı kaydedildi.');}).catch(e=>{alert('Plan kaydedilemedi: '+(e?.message||'Bağlantı hatası')+' Tekrar denemeden önce hasta dosyasındaki planları kontrol edin.');}).finally(()=>{_hdMesgul=false;el.disabled=false;});
    return true;
  }
  return true;
}
