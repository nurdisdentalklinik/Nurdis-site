/* ══════════════════════════════════════════════════════════════════════
   KENDİ ÖLÇÜM PANELİMİZ — GA4'E GEREK YOK (v90)
   ──────────────────────────────────────────────────────────────────────
   NEDEN: Kullanıcı GA4 kullanıcı arayüzünde "Yönetim → Veri akışları →
   Ölçüm Kimliği" ekranına ulaşamıyor (telefon uygulamasında Yönetim yok).
   Çözüm: kendi ziyaretçi/olay kaydımız. Firebase zaten kurulu ve sayaç
   için kullanılıyor (canli_ziyaretci yolu).

   NE ÖLÇÜLÜR (hepsi ANONİM — IP/ad/e-posta/tel YOK):
     • Günlük ziyaretçi (tekil oturum)
     • Sayfa/ekran görüntüleme (hangi ekran kaç kez)
     • Telefon tıklama · WhatsApp tıklama · harita tıklama
     • Randevu talebi (misafir ayrımı)
     • Hizmet görüntüleme (hangi tedavi ilgi çekiyor)

   KVKK: Çerez rızası ("Kabul Et") OLMADAN hiçbir kayıt yazılmaz.
   "Sadece Gerekli" diyen ziyaretçi ölçüme DAHİL EDİLMEZ.

   DEPOLAMA: localStorage'da son 400 olay (cihazda). Firebase'e yalnızca
   günlük toplam sayaç yazılır (kural gereği tek alan: "son").
   ══════════════════════════════════════════════════════════════════════ */

var OLSUM_ANAHTAR = "nurdis_olcum_olaylar";
var OLSUM_MAKS = 400;

/* Rıza verildi mi? (olcum.js ile aynı anahtar) */
function olcumRizaVarMi() {
  try {
    var v = JSON.parse(localStorage.getItem("nurdis_cerez_rizasi") || "null");
    return !!(v && v.kabul === true);
  } catch (e) { return false; }
}

/* Oturum kimliği — canliOturumId varsa onu kullan */
function olcumOturumId() {
  try {
    if (typeof canliOturumId === "function") return canliOturumId();
  } catch (e) {}
  var k = "nurdis_olcum_oturum";
  var v = localStorage.getItem(k);
  if (!v) {
    v = "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    try { localStorage.setItem(k, v); } catch (e) {}
  }
  return v;
}

/* Olay yaz */
function olcumYaz(tur, ek) {
  if (!olcumRizaVarMi()) return;                 /* KVKK: rıza yoksa yazma */
  /* Sıfırla'ya basıldıktan hemen sonraki render kendi kaydını yazmasın */
  if (window.__olcumSifirlandi && (Date.now() - window.__olcumSifirlandi) < 2000) return;
  var kayit = {
    t: tur || "bilinmiyor",
    e: ek || "",
    s: olcumOturumId(),
    z: Date.now(),
    g: new Date().toISOString().slice(0, 10)
  };
  try {
    var liste = JSON.parse(localStorage.getItem(OLSUM_ANAHTAR) || "[]");
    if (!Array.isArray(liste)) liste = [];
    liste.push(kayit);
    if (liste.length > OLSUM_MAKS) liste = liste.slice(-OLSUM_MAKS);
    localStorage.setItem(OLSUM_ANAHTAR, JSON.stringify(liste));
  } catch (e) {}
  /* GA4 de kuruluysa oraya da gönder (varsa) */
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", tur, { ekran: ek || "", value: 1 });
    }
  } catch (e) {}
  /* 🌍 SİTE GENELİ: Firebase'e de yaz (tüm cihazlar toplansın) */
  olcumFirebaseYaz(tur);
}

/* 🌍 Firebase'e yaz — rıza zaten olcumYaz'da kontrol edildi.
   Aynı oturumda her tür için 1 kez yazar (spam olmasın). */
var _olcumFbYazilan = {};
function olcumFirebaseYaz(tur) {
  try {
    if (!tur) return;
    var alan = tur === "ekran" ? "ekran" : tur;      /* telefonn/whatsapp/harita/randevu/hizmet */
    if (_olcumFbYazilan[alan]) return;
    _olcumFbYazilan[alan] = 1;
    if (window.fb && typeof window.fb.olcumYaz === "function") {
      window.fb.olcumYaz(alan);
    }
  } catch (e) {}
}

