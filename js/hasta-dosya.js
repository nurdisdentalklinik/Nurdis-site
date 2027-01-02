/* Klinik hasta dosyaları — yöneticiye özel. Bu modül kişisel veriyi
   localStorage'a, halka açık belgeye veya URL'ye yazmaz. */
let _hdHastalar = [], _hdArsiv = [], _hdOlaylar = [], _hdDosyalar = [];
let _hdListeDurdur = null, _hdOlayDurdur = null, _hdDosyaDurdur = null;
let _hdHata = "", _hdMesgul = false, _hdHasta = "", _hdMod = "liste", _hdEditOlay = "", _hdOlayHazir = false;
let _hdDosyaBaglami = '', _hdSeciliDosyalar = {}, _hdNoIslemde = new Set(), _hdOnaylananPlanlar = new Map();
// Dış Firestore güncellemeleri sayfayı yeniden çizdiğinde yazılan formu koru.
function hdGirdiYakala() {
  const marker=document.getElementById('hd-context'),root=document.getElementById('screen');
  if (!marker || !root) return null;
  const baglam=marker.value, values=[];
  if (_hdDosyaBaglami!==baglam) { _hdDosyaBaglami=baglam; _hdSeciliDosyalar={}; }
  root.querySelectorAll('input,textarea,select').forEach(el=>{
    const key=el.id || (el.name ? el.name+':'+el.value : ''); if(!key || el.id==='hd-context')return;
    if(el.type==='file') { if(el.files?.[0]) _hdSeciliDosyalar[key]=el.files[0]; return; }
    values.push({key,checked:el.type==='checkbox'||el.type==='radio',value:el.type==='checkbox'||el.type==='radio'?el.checked:el.value});
  });
  return {baglam,values};
}
function hdGirdiGeriYukle(kayit) {
  const marker=document.getElementById('hd-context'),root=document.getElementById('screen');
  if(!kayit || !marker || !root || marker.value!==kayit.baglam)return;
  const map=new Map(kayit.values.map(x=>[x.key,x]));
  root.querySelectorAll('input,textarea,select').forEach(el=>{
    const key=el.id || (el.name ? el.name+':'+el.value : ''),v=map.get(key);
    if(!v || el.type==='file')return; if(v.checked)el.checked=v.value;else el.value=v.value;
  });
  hdDisSecimYenile();
  if(typeof hdHastaAramaYenile==='function')hdHastaAramaYenile();
}
function hdSeciliDosya(id) {
  const marker=document.getElementById('hd-context');
  return document.getElementById(id)?.files?.[0] || (marker && marker.value===_hdDosyaBaglami ? _hdSeciliDosyalar[id] : null);
}
const _hdEscape = x => escapeHtml(String(x == null ? "" : x));
const _hdAttr = x => escapeAttr(String(x == null ? "" : x));
function hdFiyatlar() {
  return Object.fromEntries(Object.entries({"Muayene":0,"Dolgu":2000,"Kanal Tedavisi":4000,"İmplant":15000,"Zirkonyum Kaplama":5000,"Diş Beyazlatma":3000,"Ortodonti":25000,"Protez":12000,"Diş Taşı Temizliği":1000,"Diş Çekimi":1500,"Köprü":8000,"Lamine Veneer":6000,"Şeffaf Plak":20000,"Cerrahi Çekim":3000,...(state.treatmentPrices||{})}).filter(([,fiyat])=>fiyat!==null));
}
// Listeden tedavi seçilince fiyat alanı dolar; hekim daha sonra değiştirebilir.
document.addEventListener('change', e => {
  if (e.target?.id === 'hd-tumagiz') {
    document.querySelectorAll('input[name="hd-dis"]').forEach(kutu => { kutu.checked = e.target.checked; });
    hdDisSecimYenile();
    return;
  }
  if (e.target?.name === 'hd-dis') {
    const tum = document.getElementById('hd-tumagiz');
    if (tum && tum.checked && !e.target.checked) tum.checked = false;
    hdDisSecimYenile();
    return;
  }
  if (e.target?.type==='file' && /^hd-(foto|pdf)$/.test(e.target.id)) { const marker=document.getElementById('hd-context'); if(marker) { if(_hdDosyaBaglami!==marker.value){_hdDosyaBaglami=marker.value;_hdSeciliDosyalar={};} if(e.target.files?.[0])_hdSeciliDosyalar[e.target.id]=e.target.files[0];else delete _hdSeciliDosyalar[e.target.id]; } }
  if (e.target?.id !== 'hd-tedavi' || _hdEditOlay) return;
  const f=hdFiyatlar(), name=e.target.value, alan=document.getElementById('hd-tutar');
  if (alan && Object.prototype.hasOwnProperty.call(f,name) && Number.isFinite(Number(f[name]))) alan.value=String(f[name]);
});
function hdPara(n) { return '₺' + (Number(n || 0) / 100).toLocaleString('tr-TR', {minimumFractionDigits:2, maximumFractionDigits:2}); }
function hdKurus(v) {
  const x = String(v || '').trim().replace(',', '.');
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(x)) throw Error('Geçerli bir tutar girin.');
  const a=x.split('.'), k=Number(a[0])*100+Number((a[1]||'').padEnd(2,'0'));
  if (!Number.isSafeInteger(k)) throw Error('Tutar çok büyük.');
  return k;
}
function hdZaman(o) {
  const d = o && o.sunucuZamani && typeof o.sunucuZamani.toDate === 'function' ? o.sunucuZamani.toDate() : new Date(o?.zaman || '');
  return Number.isNaN(d.getTime()) ? 'Tarih bilinmiyor' : d.toLocaleString('tr-TR');
}
function hdToplam(olaylar) {
  let tutar=0, odeme=0;
  for (const o of olaylar || []) {
    if (o.tip !== 'tedavi' && o.tip !== 'tedavi_plani' && o.tip !== 'odeme') continue;
    if (o.tip==='tedavi_plani') {
      if (typeof tpDogrula !== 'function') throw Error('Tedavi planı modülü yüklenemedi.');
      tpDogrula(o);
    }
    if (!Number.isSafeInteger(o.kurus) || o.kurus < 0 || (o.tip==='odeme' && o.kurus===0)) throw Error('Mali harekette geçersiz tutar var.');
    if (o.tip === 'tedavi' || o.tip === 'tedavi_plani') tutar += o.kurus;
    if (o.tip === 'odeme') odeme += o.kurus;
    if (!Number.isSafeInteger(tutar) || !Number.isSafeInteger(odeme)) throw Error('Mali toplam sınırı aşıldı.');
  }
  return {tutar, odeme, kalan:tutar-odeme};
}
// v140: Ödeme bilgisi WhatsApp mesajı (yalnız bu dosyadaki hareketler).
function hdOdemeMetni(p, olaylar) {
  const t=hdToplam(olaylar);
  const tarih=o=>{const d=o?.sunucuZamani?.toDate?o.sunucuZamani.toDate():new Date(o?.zaman||'');return Number.isNaN(d.getTime())?'Tarih bilinmiyor':d.toLocaleDateString('tr-TR');};
  const odemeler=(olaylar||[]).filter(o=>o.tip==='odeme').sort((a,b)=>String(a.zaman||'').localeCompare(String(b.zaman||'')));
  return ['*Diş Hekimi Ramazan Dağ*','*Ödeme Bilgisi*','Hasta: '+[p?.ad,p?.soyad].filter(Boolean).join(' ')+(p?.hastaNo?' (No: '+p.hastaNo+')':''),'Tarih: '+new Date().toLocaleDateString('tr-TR'),'',
    'Tedavi / plan toplamı: '+hdPara(t.tutar),'Ödenen: '+hdPara(t.odeme),'*Kalan: '+hdPara(t.kalan)+'*',
    ...(odemeler.length?['','Ödemeler:',...odemeler.map(o=>'• '+tarih(o)+' — '+hdPara(o.kurus))]:[]),'','Diş Hekimi Ramazan Dağ · 0505 105 03 02'].join('\n');
}
function hdCizimGuncelle() {
  if (state.screen !== 'admin-panel' || state.adminTab !== 'patient-files') return;
  const aktif = document.activeElement;
  if (aktif && /^(INPUT|TEXTAREA|SELECT)$/.test(aktif.tagName)) return;
  render();
}
function hdBaslat() {
  if (_hdListeDurdur || !window.fb?.hdHastalariDinle) return;
  _hdListeDurdur = window.fb.hdHastalariDinle(items => {
    _hdHastalar=items.filter(p=>p.arsivli!==true); _hdArsiv=items.filter(p=>p.arsivli===true);
    if (_hdHasta && _hdArsiv.some(p=>p.id===_hdHasta)) {
      if(_hdOlayDurdur)_hdOlayDurdur(); if(_hdDosyaDurdur)_hdDosyaDurdur();
      _hdOlayDurdur=_hdDosyaDurdur=null; _hdHasta=''; _hdMod='liste'; _hdOlaylar=[]; _hdDosyalar=[]; _hdOlayHazir=false;
      if(typeof hbTemizle==='function')hbTemizle(); if(typeof tpTemizle==='function')tpTemizle();
    }
    _hdHata=''; hdCizimGuncelle(); if(typeof rvHastaListeYenile==='function')rvHastaListeYenile(); hdEksikNumaralariAta(_hdHastalar);
  }, err => { _hdHata='Hasta listesi okunamadı: '+(err?.message||'bağlantı hatası'); hdCizimGuncelle(); });
}
// Eski kayıtları isimle eşleştirmeden, aynı belgeye güvenli şekilde numaralandır.
function hdEksikNumaralariAta(items) {
  if(!state.adminLoggedIn || typeof window.fb?.hdHastaNoAta!=='function')return;
  for(const p of items) {
    if(/^\d{5}$/.test(String(p.hastaNo||'')) || _hdNoIslemde.has(p.id))continue;
    _hdNoIslemde.add(p.id);
    Promise.resolve(window.fb.hdHastaNoAta(p.id)).catch(()=>{
      _hdHata='Bazı eski hastalara numara atanamadı; bağlantıyı kontrol edip yeniden açın.';
      hdCizimGuncelle();
    });
  }
}
function hdHastaAramaYenile() {
  const q=(document.getElementById('hd-hasta-ara')?.value||'').trim().toLocaleLowerCase('tr-TR');
  document.querySelectorAll('[data-hd-arama]').forEach(el=>{el.hidden=!!q && !el.dataset.hdArama.toLocaleLowerCase('tr-TR').includes(q);});
}
document.addEventListener('input',e=>{if(e.target?.id==='hd-hasta-ara')hdHastaAramaYenile();});
function hdKapat() {
  for (const f of [_hdListeDurdur,_hdOlayDurdur,_hdDosyaDurdur]) { try { if(f) f(); } catch(e){} }
  _hdListeDurdur=_hdOlayDurdur=_hdDosyaDurdur=null;
  _hdHastalar=[]; _hdArsiv=[]; _hdOlaylar=[]; _hdDosyalar=[]; _hdHata=''; _hdHasta=''; _hdMod='liste'; _hdEditOlay=''; _hdOlayHazir=false; _hdSeciliDosyalar={}; _hdDosyaBaglami=''; _hdNoIslemde.clear(); _hdOnaylananPlanlar.clear();
  try { if(typeof tpTemizle==='function') tpTemizle(); } catch(e) {}
  try { if(typeof hbTemizle==='function') hbTemizle(); } catch(e) {}
}
function hdAc(id) {
  if (_hdArsiv.some(p=>p.id===id)) { _hdHasta=''; _hdMod='arsiv'; alert('Bu hasta dosyası arşivde. Açmak için önce geri getirin.'); return; }
  if (_hdOlayDurdur) _hdOlayDurdur(); if (_hdDosyaDurdur) _hdDosyaDurdur();
  if(_hdHasta!==id)_hdOnaylananPlanlar.clear();
  _hdHasta=id; _hdMod='dosya'; _hdOlaylar=[]; _hdDosyalar=[]; _hdEditOlay=''; _hdHata=''; _hdOlayHazir=false;
  if(typeof hbHastaDegistir==='function')hbHastaDegistir(id);
  _hdOlayDurdur=window.fb.hdOlaylariDinle(id, (items,sunucudan)=>{if(_hdHasta!==id)return;_hdOlaylar=items.slice();
    for(const [planId,kayit] of _hdOnaylananPlanlar){
      const i=_hdOlaylar.findIndex(x=>x.id===planId), gelen=i<0?null:_hdOlaylar[i];
      if(gelen && (Number(gelen.rev)||1)>=kayit.rev && sunucudan)_hdOnaylananPlanlar.delete(planId);
      else if(!gelen || (Number(gelen.rev)||1)<kayit.rev){if(i<0)_hdOlaylar.push(kayit);else _hdOlaylar[i]=kayit;}
    }
    _hdOlayHazir=!!sunucudan;hdCizimGuncelle();}, e=>{if(_hdHasta!==id)return;_hdOlayHazir=false;_hdHata='İşlemler okunamadı: '+(e?.message||'bağlantı hatası');hdCizimGuncelle();});
  _hdDosyaDurdur=window.fb.hdDosyalariDinle(id, items=>{if(_hdHasta!==id)return;_hdDosyalar=items;hdCizimGuncelle();}, e=>{if(_hdHasta!==id)return;_hdHata='Dosyalar okunamadı: '+(e?.message||'bağlantı hatası');hdCizimGuncelle();});
}
function hdDisSecimYenile() {
  const ozet=document.getElementById('hd-dis-ozet');
  if (!ozet) return;
  const disler=Array.from(document.querySelectorAll('input[name="hd-dis"]:checked')).map(el=>el.value);
  const tum=document.getElementById('hd-tumagiz');
  ozet.textContent = tum?.checked ? 'Tüm ağız seçildi (32 diş)' : disler.length ? disler.length + ' diş seçildi: ' + disler.join(', ') : 'Henüz diş seçilmedi';
}
function hdDisler(secili) {
  const all=[[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28],[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]];
  const tum=secili==='tum', secim=new Set(Array.isArray(secili)?secili.map(String):[]);
  const list=all.flat().filter(n=>tum||secim.has(String(n)));
  const ozet=tum?'Tüm ağız seçildi (32 diş)':list.length?list.length+' diş seçildi: '+list.join(', '):'Henüz diş seçilmedi';
  return `<style>
    .hd-dis-izgara{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:5px;margin:5px 0 10px;}
    .hd-dis-kutu{position:relative;display:block;min-width:0;cursor:pointer;}
    .hd-dis-kutu input{position:absolute;opacity:.01;width:1px;height:1px;}
    .hd-dis-kutu span{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:47px;border:1px solid #b0bec5;border-radius:9px;background:#fff;font-size:13px;color:#37474f;}
    .hd-dis-kutu input:checked + span{background:#c8e6c9;border:2px solid #2e7d32;color:#14551a;font-weight:800;}
    .hd-dis-kutu input:focus-visible + span{outline:3px solid #0b6e86;outline-offset:2px;}
  </style>
  <p style="font-size:12px;font-weight:700;margin:10px 0 4px;">🦷 Diş seçimi (FDI)</p>
  <p style="font-size:11px;color:#455a64;margin:0 0 5px;">Birden fazla dişe dokunabilirsiniz. Seçilen dişler yeşil görünür.</p>
  ${all.map((row,i)=>`<div role="group" aria-label="${i===0?'Üst':'Alt'} çene"><p style="font-size:10px;font-weight:700;margin:7px 0 0;">${i===0?'Üst çene':'Alt çene'}</p><div class="hd-dis-izgara">${row.map(n=>`<label class="hd-dis-kutu"><input type="checkbox" name="hd-dis" value="${n}" aria-label="${n} numaralı diş" ${tum||secim.has(String(n))?'checked':''}/><span>🦷<b>${n}</b></span></label>`).join('')}</div></div>`).join('')}
  <label style="font-size:12px;display:flex;align-items:center;gap:7px;margin:8px 0;"><input type="checkbox" id="hd-tumagiz" ${tum?'checked':''}/> Tüm ağzı seç</label>
  <p id="hd-dis-ozet" aria-live="polite" style="font-size:11px;font-weight:700;color:#1b5e20;margin:4px 0 10px;">${ozet}</p>`;
}
// Klinik formu için yapay zekâ ile üretilmiş, yerel ve kişisel veri içermeyen simgeler.
function hdAlanSimge(tip) {
  const izinli=['kisi','kimlik','tarih','cinsiyet','meslek','telefon','eposta','fotograf','kaydet'];
  const ad=izinli.includes(tip)?tip:'kisi';
  return '<img class="hd-alan-ikon hd-gercekci-ikon" src="./assets/hasta-simge/'+ad+'.webp" alt="" aria-hidden="true" decoding="async" />';
}

