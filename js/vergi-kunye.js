/* ══════════════════════════════════════════════════════════════════════
   VERGİ KÜNYESİ — NUR DİŞ & DENTAL KLİNİK
   ──────────────────────────────────────────────────────────────────────
   KAYNAK: GİB VERGİ LEVHASI (intvd.gib.gov.tr)
           Belge: IVD-VRG_LVH_2CIYECMF4AI_14081742018_2651539204.pdf
           Onay Kodu: 2CIYECMF4AI · Belge No: 2651539204

   LEVHADAKİ RESMİ BİLGİLER (birebir):
   • Adı Soyadı       : RAMAZAN DAĞ
   • Ticaret Ünvanı   : (boş — şahıs işletmesi)
   • İş Yeri Adresi   : YENİKENT MAH. 9124 SK. BEYLERBEYİ PLAZA NO: 2 G (KIZILTEPE DEVLET HASTANESİ KARŞISI)
                        KIZILTEPE/MARDİN
   • Vergi Türü       : YILLIK GELİR VERGİSİ
   • Vergi Dairesi    : KIZILTEPE
   • Vergi Kimlik No  : 2651539204
   • TC Kimlik No     : 14081742018
   • İşe Başlama      : 30.11.2026
   • Ana Faaliyet     : 862303 — ÖZEL MUAYENEHANELERDE SAĞLANAN DİŞ HEKİMLİĞİ
                        UYGULAMA FAALİYETLERİ (YATILI HASTANE FAALİYETLERİ İLE
                        DİŞ HİJYENİSTLERİ GİBİ PARAMEDİKAL DİŞ SAĞLIĞI
                        PERSONELİNİN FAALİYETLERİ HARİÇ)

   KULLANICI KARARLARI (24.07.2026):
   • ADRES: Levhadaki adres HER YERDE kullanılır (resmi belgeler + site).
   • KİMLİK: Belgelerde VERGİ KİMLİK NO (2651539204) basılır; TC kimlik no
     künyede saklanır, belgeye basılmaz.
   • KDV'DEN MUAF / GERÇEK USUL: faturalara KDV satırı eklenmez.
   • TEDAVİ DIŞI GELİRLER: hiçbir kesinti yapılmaz (tutarın tamamı net gelir).

   ⚠️ KDV'DEN MUAF OLMANIN PROGRAMDAKİ ETKİSİ:
      • Fatura/hesap kesilirken KDV satırı EKLENMEZ (%0)
      • KDV hesaplama, KDV beyannamesi, indirilecek KDV listeleri GİZLENİR
      • Gelir vergisi / stopaj hesapları ÇALIŞMAYA DEVAM EDER
        (Gerçek usulde gelir vergisi mükellefiyeti vardır)
   ══════════════════════════════════════════════════════════════════════ */

/* Levhadaki resmi adres — tek noktadan yönetilir */
/* v145 — TEK ADRES: Google İşletme Profili'nde "Yol tarifi"nin gösterdiği adres.
   Site, uygulama, mesajlar, belgeler ve faturalar yalnızca bu metni kullanır;
   ayarlara kaydedilmiş eski adresler gösterilmez. Değiştirmek için yalnızca burası. */
var KLINIK_ADRES = "Yenikent, 9124 Sk. Beylerbeyi Plaza No: 2 G, 47400 Kızıltepe/Mardin";
var KLINIK_SOKAK = "Yenikent, 9124 Sk. Beylerbeyi Plaza No: 2 G";
var KLINIK_TARIF = "Kızıltepe Devlet Hastanesi karşısı";
var LEVHA_ADRES = KLINIK_ADRES;

/* ══════════ KLİNİĞİN TAM KOORDİNATI (v100) ══════════
   Kullanıcıdan alındı: 24 Temmuz 2026 · Kızıltepe/Mardin
   Google Maps paylaşım linki: https://maps.app.goo.gl/H8o9vxuzhCpWuPsP9
   Bu iki sayı TÜM harita bağlantılarının, QR kodunun ve yol tarifinin
   tek kaynağıdır. Adres metni değişse bile konum şaşmaz.            */
