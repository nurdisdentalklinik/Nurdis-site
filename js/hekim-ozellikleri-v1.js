/* =====================================================================
   DİŞ HEKİMİ RAMAZAN DAĞ — Hekim İş Akışı Ek Özellikleri v1
   Dosya konumu: js/hekim-ozellikleri-v1.js

   Eklediği özellikler:
   1) Tedavi planında İmplant = yalnızca titanyum vida (kuron/diş eklemez).
      "İmplant Üst Yapısı (Kuron)" ayrı satır olarak sonradan eklenebilir.
   2) Hastada ağızda olmayan (eksik) dişleri tıklayarak çeneden çıkarma ve
      tekrar tıklayarak geri ekleme ("Eksik dişleri düzenle" modu).
   3) Tedavi listesini WhatsApp ile paylaşma (plan önizleme ekranında ve
      hasta dosyasındaki kayıtlı planlarda).
   4) Ödeme / mali bilgiyi (Toplam · Ödenen · Kalan bakiye) WhatsApp ile
      hasta telefonuna gönderme (hasta dosyası → Hasta mali özeti).
   5) Hatırlatıcı: Yönetici Girişi ekranında ve Yönetim Paneli → Randevular
      sekmesinde. Gün, saat ve not belirlenir; saati gelince sesli uyarı,
      ekranda kalıcı uyarı kartı ve (izin verilirse) sistem bildirimi verir.

   Uyumluluk:
   - Sitenin CSP kurallarına uyar: inline <script>, onclick= KULLANMAZ.
   - Veri modelini bozmaz: kalemler yalnızca orijinal {islem,kapsam,dis,birimKurus}
     alanlarıyla orijinal tpKalemEkle() fonksiyonuyla eklenir; tpDogrula uyumludur.
   - core.js / tedavi-plani.js / hasta-dosya.js dosyalarının içi değiştirilmez.
   ===================================================================== */
