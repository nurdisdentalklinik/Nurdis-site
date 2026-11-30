/* ══════════════════════════════════════════════════════════════════════
   VERGİ KÜNYESİ — NUR DİŞ & DENTAL KLİNİK
   ──────────────────────────────────────────────────────────────────────
   KULLANICI BİLGİLERİ (24 Temmuz 2026):

   • Vergi türü        : GERÇEK USUL
   • Muafiyet          : KDV'DEN MUAF
   • İşe başlama       : 30/11/2026
   • Adres             : YENİKENT MAHALLESİ, MARDİN CAD. NO: 315 B
                         İÇ KAPI NO: — KIZILTEPE/MARDİN
   • Vergi No (VKN)    : 1066415124
   • Vergi Dairesi     : KIZILTEPE VERGİ DAİRESİ MÜD.
   • Faaliyet Kodu     : 862303
   • Faaliyet Adı      : ÖZEL MUAYENEHANELERDE SAĞLANAN DİŞ HEKİMLİĞİ
                         UYGULAMA FAALİYETLERİ (YATILI HASTANE
                         FAALİYETLERİ İLE DİŞ HİJYENİSTLERİ GİBİ
                         PARAMEDİKAL DİŞ SAĞLIĞI PERSONELİNİN
                         FAALİYETLERİ HARİÇ)
   • Ana faaliyet      : EVET
   • İşçi çalıştırma   : HAYIR
   • Muhtasar dönemi   : 3 AYLIK (üç aylık)

   ⚠️ KDV'DEN MUAF OLMANIN PROGRAMDAKİ ETKİSİ:
      • Fatura/hesap kesilirken KDV satırı EKLENMEZ (%0)
      • KDV hesaplama, KDV beyannamesi, indirilecek KDV listeleri GİZLENİR
      • Gelir vergisi / stopaj hesapları ÇALIŞMAYA DEVAM EDER
        (Gerçek usulde gelir vergisi mükellefiyeti vardır)
   ══════════════════════════════════════════════════════════════════════ */

/* Varsayılan künye — kullanıcı bilgileri sabit olarak yazıldı */
var VARSAYILAN_KUNYE = {
  vergiTuru: "GERÇEK USUL",
  kdvMuaf: true,
  iseBaslama: "2026-11-30",
  adres: "YENİKENT MAHALLESİ, MARDİN CAD. NO: 315 B, KIZILTEPE/MARDİN",
  vkn: "1066415124",
  vergiDairesi: "KIZILTEPE VERGİ DAİRESİ MÜD.",
  faaliyetKodu: "862303",
  faaliyetAdi: "ÖZEL MUAYENEHANELERDE SAĞLANAN DİŞ HEKİMLİĞİ UYGULAMA FAALİYETLERİ (YATILI HASTANE FAALİYETLERİ İLE DİŞ HİJYENİSTLERİ GİBİ PARAMEDİKAL DİŞ SAĞLIĞI PERSONELİNİN FAALİYETLERİ HARİÇ)",
  anaFaaliyet: true,
  isciCalistiriyor: false,
  muhtasarDonemi: "3 AYLIK"
};

/* Kullanıcının kaydettiği künyeyi oku (yoksa varsayılan) */
function vergiKunyeOku() {
  var k = null;
  try {
    k = JSON.parse(localStorage.getItem("nurdis_vergi_kunye") || "null");
  } catch (e) { k = null; }
  if (!k) k = {};
  /* Varsayılanları üzerine yaz — eksik alan kalmasın */
  var sonuc = {};
  for (var a in VARSAYILAN_KUNYE) sonuc[a] = VARSAYILAN_KUNYE[a];
  for (var b in k) if (k[b] !== undefined && k[b] !== null && k[b] !== "") sonuc[b] = k[b];
  return sonuc;
}

/* KDV'den muaf mı? — programın her yerinden çağrılabilir */
function kdvMuafMi() {
  try { return vergiKunyeOku().kdvMuaf === true; } catch (e) { return true; }
}

/* Muhtasar döneminde kaç ay var? (3 aylık → 3) */
function muhtasarAySayisi() {
  try {
    var d = vergiKunyeOku().muhtasarDonemi || "3 AYLIK";
    if (d.indexOf("1") === 0) return 1;
    if (d.indexOf("2") === 0) return 2;
    return 3;
  } catch (e) { return 3; }
}

