/* Yönetici dosyası: mevcut verileri taşımadan, açık seçimle ilişkilendirir.
   Hasta hesabına klinik dosyası okuma izni vermez; tüm veriler bellekte kalır. */
let _hbHasta='', _hbNesil=0, _hbKayit=null, _hbProfiller=[], _hbProfilAcik=false, _hbEskiAcik=false, _hbHata='', _hbYukleniyor=false, _hbOneriHazir=false, _hbOneriHata='';
function hbTemizle() {
  _hbNesil++;_hbHasta='';_hbKayit=null;_hbProfiller=[];_hbProfilAcik=false;_hbEskiAcik=false;_hbHata='';_hbYukleniyor=false;_hbOneriHazir=false;_hbOneriHata='';
}
function hbHastaDegistir(id) {
  hbTemizle();_hbHasta=id;if(id)hbYukle();
}
async function hbYukle() {
  const id=_hbHasta, n=++_hbNesil;if(!id || !window.fb?.hbKayitlariGetir)return;
  _hbYukleniyor=true;_hbHata='';
  try {
    const sonuc=await window.fb.hbKayitlariGetir(id);if(_hbHasta!==id||_hbNesil!==n)return;
    _hbKayit=sonuc;_hbProfiller=[];_hbOneriHazir=false;_hbOneriHata='';
    if(!sonuc.uid && typeof window.fb.hbHesapListesi==='function') {
      try { const profiller=await window.fb.hbHesapListesi();if(_hbHasta===id&&_hbNesil===n){_hbProfiller=profiller;_hbOneriHazir=true;} }
      catch(e){if(_hbHasta===id&&_hbNesil===n)_hbOneriHata='Eşleşmeler yüklenemedi; yeniden deneyin.';}
    } else if(!sonuc.uid) { _hbOneriHata='Eşleşme servisi hazır değil; yeniden deneyin.'; }
  }
  catch(e){if(_hbHasta===id&&_hbNesil===n){_hbKayit=null;_hbHata=e?.message||'Bağlı kayıtlar okunamadı.';}}
  finally{if(_hbHasta===id&&_hbNesil===n){_hbYukleniyor=false;hdCizimGuncelle();}}
}
// Yalnız karşılaştırma içindir, kimlik veya telefon sahipliği doğrulaması değildir.
function hbAdNorm(x) { return String(x||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('tr-TR'); }
function hbTelefonNorm(x) {
  let v=String(x||'').trim().replace(/[\s().-]/g,'');
  if(!/^\+?\d+$/.test(v))return '';
  if(v.startsWith('+90'))v=v.slice(3);else if(v.startsWith('0090'))v=v.slice(4);else if(v.startsWith('90') && v.length===12)v=v.slice(2);else if(v.startsWith('0') && v.length===11)v=v.slice(1);
  return /^[2-5]\d{9}$/.test(v)?v:'';
}
function hbEslesmeAnahtari(ad,soyad,telefon) {
  const a=hbAdNorm(ad),s=hbAdNorm(soyad),t=hbTelefonNorm(telefon);
  return a && s && t ? JSON.stringify([a,s,t]) : '';
}
function hbTekOneri(hasta) {
  if(!_hbOneriHazir || !hasta || !Array.isArray(_hbProfiller) || typeof _hdHastalar==='undefined')return null;
  const key=hbEslesmeAnahtari(hasta.ad,hasta.soyad,hasta.telefon);if(!key)return null;
  const h=_hdHastalar.filter(x=>hbEslesmeAnahtari(x.ad,x.soyad,x.telefon)===key);
  const p=_hbProfiller.filter(x=>hbEslesmeAnahtari(x.firstName,x.lastName,x.telefon)===key);
  return h.length===1 && h[0].id===hasta.id && p.length===1 ? p[0] : null;
}
// Randevu bilgisi sadece yöneticinin tanımasına yardımcıdır; kimlik kanıtı değildir.
function hbHesapIpucu(uid) {
  const a=(state.appointments||[]).find(x=>x.uid===uid && x.id && (x.name||x.phone));
  return a?{id:String(a.id),name:String(a.name||''),phone:String(a.phone||'')}:null;
}
function hbPanel(p) {
  if(!p || p.id!==_hbHasta)return '';
  const kayit=_hbKayit||{}, uid=kayit.uid||'', eski=kayit.eski||[], teds=kayit.hesapTedaviler||[], notes=kayit.notlar||[], files=kayit.dosyalar||[];
  const aralik=x=>_hdEscape(x||'—');
  const manuel=(state.treatments||[]).filter(t=>t.id&&!t.uid), oneri=!uid?hbTekOneri(p):null;
  const kayitAdi=t=>[t.userName||'İsimsiz',t.treatmentName||'Tedavi',t.date||'tarih yok','ID '+t.id].join(' · ');
  return `<div class="card p4 mb3" style="border:1px solid #9caf88;">
    <h3>🔗 Eski tedaviler ve hasta portalı</h3><button data-action="hb-yenile">Bağlı kayıtları yenile</button>
    <p class="footnote">Bu bölüm yalnız yöneticiye görünür. İsim benzerliğine göre otomatik eşleştirme yapılmaz; hesap bağlamak hastaya klinik dosyası erişimi vermez. Hesap bilgileri hasta tarafından girilmiş olabilir; kimliği ayrıca doğrulayın.</p>
    ${_hbHata?`<p role="alert" style="color:#b71c1c;">${aralik(_hbHata)}</p>`:''}${_hbYukleniyor?'<p class="footnote">Bağlı kayıtlar sunucudan doğrulanıyor…</p>':''}
    ${!_hbKayit?'<p class="footnote">Hesap bağlantısı henüz doğrulanmadı.</p>':uid?`<p>Bağlı hasta hesabı: <b>${aralik(_hbProfiller.find(x=>x.uid===uid)?.email||uid)}</b></p><button data-action="hb-hesap-ayir">Hesap bağlantısını kaldır</button>`:`<p class="footnote">Henüz hasta hesabı bağlanmadı.</p><button data-action="hb-profilleri-ac">Hesap seç</button>`}
    ${!uid&&_hbKayit?(oneri?`<div class="card p3" style="background:#eaf4e8;border:1px solid #9caf88;"><b>Olası hesap eşleşmesi</b><p>${aralik(oneri.ad)} · ${aralik(oneri.telefon)}${oneri.email?' · '+aralik(oneri.email):''}</p><p class="footnote">Ad, soyad ve telefon listede tek eşleşiyor. Bu bilgiler kimlik kanıtı değildir; hastayla doğrulayın. Bağlantı ancak sizin onayınızla kurulur.</p><button type="button" data-action="hb-oneriyi-bagla">Eşleşmeyi incele ve onayla</button></div>`:_hbOneriHata?`<p class="footnote">${_hdEscape(_hbOneriHata)}</p>`:_hbOneriHazir?'<p class="footnote">Tek bir ad, soyad ve telefon eşleşmesi bulunamadı. Bilgiler eksik, farklı veya birden fazla olabilir.</p>':'<p class="footnote">Olası eşleşmeler kontrol ediliyor…</p>'):''}
    ${_hbProfilAcik&&!uid?`<label for="hb-hesap">Hasta hesabı — kimliği dikkatle doğrulayın</label><select id="hb-hesap" class="input"><option value="">Hesap seçin</option>${_hbProfiller.map(x=>`<option value="${_hdAttr(x.uid)}">${aralik(x.ad)} · ${aralik(x.email)} · ${aralik(x.telefon)} · UID ${aralik(x.uid)}${hbHesapIpucu(x.uid)?' · Randevu: '+aralik(hbHesapIpucu(x.uid).name)+' '+aralik(hbHesapIpucu(x.uid).phone):''}</option>`).join('')}</select><button data-action="hb-hesap-bagla">Seçilen hesabı bağla</button>${!_hbProfiller.length?'<p class="footnote">Kayıtlı hasta profili bulunamadı.</p>':''}`:''}
    <h4>Eski tedaviler <small>(başlangıç bakiyesi: 0)</small></h4>
    <p class="footnote">Bu geçmiş kayıtlar bilgilendirme amaçlıdır; tutarları yeni borca eklenmez.</p>
    ${[...eski,...teds].map(t=>`<div style="border-top:1px solid #ddd;padding:6px 0;"><b>${aralik(t.treatmentName)}</b> · ${aralik(t.date)}<br/><span class="footnote">${t.bagTip==='manuel'?'Elle bağlanan eski kayıt':'Hasta hesabına bağlı kayıt'} · ${aralik(t.userName)}</span>${t.notes?`<p class="footnote">🔒 Eski doktor notu: ${aralik(t.notes)}</p>`:''}${t.amount!=null && Number.isFinite(Number(t.amount))?`<p class="footnote">Geçmiş tutar: ${aralik(Number(t.amount).toLocaleString('tr-TR'))} ₺ (yeni bakiyeye dahil değil)</p>`:''}${t.bagTip==='manuel'?` <button data-action="hb-eski-ayir" data-id="${_hdAttr(t.id)}">Bağı kaldır</button>`:''}</div>`).join('')||'<p class="footnote">Bağlı eski tedavi yok.</p>'}
    <button data-action="hb-eski-ac">Eski kayıt seç</button>
    ${_hbEskiAcik?`<label for="hb-eski">Tedavi kaydını hasta bilgileriyle doğrulayın</label><select id="hb-eski" class="input"><option value="">Eski kayıt seçin</option>${manuel.map(t=>`<option value="${_hdAttr(t.id)}">${_hdEscape(kayitAdi(t))}</option>`).join('')}</select><button data-action="hb-eski-bagla">Seçilen kaydı bu dosyaya bağla</button>${!manuel.length?'<p class="footnote">Hesaba bağlanmamış eski tedavi kaydı yok.</p>':''}`:''}
    <h4>Hasta portalından gelenler</h4>
    ${!uid?'<p class="footnote">Portal kayıtlarını görmek için doğru hasta hesabını seçin.</p>':`<p class="footnote">Hasta tarafından gönderilen içerik doğrulanmamıştır.</p>${notes.map(n=>`<div style="border-top:1px solid #ddd;padding:6px 0;"><b>${aralik(n.konuAd||n.konu||'Hasta mesajı')}</b> · ${aralik(n.tarih)}<p>${aralik(n.metin)}</p>${n.doktorYanit?`<p>Yanıt: ${aralik(n.doktorYanit)}</p>`:''}</div>`).join('')||'<p class="footnote">Hasta mesajı yok.</p>'}${files.map(f=>`<div style="border-top:1px solid #ddd;padding:6px 0;">📄 ${aralik(f.baslik||'Belge')} · ${aralik(f.tarih)} <button data-action="hb-dosya-indir" data-id="${_hdAttr(f.id)}">İndir</button></div>`).join('')||'<p class="footnote">Hasta belgesi yok.</p>'}`}
  </div>`;
}
function hbGuvenliIndir(file) {
  const veri=String(file?.dataUrl||'');
  const m=/^data:(application\/pdf|image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(veri);
  if(!m || veri.length>1100000)throw Error('Belge biçimi desteklenmiyor veya çok büyük.');
  const raw=atob(m[2].replace(/\s/g,'')),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  const uzanti=m[1].toLowerCase()==='application/pdf'?'pdf':m[1].split('/')[1].toLowerCase();
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
  const a=document.createElement('a');a.href=url;a.download='hasta-belgesi.'+uzanti;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function hbAction(action,el) {
  if(!action.startsWith('hb-'))return false;
  if(!state.adminLoggedIn || !window.fb?.getCurrentUser?.()?.isAdmin || !_hbHasta || _hbHasta!==_hdHasta || _hdMod!=='dosya') {alert('Yönetici ve hasta dosyası doğrulanamadı.');return true;}
  if(_hdMesgul)return true;
  const hastaId=_hbHasta, hasta=_hdHastalar.find(x=>x.id===hastaId);
  if(!hasta){alert('Hasta dosyası bulunamadı.');return true;}
  const hastaBeklenen={ad:String(hasta.ad||''),soyad:String(hasta.soyad||''),hastaNo:String(hasta.hastaNo||'')};
  if(action==='hb-yenile'){hbYukle();render();return true;}
  if(action==='hb-eski-ac'){_hbEskiAcik=!_hbEskiAcik;render();return true;}
  if(action==='hb-dosya-indir'){try{const f=(_hbKayit?.dosyalar||[]).find(x=>x.id===el.dataset.id);if(!f)throw Error('Belge bulunamadı.');hbGuvenliIndir(f);}catch(e){alert(e.message);}return true;}
  let islem;
  if(action==='hb-profilleri-ac') {
    _hbProfilAcik=true;islem=()=>window.fb.hbHesapListesi().then(items=>{if(_hbHasta===hastaId){_hbProfiller=items;_hbOneriHazir=true;_hbOneriHata='';}});
  } else if(action==='hb-oneriyi-bagla') {
    const profil=hbTekOneri(hasta);
    if(!profil || _hbKayit?.uid){alert('Eşleşme değişti veya artık tek değil; listeyi yenileyin.');return true;}
    const telefon=String(hasta.telefon||'');
    if(!confirm(`${hasta.ad} ${hasta.soyad} · #${hasta.hastaNo||'—'} · ${telefon}\n${profil.ad||'—'} · ${profil.telefon||'—'}${profil.email?' · '+profil.email:''}\n\nAd, soyad ve telefon eşleşmesi kimlik kanıtı değildir. Hastayla kimliği doğruladınız mı? Bu hesabı bağlamak istiyor musunuz?`))return true;
    islem=()=>window.fb.hbHesapBagla(hastaId,profil.uid,{firstName:profil.firstName,lastName:profil.lastName,email:profil.email,telefon:profil.telefon},hastaBeklenen,null,telefon);
  } else if(action==='hb-hesap-bagla') {
    const uid=document.getElementById('hb-hesap')?.value,profil=_hbProfiller.find(x=>x.uid===uid);
    if(!profil){alert('Önce listeden bir hasta hesabı seçin.');return true;}
    const ipucu=hbHesapIpucu(uid);
    if(!confirm(`${hasta.ad} ${hasta.soyad} · #${hasta.hastaNo||'—'} dosyasını\n${profil.ad||'—'} · ${profil.email||'—'} · ${profil.telefon||'—'}\nUID: ${uid}${ipucu?'\nRandevu kaydı (doğrulanmamış): '+ipucu.name+' · '+ipucu.phone:''}\nhesabına bağlamak istiyor musunuz? Kimliği ayrıca doğrulayın.`))return true;
    islem=()=>window.fb.hbHesapBagla(hastaId,uid,{firstName:profil.firstName,lastName:profil.lastName,email:profil.email,telefon:profil.telefon},hastaBeklenen,ipucu);
  } else if(action==='hb-hesap-ayir') {
    const uid=_hbKayit?.uid;if(!uid){alert('Hesap bağlantısı doğrulanamadı.');return true;}
    if(!confirm('Hesap bağlantısı kaldırılsın mı? Hiçbir kayıt silinmez.'))return true;
    islem=()=>window.fb.hbHesapAyir(hastaId,uid);
  } else if(action==='hb-eski-bagla') {
    const id=document.getElementById('hb-eski')?.value,t=(state.treatments||[]).find(x=>x.id===id&&!x.uid);
    if(!t){alert('Önce hesaba bağlanmamış bir eski kayıt seçin.');return true;}
    islem=async()=>{
      const dogrulanmis=await window.fb.hbEskiTedaviDogrula(id);
      if(_hbHasta!==hastaId)throw Error('Hasta dosyası değişti; işlem iptal edildi.');
      if(!confirm(`${hasta.ad} ${hasta.soyad} · #${hasta.hastaNo||'—'} dosyasına\n${dogrulanmis.userName||'—'} · ${dogrulanmis.treatmentName||'—'} · ${dogrulanmis.date||'—'}\nID: ${id}\nkaydını bağlamak istiyor musunuz? Kimliği doğrulayın.`))return;
      await window.fb.hbEskiTedaviBagla(hastaId,id,dogrulanmis,hastaBeklenen);
    };
  } else if(action==='hb-eski-ayir') {
    const id=el.dataset.id;if(!(_hbKayit?.eski||[]).some(t=>t.id===id))return true;
    if(!confirm('Bağlantı kaldırılsın mı? Eski tedavi kaydı silinmez.'))return true;
    islem=()=>window.fb.hbEskiTedaviAyir(hastaId,id);
  } else return true;
  _hdMesgul=true;el.disabled=true;_hbHata='';
  Promise.resolve().then(islem).then(async()=>{if(_hbHasta!==hastaId)return;if(action!=='hb-profilleri-ac'){_hbProfilAcik=false;_hbEskiAcik=false;await hbYukle();}render();})
    .catch(e=>{if(_hbHasta===hastaId){_hbHata=e?.message||'Bağlantı işlemi başarısız.';render();}})
    .finally(()=>{_hdMesgul=false;el.disabled=false;});
  return true;
}