var KLINIK_LAT = 37.2282399;
var KLINIK_LON = 40.6265552;

/* v144 — DOĞRULANMIŞ GOOGLE İŞLETME PROFİLİ ("Diş Hekimi RAMAZAN DAĞ")
   Konum = profildeki işaretin tam yeri (27.12.2026) · Plus code: 6JHG+7J Kızıltepe
   CID profili açar; PLACE_ID yol tarifinin varış noktasını doğrudan profile bağlar.
   Adres metni vergi levhasıyla aynıdır (LEVHA_ADRES); posta kodu 47400.        */
var KLINIK_CID = "6751747992823742797";
var KLINIK_PLACE_ID = "ChIJI59H7XyBCkARTUE39QYHs10";
var KLINIK_PROFIL_ADI = "Diş Hekimi RAMAZAN DAĞ";

/* Google Haritalar'da işletme profilini açar (yorumlar, fotoğraflar, yol tarifi) */
function klinikHaritaLinki() {
  return "https://maps.google.com/?cid=" + KLINIK_CID;
}

/* Yol tarifi — varış noktası koordinat değil, doğrulanmış işletme profili */
function klinikYolTarifiLinki() {
  return "https://www.google.com/maps/dir/?api=1&destination=" +
    encodeURIComponent(KLINIK_PROFIL_ADI + ", Kızıltepe") + "&destination_place_id=" + KLINIK_PLACE_ID;
}

/* Gömülü harita: profil kartıyla (ad, puan, yol tarifi). API anahtarı gerekmez. */
function klinikHaritaEmbedLinki() {
  return "https://maps.google.com/maps?cid=" + KLINIK_CID + "&z=17&output=embed&hl=tr";
}

/* Varsayılan künye — vergi levhasındaki bilgiler sabit yazıldı */
var VARSAYILAN_KUNYE = {
  adSoyad: "RAMAZAN DAĞ",
  vergiTuru: "YILLIK GELİR VERGİSİ",
  kdvMuaf: true,
  iseBaslama: "2026-11-30",
  adres: LEVHA_ADRES,
  vkn: "2651539204",
  tckn: "14081742018",
  vergiDairesi: "KIZILTEPE",
  faaliyetKodu: "862303",
  faaliyetAdi: "ÖZEL MUAYENEHANELERDE SAĞLANAN DİŞ HEKİMLİĞİ UYGULAMA FAALİYETLERİ (YATILI HASTANE FAALİYETLERİ İLE DİŞ HİJYENİSTLERİ GİBİ PARAMEDİKAL DİŞ SAĞLIĞI PERSONELİNİN FAALİYETLERİ HARİÇ)",
  anaFaaliyet: true,
  isciCalistiriyor: false,
  muhtasarDonemi: "3 AYLIK",
  levhaOnayKodu: "2CIYECMF4AI",
  levhaTarihi: "2026-07-24"
};

/* Eski sürümlerde kaydedilmiş YANLIŞ varsayılanlar.
   Kullanıcı bunları hiç elle düzenlemediyse levha bilgisiyle değiştirilir. */
var ESKI_YANLIS_VKN = ["1066415124"];
var ESKI_YANLIS_ADRES = ["YENİKENT MAHALLESİ, MARDİN CAD. NO: 315 B, KIZILTEPE/MARDİN",
                         "YENİKENT MAHALLESİ, MARDİN CAD. NO: 315 B"];