/* ══════════ EKRAN KARTI ══════════ */
function vergiKunyeKartiHTML() {
  var k = vergiKunyeOku();
  var kdvEtiket = k.kdvMuaf
    ? '<span style="background:#E8F5E9;color:#1B5E20;border:1px solid #A5D6A7;border-radius:6px;padding:3px 9px;font-size:10px;font-weight:800;">KDV\'DEN MUAF</span>'
    : '<span style="background:#FFF3E0;color:#E65100;border:1px solid #FFB74D;border-radius:6px;padding:3px 9px;font-size:10px;font-weight:800;">KDV MÜKELLEFİ</span>';

  function satir(etiket, deger, kucuk) {
    return '<tr>' +
      '<td style="padding:4px 0;color:#5C6BC0;font-size:10px;vertical-align:top;width:38%;">' + etiket + '</td>' +
      '<td style="padding:4px 0;color:#1A237E;font-size:' + (kucuk ? '9.5px' : '10.5px') + ';font-weight:700;line-height:1.5;">' + deger + '</td>' +
      '</tr>';
  }

  return '' +
  '<div class="card p4 mb3" style="background:#E8EAF6;border:1px solid #7986CB;">' +
    '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;gap:8px;">' +
      '<p style="font-size:12px;font-weight:800;color:#283593;margin:0;">🧾 Vergi Künyesi</p>' +
      kdvEtiket +
    '</div>' +
    '<table style="width:100%;border-collapse:collapse;">' +
      satir('VERGİ TÜRÜ', k.vergiTuru) +
      satir('VKN', k.vkn) +
      satir('VERGİ DAİRESİ', k.vergiDairesi) +
      satir('İŞE BAŞLAMA', k.iseBaslama ? new Date(k.iseBaslama).toLocaleDateString('tr-TR') : '—') +
      satir('ADRES', k.adres, true) +
      satir('FAALİYET KODU', k.faaliyetKodu) +
      satir('FAALİYET', k.faaliyetAdi, true) +
      satir('ANA FAALİYET', k.anaFaaliyet ? 'EVET' : 'HAYIR') +
      satir('İŞÇİ', k.isciCalistiriyor ? 'VAR' : 'ÇALIŞTIRMIYOR') +
      satir('MUHTASAR DÖNEMİ', k.muhtasarDonemi) +
    '</table>' +

    (k.kdvMuaf ? (
      '<div style="margin-top:10px;padding:9px 11px;background:#E8F5E9;border:1px solid #A5D6A7;border-radius:9px;">' +
        '<p style="font-size:10px;color:#1B5E20;margin:0;line-height:1.6;font-weight:700;">' +
          '✅ KDV\'den muaf olduğunuz için programda:' +
        '</p>' +
        '<p style="font-size:9.5px;color:#2E7D32;margin:4px 0 0;line-height:1.7;">' +
          '• Fatura ve hesaplara <b>KDV satırı eklenmez (%0)</b><br/>' +
          '• KDV beyannamesi ve indirilecek KDV listeleri <b>gizlenir</b><br/>' +
          '• Gelir vergisi / stopaj hesapları <b>çalışmaya devam eder</b>' +
        '</p>' +
      '</div>'
    ) : '') +

    (k.iseBaslama && new Date(k.iseBaslama) > new Date() ? (
      '<div style="margin-top:8px;padding:9px 11px;background:#FFF8E1;border:1px solid #FFD54F;border-radius:9px;">' +
        '<p style="font-size:10px;color:#E65100;margin:0;line-height:1.6;font-weight:700;">' +
          '⏳ İşe başlama tarihi <b>' + new Date(k.iseBaslama).toLocaleDateString('tr-TR') + '</b> — henüz başlamadı.' +
        '</p>' +
        '<p style="font-size:9.5px;color:#EF6C00;margin:4px 0 0;line-height:1.6;">' +
          'Bu tarihten önceki gelir/gider kayıtları resmi beyannameye girmez. Program yine de kayıt tutmanıza izin verir.' +
        '</p>' +
      '</div>'
    ) : '') +

    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:10px;">' +
      '<button class="btn-primary" style="background:#283593;font-size:11px;padding:9px;" data-action="vergi-kunye-duzenle">✏️ Düzenle</button>' +
      '<button class="btn-primary" style="background:#455A64;font-size:11px;padding:9px;" data-action="vergi-kunye-kopyala">📋 Kopyala</button>' +
    '</div>' +
  '</div>';
}