function hdHastaForm(p) {
  const v = k => _hdAttr(p?.[k] || '');
  const etiket=(id,tip,yazi)=>`<label class="hd-alan-etiket" for="${id}"><span class="hd-ikon-kutu">${hdAlanSimge(tip)}</span><span>${yazi}</span></label>`;
  return `<div class="card p4 mb3 hd-hasta-form"><div class="hd-form-baslik"><span class="hd-form-amblem">${hdAlanSimge('kimlik')}</span><div><span class="hd-form-ustyazi">HASTA DOSYASI</span><h3>${p?'Hasta Bilgilerini Güncelle':'Yeni Hasta Kaydı'}</h3></div></div>
  <p class="footnote hd-form-bilgi">Bu bilgiler yalnızca yönetici dosyasında tutulur. Mevcut hasta hesaplarıyla otomatik eşleştirilmez.</p>
  ${etiket('hd-ad','kisi','Ad')}<input class="input" id="hd-ad" value="${v('ad')}" />
  ${etiket('hd-soyad','kisi','Soyad')}<input class="input" id="hd-soyad" value="${v('soyad')}" />
  ${etiket('hd-tc','kimlik','TC kimlik numarası (isteğe bağlı)')}<input class="input" id="hd-tc" inputmode="numeric" maxlength="11" value="${v('tc')}" />
  ${etiket('hd-dogum','tarih','Doğum tarihi')}<input class="input" id="hd-dogum" type="date" value="${v('dogum')}" />
  ${etiket('hd-cinsiyet','cinsiyet','Cinsiyet')}<select class="input" id="hd-cinsiyet"><option value="" disabled ${!['Kadın','Erkek'].includes(p?.cinsiyet)?'selected':''}>Seçiniz</option>${['Kadın','Erkek'].map(x=>`<option value="${x}" ${x===p?.cinsiyet?'selected':''}>${x}</option>`).join('')}</select>${p?.cinsiyet && !['Kadın','Erkek'].includes(p.cinsiyet)?'<p class="footnote">Önceki kayıt korunur; seçim yaparsanız güncellenir.</p>':''}
  ${etiket('hd-meslek','meslek','Meslek')}<input class="input" id="hd-meslek" value="${v('meslek')}" />
  ${etiket('hd-telefon','telefon','Telefon')}<input class="input" id="hd-telefon" type="tel" value="${v('telefon')}" />
  ${etiket('hd-eposta','eposta','E-posta')}<input class="input" id="hd-eposta" type="email" value="${v('eposta')}" />
  ${etiket('hd-foto','fotograf','Fotoğraf (isteğe bağlı)')}<input class="input" id="hd-foto" type="file" accept="image/jpeg,image/png,image/webp" />
  <button class="btn-primary hd-kaydet" data-action="hd-hasta-kaydet">${hdAlanSimge('kaydet')} Hasta Kaydet</button><button class="btn-primary hd-vazgec" data-action="hd-iptal">Vazgeç</button></div>`;
}