/* 🌍 Site geneli kartı doldur */
var OLSUM_SITE_KAP = "olcum-site-icerik";
function olcumSiteGeneliDoldur() {
  var kap = document.getElementById(OLSUM_SITE_KAP);
  if (!kap) return;
  kap.innerHTML = '<p style="font-size:10px;color:#7E57C2;margin:0;">⏳ Tüm cihazların verisi getiriliyor…</p>';
  if (!(window.fb && typeof window.fb.olcumOku === "function")) {
    kap.innerHTML = '<p style="font-size:10px;color:#B39DDB;margin:0;">Bağlantı yok. Site geneli verisi şu an okunamıyor.</p>';
    return;
  }
  window.fb.olcumOku().then(function (v) {
    var k = document.getElementById(OLSUM_SITE_KAP);
    if (!k) return;
    if (!v) {
      k.innerHTML = '<p style="font-size:10px;color:#7E57C2;margin:0;line-height:1.6;">' +
        'Bugün henüz tüm cihazlardan veri gelmedi.<br>' +
        '<span style="font-size:9px;color:#9575CD;">(Firestore <b>gunluk_olcum</b> kuralı eklenmemişse bu alan boş kalır — cihaz sayacın yukarıda çalışmaya devam eder.)</span></p>';
      return;
    }
    function hucre(et, deger) {
      return '<div style="background:#fff;border-radius:9px;padding:8px;text-align:center;border:1px solid #D1C4E9;">' +
        '<p style="font-size:8.5px;color:#673AB7;margin:0 0 2px;font-weight:800;">' + et + '</p>' +
        '<p style="font-size:15px;font-weight:800;color:#4527A0;margin:0;">' + (Number(deger) || 0) + '</p></div>';
    }
    var toplam = 0;
    ["ekran", "telefon", "whatsapp", "harita", "randevu", "hizmet"].forEach(function (a) {
      toplam += Number(v[a]) || 0;
    });
    k.innerHTML =
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">' +
        hucre("👁️ Görüntüleme", v.ekran) +
        hucre("📞 Ara", v.telefon) +
        hucre("💬 WhatsApp", v.whatsapp) +
        hucre("🗺️ Harita", v.harita) +
        hucre("📅 Randevu", v.randevu) +
        hucre("🎯 Tedavi detayı", v.hizmet) +
      '</div>' +
      '<p style="font-size:9px;color:#5E35B1;margin:7px 0 0;line-height:1.5;">' +
        '📅 <b>' + (v.gun || new Date().toISOString().slice(0, 10)) + '</b> tarihli, ' +
        '<b>' + toplam + '</b> toplam hareket · tüm cihazlar (anonim)' +
      '</p>';
    return;
  }).catch(function () {
    var k = document.getElementById(OLSUM_SITE_KAP);
    if (k) k.innerHTML = '<p style="font-size:10px;color:#B39DDB;margin:0;">Veri alınamadı. Sonra tekrar dene.</p>';
  });
}

/* Olayları oku */
function olcumOlaylar() {
  try {
    var l = JSON.parse(localStorage.getItem(OLSUM_ANAHTAR) || "[]");
    return Array.isArray(l) ? l : [];
  } catch (e) { return []; }
}

/* Özet çıkar */
function olcumOzet() {
  var l = olcumOlaylar();
  var bugun = new Date().toISOString().slice(0, 10);
  var s = {
    toplam: l.length,
    bugunSayfa: 0,
    bugunTekil: 0,
    tel: 0, wa: 0, harita: 0, randevu: 0, randevuMisafir: 0,
    ekranlar: {}, hizmetler: {}, gunler: {}
  };
  var bugunOturum = {};
  l.forEach(function (o) {
    s.gunler[o.g] = (s.gunler[o.g] || 0) + 1;
    if (o.t === "ekran") {
      s.ekranlar[o.e] = (s.ekranlar[o.e] || 0) + 1;
      if (o.g === bugun) { s.bugunSayfa++; bugunOturum[o.s] = 1; }
    }
    if (o.t === "hizmet" && o.e) s.hizmetler[o.e] = (s.hizmetler[o.e] || 0) + 1;
    if (o.t === "telefon") s.tel++;
    if (o.t === "whatsapp") s.wa++;
    if (o.t === "harita") s.harita++;
    if (o.t === "randevu") { s.randevu++; if (o.e === "misafir") s.randevuMisafir++; }
  });
  s.bugunTekil = Object.keys(bugunOturum).length;
  return s;
}

/* Ekran görüntülemeyi kaydet.
   ⚠️ render() sırasında değil, render BİTTİKTEN sonra yazılır; aksi halde
   iç içe render çağrılarında hep aynı ekran (ör. "home") kaydediliyordu. */