/* Kullanıcının kaydettiği künyeyi oku (yoksa varsayılan) */
function vergiKunyeOku() {
  var k = null;
  try {
    k = JSON.parse(localStorage.getItem("nurdis_vergi_kunye") || "null");
  } catch (e) { k = null; }
  if (!k) k = {};

  /* Eski hatalı varsayılanlar localStorage'a yazılmışsa temizle */
  if (k.vkn && ESKI_YANLIS_VKN.indexOf(String(k.vkn).trim()) !== -1) delete k.vkn;
  if (k.adres && ESKI_YANLIS_ADRES.indexOf(String(k.adres).trim()) !== -1) delete k.adres;

  /* Varsayılanları üzerine yaz — eksik alan kalmasın */
  var sonuc = {};
  for (var a in VARSAYILAN_KUNYE) sonuc[a] = VARSAYILAN_KUNYE[a];
  for (var b in k) if (k[b] !== undefined && k[b] !== null && k[b] !== "") sonuc[b] = k[b];
  sonuc.adres = KLINIK_ADRES; /* v145: kayıtlı eski adres hiçbir yerde gösterilmez */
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

/* ══════════ BELGELERDE KULLANILACAK KÜNYE SATIRLARI ══════════
   Fatura, makbuz, reçete, rapor gibi tüm çıktılarda aynı bilgi basılsın
   diye tek noktadan üretilir.                                      */
function belgeKunyeMetni() {
  var k = vergiKunyeOku();
  return {
    adSoyad: k.adSoyad || "",
    vkn: k.vkn || "",
    tckn: k.tckn || "",
    vergiDairesi: k.vergiDairesi || "",
    adres: k.adres || "",
    /* Belgelerde basılacak kimlik: kullanıcı kararı → Vergi Kimlik No */
    kimlik: "VKN: " + (k.vkn || "") + (k.vergiDairesi ? " · " + k.vergiDairesi + " VD" : "")
  };
}

/* Tek satırlık adres + kimlik (belge alt bilgisi) */
function belgeAltBilgi() {
  var k = vergiKunyeOku();
  var p = [];
  if (k.adres) p.push(k.adres);
  if (k.vkn) p.push("VKN: " + k.vkn);
  if (k.vergiDairesi) p.push(k.vergiDairesi + " VD");
  return p.join(" · ");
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
      '<p style="font-size:12px;font-weight:800;color:#283593;margin:0;">🧾 Vergi Künyesi <span style="font-size:9px;font-weight:700;color:#5C6BC0;">(GİB Levhası)</span></p>' +
      kdvEtiket +
    '</div>' +
    '<table style="width:100%;border-collapse:collapse;">' +
      satir('ADI SOYADI', k.adSoyad || '—') +
      satir('VERGİ TÜRÜ', k.vergiTuru) +
      satir('VERGİ KİMLİK NO', k.vkn) +
      satir('TC KİMLİK NO', k.tckn ? (String(k.tckn).slice(0, 3) + '*****' + String(k.tckn).slice(-3)) : '—') +
      satir('VERGİ DAİRESİ', k.vergiDairesi) +
      satir('İŞE BAŞLAMA', k.iseBaslama ? new Date(k.iseBaslama).toLocaleDateString('tr-TR') : '—') +
      satir('İŞ YERİ ADRESİ', k.adres, true) +
      satir('FAALİYET KODU', k.faaliyetKodu) +
      satir('FAALİYET', k.faaliyetAdi, true) +
      satir('ANA FAALİYET', k.anaFaaliyet ? 'EVET' : 'HAYIR') +
      satir('İŞÇİ', k.isciCalistiriyor ? 'VAR' : 'ÇALIŞTIRMIYOR') +
      satir('MUHTASAR DÖNEMİ', k.muhtasarDonemi) +
      (k.levhaOnayKodu ? satir('LEVHA ONAY KODU', k.levhaOnayKodu) : '') +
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
    '<p style="font-size:9px;color:#5C6BC0;margin:8px 0 0;line-height:1.5;text-align:center;">' +
      'Kaynak: GİB Vergi Levhası · onay kodu <b>' + (k.levhaOnayKodu || '—') + '</b> · ' +
      'doğrulama: intvd.gib.gov.tr' +
    '</p>' +
  '</div>';
}

/* ══════════ DÜZENLEME FORMU ══════════ */
function vergiKunyeDuzenleHTML() {
  var k = vergiKunyeOku();

  function alan(id, etiket, deger, ipucu, genis) {
    return '<div style="' + (genis ? 'grid-column:1/-1;' : '') + '">' +
      '<p style="font-size:9.5px;font-weight:800;color:#3949AB;margin:0 0 3px;">' + etiket + '</p>' +
      '<input class="input" id="' + id + '" placeholder="' + (ipucu || '') + '" value="' + escapeAttr(deger || '') + '" ' +
        'style="width:100%;box-sizing:border-box;font-size:11px;padding:8px;" />' +
      '</div>';
  }

  return '' +
  '<div class="card p4 mb3" style="background:#E8EAF6;border:1.5px solid #3F51B5;">' +
    '<p style="font-size:12px;font-weight:800;color:#283593;margin:0 0 10px;">✏️ Vergi Künyesini Düzenle</p>' +

    '<p style="font-size:9.5px;color:#5C6BC0;margin:0 0 10px;line-height:1.5;">' +
      'Bu bilgiler vergi levhasından alınmıştır. Değiştirirseniz fatura, makbuz ve raporlara bu değerler basılır.' +
    '</p>' +

    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
      alan('vk-adSoyad', 'ADI SOYADI', k.adSoyad, 'Ramazan Dağ') +
      alan('vk-vergiTuru', 'VERGİ TÜRÜ', k.vergiTuru, 'YILLIK GELİR VERGİSİ') +
      alan('vk-vkn', 'VERGİ KİMLİK NO', k.vkn, '2651539204') +
      alan('vk-tckn', 'TC KİMLİK NO', k.tckn, '14081742018') +
      alan('vk-vergiDairesi', 'VERGİ DAİRESİ', k.vergiDairesi, 'KIZILTEPE') +
      alan('vk-iseBaslama', 'İŞE BAŞLAMA', k.iseBaslama, '2026-11-30') +
      '<div style="grid-column:1/-1;"><p style="font-size:9.5px;font-weight:800;color:#3949AB;margin:0 0 3px;">İŞ YERİ ADRESİ (sabit · Google İşletme Profili ile aynı)</p>' +
      '<input class="input" id="vk-adres" readonly value="' + escapeAttr(KLINIK_ADRES) + '" style="width:100%;box-sizing:border-box;font-size:11px;padding:8px;background:#EEF2F7;color:#555;" /></div>' +
      alan('vk-faaliyetKodu', 'FAALİYET KODU', k.faaliyetKodu, '862303') +
      alan('vk-muhtasarDonemi', 'MUHTASAR DÖNEMİ', k.muhtasarDonemi, '3 AYLIK') +
      alan('vk-faaliyetAdi', 'FAALİYET ADI', k.faaliyetAdi, '', true) +
    '</div>' +

    '<div style="margin-top:10px;display:grid;gap:6px;">' +
      '<label style="display:flex;align-items:center;gap:8px;font-size:10.5px;color:#1A237E;font-weight:700;">' +
        '<input type="checkbox" id="vk-kdvMuaf"' + (k.kdvMuaf ? ' checked' : '') + ' style="width:16px;height:16px;" />' +
        'KDV\'den muaf (faturalara KDV eklenmez)</label>' +
      '<label style="display:flex;align-items:center;gap:8px;font-size:10.5px;color:#1A237E;font-weight:700;">' +
        '<input type="checkbox" id="vk-anaFaaliyet"' + (k.anaFaaliyet ? ' checked' : '') + ' style="width:16px;height:16px;" />' +
        'Ana faaliyet</label>' +
      '<label style="display:flex;align-items:center;gap:8px;font-size:10.5px;color:#1A237E;font-weight:700;">' +
        '<input type="checkbox" id="vk-isci"' + (k.isciCalistiriyor ? ' checked' : '') + ' style="width:16px;height:16px;" />' +
        'İşçi çalıştırıyorum</label>' +
    '</div>' +

    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:12px;">' +
      '<button class="btn-primary" style="background:#2E7D32;font-size:11px;padding:10px;" data-action="vergi-kunye-kaydet">💾 Kaydet</button>' +
      '<button class="btn-primary" style="background:#78909C;font-size:11px;padding:10px;" data-action="vergi-kunye-vazgec">İptal</button>' +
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
      adSoyad: deger("vk-adSoyad"),
      vergiTuru: deger("vk-vergiTuru") || "YILLIK GELİR VERGİSİ",
      vkn: deger("vk-vkn"),
      tckn: deger("vk-tckn"),
      vergiDairesi: deger("vk-vergiDairesi"),
      iseBaslama: deger("vk-iseBaslama"),
      adres: KLINIK_ADRES,
      faaliyetKodu: deger("vk-faaliyetKodu"),
      faaliyetAdi: deger("vk-faaliyetAdi"),
      kdvMuaf: !!(document.getElementById("vk-kdvMuaf") || {}).checked,
      anaFaaliyet: !!(document.getElementById("vk-anaFaaliyet") || {}).checked,
      isciCalistiriyor: !!(document.getElementById("vk-isci") || {}).checked,
      muhtasarDonemi: deger("vk-muhtasarDonemi") || "3 AYLIK",
      levhaOnayKodu: vergiKunyeOku().levhaOnayKodu,
      levhaTarihi: vergiKunyeOku().levhaTarihi
    };
    /* Boş bırakılan alanlar varsayılana dönsün diye silinir */
    for (var a in yeni) if (yeni[a] === "") delete yeni[a];
    try { localStorage.setItem("nurdis_vergi_kunye", JSON.stringify(yeni)); } catch (e) {}
    window.__vergiDuzenleAcik = false;

    /* Firma bilgilerini de senkronla (e-Fatura + belgeler için) */
    try {
      var fb = JSON.parse(localStorage.getItem("nurdis_firma_bilgi") || "{}") || {};
      fb.unvan = fb.unvan || "NUR DİŞ & DENTAL KLİNİK";
      fb.vergiNo = yeni.vkn || vergiKunyeOku().vkn;
      fb.vergiDaire = yeni.vergiDairesi || vergiKunyeOku().vergiDairesi;
      fb.adres = KLINIK_ADRES;
      fb.il = "Mardin";
      fb.ilce = "Kızıltepe";
      localStorage.setItem("nurdis_firma_bilgi", JSON.stringify(fb));
      if (window.state) window.state.firmaBilgi = fb;
    } catch (e) {}

    if (typeof render === "function") render();
    if (typeof alert === "function") alert("Vergi künyesi kaydedildi.\n\n" +
      (yeni.kdvMuaf || vergiKunyeOku().kdvMuaf
        ? "KDV'den muaf → faturalara KDV eklenmeyecek."
        : "KDV mükellefi olarak işaretlendi."));
    return;
  }
  /* Kopyala */
  if (action === "vergi-kunye-kopyala") {
    var k = vergiKunyeOku();
    var metin = "VERGİ KÜNYESİ — NUR DİŞ & DENTAL KLİNİK\n" +
      "(Kaynak: GİB Vergi Levhası · Onay: " + (k.levhaOnayKodu || "-") + ")\n\n" +
      "Adı Soyadı: " + (k.adSoyad || "-") + "\n" +
      "Vergi Türü: " + k.vergiTuru + "\n" +
      "Vergi Kimlik No: " + k.vkn + "\n" +
      "TC Kimlik No: " + (k.tckn || "-") + "\n" +
      "Vergi Dairesi: " + k.vergiDairesi + "\n" +
      "İşe Başlama: " + (k.iseBaslama ? new Date(k.iseBaslama).toLocaleDateString("tr-TR") : "-") + "\n" +
      "İş Yeri Adresi: " + k.adres + "\n" +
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