/* ══════════ DÜZENLEME FORMU ══════════ */
function vergiKunyeDuzenleHTML() {
  var k = vergiKunyeOku();
  function inp(id, etiket, deger, ipucu) {
    return '<div style="margin-bottom:7px;">' +
      '<label style="font-size:9.5px;color:#5C6BC0;font-weight:700;display:block;margin-bottom:3px;">' + etiket + '</label>' +
      '<input class="input" id="' + id + '" value="' + escapeAttr(deger || '') + '" ' +
      (ipucu ? 'placeholder="' + ipucu + '" ' : '') +
      'style="font-size:11px;padding:7px;width:100%;" /></div>';
  }
  return '' +
  '<div class="card p4 mb3" style="background:#E8EAF6;border:1px solid #7986CB;">' +
    '<p style="font-size:12px;font-weight:800;color:#283593;margin:0 0 10px;">✏️ Vergi Künyesini Düzenle</p>' +
    inp('vk-vergiTuru', 'VERGİ TÜRÜ', k.vergiTuru, 'GERÇEK USUL') +
    inp('vk-vkn', 'VKN', k.vkn, '10 haneli') +
    inp('vk-vergiDairesi', 'VERGİ DAİRESİ', k.vergiDairesi) +
    '<div style="margin-bottom:7px;">' +
      '<label style="font-size:9.5px;color:#5C6BC0;font-weight:700;display:block;margin-bottom:3px;">İŞE BAŞLAMA TARİHİ</label>' +
      '<input class="input" type="date" id="vk-iseBaslama" value="' + (k.iseBaslama || '') + '" style="font-size:11px;padding:7px;width:100%;" />' +
    '</div>' +
    '<div style="margin-bottom:7px;">' +
      '<label style="font-size:9.5px;color:#5C6BC0;font-weight:700;display:block;margin-bottom:3px;">ADRES</label>' +
      '<textarea class="input" id="vk-adres" rows="2" style="font-size:11px;padding:7px;width:100%;">' + (k.adres || '') + '</textarea>' +
    '</div>' +
    inp('vk-faaliyetKodu', 'FAALİYET KODU', k.faaliyetKodu, '862303') +
    '<div style="margin-bottom:7px;">' +
      '<label style="font-size:9.5px;color:#5C6BC0;font-weight:700;display:block;margin-bottom:3px;">FAALİYET ADI</label>' +
      '<textarea class="input" id="vk-faaliyetAdi" rows="3" style="font-size:10.5px;padding:7px;width:100%;">' + (k.faaliyetAdi || '') + '</textarea>' +
    '</div>' +
    '<label style="display:flex;align-items:center;gap:8px;font-size:10.5px;color:#1A237E;font-weight:700;margin-bottom:7px;cursor:pointer;">' +
      '<input type="checkbox" id="vk-kdvMuaf" ' + (k.kdvMuaf ? 'checked' : '') + ' style="width:17px;height:17px;" />' +
      'KDV\'DEN MUAFIM (faturaya KDV eklenmesin)' +
    '</label>' +
    '<label style="display:flex;align-items:center;gap:8px;font-size:10.5px;color:#1A237E;font-weight:700;margin-bottom:7px;cursor:pointer;">' +
      '<input type="checkbox" id="vk-anaFaaliyet" ' + (k.anaFaaliyet ? 'checked' : '') + ' style="width:17px;height:17px;" />' +
      'ANA FAALİYET' +
    '</label>' +
    '<label style="display:flex;align-items:center;gap:8px;font-size:10.5px;color:#1A237E;font-weight:700;margin-bottom:7px;cursor:pointer;">' +
      '<input type="checkbox" id="vk-isci" ' + (k.isciCalistiriyor ? 'checked' : '') + ' style="width:17px;height:17px;" />' +
      'İŞÇİ ÇALIŞTIRIYORUM' +
    '</label>' +
    '<div style="margin-bottom:9px;">' +
      '<label style="font-size:9.5px;color:#5C6BC0;font-weight:700;display:block;margin-bottom:3px;">MUHTASAR BEYANNAME DÖNEMİ</label>' +
      '<select class="input" id="vk-muhtasarDonemi" style="font-size:11px;padding:7px;width:100%;">' +
        '<option value="1 AYLIK"' + (k.muhtasarDonemi === '1 AYLIK' ? ' selected' : '') + '>1 AYLIK</option>' +
        '<option value="2 AYLIK"' + (k.muhtasarDonemi === '2 AYLIK' ? ' selected' : '') + '>2 AYLIK (iki aylık)</option>' +
        '<option value="3 AYLIK"' + (k.muhtasarDonemi === '3 AYLIK' ? ' selected' : '') + '>3 AYLIK (üç aylık)</option>' +
      '</select>' +
    '</div>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">' +
      '<button class="btn-primary" style="background:#2E7D32;font-size:11.5px;padding:11px;" data-action="vergi-kunye-kaydet">💾 Kaydet</button>' +
      '<button class="btn-primary" style="background:#78909C;font-size:11.5px;padding:11px;" data-action="vergi-kunye-vazgec">İptal</button>' +
    '</div>' +
  '</div>';
}