var _olcumSonEkran = null;
function olcumEkran() {
  try {
    /* state global bir değişken (window.state DEĞİL) — typeof ile kontrol et */
    var e = (typeof state !== "undefined" && state && state.screen)
            || location.hash.replace("#", "") || "home";
    if (e === _olcumSonEkran) return;          /* aynı ekranı üst üste saymayalım */
    _olcumSonEkran = e;
    olcumYaz("ekran", e);
  } catch (e2) {}
}

/* render() bittikten sonra çağrılır (ekran.js) */
function olcumEkranGecikmeli() {
  setTimeout(function () {
    _olcumSonEkran = null;      /* ekran değişmiş olabilir, yeniden değerlendir */
    olcumEkran();
  }, 60);
}

/* ══════════ OTOMATİK YAKALAMA ══════════ */
document.addEventListener("click", function (ev) {
  var a = ev.target && ev.target.closest ? ev.target.closest("a") : null;
  if (!a) return;
  var h = a.getAttribute("href") || "";
  if (h.indexOf("tel:") === 0) olcumYaz("telefon", "");
  else if (h.indexOf("wa.me") !== -1) olcumYaz("whatsapp", "");
  else if (h.indexOf("google.com/maps") !== -1) olcumYaz("harita", "");
}, true);

/* ══════════ YÖNETİCİ PANELİ KARTI ══════════ */
function olcumPanelHTML() {
  var o = olcumOzet();
  var riza = olcumRizaVarMi();

  function kutu(etiket, deger, renk) {
    return '<div style="background:#fff;border-radius:10px;padding:9px;text-align:center;' +
      'border:1px solid ' + renk + '33;">' +
      '<p style="font-size:9px;color:#546E7A;margin:0 0 3px;font-weight:700;">' + etiket + '</p>' +
      '<p style="font-size:16px;font-weight:800;color:' + renk + ';margin:0;">' + deger + '</p>' +
      '</div>';
  }

  function sirali(obj, sinir) {
    var arr = Object.keys(obj).map(function (k) { return [k, obj[k]]; });
    arr.sort(function (a, b) { return b[1] - a[1]; });
    return arr.slice(0, sinir || 5);
  }

  var ekranSatir = sirali(o.ekranlar, 6).map(function (p) {
    return '<div style="display:flex;justify-content:space-between;font-size:10.5px;padding:4px 0;border-bottom:1px solid #ECEFF1;">' +
      '<span style="color:#37474F;">' + escapeHtml(p[0]) + '</span>' +
      '<b style="color:#0B6E86;">' + p[1] + '</b></div>';
  }).join("") || '<p style="font-size:10px;color:#90A4AE;margin:0;">Henüz veri yok.</p>';

  var hizmetSatir = sirali(o.hizmetler, 5).map(function (p) {
    return '<div style="display:flex;justify-content:space-between;font-size:10.5px;padding:4px 0;border-bottom:1px solid #ECEFF1;">' +
      '<span style="color:#37474F;">' + escapeHtml(p[0]) + '</span>' +
      '<b style="color:#6A1B9A;">' + p[1] + '</b></div>';
  }).join("") || '<p style="font-size:10px;color:#90A4AE;margin:0;">Henüz veri yok.</p>';

  return '' +

  /* 🌍 SİTE GENELİ — tüm cihazlar */
  '<div class="card p4 mb3" style="background:linear-gradient(135deg,#EDE7F6,#E1D5F7);border:1px solid #B39DDB;">' +
    '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">' +
      '<p style="font-size:12px;font-weight:800;color:#4527A0;margin:0;">🌍 TÜM CİHAZLAR (site geneli)</p>' +
      '<button class="btn-primary" style="background:#673AB7;font-size:9.5px;padding:5px 9px;" data-action="olcum-site-yenile">🔄</button>' +
    '</div>' +
    '<p style="font-size:9.5px;color:#5E35B1;margin:0 0 9px;line-height:1.55;">' +
      'Sitenin tamamında (senin telefonun + ziyaretçiler) bugün kaç kez bakıldı/tıklandı. ' +
      'Kişisel veri yok — sadece sayı.' +
    '</p>' +
    '<div id="olcum-site-icerik"><p style="font-size:10px;color:#7E57C2;margin:0;">⏳ Yükleniyor…</p></div>' +
  '</div>' +
  '<div class="card p4 mb3" style="background:linear-gradient(135deg,#FFF3E0,#FBE9E7);border:1px solid #FFB74D;">' +
    '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">' +
      '<p style="font-size:12px;font-weight:800;color:#E65100;margin:0;">📈 Ziyaret & Tıklama Raporu</p>' +
      '<span style="background:' + (riza ? '#E8F5E9' : '#FFEBEE') + ';color:' + (riza ? '#1B5E20' : '#C62828') + ';' +
        'border-radius:6px;padding:3px 8px;font-size:9px;font-weight:800;">' +
        (riza ? 'KAYIT AÇIK' : 'KAYIT KAPALI') + '</span>' +
    '</div>' +
    '<p style="font-size:9.5px;color:#BF360C;margin:0 0 10px;line-height:1.55;">' +
      'Google Analytics\'e gerek yok — bu cihazda tutulan kendi sayacımız. ' +
      'Kişisel veri saklanmaz (IP, ad, telefon yok).' +
    '</p>' +

    '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:10px;">' +
      kutu('BUGÜN TEKİL', o.bugunTekil, '#0B6E86') +
      kutu('BUGÜN GÖRÜNTÜ', o.bugunSayfa, '#2E7D32') +
      kutu('TOPLAM KAYIT', o.toplam, '#5E35B1') +
    '</div>' +

    '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-bottom:12px;">' +
      kutu('📞 ARA', o.tel, '#0B6E86') +
      kutu('💬 WA', o.wa, '#25D366') +
      kutu('🗺️ HARİTA', o.harita, '#E65100') +
      kutu('📅 RANDEVU', o.randevu, '#C62828') +
    '</div>' +

    '<p style="font-size:10px;font-weight:800;color:#E65100;margin:0 0 5px;">EN ÇOK GÖRÜNTÜLENEN EKRANLAR</p>' +
    ekranSatir +

    '<p style="font-size:10px;font-weight:800;color:#6A1B9A;margin:12px 0 5px;">EN ÇOK BAKILAN TEDAVİLER</p>' +
    hizmetSatir +

    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:12px;">' +
      '<button class="btn-primary" style="background:#E65100;font-size:11px;padding:10px;" data-action="olcum-yenile">🔄 Yenile</button>' +
      '<button class="btn-primary" style="background:#78909C;font-size:11px;padding:10px;" data-action="olcum-temizle">🗑️ Sıfırla</button>' +
    '</div>' +

    '<p style="font-size:9px;color:#8D6E63;margin:9px 0 0;line-height:1.6;">' +
      '⚠️ Ziyaretçi çerez şeridinde <b>"Kabul Et"</b> demeden hiçbir kayıt tutulmaz (KVKK). ' +
      'Bu yüzden sayılar Google Analytics\'ten düşük görünebilir — bu normaldir.' +
    '</p>' +
  '</div>';
}