function renderHastaDosyalari() {
  if (!state.adminLoggedIn || !window.fb?.getCurrentUser?.()?.isAdmin) return '<p>Yönetici girişi gerekli.</p>';
  hdBaslat();
  let html = `<input type="hidden" id="hd-context" value="${_hdAttr(_hdMod+'|'+_hdHasta+'|'+_hdEditOlay)}"/>` + (_hdHata ? `<p style="color:#b71c1c;">${_hdEscape(_hdHata)}</p>` : '');
  if (_hdMod==='yeni' || _hdMod==='duzenle') return html + hdHastaForm(_hdMod==='duzenle'?_hdHastalar.find(p=>p.id===_hdHasta):null);
  if (_hdMod==='arsiv') return html + `<div class="card p4 mb3"><h3>Arşivlenmiş hasta dosyaları</h3><p class="footnote">Dosyalar ve ilişkili kayıtlar silinmez. Geri getirilen dosya tekrar hasta listesinde görünür.</p><label for="hd-hasta-ara">Hasta adı veya numarası</label><input id="hd-hasta-ara" class="input" placeholder="Ad, soyad veya 5 haneli numara"/><button data-action="hd-liste">← Hasta listesine dön</button></div>` + (_hdArsiv.map(p=>`<div class="card p3 mb2" data-hd-arama="${_hdAttr([p.ad,p.soyad,p.hastaNo].join(' '))}" style="display:flex;align-items:center;gap:10px;"><span style="flex:1;font-weight:700;">${_hdEscape(p.ad)} ${_hdEscape(p.soyad)}<br/><small>Hasta No: ${_hdEscape(p.hastaNo||'—')}</small></span><button type="button" data-action="hd-arsiv-geri" data-id="${_hdAttr(p.id)}">Geri getir</button></div>`).join('') || '<p class="footnote">Arşivde dosya yok.</p>');
  if (_hdMod==='liste') return html + `<div class="card p4"><h3>👤 Hasta ve Tedavileri</h3><p class="footnote">Eski kayıtlar isim benzerliğiyle otomatik birleştirilmez.</p><label for="hd-hasta-ara">Hasta adı veya numarası</label><input id="hd-hasta-ara" class="input" placeholder="Ad, soyad veya 5 haneli numara"/><button class="btn-primary" data-action="hd-yeni">+ Hasta Kaydet</button><button type="button" data-action="hd-arsiv-ac" style="margin-top:8px;">🗂️ Arşivlenmiş dosyalar (${_hdArsiv.length})</button></div>` + (_hdHastalar.map(p=>`<div class="card p3 mb2" data-hd-arama="${_hdAttr([p.ad,p.soyad,p.hastaNo].join(' '))}" style="display:flex;align-items:center;gap:10px;">${/^data:image\/(jpeg|png|webp);base64,/i.test(p.foto||'')?`<img src="${_hdAttr(p.foto)}" alt="" style="width:46px;height:46px;border-radius:50%;object-fit:cover;"/>`:''}<span style="flex:1;font-weight:700;">${_hdEscape(p.ad)} ${_hdEscape(p.soyad)}<br/><small>Hasta No: ${_hdEscape(p.hastaNo||'atanıyor')}</small></span><button data-action="hd-ac" data-id="${_hdAttr(p.id)}">📁 Dosya</button></div>`).join('')||'<p class="footnote">Henüz yeni hasta dosyası yok.</p>');
  const p=_hdHastalar.find(x=>x.id===_hdHasta);
  if (!p) return html+'<p class="footnote">Hasta yükleniyor veya bulunamadı.</p><button data-action="hd-liste">Listeye dön</button>';
  if (_hdMod==='plan') return html + (typeof tpRender==='function' ? tpRender(p) : '<p>Plan modülü yüklenemedi.</p>');
  let toplam={tutar:0,odeme:0,kalan:0}, maliHata='';
  try { toplam=hdToplam(_hdOlaylar); } catch(e) { maliHata=e.message || 'Mali hareket hatası'; }
  const edit=_hdOlaylar.find(x=>x.id===_hdEditOlay && x.tip==='tedavi');
  const metin=edit?.tedavi||'', tutar=edit ? (edit.kurus/100).toFixed(2) : '';
  return html+`<div class="card p4 mb3"><button data-action="hd-liste">← Hasta listesi</button> <button type="button" data-hr="yeni" data-ad="${_hdAttr([p.ad,p.soyad].filter(Boolean).join(' '))}" data-tel="${_hdAttr(p.telefon||'')}" style="border:1.5px solid #0b6e86;background:#fff;color:#0b6e86;border-radius:10px;padding:7px 12px;font-weight:800;cursor:pointer;">Hatırlatıcı kur</button><div style="display:flex;gap:10px;align-items:center;margin-top:10px;">${/^data:image\/(jpeg|png|webp);base64,/i.test(p.foto||'')?`<img src="${_hdAttr(p.foto)}" alt="Hasta fotoğrafı" style="width:65px;height:65px;border-radius:50%;object-fit:cover;"/>`:''}<div><h3 style="margin:0;">${_hdEscape(p.ad)} ${_hdEscape(p.soyad)}</h3><p class="footnote">Hasta No: ${_hdEscape(p.hastaNo||'atanıyor')} · TC: ${_hdEscape(p.tc||'—')} · Doğum: ${_hdEscape(p.dogum||'—')}</p><p class="footnote">${_hdEscape(p.telefon||'—')} · ${_hdEscape(p.eposta||'—')}</p><p class="footnote">${_hdEscape(p.cinsiyet||'—')} · ${_hdEscape(p.meslek||'—')}</p></div></div><button data-action="hd-hasta-duzenle">✏️ Hasta bilgilerini güncelle</button> <button type="button" data-action="hd-arsivle" style="margin-top:8px;color:#a52222;">🗂️ Dosyayı arşive kaldır</button></div>
  ${typeof hbPanel==='function'?hbPanel(p):''}
  <div class="card p4 mb3"><h3>💰 Hasta mali özeti</h3><p>${maliHata ? _hdEscape(maliHata) : _hdOlayHazir ? `Tedavi / plan toplamı: <b>${hdPara(toplam.tutar)}</b> · Ödenen: <b>${hdPara(toplam.odeme)}</b> · Kalan: <b>${hdPara(toplam.kalan)}</b>` : 'Mali hareketler sunucudan doğrulanıyor…'}</p><p class="footnote">Yalnız bu dosyada kaydedilen hareketler dahildir. Eski tedavi kayıtları otomatik aktarılmaz.</p><button type="button" class="hd-wa-paylas" data-action="hd-odeme-paylas" ${maliHata||!_hdOlayHazir?'disabled':''} style="display:block;width:100%;min-height:44px;margin:4px 0 12px;border:0;border-radius:12px;background:#1fa855;color:#fff;font-weight:800;font-size:13.5px;cursor:pointer;">Ödeme bilgisini WhatsApp'ta paylaş</button><label>Alınan ödeme (₺)</label><input class="input" type="number" id="hd-odeme" min="0.01" step="0.01"/><button data-action="hd-odeme-ekle">💳 Ödeme Al</button> <button data-action="hd-yazdir">🖨️ Hastaya özet yazdır</button></div>
  <div class="card p4 mb3" style="border:1px solid #80cbc4;background:#e0f2f1;"><p style="margin:0 0 6px;font-weight:700;">🦷 Tedavi planı</p><p class="footnote">Yeni işlemleri bu plandan ekleyin. Önceden kaydedilmiş işlemler korunur ve ayrıca toplamda sayılır.</p><button class="btn-primary" data-action="hd-plan-yeni">📋 Tedavi Planı Oluştur</button></div>
  ${edit ? `<div class="card p4 mb3"><h3>${edit?'✏️ Tedaviyi Güncelle':'🦷 Tedavi Ekle'}</h3><label>Yapılan işlem</label><input class="input" id="hd-tedavi" list="hd-tedavi-list" value="${_hdAttr(metin)}" placeholder="Tedavi seçin veya yazın"/><datalist id="hd-tedavi-list">${Object.entries(hdFiyatlar()).map(([ad,fiyat])=>`<option value="${_hdAttr(ad)}">${_hdEscape(ad)} — ${_hdEscape(fiyat)} ₺</option>`).join('')}</datalist><label>Tedavi tutarı (₺)</label><input class="input" id="hd-tutar" type="number" min="0" step="0.01" value="${_hdAttr(tutar)}"/><label>Tarih</label><input class="input" id="hd-tarih" type="date" value="${_hdAttr(edit?.tarih||new Date().toISOString().slice(0,10))}"/>${hdDisler(edit?.tumAgiz?'tum':(edit?.disler||[]))}<button class="btn-primary" data-action="hd-tedavi-kaydet">${edit?'Güncellemeyi Kaydet':'Tedavi Kaydet'}</button>${edit?'<button data-action="hd-tedavi-iptal">Düzenlemeyi İptal Et</button>':''}</div>` : ''}
  <div class="card p4 mb3"><h3>🔒 Doktor Notları</h3><p class="footnote">Bu notlar hasta özetine eklenmez.</p><textarea class="input" id="hd-not" placeholder="Örnek: Kontrolde dolgu kenarı değerlendirilecek."></textarea><button data-action="hd-not-ekle">Not Kaydet</button></div>
  <div class="card p4 mb3"><h3>🩻 Röntgen PDF</h3><p class="footnote">Yalnız PDF, en fazla 5 MB. Klinik dosyasında yalnızca yöneticiye görünür.</p><input class="input" id="hd-pdf" type="file" accept="application/pdf,.pdf"/><button data-action="hd-pdf-yukle">PDF Yükle</button>${_hdDosyalar.map(f=>`<p>📄 ${_hdEscape(f.ad)} <button data-action="hd-pdf-ac" data-id="${_hdAttr(f.id)}">Aç</button></p>`).join('')}</div>
  <div class="card p4"><h3>📋 İşlemler ve notlar</h3>${_hdOlaylar.slice().sort((a,b)=>String(b.zaman||'').localeCompare(String(a.zaman||''))).map(o=>`<div style="padding:8px;border-bottom:1px solid #ddd;">${o.tip==='tedavi'?`🦷 ${_hdEscape(o.tedavi)} · ${_hdEscape(o.tarih)} · ${hdPara(o.kurus)} ${o.tumAgiz?'· Tüm ağız':o.disler?.length?'· Diş '+_hdEscape(o.disler.join(', ')):''} <button data-action="hd-tedavi-duzenle" data-id="${_hdAttr(o.id)}">Güncelle</button>`:o.tip==='tedavi_plani'?`📋 <b>Tedavi planı</b> · ${hdPara(o.kurus)} <button data-action="hd-plan-duzenle" data-id="${_hdAttr(o.id)}">Güncelle</button> <button data-action="hd-plan-iptal" data-id="${_hdAttr(o.id)}">Planı iptal et</button> <button type="button" data-action="hd-plan-paylas" data-id="${_hdAttr(o.id)}" style="background:#1fa855;color:#fff;border:0;border-radius:8px;padding:6px 10px;font-weight:800;cursor:pointer;">WhatsApp'ta paylaş</button><div style="font-size:11px;margin:5px 0;">${(o.kalemler||[]).map((k,i)=>`<div>${_hdEscape(k.islem)} · ${_hdEscape(typeof tpKapsamAd==='function'?tpKapsamAd(k):'')} · ${hdPara(k.birimKurus)} · <b>${k.tamamlandi===true?'Tamamlandı':'Bekliyor'}</b> <button type="button" data-action="hd-plan-durum" data-id="${_hdAttr(o.id)}" data-index="${i}">${k.tamamlandi===true?'Bekliyor yap':'Tamamlandı yap'}</button></div>`).join('')}</div>${o.indirimKurus?`<span style="font-size:11px;">İndirim: ${hdPara(o.indirimKurus)}</span>`:''}${Array.isArray(o.eksikDisler)&&o.eksikDisler.length?`<div style="font-size:11px;color:#7a2f35;margin-top:3px;font-weight:700;">Eksik dişler: ${_hdEscape(o.eksikDisler.join(', '))}</div>`:''}`:o.tip==='tedavi_plani_iptal'?`📋 İptal edilmiş plan · ${hdPara(o.kurus)} (bakiyeye dahil değil)`:o.tip==='odeme'?`💳 Ödeme ${hdPara(o.kurus)} · ${_hdEscape(hdZaman(o))}`:`🔒 ${_hdEscape(o.metin||'')}`}</div>`).join('')||'<p class="footnote">Henüz hareket yok.</p>'}</div>`;
}
function hdOzetHTML(p, olaylar) {
  const toplam=hdToplam(olaylar);
  const rows=(olaylar||[]).flatMap(o=>{
    if(o.tip==='tedavi') return [`<tr><td>${_hdEscape(o.tarih||'')}</td><td>${_hdEscape(o.tedavi||'')}${o.tumAgiz?' — Tüm ağız':o.disler?.length?' — Diş '+_hdEscape(o.disler.join(', ')):''}</td><td>${hdPara(o.kurus)}</td></tr>`];
    if(o.tip==='tedavi_plani') {
      tpDogrula(o);
      const satirlar=o.kalemler.map(k=>`<tr><td>${_hdEscape(o.tarih||'')}</td><td>Plan: ${_hdEscape(k.islem)} — ${_hdEscape(tpKapsamAd(k))}</td><td>${hdPara(k.birimKurus)}</td></tr>`);
      if(Number.isSafeInteger(o.indirimKurus) && o.indirimKurus>0) satirlar.push(`<tr><td></td><td>Plan indirimi</td><td>−${hdPara(o.indirimKurus)}</td></tr>`);
      return satirlar;
    }
    return [];
  }).join('');
  const odemeler=(olaylar||[]).filter(o=>o.tip==='odeme').map(o=>`<tr><td>${_hdEscape(hdZaman(o))}</td><td>${hdPara(o.kurus)}</td></tr>`).join('');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Tedavi Özeti</title><style>body{font:14px Arial;margin:30px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:8px;text-align:left}</style></head><body><h2>Diş Hekimi Ramazan Dağ — Tedavi Özeti</h2><p>Hasta: ${_hdEscape(p.ad)} ${_hdEscape(p.soyad)}</p><table><tr><th>Tarih</th><th>İşlem</th><th>Tutar</th></tr>${rows}</table><p>Tedavi / plan toplamı: <b>${hdPara(toplam.tutar)}</b><br>Ödenen: <b>${hdPara(toplam.odeme)}</b><br>Kalan: <b>${hdPara(toplam.kalan)}</b></p><h3>Ödemeler</h3><table><tr><th>Tarih ve saat</th><th>Alınan tutar</th></tr>${odemeler}</table><p>Bu özet yalnızca bu hasta dosyasındaki hareketleri içerir; planlanan işlemlerin tamamlandığı anlamına gelmez. Eski kayıtlar otomatik aktarılmamıştır. Bu belge resmî e-fatura değildir.</p></body></html>`;
}
function hdFotoOku(file) {
  return new Promise((resolve,reject)=>{
    if (!file) return resolve(null);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size>10*1024*1024) return reject(Error('JPEG, PNG veya WebP fotoğraf seçin (en fazla 10 MB).'));
    const r=new FileReader();r.onerror=()=>reject(Error('Fotoğraf okunamadı.'));r.onload=()=>{const img=new Image();img.onerror=()=>reject(Error('Fotoğraf çözümlenemedi.'));img.onload=()=>{try{const scale=Math.min(1,500/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.getContext('2d').drawImage(img,0,0,c.width,c.height);const data=c.toDataURL('image/jpeg',0.68);if(data.length>220000) throw Error('Fotoğraf küçültülemedi.');resolve(data);}catch(e){reject(e);}};img.src=r.result;};r.readAsDataURL(file);
  });
}
function hdPdfOku(file) {
  return new Promise((resolve,reject)=>{
    if(!file || file.size>5*1024*1024) return reject(Error('En fazla 5 MB PDF seçin.'));
    const r=new FileReader();r.onerror=()=>reject(Error('PDF okunamadı.'));
    r.onload=()=>{const x=String(r.result||''), comma=x.indexOf(','), base=comma>=0?x.slice(comma+1):'';
      if(!base.startsWith('JVBERi0')) return reject(Error('Geçerli bir PDF dosyası seçin.'));
      resolve('data:application/pdf;base64,'+base);
    };r.readAsDataURL(file);
  });
}
function hastaDosyaAction(action, el) {
  if (!action.startsWith('hd-')) return false;
  if (!state.adminLoggedIn || !window.fb?.getCurrentUser?.()?.isAdmin) { alert('Yönetici girişi gerekli.'); return true; }
  if (_hdMesgul) return true;
  if (action==='hd-arsiv-ac') { _hdHasta=''; _hdMod='arsiv'; render(); return true; }
  if (action==='hd-arsivle' || action==='hd-arsiv-geri') {
    const arsivle=action==='hd-arsivle', id=arsivle?_hdHasta:el.dataset.id;
    const kayit=(arsivle?_hdHastalar:_hdArsiv).find(x=>x.id===id);
    if(!kayit || !window.fb?.hdHastaArsivDurumu || !state.fbReady || !navigator.onLine){alert('Dosya veya sunucu bağlantısı doğrulanamadı.');return true;}
    const ad=[kayit.ad,kayit.soyad].filter(Boolean).join(' '), no=String(kayit.hastaNo||'—');
    if(!confirm(`${ad} · Hasta No: ${no}\n\n${arsivle?'Dosya arşive kaldırılsın mı? Tedavi, ödeme, not, PDF ve randevular silinmez.':'Bu dosya hasta listesine geri getirilsin mi?'}`))return true;
    if(arsivle && prompt('Yanlışlıkla işlem yapılmaması için ARŞİV yazın:')?.trim().toLocaleUpperCase('tr-TR')!=='ARŞİV') {alert('İşlem iptal edildi.');return true;}
    _hdMesgul=true;el.disabled=true;
    Promise.resolve().then(()=>window.fb.hdHastaArsivDurumu(id,arsivle)).then(()=>{
      if(arsivle){if(_hdOlayDurdur)_hdOlayDurdur();if(_hdDosyaDurdur)_hdDosyaDurdur();_hdOlayDurdur=_hdDosyaDurdur=null;_hdHasta='';_hdMod='liste';_hdOlaylar=[];_hdDosyalar=[];_hdOlayHazir=false;if(typeof hbTemizle==='function')hbTemizle();if(typeof tpTemizle==='function')tpTemizle();}
      alert(arsivle?'Dosya arşive kaldırıldı. Kayıtlar korunuyor.':'Dosya hasta listesine geri getirildi.');render();
    }).catch(e=>alert('İşlem doğrulanamadı: '+(e?.message||'Bağlantı hatası')+' Listeyi yenileyip durumu kontrol edin.')).finally(()=>{_hdMesgul=false;el.disabled=false;});
    return true;
  }
  if (action==='hd-yeni') {_hdMod='yeni';_hdHasta='';render();return true;}
  if (action==='hd-liste') {if(_hdOlayDurdur)_hdOlayDurdur();if(_hdDosyaDurdur)_hdDosyaDurdur();_hdOlayDurdur=_hdDosyaDurdur=null;_hdHasta='';_hdMod='liste';if(typeof hbTemizle==='function')hbTemizle();render();return true;}
  if (action==='hd-ac') {hdAc(el.dataset.id);render();return true;}
  if (action==='hd-hasta-duzenle') {_hdMod='duzenle';render();return true;}
  if (action==='hd-iptal') {_hdMod=_hdHasta?'dosya':'liste';render();return true;}
  if (action==='hd-odeme-paylas'||action==='hd-plan-paylas') {
    const p=_hdHastalar.find(x=>x.id===_hdHasta);
    try {
      if(!_hdOlayHazir)throw Error('Mali hareketler sunucudan doğrulanıyor; biraz sonra tekrar deneyin.');
      let metin;
      if(action==='hd-plan-paylas'){
        const o=_hdOlaylar.find(x=>x.id===el.dataset.id && x.tip==='tedavi_plani');
        if(!o || typeof tpWhatsappMetni!=='function')throw Error('Plan bulunamadı.');
        tpDogrula(o);
        metin=tpWhatsappMetni(p,{kalemler:o.kalemler,brut:o.brutKurus,indirim:o.indirimKurus||0,net:o.kurus,tarih:o.tarih,eksik:typeof tpEksikDogrula==='function'?tpEksikDogrula(o.eksikDisler):[]});
      } else metin=hdOdemeMetni(p,_hdOlaylar);
      if(typeof tpWaAc==='function')tpWaAc(p?.telefon,metin);else window.open('https://wa.me/?text='+encodeURIComponent(metin),'_blank','noopener');
    } catch(e) { alert(e.message); }
    return true;
  }
  if (action==='hd-plan-yeni') {if(typeof tpBaslat==='function')tpBaslat();else alert('Plan modülü yüklenemedi.');return true;}
  if (action==='hd-plan-duzenle') {const p=_hdOlaylar.find(x=>x.id===el.dataset.id && x.tip==='tedavi_plani');if(p && typeof tpBaslat==='function')tpBaslat(p);else alert('Plan bulunamadı.');return true;}
  if (action==='hd-plan-durum') {
    const plan=_hdOlaylar.find(o=>o.id===el.dataset.id && o.tip==='tedavi_plani'), i=Number(el.dataset.index);
    if(!_hdOlayHazir || !plan || !Array.isArray(plan.kalemler) || !Number.isInteger(i) || i<0 || i>=plan.kalemler.length || typeof window.fb?.hdPlanGuncelle!=='function'){alert('Plan sunucudan doğrulanamadı.');return true;}
    const hasta=_hdHasta, rev=Number(plan.rev)||1, kalemler=plan.kalemler.map((k,n)=>n===i?{...k,tamamlandi:k.tamamlandi!==true,tamamlanmaZamani:k.tamamlandi===true?null:new Date().toISOString()}:{...k});
    _hdMesgul=true;el.disabled=true;
    Promise.resolve().then(()=>window.fb.hdPlanGuncelle(hasta,plan.id,rev,{kalemler})).then(()=>{
      if(_hdHasta===hasta){const guncel={...plan,kalemler,rev:rev+1};_hdOnaylananPlanlar.set(plan.id,guncel);const j=_hdOlaylar.findIndex(o=>o.id===plan.id);if(j>=0)_hdOlaylar[j]=guncel;render();}
    }).catch(e=>alert('Durum kaydedilemedi: '+(e?.message||'Bağlantı hatası')+' Planı yenileyip tekrar deneyin.')).finally(()=>{_hdMesgul=false;el.disabled=false;});return true;
  }
  if (action==='hd-plan-iptal') {
    const plan=_hdOlaylar.find(o=>o.id===el.dataset.id && o.tip==='tedavi_plani');
    if(!_hdOlayHazir || !plan || typeof window.fb.hdPlanIptal!=='function') {alert('Plan veya sunucu verisi doğrulanamadı.');return true;}
    if(!confirm('Plan iptal edilirse tutarı bakiyeden çıkar; daha önce alınan ödemeler silinmez. Devam edilsin mi?'))return true;
    const hasta=_hdHasta;_hdMesgul=true;el.disabled=true;
    Promise.resolve().then(()=>window.fb.hdPlanIptal(hasta,plan.id,Number(plan.rev)||1)).then(()=>alert('Plan iptal edildi; kayıt geçmişte korunur.')).catch(e=>alert('Plan iptal edilemedi: '+(e?.message||'Bağlantı hatası'))).finally(()=>{_hdMesgul=false;el.disabled=false;});
    return true;
  }
  if (action==='hd-tedavi-duzenle') {_hdEditOlay=el.dataset.id;render();return true;}
  if (action==='hd-tedavi-iptal') {_hdEditOlay='';render();return true;}
  if (action==='hd-yazdir') {
    if(!_hdOlayHazir){alert('Mali hareketler henüz sunucudan doğrulanmadı; özet yazdırılamaz.');return true;}
    const p=_hdHastalar.find(x=>x.id===_hdHasta), hastaId=_hdHasta;if(!p)return true;
    const w=window.open('','_blank');if(!w){alert('Yazdırma penceresi engellendi.');return true;}
    _hdMesgul=true;
    window.fb.hdOlaylariSunucudanGetir(hastaId).then(olaylar=>{
      w.document.write(hdOzetHTML(p,olaylar));w.document.close();w.print();
    }).catch(e=>{try{w.close();}catch(_){}alert('Özet sunucudan doğrulanamadı: '+(e?.message||'bağlantı hatası'));}).finally(()=>{_hdMesgul=false;});
    return true;
  }
  const hedefHasta = _hdHasta, hedefMod = _hdMod, hedefOlay = _hdEditOlay;
  const pdfWindow=action==='hd-pdf-ac'?window.open('','_blank'):null;
  if (_hdMesgul) {if(pdfWindow)pdfWindow.close();return true;}
  _hdMesgul=true;el.disabled=true;
  (async()=>{
    const val=id=>(document.getElementById(id)?.value||'').trim();
    if(action==='hd-hasta-kaydet') {
      const ad=val('hd-ad'),soyad=val('hd-soyad'),tc=val('hd-tc'),eposta=val('hd-eposta');
      if(!ad||!soyad)throw Error('Ad ve soyad gereklidir.');
      if(tc && !/^\d{11}$/.test(tc))throw Error('TC numarası 11 rakam olmalıdır.');
      if(eposta && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta))throw Error('Geçerli bir e-posta girin.');
      const foto=await hdFotoOku(hdSeciliDosya('hd-foto'));
      const data={ad,soyad,tc,dogum:val('hd-dogum'),meslek:val('hd-meslek'),telefon:val('hd-telefon'),eposta};const cinsiyet=val('hd-cinsiyet');if(cinsiyet && !['Kadın','Erkek'].includes(cinsiyet))throw Error('Geçerli bir cinsiyet seçin.');if(cinsiyet)data.cinsiyet=cinsiyet;if(foto)data.foto=foto;
      if(hedefMod==='duzenle'){await window.fb.hdHastaGuncelle(hedefHasta,data);if(_hdHasta===hedefHasta)_hdMod='dosya';}
      else{const r=await window.fb.hdHastaEkle(data);_hdHasta=r.id;hdAc(r.id);}
      alert('Hasta dosyası kaydedildi.');render();return;
    }
    if(action==='hd-tedavi-kaydet') {
      if (!hedefOlay || !_hdOlaylar.some(o=>o.id===hedefOlay && o.tip==='tedavi')) throw Error('Yeni işlem eklemek için tedavi planını kullanın.');
      const tedavi=val('hd-tedavi'),tarih=val('hd-tarih'),raw=val('hd-tutar');if(!tedavi||!tarih||!raw)throw Error('Tedavi, tarih ve tutar gereklidir.');
      const kurus=hdKurus(raw),tumAgiz=!!document.getElementById('hd-tumagiz')?.checked;
      const disler=tumAgiz?[]:Array.from(document.querySelectorAll('input[name="hd-dis"]:checked')).map(x=>Number(x.value)).filter(Number.isInteger);
      if (!tumAgiz && !disler.length) throw Error('Fiyat eklenmeden önce en az bir diş veya tüm ağız seçin.');
      const data={tip:'tedavi',tedavi,tarih,kurus,disler,tumAgiz,zaman:new Date().toISOString()};
      if(hedefOlay) { const {zaman,...degisen}=data; await window.fb.hdOlayGuncelle(hedefHasta,hedefOlay,degisen); }
      else await window.fb.hdOlayEkle(hedefHasta,data);
      if (!hedefOlay) {
        const a=document.getElementById('hd-tedavi'), b=document.getElementById('hd-tutar'), tum=document.getElementById('hd-tumagiz');
        if(a)a.value=''; if(b)b.value=''; if(tum)tum.checked=false;
        document.querySelectorAll('input[name="hd-dis"]:checked').forEach(x=>{x.checked=false;});
      }
      _hdEditOlay='';alert('Tedavi kaydedildi.');render();return;
    }
    if(action==='hd-odeme-ekle') {const kurus=hdKurus(val('hd-odeme'));if(kurus<=0)throw Error('Ödeme sıfırdan büyük olmalıdır.');await window.fb.hdOlayEkle(hedefHasta,{tip:'odeme',kurus,zaman:new Date().toISOString()});const alan=document.getElementById('hd-odeme');if(alan)alan.value='';alert('Ödeme kaydedildi.');render();return;}
    if(action==='hd-not-ekle') {const metin=val('hd-not');if(!metin)throw Error('Not girin.');await window.fb.hdOlayEkle(hedefHasta,{tip:'not',metin,zaman:new Date().toISOString()});const alan=document.getElementById('hd-not');if(alan)alan.value='';alert('Doktor notu kaydedildi.');render();return;}
    if(action==='hd-pdf-yukle') {const file=hdSeciliDosya('hd-pdf'),data=await hdPdfOku(file);await window.fb.hdDosyaEkle(hedefHasta,{ad:file.name.slice(0,150),data,zaman:new Date().toISOString()});delete _hdSeciliDosyalar['hd-pdf'];const alan=document.getElementById('hd-pdf');if(alan)alan.value='';alert('PDF kaydedildi.');render();return;}
    if(action==='hd-pdf-ac') {if(!pdfWindow)throw Error('Açılır pencere engellendi.');const d=await window.fb.hdDosyaGetir(hedefHasta,el.dataset.id);if(!d?.data?.startsWith('data:application/pdf;base64,JVBERi0'))throw Error('PDF okunamadı.');const b=atob(d.data.split(',')[1]),bytes=new Uint8Array(b.length);for(let i=0;i<b.length;i++)bytes[i]=b.charCodeAt(i);const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));pdfWindow.location.href=url;setTimeout(()=>URL.revokeObjectURL(url),300000);return;}
  })().catch(e=>{if(pdfWindow)pdfWindow.close();alert('İşlem tamamlanamadı: '+(e?.message||'bağlantı hatası'));}).finally(()=>{_hdMesgul=false;el.disabled=false;});
  return true;
}