(function () {
  "use strict";

  var STYLE_ID = "ndh-ozellik-stil";
  var UST_ADI = "İmplant Üst Yapısı (Kuron)";
  var EKSIK_LS = "nurdis_eksik_disler_v1";
  var UST_FIYAT_LS = "ndh_ust_fiyat_v1";
  var HAT_LS = "nurdis_hatirlaticilar_v1";

  var _eksikModAcik = false;
  var _hatListesiAcik = true;
  var _sonPlanaEsitHasta = "";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /* Global lexical değişkenlere güvenli erişim (doğrudan kapsam erişimi, eval yok) */
  function kalemlerOku() { try { return _tpKalemler || []; } catch (e) { return []; } }
  function kalemlerYaz(v) { try { _tpKalemler = v; } catch (e) {} }
  function hedefOku() { try { return _tpHedef || null; } catch (e) { return null; } }
  function hedefYaz(v) { try { _tpHedef = v; } catch (e) {} }
  function islemYaz(ad) { try { _tpIslem = ad; } catch (e) {} }
  function hdModOku() { try { return _hdMod; } catch (e) { return ""; } }
  function hdHastaOku() { try { return _hdHasta || ""; } catch (e) { return ""; } }
  function hdHastalarOku() { try { return _hdHastalar || []; } catch (e) { return []; } }
  function hdOlaylarOku() { try { return _hdOlaylar || []; } catch (e) { return []; } }
  function yeniPlanHastaMi(h) {
    try { return typeof _tpHasta !== "undefined" ? _tpHasta : h; } catch (e) { return h; }
  }

  function yenidenCiz() {
    try { if (typeof render === "function") render(); } catch (e) { try { window.dispatchEvent(new Event("hashchange")); } catch (e2) {} }
  }

  /* ---------------- Basit Toast ---------------- */
  var _toastZaman = null;
  function toast(metin, renk) {
    var t = document.getElementById("ndh-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "ndh-toast";
      t.className = "ndh-root";
      document.body.appendChild(t);
    }
    t.textContent = metin;
    t.style.background = renk || "#0d3b47";
    t.classList.add("gorunur");
    clearTimeout(_toastZaman);
    _toastZaman = setTimeout(function () { t.classList.remove("gorunur"); }, 3400);
  }

  /* =====================================================================
     1) İMPLANT VİDASI (üst yapısız, yalnız titanyum vida)
     ===================================================================== */
  function vidaSvg() {
    // Üst çenede vida ucu kemikte yukarı bakar; alt çenede .alt ile 180° döner.
    return '<svg viewBox="0 0 44 108" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;display:block;overflow:visible;">' +
      '<defs>' +
        '<linearGradient id="ndhTi" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" stop-color="#566573"/><stop offset="0.2" stop-color="#b8c4cf"/>' +
          '<stop offset="0.34" stop-color="#f8fafc"/><stop offset="0.52" stop-color="#cfd8e0"/>' +
          '<stop offset="0.8" stop-color="#7d8c99"/><stop offset="1" stop-color="#4c5966"/>' +
        '</linearGradient>' +
        '<linearGradient id="ndhCollar" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" stop-color="#6d7b88"/><stop offset="0.3" stop-color="#f4f7fa"/>' +
          '<stop offset="0.6" stop-color="#d6dee6"/><stop offset="1" stop-color="#62707d"/>' +
        '</linearGradient>' +
      '</defs>' +
      // Üst uç (yivsiz konik başlangıç)
      '<path d="M16 7 Q22 1 28 7 L29.5 16 L14.5 16 Z" fill="url(#ndhTi)" stroke="#4d5c68" stroke-width="0.7"/>' +
      // Konik vida gövdesi
      '<path d="M13.5 14 L30.5 14 L33 84 L11 84 Z" fill="url(#ndhTi)" stroke="#4c5b68" stroke-width="0.8"/>' +
      // Yivler (thread dişleri) — 9 katman
      [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) {
        var y = 18 + i * 7.2;
        var half = 9.3 + i * 0.58;
        var cx = 22;
        return '<path d="M ' + (cx - half).toFixed(1) + ' ' + (y + 2).toFixed(1) +
          ' Q ' + cx + ' ' + (y - 2.2).toFixed(1) + ' ' + (cx + half).toFixed(1) + ' ' + (y + 2).toFixed(1) +
          ' L ' + (cx + half - 1.2).toFixed(1) + ' ' + (y + 4.8).toFixed(1) +
          ' Q ' + cx + ' ' + (y + 1).toFixed(1) + ' ' + (cx - half + 1.2).toFixed(1) + ' ' + (y + 4.8).toFixed(1) +
          ' Z" fill="url(#ndhTi)" stroke="#42505d" stroke-width="0.55"/>';
      }).join("") +
      // Boyun / collar (vida platformu — kuron değildir, metal halka)
      '<rect x="9.5" y="84" width="25" height="7" rx="1.6" fill="url(#ndhCollar)" stroke="#566471" stroke-width="0.8"/>' +
      '<rect x="11" y="91" width="22" height="4" rx="1.2" fill="url(#ndhCollar)" stroke="#566471" stroke-width="0.6"/>' +
      // Parlama şeridi
      '<rect x="16.5" y="15" width="3.2" height="67" rx="1.5" fill="rgba(255,255,255,0.35)"/>' +
    '</svg>';
  }

  function disGorselSarmal() {
    // tpDisGorselDurumu'yu sarmalayarak implant+üst yapı bayrağını ekler.
    if (typeof window.tpDisGorselDurumu === "function" && !window.tpDisGorselDurumu.__ndhWrap) {
      var orig = window.tpDisGorselDurumu;
      var sarmal = function (n, satir) {
        var d = orig(n, satir);
        d.ustYapi = (satir || []).some(function (k) { return k.islem === UST_ADI; });
        return d;
      };
      sarmal.__ndhWrap = true;
      window.tpDisGorselDurumu = sarmal;
    }

    /* v157: implant görseli (gerçekçi vida / dayanak + kuron) tedavi-plani.js'te; bu sarmallar kapalı */
    if (false && typeof window.tpDisResmi === "function" && !window.tpDisResmi.__ndhWrap) {
      var origResim = window.tpDisResmi;
      var resimSarmal = function (n, durum) {
        if (durum && durum.ana === "implant" && !durum.ustYapi) {
          // Hastaya henüz diş (kuron) eklenmedi: SADECE VİDA!
          return '<span class="tp-cene-dis-resim tp-koklu ndh-vida-govde ' + (n >= 30 ? "alt" : "ust") + '" aria-hidden="true">' + vidaSvg() + "</span>";
        }
        // Üst yapı eklendiyse orijinal vida+kuron 3B görseli gösterilir.
        return origResim(n, durum);
      };
      resimSarmal.__ndhWrap = true;
      window.tpDisResmi = resimSarmal;
    }

    if (false && typeof window.tpYariKaplama === "function" && !window.tpYariKaplama.__ndhWrap) {
      var origYari = window.tpYariKaplama;
      var yariSarmal = function (n, durum) {
        // İmplant dişinde üst yapı yönetimini bizim ÜST_ADI satırımız yapsın; yarım kaplama binmesin.
        if (durum && durum.ana === "implant") return "";
        return origYari(n, durum);
      };
      yariSarmal.__ndhWrap = true;
      window.tpYariKaplama = yariSarmal;
    }
  }

  /* Eksik diş bilgisi (hasta bazında bu cihazda saklanır, kişisel ad tutmaz) */
  function eksikHaritasi() {
    try { return JSON.parse(localStorage.getItem(EKSIK_LS) || "{}") || {}; } catch (e) { return {}; }
  }
  function eksikYaz(harita) {
    try { localStorage.setItem(EKSIK_LS, JSON.stringify(harita)); } catch (e) {}
  }
  function aktifHastaAnahtari() {
    return hdHastaOku() || String(yeniPlanHastaMi("")) || "genel";
  }
  function eksikListesi(hid) {
    /* v157: tek kaynak tedavi-plani.js (planla birlikte sunucuda saklanır) */
    try { if (typeof tpEksikListe === "function" && typeof _tpHasta !== "undefined" && _tpHasta) return tpEksikListe(); } catch (e) {}
    try { if (typeof tpSonEksikDisler === "function") return tpSonEksikDisler(); } catch (e) {}
    return [];
  }
  function isEksik(n, hid) {
    return false; /* v157: eksik diş tek sistem (tedavi-plani.js); eksik dişe implant/üst yapı eklenebilir */
  }
  var TP_DISLER_LISTE = [18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28,48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38];
  function eksikToggle(n) {
    n = Number(n);
    var hid = aktifHastaAnahtari();
    var m = eksikHaritasi();
    var liste = eksikListesi(hid);
    var cikis = !liste.includes(n);
    if (cikis) liste.push(n); else liste = liste.filter(function (x) { return x !== n; });
    m[hid] = liste;
    eksikYaz(m);
    return { cikis: cikis, n: n };
  }

  /* Orijinal tpDisButon geometrisiyle eksik yuva ve mod düzenlemesi */
  function disKonum(n) {
    var hepsi = [18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28];
    var alt = [48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38];
    var satir = n < 30 ? hepsi : alt;
    var i = satir.indexOf(n);
    if (i < 0) i = 0;
    var agirlik = [.75,.88,.95,.82,.77,.88,.75,1,1,.75,.88,.77,.82,.95,.88,.75];
    var toplam = agirlik.reduce(function (a, b) { return a + b; }, 0);
    var bas = agirlik.slice(0, i).reduce(function (a, b) { return a + b; }, 0);
    var w = 98 * agirlik[i] / toplam;
    var x = 1 + 98 * (bas + agirlik[i] / 2) / toplam;
    var ustKenar = [34.3,27.3,25.5,20.6,18.4,15.7,14.2,14.5,10.9,10.4,13.4,10.4,10.9,14.3,14,15.7,18.4,20.4,25.5,27.3,34.2];
    var altKenar = [60,72.4,76.4,79.6,83.7,83.4,87.2,87.2,87.6,89,87.9,89,87.5,87.3,87.2,83.4,83.7,79.6,76.6,72.4,60.6];
    var nokta = Math.min(19.999, Math.max(0, x / 5)), z = Math.floor(nokta), f = nokta - z;
    var sinir = function (a) { return a[z] * (1 - f) + a[z + 1] * f; };
    var y = n < 30 ? sinir(ustKenar) - 2.5 : sinir(altKenar) - 23.5;
    return { x: x, y: y, w: w };
  }

  function disButonSarmal() {
    return; /* v157: eksik diş tek sistem — tedavi-plani.js (boşluğa dokun: işlem; köşedeki ×: geri ekle) */
    if (typeof window.tpDisButon !== "function" || window.tpDisButon.__ndhWrap) return;
    var origBtn = window.tpDisButon;
    var fn = function (n, i) {
      var eksik = isEksik(n);
      if (eksik) {
        var p = disKonum(n);
        var ust = n < 30;
        var yUst = ust ? Math.max(9, p.y + 3) : Math.min(66, p.y + 1);
        var ip = esc(n + " numaralı diş hastada eksik" + (_eksikModAcik ? " — geri eklemek için dokunun" : ""));
        return '<button type="button" class="ndh-eksik-yuva ' + (ust ? "ust" : "alt") + (_eksikModAcik ? " mod-acik" : "") + '" ' +
          'style="left:' + p.x.toFixed(2) + '%;top:' + yUst.toFixed(1) + '%;width:' + (p.w * 0.95).toFixed(2) + '%;" ' +
          'data-ndh="eksik-tik" data-dis="' + n + '" aria-label="' + ip + '" title="' + ip + '">' +
          '<span class="ndh-yuva-ikon">' + (_eksikModAcik ? "+" : "×") + "</span>" +
          '<span class="ndh-yuva-no">' + n + "</span>" +
          "</button>";
      }
      var html = origBtn(n, i);
      if (_eksikModAcik) {
        html = html.replace('data-action="tp-dis-sec"', 'data-ndh="eksik-tik"');
        html = html.replace('class="tp-cene-dis ', 'class="tp-cene-dis ndh-mod-dis ');
      }
      return html;
    };
    fn.__ndhWrap = true;
    window.tpDisButon = fn;
  }

  function eksikToolbarHTML() {
    return ""; /* v157: tek araç çubuğu tedavi-plani.js'te */
    var hid = yeniPlanHastaMi(hdHastaOku());
    var eksik = eksikListesi(hid);
    return (
      '<div class="ndh-eksik-bar ' + (_eksikModAcik ? "acik" : "") + '">' +
        '<div class="ndh-eksik-ust">' +
          '<button type="button" class="ndh-btn ' + (_eksikModAcik ? "ndh-btn-amber" : "ndh-btn-cikis") + '" data-ndh="eksik-mod">' +
            (_eksikModAcik ? "✓ Eksik seçimi bitir" : "Eksik dişleri düzenle (çıkar / ekle)") +
          "</button>" +
          '<span class="ndh-eksik-sayac">' + (eksik.length ? "Ağızda olmayan: <b>" + eksik.length + "</b> diş" : "Eksik diş işaretlenmedi") + "</span>" +
        "</div>" +
        (_eksikModAcik
          ? '<p class="ndh-eksik-ipucu"><b>Eksik Mod Açık:</b> Hastada olmayan dişlere dokun → çeneden kalksın. Yanlış çıkardığına tekrar dokun → geri gelsin. Bitince turuncu düğmeyle modu kapat.</p>'
          : "") +
        (eksik.length
          ? '<div class="ndh-eksik-cipler"><span class="ndh-chip-baslik">Eksikler:</span>' +
            eksik.map(function (d) { return '<button type="button" class="ndh-eksik-cip" data-ndh="eksik-tik" data-dis="' + d + '" title="' + d + ' dişini geri ekle">' + d + " ×</button>"; }).join("") +
          "</div>"
          : "") +
      "</div>"
    );
  }

  function tpRenderSarmal(p) {
    var orig = tpRenderSarmal._orig;
    if (!orig) return "";
    // Farklı hasta dosyasına geçildiyse eksik modunu kapat
    var hid = String(hdHastaOku() || (p && p.id) || "");
    if (_sonPlanaEsitHasta && _sonPlanaEsitHasta !== hid) _eksikModAcik = false;
    _sonPlanaEsitHasta = hid;

    var html = orig(p);
    // Eksik diş modu araç çubuğunu çene sahnesinin hemen üstüne yerleştir
    var sahneAnk = '<div class="tp-cene-sahne"';
    if (html.indexOf("ndh-eksik-bar") === -1 && html.indexOf(sahneAnk) !== -1) {
      html = html.replace(sahneAnk, eksikToolbarHTML() + sahneAnk);
    }

    // WhatsApp tedavi listesi paylaşım kutusunu onay düğmesinin üstüne yerleştir
    var onayAnk = '<button class="btn-primary" data-action="tp-onay" id="tp-onay"';
    if (html.indexOf("ndh-plan-wa-kutu") === -1 && html.indexOf(onayAnk) !== -1) {
      var kutu =
        '<div class="ndh-wa-kutu ndh-plan-wa-kutu">' +
          '<div class="ndh-wa-kutu-bas"><span class="ndh-wa-ikon">' + waSvg() + "</span><div><b>Tedavi listesini WhatsApp ile paylaş</b><small>Hastanın telefonuna gider (veya numara seçebilirsiniz). Önizleme açılır, onayınızla gönderilir.</small></div></div>" +
          '<div class="ndh-wa-btn-sira">' +
            '<button type="button" class="ndh-btn ndh-btn-wa" data-ndh="paylas-plan">' + waSvg() + " Listeyi WhatsApp’ta Önizle</button>" +
          "</div>" +
        "</div>";
      html = html.replace(onayAnk, kutu + onayAnk);
    }
    return html;
  }

  /* tpIslemPenceresi içine ayrı "İmplant Üst Yapısı (Kuron)" ekleme alanı */
  function ustFiyatVarsayilanTL() {
    try {
      var kayit = localStorage.getItem(UST_FIYAT_LS);
      if (kayit && !isNaN(Number(kayit))) return String(kayit);
    } catch (e) {}
    try { if (typeof hdFiyatlar === "function" && hdFiyatlar()["Zirkonyum Kaplama"] !== undefined) return String(hdFiyatlar()["Zirkonyum Kaplama"]); } catch (e) {}
    return "5000";
  }

  function islemPenceresiSarmal() {
    if (typeof window.tpIslemPenceresi !== "function" || window.tpIslemPenceresi.__ndhWrap) return;
    var orig = window.tpIslemPenceresi;
    var fn = function () {
      var html = orig();
      var h = hedefOku();
      if (!h || h.kapsam !== "dis") return html;
      var dis = Number(h.dis);
      var kalemler = kalemlerOku();
      var implantVar = kalemler.some(function (k) { return k.islem === "İmplant" && (Number(k.dis) === dis || k.kapsam !== "dis"); });
      var ustVar = kalemler.some(function (k) { return k.islem === UST_ADI && Number(k.dis) === dis; });
      var ek =
        '<div class="ndh-ust-kutu">' +
          '<div class="ndh-ust-bas">' +
            '<span class="ndh-ust-simge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:22px;height:22px;"><path d="M5 8c0-4 3-5 7-3 4-2 7-1 7 3l-1.5 7c-.4 1.6-1.8 1.8-2.6.4L13.5 14l-2.5 3-2-3-1.4 1.4C6.8 16.8 5.4 16.6 5 15z"/><path d="M7 18.5h10"/></svg></span>' +
            "<div><b>İmplant Üst Yapısı (Kuron)</b><small>Vidadan ayrı eklenir · " + esc(dis) + " numaralı diş" + (implantVar ? " · İmplant planda ✓" : "") + "</small></div>" +
          "</div>" +
          '<p class="ndh-ust-not">' + (ustVar ? "Bu diş için üst yapı zaten planda." : "Vida işlemi ayrıdır. Dişin kuronunu (üst yapısını) ayrı satır ve kendi ücretiyle ekleyin.") + "</p>" +
          (!ustVar
            ? '<div class="ndh-ust-satir"><input class="input" id="ndh-ust-fiyat" type="number" min="0" step="100" value="' + esc(ustFiyatVarsayilanTL()) + '" aria-label="Üst yapı ücreti (TL)" /><button type="button" class="ndh-btn ndh-btn-ust" data-ndh="ust-ekle" data-dis="' + dis + '">Üst Yapıyı Ekle</button></div>'
            : "") +
        "</div>";
      if (html.indexOf('<div class="tp-secim-liste">') !== -1) {
        html = html.replace('<div class="tp-secim-liste">', ek + '<div class="tp-secim-liste">');
      } else {
        html = html.replace("</section>", ek + "</section>");
      }
      return html;
    };
    fn.__ndhWrap = true;
    window.tpIslemPenceresi = fn;
  }

  /* Tedavi planı WhatsApp mesajı oluşturucu */
  function paraFmt(kurus) {
    try { if (typeof hdPara === "function") return hdPara(kurus); } catch (e) {}
    return "₺" + (Number(kurus || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function kapsamMetin(k) {
    try { if (typeof tpKapsamAd === "function") return tpKapsamAd(k); } catch (e) {}
    return k.kapsam === "dis" ? ("Diş " + k.dis) : k.kapsam === "ust" ? "Üst çene" : k.kapsam === "alt" ? "Alt çene" : "Tüm ağız";
  }

  function planMesajiBilgisi(p, kalemler, brut, indirim, net, tarih, hid) {
    p = p || {};
    var adSoyad = [p.ad, p.soyad].filter(Boolean).join(" ") || "Değerli Hastamız";
    var satirlar = (kalemler || []).map(function (k, i) {
      return (i + 1) + ". *" + String(k.islem) + "*\n   " + kapsamMetin(k) + " · " + paraFmt(Number(k.birimKurus || 0));
    }).join("\n");
    var eksik = eksikListesi(hid || hdHastaOku() || yeniPlanHastaMi(""));
    var satir =
      "*DİŞ HEKİMİ RAMAZAN DAĞ*\n*TEDAVİ LİSTESİ / PLAN ÖNERİSİ*\n\n" +
      "Sayın *" + adSoyad + "*\nTarih: " + (tarih || new Date().toISOString().slice(0, 10)) + "\n\n" +
      "*Uygulanacak İşlemler:*\n" + (satirlar || "—") + "\n";
    if (eksik.length) satir += "\n*Ağızda bulunmayan (eksik) dişler:*\n" + eksik.slice().sort(function (a, b) { return a - b; }).join(", ") + "\n";
    satir += "\n";
    if (Number(indirim || 0) > 0) {
      satir += "Ara toplam: " + paraFmt(brut) + "\nİndirim: -" + paraFmt(indirim) + "\n";
    }
    satir += "*TOPLAM TUTAR: " + paraFmt(net) + "*\n\n" +
      "Not: Bu liste planlanan tedavileri gösterir; işlemlerin tamamlandığı anlamına gelmez. Kesin tedavi planı hekim muayenesine göre netleşir.\n" +
      "Diş Hekimi Ramazan Dağ · Kızıltepe / Mardin\nTel: 0505 105 03 02";
    return { konu: "Tedavi Listesi — " + adSoyad, metin: satir, tel: p.telefon || "" };
  }

  function mevcutPlanWhatsAppBilgisi() {
    var p = hdHastalarOku().find(function (x) { return String(x.id) === String(yeniPlanHastaMi(hdHastaOku())); }) || {};
    var k = kalemlerOku().slice();
    var brut = 0, indirim = 0, net = 0;
    try {
      var t = String(document.getElementById("tp-yuzde")?.value ?? (typeof _tpIndirimMetin !== "undefined" ? _tpIndirimMetin : "0"));
      var y = document.getElementById("tp-yuzde")?.value;
      var tt = document.getElementById("tp-tutar")?.value;
      var tip = (typeof _tpIndirimTip !== "undefined" ? _tpIndirimTip : "yuzde");
      var metin = tip === "yuzde" ? (y != null ? y : t) : (tt != null ? tt : (typeof _tpIndirimMetin !== "undefined" ? _tpIndirimMetin : "0"));
      var s = tpHesapla(k, tip, metin || "0");
      brut = s.brut; indirim = s.indirim; net = s.net;
    } catch (e) {
      try { k.forEach(function (x) { brut += Number(x.birimKurus || 0); }); } catch (e2) {}
      net = brut;
    }
    var tarih = "";
    try { tarih = _tpTarih || ""; } catch (e) {}
    return planMesajiBilgisi(p, k, brut, indirim, net, tarih, String(hdHastaOku() || yeniPlanHastaMi("")));
  }

  function kayitliPlanWhatsAppBilgisi() {
    var hid = hdHastaOku();
    var p = hdHastalarOku().find(function (x) { return String(x.id) === String(hid); }) || {};
    var planlar = hdOlaylarOku().filter(function (o) { return o.tip === "tedavi_plani"; });
    var kalemler = [];
    planlar.forEach(function (o) { (o.kalemler || []).forEach(function (k) { kalemler.push(k); }); });
    var planToplam = 0, indirimToplam = 0;
    planlar.forEach(function (o) { planToplam += Number(o.kurus || 0); indirimToplam += Number(o.indirimKurus || 0); });
    var brut = 0;
    kalemler.forEach(function (k) { brut += Number(k.birimKurus || 0); });
    var tarih = planlar.length ? String(planlar[0].tarih || "") : new Date().toISOString().slice(0, 10);
    if (!kalemler.length) {
      // Kayıtlı işlem satırları (eski 'tedavi' kayıtları) — toplam mali tutarla karıştırmadan listele
      var tedaviler = hdOlaylarOku().filter(function (o) { return o.tip === "tedavi"; });
      if (tedaviler.length) {
        var satirT = tedaviler.map(function (o, i) {
          var kaps = o.tumAgiz ? "Tüm ağız" : (Array.isArray(o.disler) && o.disler.length ? "Diş " + o.disler.join(", ") : "");
          return (i + 1) + ". *" + o.tedavi + "*" + (kaps ? "\n   " + kaps : "") + " · " + paraFmt(o.kurus);
        }).join("\n");
        var tTop = tedaviler.reduce(function (a, b) { return a + Number(b.kurus || 0); }, 0);
        var adS = [p.ad, p.soyad].filter(Boolean).join(" ") || "Değerli Hastamız";
        var m = "*DİŞ HEKİMİ RAMAZAN DAĞ*\n*TEDAVİ LİSTESİ*\n\nSayın *" + adS + "*\nTarih: " + new Date().toISOString().slice(0, 10) + "\n\n" + satirT + "\n\n*TOPLAM: " + paraFmt(tTop) + "*\n\nBilgilendirme amaçlı tedavi özetidir.\nKızıltepe / Mardin · 0505 105 03 02";
        return { konu: "Tedavi Listesi — " + adS, metin: m, tel: p.telefon || "" };
      }
      return null;
    }
    var r = planMesajiBilgisi(p, kalemler, brut, indirimToplam, planToplam, tarih, hid);
    return r;
  }

  /* =====================================================================
     4) ÖDEME BİLGİSİ WhatsApp PAYLAŞIMI
     ===================================================================== */
  function odemeMesajiBilgisi() {
    var hid = hdHastaOku();
    var p = hdHastalarOku().find(function (x) { return String(x.id) === String(hid); }) || {};
    var adSoyad = [p.ad, p.soyad].filter(Boolean).join(" ") || "Değerli Hastamız";
    var olaylar = hdOlaylarOku();
    var toplam = { tutar: 0, odeme: 0, kalan: 0 };
    try { if (typeof hdToplam === "function") toplam = hdToplam(olaylar); } catch (e) {}
    var odemeler = olaylar.filter(function (o) { return o.tip === "odeme"; })
      .slice()
      .sort(function (a, b) { return String(b.zaman || "").localeCompare(String(a.zaman || "")); })
      .slice(0, 5);
    var m = "*DİŞ HEKİMİ RAMAZAN DAĞ*\n*ÖDEME VE BAKİYE ÖZETİ*\n\n" +
      "Sayın *" + adSoyad + "*\nTarih: " + new Date().toLocaleDateString("tr-TR") + "\n\n" +
      "*Toplam Tedavi Tutarı:* " + paraFmt(toplam.tutar) + "\n" +
      "*Ödenen:* " + paraFmt(toplam.odeme) + "\n" +
      "*KALAN BAKİYE: " + paraFmt(toplam.kalan) + "*\n";
    if (odemeler.length) {
      m += "\n*Son Ödemeler:*\n" + odemeler.map(function (o) {
        var dt = "";
        try { var d = new Date(o.zaman); dt = isNaN(d.getTime()) ? "" : d.toLocaleDateString("tr-TR") + " "; } catch (e) {}
        return "• " + dt + oSaat(o.zaman) + " — *" + paraFmt(o.kurus) + "*";
      }).join("\n") + "\n";
    }
    m += "\nBu özet kliniğimizdeki kayıtlı güncel bilgilere göre hazırlanmıştır. Bilgilendirme amaçlıdır, resmî fatura değildir.\n" +
      "📍 Yenikent, 9124 Sk. Beylerbeyi Plaza No: 2 G, 47400 Kızıltepe/Mardin\n📞 0505 105 03 02";
    return { konu: "Ödeme Bilgisi — " + adSoyad, metin: m, tel: p.telefon || "" };
  }
  function oSaat(iso) {
    try { var d = new Date(iso); if (isNaN(d.getTime())) return ""; return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; }
  }

  function waNumara(tel) {
    /* v157: 0532… → 90532… (eski sürüm "9532…" üretiyordu, WhatsApp numarayı bulamıyordu) */
    var d = String(tel || "").replace(/\D/g, "");
    if (d.indexOf("00") === 0) d = d.slice(2);
    if (d.length === 13 && d.indexOf("900") === 0) d = "90" + d.slice(3);
    if (d.length === 11 && d.charAt(0) === "0") d = "90" + d.slice(1);
    else if (d.length === 10 && d.charAt(0) === "5") d = "90" + d;
    if (d.length === 12 && d.indexOf("90") === 0) return d;
    if (d.length >= 11 && d.length <= 15 && d.charAt(0) !== "0") return d;
    return "";
  }

  function waSvg() {
    return '<svg viewBox="0 0 24 24" fill="currentColor" style="width:18px;height:18px;display:inline-block;vertical-align:-4px;flex:none;" aria-hidden="true"><path d="M12 2C6.5 2 2 6.5 2 12c0 1.77.46 3.42 1.27 4.85L2 22l5.32-1.24A9.95 9.95 0 0 0 12 22c5.5 0 10-4.5 10-10S17.5 2 12 2zm0 18c-1.5 0-2.9-.4-4.1-1.2l-.3-.2-2.9.8.8-2.8-.2-.3A7.7 7.7 0 1 1 12 20z"/><path d="M16.5 14.4c-.2-.1-1.2-.6-1.4-.7-.2-.1-.4-.1-.6.1l-.7.9c-.1.2-.3.2-.5.1-1.2-.6-2.1-1.4-2.8-2.6-.1-.2-.1-.4.1-.5l.6-.7c.1-.2.2-.3.1-.5l-.6-1.5c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.4-.3.3-1 1-1 2.3s1 2.7 1.2 2.8c.1.2 2 3.1 4.8 4.3 1.8.8 2.5.7 3.2.6.6-.1 1.5-.6 1.7-1.3.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.4z"/></svg>';
  }

  function waUrl(metin, tel) {
    var num = waNumara(tel);
    if (num) return "https://wa.me/" + num + "?text=" + encodeURIComponent(metin);
    return "https://api.whatsapp.com/send?text=" + encodeURIComponent(metin);
  }

  function paylasPenceresiAc(bilgi) {
    if (!bilgi) {
      toast("Paylaşılacak tedavi kaydı bulunamadı. Önce plandan tedavi ekleyin.");
      return;
    }
    paylasPenceresiKapat();
    var num = waNumara(bilgi.tel);
    var hedefMetin = num ? "Hedef: Hasta telefonu (+" + num + ")" : "Hedef: WhatsApp kişi seçimi açılacak (telefon kaydı yok)";
    var ov = document.createElement("div");
    ov.id = "ndh-paylas-modal";
    ov.className = "ndh-root ndh-modal-ortusu";
    ov.innerHTML =
      '<div class="ndh-modal-kart" role="dialog" aria-modal="true" aria-label="WhatsApp mesaj önizleme">' +
        '<div class="ndh-modal-ust"><b>' + waSvg() + " WhatsApp Paylaşım Önizlemesi</b><button type=\"button\" class=\"ndh-modal-x\" data-ndh=\"modal-kapat\" aria-label=\"Kapat\">✕</button></div>" +
        '<p class="ndh-hedef-not">' + esc(hedefMetin) + "</p>" +
        '<pre class="ndh-onizleme-metin" id="ndh-onizleme-pre">' + esc(bilgi.metin) + "</pre>" +
        '<label class="ndh-alici-degistir">Alıcı telefon (değiştirebilirsiniz — örn. hasta yakınına göndermek için):</label>' +
        '<input class="input ndh-tel-input" id="ndh-gonder-tel" type="tel" value="' + esc(bilgi.tel || "") + '" placeholder="05xx xxx xx xx" />' +
        '<div class="ndh-modal-btns">' +
          '<a class="ndh-btn ndh-btn-wa ndh-wa-gonder-link" id="ndh-wa-gonder-link" href="' + esc(waUrl(bilgi.metin, bilgi.tel)) + '" target="_blank" rel="noopener">' + waSvg() + " WhatsApp’ta Gönder</a>" +
          '<button type="button" class="ndh-btn ndh-btn-kopyala" data-ndh="mesaj-kopyala">Metni Kopyala</button>' +
        "</div>" +
      "</div>";
    document.body.appendChild(ov);
  }
  function paylasPenceresiKapat() {
    var m = document.getElementById("ndh-paylas-modal");
    if (m && m.parentNode) m.parentNode.removeChild(m);
  }

  function renderHastaDosyalariSarmal() {
    if (typeof window.renderHastaDosyalari !== "function" || window.renderHastaDosyalari.__ndhWrap) return;
    var orig = window.renderHastaDosyalari;
    var fn = function () {
      var html = orig();
      var mod = hdModOku();
      if (mod !== "dosya") return html;
      // 1) Mali özet kartına WhatsApp ile Ödeme Bilgisi butonu
      if (html.indexOf("ndh-odeme-wa-kutu") === -1 && html.indexOf('data-action="hd-yazdir"') !== -1) {
        var ix = html.indexOf('data-action="hd-yazdir"');
        var kapanis = html.indexOf("</button>", ix);
        if (kapanis !== -1) {
          kapanis += "</button>".length;
          var kutu =
            '<div class="ndh-odeme-wa-kutu">' +
              '<button type="button" class="ndh-btn ndh-btn-wa ndh-full" data-ndh="paylas-odeme">' + waSvg() + " WhatsApp ile Ödeme Bilgisi Gönder</button>" +
              '<p class="ndh-kucuk-not">Toplam tutar, ödenen ve kalan bakiyeyi hastanın telefonuna düzenli bir mesaj olarak gönderir. Göndermeden önce önizlemesini görebilirsiniz.</p>' +
            "</div>";
          html = html.slice(0, kapanis) + kutu + html.slice(kapanis);
        }
      }
      // 2) Tedavi planı kartına kayıtlı listeyi paylaş butonu
      if (html.indexOf("ndh-dosya-plan-wa") === -1 && html.indexOf('data-action="hd-plan-yeni"') !== -1) {
        var ix2 = html.indexOf('data-action="hd-plan-yeni"');
        var k2 = html.indexOf("</button>", ix2);
        if (k2 !== -1) {
          k2 += "</button>".length;
          html = html.slice(0, k2) + '<div class="ndh-dosya-plan-wa" style="margin-top:8px;"><button type="button" class="ndh-btn ndh-btn-wa-soft ndh-full" data-ndh="paylas-kayitli-plan">Kayıtlı Tedavi Listesini WhatsApp ile Gönder</button></div>' + html.slice(k2);
        }
      }
      // Eksik diş bilgi notunu mali özet kartının üstüne temiz bir kutu olarak ekle
      var eksik = eksikListesi(hdHastaOku());
      var mIndex = html.indexOf("Hasta mali özeti");
      if (eksik.length && html.indexOf("ndh-dosya-eksik-not") === -1 && mIndex !== -1) {
        var kartBas = html.lastIndexOf('<div class="card', mIndex);
        if (kartBas === -1) kartBas = mIndex;
        var notKutusu = '<div class="ndh-dosya-eksik-not" style="margin-bottom:10px;padding:9px 12px;border-radius:12px;background:#fff8e6;border:1px solid #f3d48b;color:#7a4b00;font-size:12px;font-weight:700;line-height:1.45;">Eksik (ağızda olmayan) dişler: ' + eksik.slice().sort(function (a, b) { return a - b; }).join(", ") + ' — Çene görünümünde boş yuva olarak gösterilir.</div>';
        html = html.slice(0, kartBas) + notKutusu + html.slice(kartBas);
      }
      return html;
    };
    fn.__ndhWrap = true;
    window.renderHastaDosyalari = fn;
  }

  /* =====================================================================
     5) HATIRLATICI ("Giriş ekranı" — Yönetici Girişi + Panel Randevular)
     ===================================================================== */
  function hatOku() {
    try {
      var a = JSON.parse(localStorage.getItem(HAT_LS) || "[]");
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function hatYaz(liste) {
    try { localStorage.setItem(HAT_LS, JSON.stringify(liste)); } catch (e) {}
  }

  function iki(n) { return (n < 10 ? "0" : "") + n; }
  function yerelTarihStr(d) { return d.getFullYear() + "-" + iki(d.getMonth() + 1) + "-" + iki(d.getDate()); }
  function yerelSaatStr(d) { return iki(d.getHours()) + ":" + iki(d.getMinutes()); }
  function hatZaman(r) {
    var parc = String(r.date || "").split("-").map(Number);
    var sp = String(r.time || "00:00").split(":").map(Number);
    if (parc.length !== 3 || isNaN(parc[0])) return 0;
    return new Date(parc[0], parc[1] - 1, parc[2], sp[0] || 0, sp[1] || 0, 0, 0).getTime();
  }

  function hatSirali() {
    var a = hatOku().filter(function (r) { return !r.done; });
    return a.sort(function (x, y) { return hatZaman(x) - hatZaman(y); });
  }

  function goreliSure(ms) {
    var farkDk = Math.round((ms - Date.now()) / 60000);
    if (farkDk <= 0) return "Şu an";
    if (farkDk < 60) return farkDk + " dk sonra";
    if (farkDk < 1440) { var s = Math.floor(farkDk / 60), k = farkDk % 60; return s + " sa" + (k ? " " + k + " dk" : "") + " sonra"; }
    var g = Math.floor(farkDk / 1440);
    return g + " gün sonra";
  }

  function hatKartHTML() {
    var liste = hatSirali();
    var simdi = Date.now();
    var geciken = liste.filter(function (r) { return hatZaman(r) <= simdi; });
    var yaklasan = liste.filter(function (r) { return hatZaman(r) > simdi; });
    var bugun = yerelTarihStr(new Date());
    var yarinD = new Date(); yarinD.setDate(yarinD.getDate() + 1);
    var yarin = yerelTarihStr(yarinD);
    var defSaat = (function () { var d = new Date(Date.now() + 60 * 60000); d.setMinutes(0, 0, 0); return yerelSaatStr(d); })();
    var notifDestek = typeof window.Notification !== "undefined";
    var notifDurum = notifDestek ? window.Notification.permission : "desteklenmiyor";

    var satirHtml = function (r) {
      var gecikti = hatZaman(r) <= simdi;
      var tarihGoster = (function () { try { return String(r.date).split("-").reverse().join("."); } catch (e) { return r.date; } })();
      return (
        '<div class="ndh-hat-satir ' + (gecikti ? "suresi-geldi" : "") + '">' +
          '<div class="ndh-hat-bilgi">' +
            '<div class="ndh-hat-baslik">' +
              (gecikti ? '<span class="ndh-badge-acil">ARANACAK</span>' : '<span class="ndh-badge-zaman">' + esc(goreliSure(hatZaman(r))) + "</span>") +
              '<strong>' + esc(tarihGoster + " · " + r.time) + "</strong>" +
            "</div>" +
            (r.ad ? '<p class="ndh-hat-ad">' + esc(r.ad) + "</p>" : "") +
            '<p class="ndh-hat-not">' + esc(r.note || "") + "</p>" +
            (r.tel ? '<p class="ndh-hat-tel">Tel: ' + esc(r.tel) + "</p>" : "") +
          "</div>" +
          '<div class="ndh-hat-aksiyonlar">' +
            (r.tel ? '<a class="ndh-mini-btn ara" href="tel:' + esc(String(r.tel).replace(/[^\d+]/g, "")) + '">Ara</a>' : "") +
            '<button type="button" class="ndh-mini-btn" data-ndh="hat-ertele" data-id="' + esc(r.id) + '" title="15 dakika ertele">+15 dk</button>' +
            '<button type="button" class="ndh-mini-btn tamam" data-ndh="hat-tamam" data-id="' + esc(r.id) + '" title="Tamamlandı">✓</button>' +
            '<button type="button" class="ndh-mini-btn sil" data-ndh="hat-sil" data-id="' + esc(r.id) + '" aria-label="Hatırlatıcıyı sil">×</button>' +
          "</div>" +
        "</div>"
      );
    };

    return (
      '<div class="card ndh-hat-card mb3">' +
        '<div class="ndh-hat-bas-kutu">' +
          '<span class="ndh-hat-zil">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:20px;height:20px;"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/></svg>' +
          "</span>" +
          '<div class="ndh-hat-bas-yazi"><b>Aranacak Hasta Hatırlatıcısı</b><small>Gün ve saat gelince sesli + ekranda uyarır</small></div>' +
          (geciken.length ? '<span class="ndh-badge-acil">' + geciken.length + " bekliyor</span>" : "") +
          '<button type="button" class="ndh-mini-btn ac-kapa" data-ndh="hat-ac-kapa" aria-expanded="' + (_hatListesiAcik ? "true" : "false") + '">' + (_hatListesiAcik ? "Küçült" : "Aç") + "</button>" +
        "</div>" +
        (_hatListesiAcik
          ? '<div class="ndh-hat-govde">' +
            (notifDestek && notifDurum !== "granted"
              ? '<button type="button" class="ndh-bildirim-satir" data-ndh="hat-izin">' + (notifDurum === "denied" ? "Tarayıcı bildirim izni engelli — sesli uyarı aktif" : "Telefon / tarayıcı bildirimi de gelsin istiyorsan: Bildirim İznini Aç") + "</button>"
              : notifDurum === "granted" ? '<p class="ndh-bildirim-acik-not">Sistem bildirimi açık · Sesli uyarı hazır</p>' : "") +
            '<div class="ndh-hat-form">' +
              '<input class="input" data-ndh-f="ad" type="text" placeholder="Hasta adı (isteğe bağlı)" aria-label="Hasta adı" />' +
              '<input class="input" data-ndh-f="not" type="text" placeholder="Not (örn: İmplant kontrolü için geri aranacak)" aria-label="Hatırlatıcı notu" />' +
              '<input class="input" data-ndh-f="tel" type="tel" placeholder="Telefon (örn: 05xx xxx xx xx) — Ara butonu için" aria-label="Hasta telefonu" />' +
              '<div class="ndh-hat-tarih-saat">' +
                '<div><label>Gün</label><input class="input" data-ndh-f="date" type="date" value="' + bugun + '" aria-label="Hatırlatıcı günü" /></div>' +
                '<div><label>Saat</label><input class="input" data-ndh-f="time" type="time" value="' + defSaat + '" aria-label="Hatırlatıcı saati" /></div>' +
              "</div>" +
              '<div class="ndh-hat-cipleri">' +
                '<button type="button" class="ndh-zaman-cip" data-ndh="hat-hazir" data-ekle="1">1 dk sonra</button>' +
                '<button type="button" class="ndh-zaman-cip" data-ndh="hat-hazir" data-ekle="15">15 dk sonra</button>' +
                '<button type="button" class="ndh-zaman-cip" data-ndh="hat-hazir" data-ekle="60">1 saat sonra</button>' +
                '<button type="button" class="ndh-zaman-cip" data-ndh="hat-hazir" data-yarin="' + yarin + '">Yarın sabah (09:00)</button>' +
              "</div>" +
              '<button type="button" class="ndh-btn ndh-btn-primary ndh-full" data-ndh="hat-ekle">+ Hatırlatıcı Oluştur</button>' +
            "</div>" +
            '<div class="ndh-hat-liste">' +
              (geciken.length || yaklasan.length
                ? (geciken.length ? geciken.map(satirHtml).join("") : "") + (yaklasan.slice(0, 12).map(satirHtml).join(""))
                : '<p class="ndh-hat-bos">Henüz aktif hatırlatıcı yok. Gün, saat ve notu girip oluştur.</p>') +
            "</div>" +
            '<p class="ndh-hat-alt-not">Hatırlatıcılar bu cihazda tutulur. Sayfa açık olduğu sürece saatinde ses ve uyarı çıkar; ertelersen yeniden kurulur.</p>' +
          "</div>"
          : "") +
      "</div>"
    );
  }

  function hatIzinIste() {
    try {
      if (typeof window.Notification !== "undefined" && window.Notification.permission === "default") {
        window.Notification.requestPermission().then(function () { yenidenCiz(); }).catch(function () {});
      } else if (typeof window.Notification !== "undefined" && window.Notification.permission === "denied") {
        toast("Bildirim izni tarayıcıda engelli. Sesli uyarı çalışmaya devam eder.");
      }
    } catch (e) {}
  }

  /* Sesli uyarı — Web Audio ile yumuşak 3 tonlu çan sesi (harici mp3 gerekmez) */
  var _audioCtx = null;
  function sesCal() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!_audioCtx) _audioCtx = new AC();
      if (_audioCtx.state === "suspended") _audioCtx.resume();
      var t0 = _audioCtx.currentTime;
      [0, 0.32, 0.64, 1.35, 1.67, 2.0].forEach(function (kay) {
        var osc = _audioCtx.createOscillator(), gain = _audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.value = kay < 1 ? 880 : 1174.66;
        gain.gain.setValueAtTime(0.001, t0 + kay);
        gain.gain.exponentialRampToValueAtTime(0.28, t0 + kay + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + kay + 0.28);
        osc.connect(gain); gain.connect(_audioCtx.destination);
        osc.start(t0 + kay); osc.stop(t0 + kay + 0.3);
      });
    } catch (e) {}
  }

  function uyariBandiGoster(r) {
    if (!document.getElementById("ndh-uyari-band-" + r.id)) {
      var ad = r.ad ? r.ad : "Hatırlatıcı";
      var b = document.createElement("div");
      b.id = "ndh-uyari-band-" + r.id;
      b.className = "ndh-root ndh-uyari-band";
      b.setAttribute("data-ndh-band", r.id);
      b.innerHTML =
        '<div class="ndh-ub-ic">' +
          '<div class="ndh-ub-ust">' +
            '<b>HATIRLATICI: Şu an aranacak — ' + esc(ad) + "</b>" +
            '<span class="ndh-ub-saat">' + esc(r.time) + "</span>" +
          "</div>" +
          (r.note ? '<p class="ndh-ub-not">' + esc(r.note) + "</p>" : "") +
          '<div class="ndh-ub-btns">' +
            (r.tel ? '<a class="ndh-btn ndh-btn-ara" href="tel:' + esc(String(r.tel).replace(/[^\d+]/g, "")) + '">Hemen Ara (' + esc(r.tel) + ")</a>" : "") +
            '<button type="button" class="ndh-btn ndh-btn-ertele" data-ndh="hat-ertele" data-id="' + esc(r.id) + '">15 dk Ertele</button>' +
            '<button type="button" class="ndh-btn ndh-btn-tamam" data-ndh="hat-tamam" data-id="' + esc(r.id) + '">Tamam, Arandı</button>' +
          "</div>" +
        "</div>";
      document.body.appendChild(b);
    }
    // Pencere ön plana getirme denemesi
    try { window.focus(); } catch (e) {}
  }

  function hatKontrolEt() {
    var liste = hatOku();
    var simdi = Date.now();
    var degisti = false;
    liste.forEach(function (r) {
      if (r.done) return;
      if (hatZaman(r) <= simdi) {
        // Ekranda kalıcı uyarı göster (kullanıcı kapatana kadar)
        uyariBandiGoster(r);
        if (!r.fired) {
          r.fired = true; degisti = true;
          sesCal();
          try {
            if (typeof window.Notification !== "undefined" && window.Notification.permission === "granted") {
              new window.Notification("Diş Hekimi Ramazan Dağ — Hasta Aranacak (" + r.time + ")", { body: (r.ad ? r.ad + " — " : "") + (r.note || "Hatırlatıcı zamanı geldi"), tag: "ndh-hat-" + r.id });
            }
          } catch (e) {}
        }
      }
    });
    if (degisti) {
      hatYaz(liste);
      // Açık ekranda kart görünüyorsa liste badge'ini tazele
      var ekran = document.getElementById("screen");
      if (ekran && ekran.querySelector(".ndh-hat-card") && !ekran.contains(document.activeElement)) yenidenCiz();
      else if (ekran && ekran.querySelector(".ndh-hat-card")) yenidenCiz();
    }
  }

  function renderAdminLoginSarmal() {
    if (typeof window.renderAdminLogin !== "function" || window.renderAdminLogin.__ndhWrap) return;
    var orig = window.renderAdminLogin;
    var fn = function () {
      var html = orig();
      if (html.indexOf("ndh-hat-card") !== -1) return html;
      var ank = '<p class="footnote" style="text-align:center;line-height:1.7;">';
      if (html.indexOf(ank) !== -1) return html.replace(ank, hatKartHTML() + ank);
      return html;
    };
    fn.__ndhWrap = true;
    window.renderAdminLogin = fn;
  }

  function renderAppointmentsAdminSarmal() {
    if (typeof window.renderAppointmentsAdmin !== "function" || window.renderAppointmentsAdmin.__ndhWrap) return;
    var orig = window.renderAppointmentsAdmin;
    var fn = function () {
      var html = orig();
      if (html.indexOf("ndh-hat-card") !== -1) return html;
      return '<div class="ndh-hat-kapsayici" style="margin-bottom:10px;">' + hatKartHTML() + "</div>" + html;
    };
    fn.__ndhWrap = true;
    window.renderAppointmentsAdmin = fn;
  }

  /* =====================================================================
     Olay dinleyicileri (CSP uyumlu — data-ndh ile kendi butonlarımız)
     ===================================================================== */
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest("[data-ndh]") : null;
    if (!t) {
      if (e.target && e.target.id === "ndh-paylas-modal") paylasPenceresiKapat();
      // Kullanıcının ilk etkileşiminde ses motorunu hazırla (tarayıcı otomatik ses kuralı)
      return;
    }
    var act = t.getAttribute("data-ndh");

    if (act === "eksik-mod") {
      _eksikModAcik = !_eksikModAcik;
      try { _tpHedef = null; } catch (er) {}
      yenidenCiz();
      toast(_eksikModAcik ? "Eksik diş modu açıldı: kaldırmak istediğin dişlere dokun." : "Eksik diş modu kapatıldı. Artık dişler tedavi için seçilebilir.");
      return;
    }
    if (act === "eksik-tik") {
      var n = Number(t.getAttribute("data-dis"));
      var sonuc = eksikToggle(n);
      if (sonuc.cikis) {
        // Çıkarılan dişe ait ileride işlem eklenmesin; eksik mod içindeyse _tpHedef varsa temizle
        var h = hedefOku();
        if (h && h.kapsam === "dis" && Number(h.dis) === Number(n)) hedefYaz(null);
        toast(n + " numaralı diş ağızdan eksik olarak çıkarıldı. Geri almak için boş yuvaya tekrar dokun.");
      } else {
        toast(n + " numaralı diş çeneye geri eklendi.");
      }
      yenidenCiz();
      return;
    }
    if (act === "ust-ekle") {
      try {
        var dis = Number(t.getAttribute("data-dis"));
        if (!dis || TP_DISLER_LISTE.indexOf(dis) === -1) throw Error("Geçerli diş seçilmedi.");
        var inp = document.getElementById("ndh-ust-fiyat");
        var kurus = typeof hdKurus === "function" ? hdKurus(String(inp ? inp.value : "0")) : Math.round(Number(inp?.value || 0) * 100);
        var onceki = kalemlerOku();
        var yeni = tpKalemEkle(onceki, UST_ADI, "dis", dis, kurus);
        kalemlerYaz(yeni);
        try { if (inp && !isNaN(Number(inp.value))) localStorage.setItem(UST_FIYAT_LS, String(Number(inp.value))); } catch (e) {}
        islemYaz(UST_ADI);
        hedefYaz(null);
        yenidenCiz();
        toast(dis + " dişi için Üst Yapı (Kuron) ayrı satır olarak eklendi.");
      } catch (err) {
        alert(err && err.message ? err.message : "Üst yapı eklenemedi.");
      }
      return;
    }
    if (act === "paylas-plan") {
      paylasPenceresiAc(mevcutPlanWhatsAppBilgisi());
      return;
    }
    if (act === "paylas-kayitli-plan") {
      paylasPenceresiAc(kayitliPlanWhatsAppBilgisi());
      return;
    }
    if (act === "paylas-odeme") {
      paylasPenceresiAc(odemeMesajiBilgisi());
      return;
    }
    if (act === "modal-kapat") { paylasPenceresiKapat(); return; }
    if (act === "mesaj-kopyala") {
      var pre = document.getElementById("ndh-onizleme-pre");
      var metin = pre ? pre.textContent : "";
      kopyalaYardimci(metin);
      return;
    }

    // Hatırlatıcı işlemleri
    if (act === "hat-ac-kapa") { _hatListesiAcik = !_hatListesiAcik; yenidenCiz(); return; }
    if (act === "hat-izin") { hatIzinIste(); return; }
    if (act === "hat-hazir") {
      var kart = t.closest(".ndh-hat-card") || document;
      var ekleDk = Number(t.getAttribute("data-ekle") || 0);
      var dateEl = kart.querySelector('[data-ndh-f="date"]');
      var timeEl = kart.querySelector('[data-ndh-f="time"]');
      var yar = t.getAttribute("data-yarin");
      var d = new Date(Date.now() + ekleDk * 60000);
      if (yar) {
        var yp = yar.split("-").map(Number);
        d = new Date(yp[0], yp[1] - 1, yp[2], 9, 0, 0, 0);
      }
      if (dateEl) dateEl.value = yerelTarihStr(d);
      if (timeEl) timeEl.value = yerelSaatStr(d);
      return;
    }
    if (act === "hat-ekle") {
      var k = t.closest(".ndh-hat-card") || document;
      var g = function (f) { var el = k.querySelector('[data-ndh-f="' + f + '"]'); return el ? String(el.value || "").trim() : ""; };
      var date = g("date"), time = g("time"), note = g("not"), ad = g("ad"), tel = g("tel");
      if (!date || !time) { alert("Lütfen hatırlatıcı için gün ve saat seçin."); return; }
      if (!note && !ad) { alert("Lütfen kısa bir not veya hasta adı yazın (örn: İmplant kontrolü için aranacak)."); return; }
      var ts = new Date(Number(date.split("-")[0]), Number(date.split("-")[1]) - 1, Number(date.split("-")[2]), Number(time.split(":")[0]), Number(time.split(":")[1]), 0).getTime();
      if (isNaN(ts)) { alert("Geçerli bir tarih/saat girin."); return; }
      var liste = hatOku();
      liste.push({ id: "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ad: ad, tel: tel, note: note || (ad ? ad + " aranacak" : "Randevu/arama hatırlatıcısı"), date: date, time: time, done: false, fired: ts <= Date.now() - 120000 });
      hatYaz(liste);
      sesCal(); // kullanıcı tıklamasıyla ses kanalını hazırla
      hatKontrolEt();
      yenidenCiz();
      toast("Hatırlatıcı kuruldu: " + date.split("-").reverse().join(".") + " · " + time + " (Bu cihazda saklanır)");
      return;
    }
    if (act === "hat-tamam") {
      var idT = t.getAttribute("data-id");
      hatYaz(hatOku().map(function (r) { return r.id === idT ? Object.assign({}, r, { done: true }) : r; }));
      var b = document.querySelector('[data-ndh-band="' + idT + '"]'); if (b) b.remove();
      yenidenCiz();
      return;
    }
    if (act === "hat-sil") {
      var idS = t.getAttribute("data-id");
      hatYaz(hatOku().filter(function (r) { return r.id !== idS; }));
      var b2 = document.querySelector('[data-ndh-band="' + idS + '"]'); if (b2) b2.remove();
      yenidenCiz();
      return;
    }
    if (act === "hat-ertele") {
      var idE = t.getAttribute("data-id");
      hatYaz(hatOku().map(function (r) {
        if (r.id !== idE) return r;
        var nt = new Date(Math.max(Date.now(), hatZaman(r)) + 15 * 60000);
        return Object.assign({}, r, { date: yerelTarihStr(nt), time: yerelSaatStr(nt), fired: false, done: false });
      }));
      var b3 = document.querySelector('[data-ndh-band="' + idE + '"]'); if (b3) b3.remove();
      yenidenCiz();
      toast("Hatırlatıcı 15 dakika ertelendi.");
      return;
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.getElementById("ndh-paylas-modal")) paylasPenceresiKapat();
  });

  document.addEventListener("input", function (e) {
    var id = document.getElementById("ndh-wa-gonder-link");
    if (id && e.target && e.target.id === "ndh-gonder-tel") {
      var pre = document.getElementById("ndh-onizleme-pre");
      id.setAttribute("href", waUrl(pre ? pre.textContent : "", e.target.value));
    }
  });

  document.addEventListener("click", function () {
    // Tarayıcı otomatik oynatma iznini ilk kullanıcı dokunuşunda al
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !_audioCtx) _audioCtx = new AC();
      if (_audioCtx && _audioCtx.state === "suspended") _audioCtx.resume();
    } catch (e) {}
  }, { once: true });

  function kopyalaYardimci(metin) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(metin).then(function () { toast("Mesaj metni kopyalandı."); }).catch(function () { toast("Kopyalama başarısız; metni seçip kopyalayabilirsiniz."); });
    } else {
      var ta = document.createElement("textarea"); ta.value = metin; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); toast("Mesaj metni kopyalandı."); } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  /* =====================================================================
     CSS — sitenin mavi/turkuaz yeşil klinik paleti ile uyumlu
     ===================================================================== */
  var CSS = `
.ndh-root{font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,sans-serif;}
.ndh-root svg{vertical-align:middle;}
.ndh-toast#ndh-toast,#ndh-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%) translateY(20px);max-width:92vw;width:max-content;padding:11px 18px;border-radius:14px;color:#fff;font-size:12.5px;font-weight:700;box-shadow:0 12px 32px rgba(4,35,42,.35);opacity:0;pointer-events:none;transition:.25s ease;z-index:200000;font-family:'Plus Jakarta Sans',sans-serif;text-align:center;line-height:1.4;}
#ndh-toast.gorunur{opacity:1;transform:translateX(-50%) translateY(0);}

/* İmplant vida — SADECE VİDA (kuron/diş çizmez) */
#tp-tamekran .tp-cene-dis-resim.ndh-vida-govde{display:block;position:absolute;left:4%;width:92%;height:135%;top:-26%;background:transparent;filter:drop-shadow(0 2px 3px rgba(0,0,0,.45));}
#tp-tamekran .tp-cene-dis-resim.alt.ndh-vida-govde{top:0;height:135%;transform:rotate(180deg);left:4%;width:92%;}
#tp-tamekran .tp-buyuk-dis .tp-cene-dis-resim.ndh-vida-govde{position:absolute;left:18%;width:64%;height:92%;top:4%;}
#tp-tamekran .tp-buyuk-dis.alt .tp-cene-dis-resim.ndh-vida-govde{top:4%;transform:rotate(180deg);}

/* Eksik diş yuvası (diş yok — boş çene görünümü) */
#tp-tamekran .ndh-eksik-yuva{position:absolute;transform:translateX(-50%);height:13%;min-width:0;min-height:0;padding:0;border:1.5px dashed rgba(255,255,255,.68);border-radius:50%/40%;background:rgba(10,60,70,.24);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:4;box-shadow:none;}
#tp-tamekran .ndh-eksik-yuva.alt{margin-top:9%;}
#tp-tamekran .ndh-eksik-yuva.ust{margin-top:6%;}
.ndh-eksik-yuva:hover,.ndh-eksik-yuva.mod-acik{background:rgba(240,173,68,.28);border-color:#ffd54f;}
.ndh-yuva-ikon{font-size:clamp(9px,2vw,15px);font-weight:800;color:#fff;line-height:1;text-shadow:0 1px 2px #0008;}
.ndh-yuva-no{position:absolute;bottom:-14px;left:50%;transform:translateX(-50%);background:rgba(7,45,52,.72);color:#bfeaf5;border-radius:4px;padding:0 4px;font-size:clamp(7px,1.25vw,10px);font-weight:800;line-height:1.35;}
.ndh-mod-dis{outline:2px dashed rgba(255,193,7,.95);outline-offset:-1px;border-radius:6px;}

/* Eksik diş modu araç çubuğu */
.ndh-eksik-bar{margin:0 0 8px;padding:9px 10px;border-radius:13px;background:#eef8f7;border:1.5px solid #b7dcd6;}
.ndh-eksik-bar.acik{background:#fff8e6;border-color:#f0b429;box-shadow:0 0 0 3px rgba(240,180,41,.14);}
.ndh-eksik-ust{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;}
.ndh-eksik-sayac{font-size:11.5px;font-weight:600;color:#355e6b;}
.ndh-eksik-ipucu{font-size:11px;line-height:1.5;color:#7a4b00;margin:7px 0 0;}
.ndh-eksik-cipler{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:7px;}
.ndh-chip-baslik{font-size:11px;font-weight:700;color:#5b4a2a;}
.ndh-eksik-cip{border:1px solid #f0b429;background:#fff;color:#8a5400;border-radius:99px;padding:3px 9px;font-size:11px;font-weight:800;cursor:pointer;}

/* Ortak butonlar */
.ndh-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;font-family:'Plus Jakarta Sans',sans-serif;font-weight:800;font-size:12px;line-height:1.25;padding:11px 14px;border-radius:12px;border:1px solid transparent;cursor:pointer;text-decoration:none;text-align:center;box-sizing:border-box;transition:transform .15s ease,box-shadow .2s ease,background .2s ease;}
.ndh-btn:active{transform:scale(.98);}
.ndh-btn-cikis{background:#fff;color:#0b6e86;border-color:#7cc5d3;}
.ndh-btn-amber{background:#f59e0b;color:#3b2400;border-color:#d97706;}
.ndh-btn-ust{background:linear-gradient(120deg,#0b6e86,#129db5);color:#fff;border:none;min-height:44px;white-space:nowrap;padding:10px 15px;}
.ndh-btn-wa{background:linear-gradient(120deg,#25D366,#1aad52);color:#fff;border:none;box-shadow:0 8px 20px -10px rgba(26,173,82,.65);font-size:12.5px;}
.ndh-btn-wa:hover{background:linear-gradient(120deg,#20c45c,#179c48);}
.ndh-btn-wa-soft{background:#e9fbf0;color:#137d3c;border-color:#a8e8bf;}
.ndh-btn-primary{background:#0b6e86;color:#fff;border:none;}
.ndh-btn-cikis:hover{background:#f2fbfd;}
.ndh-full{width:100%;}
.ndh-root .input{margin:0;font-family:'Plus Jakarta Sans',sans-serif;box-sizing:border-box;}

/* Üst yapı kutusu (işlem seç penceresinde) */
.ndh-ust-kutu{margin:10px 0 12px;padding:12px;border-radius:13px;background:linear-gradient(135deg,#e3f7f4,#f3fbff);border:2px solid #64c7c4;}
.ndh-ust-bas{display:flex;align-items:center;gap:10px;}
.ndh-ust-simge{width:38px;height:38px;border-radius:11px;background:#fff;color:#0b6e86;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(11,110,134,.15);flex:none;}
.ndh-ust-bas b{display:block;font-size:13px;color:#0e4c5b;}
.ndh-ust-bas small{display:block;font-size:10.5px;color:#396e78;margin-top:2px;}
.ndh-ust-not{font-size:11px;line-height:1.5;color:#3d636c;margin:7px 0 9px;}
.ndh-ust-satir{display:flex;gap:8px;align-items:stretch;}
.ndh-ust-satir .input{flex:1;min-width:0;width:auto;}

/* Tedavi planı WhatsApp kutusu */
.ndh-wa-kutu{margin-top:10px;padding:12px;border-radius:13px;background:#effcf3;border:1px solid #a5e8be;}
.ndh-wa-kutu-bas{display:flex;align-items:flex-start;gap:9px;margin-bottom:9px;}
.ndh-wa-ikon{width:30px;height:30px;border-radius:9px;background:#fff;color:#1aad52;display:flex;align-items:center;justify-content:center;flex:none;box-shadow:0 2px 6px rgba(26,173,82,.16);}
.ndh-wa-kutu-bas b{display:block;font-size:12px;color:#145c2b;}
.ndh-wa-kutu-bas small{display:block;font-size:10.5px;line-height:1.4;color:#3f7a52;margin-top:2px;}
.ndh-wa-btn-sira{display:flex;flex-wrap:wrap;gap:8px;}

/* Hasta dosyası mali özet WhatsApp */
.ndh-odeme-wa-kutu{margin-top:10px;}
.ndh-kucuk-not{font-size:10.5px;line-height:1.45;color:#486c6d;margin:6px 0 0;}

/* WhatsApp önizleme modalı */
.ndh-modal-ortusu{position:fixed;inset:0;z-index:150000;background:rgba(4,34,40,.64);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:12px;}
.ndh-modal-kart{width:min(100%,520px);max-height:90dvh;overflow-y:auto;background:#fff;border-radius:20px;padding:18px;box-shadow:0 30px 80px rgba(0,0,0,.4);}
.ndh-modal-ust{display:flex;align-items:center;justify-content:space-between;gap:10px;}
.ndh-modal-ust b{display:inline-flex;align-items:center;gap:8px;font-size:15px;color:#0f3f49;}
.ndh-modal-x{width:32px;height:32px;border-radius:50%;border:none;background:#eef4f4;color:#34565d;font-weight:800;cursor:pointer;font-size:15px;}
.ndh-hedef-not{font-size:11px;color:#476c70;margin:8px 0 6px;font-weight:700;}
.ndh-onizleme-metin{white-space:pre-wrap;word-break:break-word;background:#e7fbe9;border:1px solid #c7e9cb;border-radius:14px;padding:13px;font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;line-height:1.55;color:#1f2d24;margin:0 0 12px;max-height:40vh;overflow-y:auto;}
.ndh-alici-degistir{display:block;font-size:11px;font-weight:700;color:#345c63;margin-bottom:5px;}
.ndh-tel-input{width:100%;margin-bottom:12px;}
.ndh-modal-btns{display:grid;grid-template-columns:1.3fr 1fr;gap:8px;}
.ndh-btn-kopyala{background:#eef5f6;color:#0b6e86;border-color:#bcdbe1;}
@media(max-width:420px){.ndh-modal-btns{grid-template-columns:1fr;}}

/* Hatırlatıcı kartı */
.ndh-hat-card{border:1.5px solid #8ac9d6;background:linear-gradient(145deg,#f4fcfd,#ecf8f4);border-radius:16px;padding:12px;margin-bottom:12px;box-shadow:0 8px 24px rgba(11,110,134,.08);}
.ndh-hat-bas-kutu{display:flex;align-items:center;gap:9px;}
.ndh-hat-zil{width:34px;height:34px;border-radius:11px;background:linear-gradient(135deg,#0b6e86,#17a2b8);color:#fff;display:flex;align-items:center;justify-content:center;flex:none;}
.ndh-hat-bas-yazi{flex:1;min-width:0;}
.ndh-hat-bas-yazi b{display:block;font-size:12.5px;font-weight:800;color:#0f3d49;line-height:1.25;}
.ndh-hat-bas-yazi small{display:block;font-size:10px;color:#4c737a;margin-top:2px;line-height:1.3;}
.ndh-hat-govde{margin-top:10px;}
.ndh-bildirim-satir{width:100%;border:1px dashed #62b6c7;background:#fff;color:#0b6e86;border-radius:10px;padding:8px 10px;font-size:11px;font-weight:700;margin-bottom:8px;cursor:pointer;text-align:left;}
.ndh-bildirim-acik-not{font-size:10px;color:#177a43;font-weight:700;margin:0 0 8px;}
.ndh-hat-form{display:flex;flex-direction:column;gap:7px;}
.ndh-hat-form .input{width:100%;font-size:12px;padding:8px 10px;border-radius:10px;}
.ndh-hat-tarih-saat{display:grid;grid-template-columns:1fr 1fr;gap:7px;}
.ndh-hat-tarih-saat label{display:block;font-size:10.5px;font-weight:800;color:#17515d;margin-bottom:3px;}
.ndh-hat-cipleri{display:flex;flex-wrap:wrap;gap:5px;}
.ndh-zaman-cip{border:1px solid #b5dce4;background:#fff;color:#0b6e86;border-radius:99px;padding:5px 10px;font-size:10.5px;font-weight:700;cursor:pointer;}
.ndh-zaman-cip:hover{background:#e3f6fa;}
.ndh-hat-liste{margin-top:10px;max-height:230px;overflow-y:auto;display:flex;flex-direction:column;gap:7px;}
.ndh-hat-satir{background:#fff;border:1px solid #d5ebe9;border-radius:12px;padding:8px 9px;display:flex;align-items:flex-start;gap:8px;justify-content:space-between;}
.ndh-hat-satir.suresi-geldi{border-color:#f59e0b;background:#fffbeb;box-shadow:0 0 0 2px rgba(245,158,11,.14);}
.ndh-hat-bilgi{flex:1;min-width:0;}
.ndh-hat-baslik{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:11px;color:#22535e;}
.ndh-badge-zaman{font-size:9.5px;font-weight:800;background:#e1f5f9;color:#0b6e86;padding:2px 7px;border-radius:99px;}
.ndh-badge-acil{font-size:9.5px;font-weight:800;background:#fee2e2;color:#b91c1c;padding:3px 8px;border-radius:99px;white-space:nowrap;}
.ndh-hat-ad{font-size:12px;font-weight:800;color:#153f4a;margin:4px 0 1px;}
.ndh-hat-not{font-size:11px;color:#4d6d74;line-height:1.4;margin:2px 0 0;word-break:break-word;}
.ndh-hat-tel{font-size:10.5px;font-weight:700;color:#0b6e86;margin:2px 0 0;}
.ndh-hat-aksiyonlar{display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end;max-width:126px;flex:none;}
.ndh-mini-btn{border:1px solid #cfe6e6;background:#fff;color:#285b64;border-radius:8px;padding:5px 7px;font-size:10px;font-weight:800;cursor:pointer;text-decoration:none;line-height:1;text-align:center;}
.ndh-mini-btn.ara{background:#0b6e86;color:#fff;border-color:#0b6e86;}
.ndh-mini-btn.tamam{background:#e6f7ec;color:#14753a;border-color:#a7e2bb;}
.ndh-mini-btn.sil{background:#fff0f0;color:#b91c1c;border-color:#f5c2c2;}
.ndh-mini-btn.ac-kapa{font-size:10px;padding:6px 9px;flex:none;}
.ndh-hat-bos{font-size:11px;color:#638389;text-align:center;padding:10px 4px;margin:0;}
.ndh-hat-alt-not{font-size:9.5px;line-height:1.45;color:#68888d;margin:9px 0 0;text-align:center;}

/* Saati gelen kalıcı uyarı bandı */
.ndh-uyari-band{position:fixed;top:10px;left:50%;transform:translateX(-50%);width:min(94vw,480px);z-index:190000;background:linear-gradient(135deg,#0b3d49,#0d5c6d);color:#fff;border-radius:18px;padding:14px 15px;box-shadow:0 24px 60px rgba(0,0,0,.42),0 0 0 3px rgba(251,191,36,.85);border:1px solid rgba(255,255,255,.2);animation:ndhUyariGel .35s ease-out both;}
@keyframes ndhUyariGel{from{opacity:0;transform:translateX(-50%) translateY(-30px);}to{opacity:1;transform:translateX(-50%) translateY(0);}}
.ndh-ub-ust{display:flex;align-items:center;justify-content:space-between;gap:10px;}
.ndh-ub-ust b{font-size:13px;color:#fff;line-height:1.3;}
.ndh-ub-saat{background:#fbbf24;color:#3b2800;font-size:12px;font-weight:900;padding:3px 9px;border-radius:99px;white-space:nowrap;}
.ndh-ub-not{font-size:12px;color:#d9f5fb;margin:8px 0 0;line-height:1.45;}
.ndh-ub-btns{display:flex;flex-wrap:wrap;gap:7px;margin-top:11px;}
.ndh-btn-ara{background:#25D366;color:#fff;flex:1;min-width:130px;}
.ndh-btn-ertele{background:rgba(255,255,255,.15);color:#fff;border-color:rgba(255,255,255,.3);}
.ndh-btn-tamam{background:#fff;color:#0b3d49;}
@media(max-width:560px){.ndh-ub-btns .ndh-btn{font-size:11px;padding:10px 10px;}}
`;

  function injectCss() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement("style");
    st.id = STYLE_ID;
    st.type = "text/css";
    st.appendChild(document.createTextNode(CSS));
    (document.head || document.documentElement).appendChild(st);
  }

  /* Kancaları kur — modüller geç yüklendiği için hazır olduklarında bağla */
  function kancalariBagla() {
    injectCss();
    renderAdminLoginSarmal();
    renderAppointmentsAdminSarmal();
    renderHastaDosyalariSarmal();
    disGorselSarmal();
    disButonSarmal();
    islemPenceresiSarmal();

    if (typeof window.tpRender === "function" && !window.tpRender.__ndhWrap) {
      var origTP = window.tpRender;
      var s = function (p) { tpRenderSarmal._orig = origTP; return tpRenderSarmal(p); };
      s.__ndhWrap = true;
      window.tpRender = s;
    }
  }

  kancalariBagla();

  var deneme = 0;
  var sayac = setInterval(function () {
    deneme++;
    var oncekiSayisi =
      (window.tpRender && window.tpRender.__ndhWrap ? 1 : 0) +
      (window.tpDisButon && window.tpDisButon.__ndhWrap ? 1 : 0) +
      (window.renderHastaDosyalari && window.renderHastaDosyalari.__ndhWrap ? 1 : 0) +
      (window.renderAppointmentsAdmin && window.renderAppointmentsAdmin.__ndhWrap ? 1 : 0) +
      (window.renderAdminLogin && window.renderAdminLogin.__ndhWrap ? 1 : 0);
    kancalariBagla();
    var yeniSayisi =
      (window.tpRender && window.tpRender.__ndhWrap ? 1 : 0) +
      (window.tpDisButon && window.tpDisButon.__ndhWrap ? 1 : 0) +
      (window.renderHastaDosyalari && window.renderHastaDosyalari.__ndhWrap ? 1 : 0) +
      (window.renderAppointmentsAdmin && window.renderAppointmentsAdmin.__ndhWrap ? 1 : 0) +
      (window.renderAdminLogin && window.renderAdminLogin.__ndhWrap ? 1 : 0);
    if ((oncekiSayisi !== yeniSayisi && typeof render === "function" && _ekranGerekiyor())) {
      try { render(); } catch (e) {}
    }
    if (deneme >= 160) clearInterval(sayac); // 40 sn boyunca tüm geç yüklemeleri yakalar
  }, 250);

  function _ekranGerekiyor() {
    try {
      if (typeof state !== "undefined" && state && state.screen === "admin-panel") return true;
    } catch (e) {}
    return !!document.getElementById("tp-tamekran");
  }

  window.addEventListener("nurdis-moduller-hazir", function () { kancalariBagla(); });
  window.addEventListener("fb-ready", function () { setTimeout(kancalariBagla, 50); });

  // Hatırlatıcı zaman kontrolü (10 sn'de bir + sekme görününce)
  setInterval(hatKontrolEt, 10000);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") hatKontrolEt(); });
  // Açılışta önceden ertelenmemiş geçmiş hatırlatıcıları kırmızı listede göster; yalnızca son 10 dk içindekileri sesle uyar
  setTimeout(function () {
    try {
      var l = hatOku(), s = Date.now(), d = false;
      l.forEach(function (r) {
        if (!r.done && !r.fired && hatZaman(r) <= s && s - hatZaman(r) < 10 * 60000) {
          uyariBandiGoster(r); r.fired = true; d = true;
        }
      });
      if (d) hatYaz(l);
    } catch (e) {}
  }, 1800);

  // Hasta değişiminde eksik modu sıfırla
  setInterval(function () {
    try {
      var hid = String(hdHastaOku() || "");
      if (window.__ndhSonHasta && window.__ndhSonHasta !== hid) _eksikModAcik = false;
      window.__ndhSonHasta = hid;
    } catch (e) {}
  }, 2000);

  // Dışarıdan debug erişimi (zararsız)
  window.ndhHazir = true;
})();