/* Butonlar */
document.addEventListener("click", function (ev) {
  var el = ev.target && ev.target.closest ? ev.target.closest("[data-action]") : null;
  if (!el) return;
  var a = el.getAttribute("data-action");
  if (a === "olcum-yenile") {
    if (typeof render === "function") render();
    return;
  }
  if (a === "olcum-site-yenile") {
    olcumSiteGeneliDoldur();
    return;
  }
  if (a === "olcum-temizle") {
    if (!confirm("Bu cihazdaki tüm ölçüm kayıtları silinsin mi?")) return;
    window.__olcumSifirlandi = Date.now();      /* render'ın tekrar yazmasını engelle */
    try { localStorage.removeItem(OLSUM_ANAHTAR); } catch (e) {}
    if (typeof render === "function") render();
    return;
  }
}, true);

/* ══════════ DIŞA AÇ (diğer dosyalar kullanır) ══════════ */
window.olcumSiteGeneliDoldur = olcumSiteGeneliDoldur;

/* Panel ekrana geldiğinde site geneli verisini kendiliğinden getir */
(function () {
  var denendi = 0;
  var z = setInterval(function () {
    denendi++;
    if (document.getElementById(OLSUM_SITE_KAP)) {
      clearInterval(z);
      setTimeout(olcumSiteGeneliDoldur, 1200);
    } else if (denendi > 40) {
      clearInterval(z);
    }
  }, 400);
})();

/* ══════════ DIŞA AÇ (diğer dosyalar kullanır) ══════════ */
window.olcumYaz = olcumYaz;
window.olcumEkran = olcumEkran;
window.olcumEkranGecikmeli = olcumEkranGecikmeli;
window.olcumOzet = olcumOzet;