/* ══════════════════════════════════════════════════════════════════
   BUTON İŞLEYİCİLERİ
   ══════════════════════════════════════════════════════════════════ */
document.addEventListener("click", function (ev) {
  var el = ev.target && ev.target.closest ? ev.target.closest("[data-action]") : null;
  if (!el) return;
  var action = el.getAttribute("data-action");

  /* Düzenle */
  if (action === "vergi-kunye-duzenle") {
    window.__vergiDuzenleAcik = true;
    if (typeof render === "function") render();
    return;
  }
  /* İptal */
  if (action === "vergi-kunye-vazgec") {
    window.__vergiDuzenleAcik = false;
    if (typeof render === "function") render();
    return;
  }
  /* Kaydet */
  if (action === "vergi-kunye-kaydet") {
    function deger(id) { var e = document.getElementById(id); return e ? e.value.trim() : ""; }
    var yeni = {
      vergiTuru: deger("vk-vergiTuru") || "GERÇEK USUL",
      vkn: deger("vk-vkn"),
      vergiDairesi: deger("vk-vergiDairesi"),
      iseBaslama: deger("vk-iseBaslama"),
      adres: deger("vk-adres"),
      faaliyetKodu: deger("vk-faaliyetKodu"),
      faaliyetAdi: deger("vk-faaliyetAdi"),
      kdvMuaf: !!(document.getElementById("vk-kdvMuaf") || {}).checked,
      anaFaaliyet: !!(document.getElementById("vk-anaFaaliyet") || {}).checked,
      isciCalistiriyor: !!(document.getElementById("vk-isci") || {}).checked,
      muhtasarDonemi: deger("vk-muhtasarDonemi") || "3 AYLIK"
    };
    try { localStorage.setItem("nurdis_vergi_kunye", JSON.stringify(yeni)); } catch (e) {}
    window.__vergiDuzenleAcik = false;

    /* Firma bilgilerini de senkronla (e-Fatura için) */
    try {
      var fb = JSON.parse(localStorage.getItem("nurdis_firma_bilgi") || "{}") || {};
      fb.vergiNo = yeni.vkn;
      fb.vergiDaire = yeni.vergiDairesi;
      fb.adres = yeni.adres;
      localStorage.setItem("nurdis_firma_bilgi", JSON.stringify(fb));
      if (window.state) window.state.firmaBilgi = fb;
    } catch (e) {}

    if (typeof render === "function") render();
    if (typeof alert === "function") alert("Vergi künyesi kaydedildi.\n\n" +
      (yeni.kdvMuaf ? "KDV'den muaf olarak işaretlendi → faturalara KDV eklenmeyecek." : "KDV mükellefi olarak işaretlendi."));
    return;
  }
  /* Kopyala */
  if (action === "vergi-kunye-kopyala") {
    var k = vergiKunyeOku();
    var metin = "VERGİ KÜNYESİ\n" +
      "Vergi Türü: " + k.vergiTuru + "\n" +
      "VKN: " + k.vkn + "\n" +
      "Vergi Dairesi: " + k.vergiDairesi + "\n" +
      "İşe Başlama: " + (k.iseBaslama ? new Date(k.iseBaslama).toLocaleDateString("tr-TR") : "-") + "\n" +
      "Adres: " + k.adres + "\n" +
      "Faaliyet Kodu: " + k.faaliyetKodu + "\n" +
      "Faaliyet: " + k.faaliyetAdi + "\n" +
      "Ana Faaliyet: " + (k.anaFaaliyet ? "Evet" : "Hayır") + "\n" +
      "İşçi: " + (k.isciCalistiriyor ? "Var" : "Hayır") + "\n" +
      "Muhtasar Dönemi: " + k.muhtasarDonemi + "\n" +
      "KDV: " + (k.kdvMuaf ? "MUAF" : "Mükellef");
    try {
      navigator.clipboard.writeText(metin).then(function () {
        alert("Vergi künyesi kopyalandı.");
      }).catch(function () { alert(metin); });
    } catch (e) { alert(metin); }
    return;
  }
}, true);
