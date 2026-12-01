/* ══════════════════════════════════════════════════════════════════════
   GELİR-GİDER ÖZETİ — FİLTRELEME + PAYLAŞMA  (v84)
   ──────────────────────────────────────────────────────────────────────
   KULLANICI İSTEĞİ (24 Temmuz 2026):
   "Bu gelir gider özetini filtreleme özelliği olsun. Biriyle
    paylaşmak istediğinde yapabileyim."

   ÖZELLİKLER:
     • Tarih aralığı (hazır: hafta/ay/3ay/6ay/yıl + özel)
     • Gelir / Gider / Hepsi ayrımı
     • Kategori filtresi (çoklu seçim)
     • Ödeme yöntemi filtresi
     • Ödeme durumu (ödendi / ödenmedi)
     • Tutar aralığı (min–max)
     • Arama (açıklama / hasta / firma)
     • Filtre özeti + sonuç sayısı
     • PAYLAŞ: metin kopyala · WhatsApp · e-posta · yazdır (PDF) · CSV
   ══════════════════════════════════════════════════════════════════════ */

/* ══════════ FİLTRE DURUMU ══════════ */
function ofDurum() {
  if (!window.__ozetFiltre) {
    window.__ozetFiltre = {
      tip: "hepsi",          // hepsi | gelir | gider
      kategoriler: [],       // [] = tümü
      odeme: "",             // "" = tümü
      durum: "",             // "" | odendi | odenmedi
      minTutar: "",
      maxTutar: "",
      arama: "",
      acik: false            // filtre paneli açık mı
    };
  }
  return window.__ozetFiltre;
}

function ofSifirla() {
  window.__ozetFiltre = {
    tip: "hepsi", kategoriler: [], odeme: "", durum: "",
    minTutar: "", maxTutar: "", arama: "", acik: true
  };
}

/* ══════════ FİLTRE UYGULAMA ══════════ */
function ofUygula(gelirler, giderler) {
  var f = ofDurum();
  var min = f.minTutar !== "" ? parseFloat(f.minTutar) : null;
  var max = f.maxTutar !== "" ? parseFloat(f.maxTutar) : null;
  var ara = (f.arama || "").toLowerCase().trim();

  function gecir(liste, turAdi) {
    return (liste || []).filter(function (x) {
      if (!x) return false;
      /* Tip */
      if (f.tip !== "hepsi" && f.tip !== turAdi) return false;
      /* Kategori */
      if (f.kategoriler.length && f.kategoriler.indexOf(x.category || "Diğer") === -1) return false;
      /* Ödeme yöntemi */
      if (f.odeme && (x.paymentMethod || "") !== f.odeme) return false;
      /* Ödeme durumu */
      if (f.durum === "odendi" && x.paid === false) return false;
      if (f.durum === "odenmedi" && x.paid !== false) return false;
      /* Tutar */
      var t = (typeof accNum === "function") ? accNum(x.amount) : Number(x.amount || 0);
      if (min !== null && !isNaN(min) && t < min) return false;
      if (max !== null && !isNaN(max) && t > max) return false;
      /* Arama */
      if (ara) {
        var metin = ((x.description || "") + " " + (x.firm || "") + " " +
                     (x.category || "") + " " + (x.tcNo || "")).toLowerCase();
        if (metin.indexOf(ara) === -1) return false;
      }
      return true;
    });
  }
  return { gelir: gecir(gelirler, "gelir"), gider: gecir(giderler, "gider") };
}

/* Aktif filtre var mı? */
function ofAktifMi() {
  var f = ofDurum();
  return f.tip !== "hepsi" || f.kategoriler.length > 0 || f.odeme !== "" ||
         f.durum !== "" || f.minTutar !== "" || f.maxTutar !== "" || !!f.arama;
}

/* Filtreyi tek satırda özetle */
function ofOzetMetni() {
  var f = ofDurum();
  var p = [];
  if (f.tip !== "hepsi") p.push(f.tip === "gelir" ? "Sadece gelir" : "Sadece gider");
  if (f.kategoriler.length) p.push(f.kategoriler.join(", "));
  if (f.odeme) p.push(f.odeme);
  if (f.durum === "odendi") p.push("Ödenen");
  if (f.durum === "odenmedi") p.push("Ödenmeyen");
  if (f.minTutar !== "" || f.maxTutar !== "") p.push("\u20ba" + (f.minTutar || 0) + "–" + (f.maxTutar || "∞"));
  if (f.arama) p.push('"' + f.arama + '"');
  return p.length ? p.join(" · ") : "Filtre yok";
}

/* ══════════ FİLTRE PANELİ (HTML) ══════════ */
function ofPanelHTML(gelirler, giderler) {
  var f = ofDurum();
  var tumKategoriler = {};
  (gelirler || []).concat(giderler || []).forEach(function (x) {
    var k = x.category || "Diğer";
    tumKategoriler[k] = (tumKategoriler[k] || 0) + 1;
  });
  var katListesi = Object.keys(tumKategoriler).sort();

  var odemeYontemleri = {};
  (gelirler || []).concat(giderler || []).forEach(function (x) {
    if (x.paymentMethod) odemeYontemleri[x.paymentMethod] = 1;
  });
  var odemeListesi = Object.keys(odemeYontemleri);

  function cip(deger, etiket, secili) {
    return '<button data-action="of-tip" data-val="' + deger + '" style="' +
      'flex:1;padding:9px 12px;border-radius:11px;font-size:11.5px;font-weight:700;' +
      'font-family:inherit;border:1.5px solid ' + (secili ? "#0E7C5B" : "#D5E4E9") + ';' +
      'background:' + (secili ? "#0E7C5B" : "#fff") + ';color:' + (secili ? "#fff" : "#37474F") +
      ';cursor:pointer;">' + etiket + '</button>';
  }

  function katCip(k) {
    var sec = f.kategoriler.indexOf(k) !== -1;
    return '<button data-action="of-kategori" data-val="' + escapeAttr(k) + '" style="' +
      'padding:6px 11px;border-radius:99px;font-size:10.5px;font-weight:700;font-family:inherit;' +
      'border:1.5px solid ' + (sec ? "#1565C0" : "#D5E4E9") + ';' +
      'background:' + (sec ? "#1565C0" : "#fff") + ';color:' + (sec ? "#fff" : "#455A64") +
      ';cursor:pointer;white-space:nowrap;">' + escapeHtml(k) +
      ' <span style="opacity:.7;font-weight:600;">(' + tumKategoriler[k] + ')</span></button>';
  }

  return '' +
  '<div class="card p4 mb3" style="background:#F1F8E9;border:1.5px solid #AED581;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
      '<p style="font-size:13px;font-weight:800;color:#33691E;margin:0;">🔍 Filtrele</p>' +
      '<button data-action="of-kapat" style="background:none;border:none;font-size:18px;color:#7CB342;cursor:pointer;padding:0 4px;">✕</button>' +
    '</div>' +

    /* TİP */
    '<p style="font-size:10px;font-weight:800;color:#558B2F;margin:0 0 6px;letter-spacing:.04em;">NE GÖSTERİLSİN</p>' +
    '<div style="display:flex;gap:7px;margin-bottom:12px;">' +
      cip("hepsi", "Hepsi", f.tip === "hepsi") +
      cip("gelir", "💰 Gelir", f.tip === "gelir") +
      cip("gider", "📉 Gider", f.tip === "gider") +
    '</div>' +

    /* KATEGORİ */
    (katListesi.length ? (
      '<p style="font-size:10px;font-weight:800;color:#558B2F;margin:0 0 6px;letter-spacing:.04em;">KATEGORİ</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">' +
        katListesi.map(katCip).join("") +
      '</div>'
    ) : '') +

    /* ÖDEME YÖNTEMİ */
    (odemeListesi.length ? (
      '<p style="font-size:10px;font-weight:800;color:#558B2F;margin:0 0 6px;letter-spacing:.04em;">ÖDEME YÖNTEMİ</p>' +
      '<select data-change="of-odeme" style="width:100%;padding:9px;border-radius:9px;' +
        'border:1.5px solid #D5E4E9;font-size:11.5px;font-family:inherit;margin-bottom:12px;background:#fff;">' +
        '<option value="">Tümü</option>' +
        odemeListesi.map(function (o) {
          return '<option value="' + escapeAttr(o) + '"' + (f.odeme === o ? ' selected' : '') + '>' + escapeHtml(o) + '</option>';
        }).join("") +
      '</select>'
    ) : '') +

    /* ÖDEME DURUMU */
    '<p style="font-size:10px;font-weight:800;color:#558B2F;margin:0 0 6px;letter-spacing:.04em;">ÖDEME DURUMU</p>' +
    '<select data-change="of-durum" style="width:100%;padding:9px;border-radius:9px;' +
      'border:1.5px solid #D5E4E9;font-size:11.5px;font-family:inherit;margin-bottom:12px;background:#fff;">' +
      '<option value=""' + (f.durum === "" ? ' selected' : '') + '>Tümü</option>' +
      '<option value="odendi"' + (f.durum === "odendi" ? ' selected' : '') + '>✅ Ödenen</option>' +
      '<option value="odenmedi"' + (f.durum === "odenmedi" ? ' selected' : '') + '>⏳ Ödenmeyen</option>' +
    '</select>' +

    /* TUTAR */
    '<p style="font-size:10px;font-weight:800;color:#558B2F;margin:0 0 6px;letter-spacing:.04em;">TUTAR ARALIĞI (₺)</p>' +
    '<div style="display:flex;gap:7px;align-items:center;margin-bottom:12px;">' +
      '<input type="number" data-input="of-min" value="' + escapeAttr(f.minTutar) + '" placeholder="En az" ' +
        'style="flex:1 1 0;min-width:0;box-sizing:border-box;padding:9px;border-radius:9px;border:1.5px solid #D5E4E9;font-size:11.5px;font-family:inherit;" />' +
      '<span style="color:#7CB342;font-weight:700;">–</span>' +
      '<input type="number" data-input="of-max" value="' + escapeAttr(f.maxTutar) + '" placeholder="En çok" ' +
        'style="flex:1 1 0;min-width:0;box-sizing:border-box;padding:9px;border-radius:9px;border:1.5px solid #D5E4E9;font-size:11.5px;font-family:inherit;" />' +
    '</div>' +

    /* ARAMA */
    '<p style="font-size:10px;font-weight:800;color:#558B2F;margin:0 0 6px;letter-spacing:.04em;">ARA</p>' +
    '<input type="search" data-input="of-arama" value="' + escapeAttr(f.arama) + '" ' +
      'placeholder="Açıklama, hasta, firma…" ' +
      'style="width:100%;box-sizing:border-box;padding:9px;border-radius:9px;border:1.5px solid #D5E4E9;font-size:11.5px;font-family:inherit;margin-bottom:12px;" />' +

    '<div style="display:flex;gap:7px;">' +
      '<button data-action="of-temizle" style="flex:1;padding:11px;border-radius:11px;border:1.5px solid #D5E4E9;' +
        'background:#fff;color:#546E7A;font-size:11.5px;font-weight:700;font-family:inherit;cursor:pointer;">Temizle</button>' +
      '<button data-action="of-uygula" style="flex:2;padding:11px;border-radius:11px;border:none;' +
        'background:#0E7C5B;color:#fff;font-size:11.5px;font-weight:800;font-family:inherit;cursor:pointer;">Filtreyi Uygula</button>' +
    '</div>' +
  '</div>';
}

/* ══════════ FİLTRE ÇUBUĞU (özet ekranında her zaman görünür) ══════════ */
function ofCubukHTML() {
  var aktif = ofAktifMi();
  var f = ofDurum();
  return '' +
  '<div class="card p3 mb3" style="background:' + (aktif ? "#E3F2FD" : "#F5F7F9") + ';' +
    'border:1.5px solid ' + (aktif ? "#64B5F6" : "#E0E6EA") + ';display:flex;align-items:center;gap:8px;">' +
    '<button data-action="of-ac" style="flex:1;display:flex;align-items:center;gap:8px;background:none;border:none;' +
      'font-family:inherit;cursor:pointer;text-align:left;padding:0;">' +
      '<span style="font-size:16px;">🔍</span>' +
      '<span style="flex:1;">' +
        '<span style="display:block;font-size:11.5px;font-weight:800;color:' + (aktif ? "#1565C0" : "#455A64") + ';">' +
          (aktif ? "Filtre aktif" : "Filtrele") +
        '</span>' +
        '<span style="display:block;font-size:9.5px;color:' + (aktif ? "#1976D2" : "#90A4AE") + ';margin-top:1px;">' +
          ofOzetMetni() +
        '</span>' +
      '</span>' +
    '</button>' +
    (aktif ? '<button data-action="of-temizle" style="background:#fff;border:1.5px solid #EF9A9A;border-radius:9px;' +
      'color:#C62828;font-size:10.5px;font-weight:800;font-family:inherit;padding:7px 10px;cursor:pointer;">Temizle</button>' : '') +
    '<button data-action="of-paylas" style="background:#0E7C5B;border:none;border-radius:9px;' +
      'color:#fff;font-size:10.5px;font-weight:800;font-family:inherit;padding:8px 11px;cursor:pointer;">📤 Paylaş</button>' +
  '</div>';
}

/* ══════════ PAYLAŞIM METNİ OLUŞTUR ══════════ */
function ofPaylasimMetni(gelirler, giderler) {
  var sonuc = ofUygula(gelirler, giderler);
  var gelir = accSum(sonuc.gelir, "amount");
  var gider = accSum(sonuc.gider, "amount");
  var net = gelir - gider;
  var kunye = (typeof vergiKunyeOku === "function") ? vergiKunyeOku() : {};
  var donem = (typeof accRangeLabel === "function") ? accRangeLabel(state.accRange) : "—";

  var L = [];
  L.push("📊 GELİR-GİDER ÖZETİ");
  L.push("━━━━━━━━━━━━━━━━━━━━");
  L.push("🏥 Nur Diş & Dental Klinik");
  if (kunye.vkn) L.push("VKN: " + kunye.vkn);
  L.push("📅 Dönem: " + donem);
  if (ofAktifMi()) L.push("🔍 Filtre: " + ofOzetMetni());
  L.push("📄 " + sonuc.gelir.length + " gelir, " + sonuc.gider.length + " gider kaydı");
  L.push("");
  L.push("💰 GELİR    : " + ofTL(gelir));
  L.push("📉 GİDER    : " + ofTL(gider));
  L.push((net >= 0 ? "✅ NET KÂR   : " : "⚠️ ZARAR     : ") + ofTL(Math.abs(net)));
  L.push("");

  /* Kategori kırılımı */
  if (sonuc.gelir.length) {
    L.push("── GELİR KIRILIMI ──");
    var gk = {};
    sonuc.gelir.forEach(function (x) {
      var k = (x.category || "Diğer") + (x.muaf ? " (kesintisiz)" : "");
      gk[k] = (gk[k] || 0) + accNum(x.amount);
    });
    Object.entries(gk).sort(function (a, b) { return b[1] - a[1]; }).forEach(function (p) {
      L.push("  • " + p[0] + ": " + ofTL(p[1]));
    });
    L.push("");
  }
  if (sonuc.gider.length) {
    L.push("── GİDER KIRILIMI ──");
    var dk = {};
    sonuc.gider.forEach(function (x) {
      var k = x.category || "Diğer";
      dk[k] = (dk[k] || 0) + accNum(x.amount);
    });
    Object.entries(dk).sort(function (a, b) { return b[1] - a[1]; }).forEach(function (p) {
      L.push("  • " + p[0] + ": " + ofTL(p[1]));
    });
    L.push("");
  }

  L.push("━━━━━━━━━━━━━━━━━━━━");
  L.push("🕐 Rapor: " + new Date().toLocaleString("tr-TR"));
  return L.join("\n");
}

function ofTL(n) {
  return "₺" + Number(n || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ══════════════════════════════════════════════════════════════════
   PAYLAŞIM PENCERESİ
   ══════════════════════════════════════════════════════════════════ */
function ofPaylasimHTML(gelirler, giderler) {
  var metin = ofPaylasimMetni(gelirler, giderler);
  var sonuc = ofUygula(gelirler, giderler);
  var gelir = accSum(sonuc.gelir, "amount");
  var gider = accSum(sonuc.gider, "amount");
  var net = gelir - gider;

  function sec(ikon, baslik, alt, action, renk) {
    return '<button data-action="' + action + '" style="display:flex;align-items:center;gap:10px;' +
      'width:100%;padding:13px 14px;border-radius:13px;border:1.5px solid ' + renk + '33;' +
      'background:' + renk + '0F;font-family:inherit;cursor:pointer;text-align:left;margin-bottom:8px;">' +
      '<span style="font-size:20px;">' + ikon + '</span>' +
      '<span style="flex:1;">' +
        '<span style="display:block;font-size:12px;font-weight:800;color:' + renk + ';">' + baslik + '</span>' +
        '<span style="display:block;font-size:9.5px;color:#78909C;margin-top:1px;">' + alt + '</span>' +
      '</span>' +
      '<span style="font-size:14px;color:' + renk + ';">→</span>' +
    '</button>';
  }

  return '' +
  '<div class="card p4 mb3" style="background:#E8F5E9;border:1.5px solid #A5D6A7;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
      '<p style="font-size:13px;font-weight:800;color:#1B5E20;margin:0;">📤 Özeti Paylaş</p>' +
      '<button data-action="of-paylas-kapat" style="background:none;border:none;font-size:18px;color:#66BB6A;cursor:pointer;padding:0 4px;">✕</button>' +
    '</div>' +

    '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:12px;' +
      'background:#fff;border-radius:11px;padding:10px;border:1px solid #C8E6C9;">' +
      '<div style="text-align:center;"><p style="font-size:8.5px;color:#2E7D32;margin:0;font-weight:800;">GELİR</p>' +
        '<p style="font-size:12px;font-weight:800;color:#1B5E20;margin:2px 0 0;">' + ofTL(gelir) + '</p></div>' +
      '<div style="text-align:center;border-left:1px solid #E8F5E9;border-right:1px solid #E8F5E9;">' +
        '<p style="font-size:8.5px;color:#C62828;margin:0;font-weight:800;">GİDER</p>' +
        '<p style="font-size:12px;font-weight:800;color:#B71C1C;margin:2px 0 0;">' + ofTL(gider) + '</p></div>' +
      '<div style="text-align:center;"><p style="font-size:8.5px;color:#1565C0;margin:0;font-weight:800;">NET</p>' +
        '<p style="font-size:12px;font-weight:800;color:' + (net >= 0 ? "#0D47A1" : "#BF360C") + ';margin:2px 0 0;">' +
        ofTL(net) + '</p></div>' +
    '</div>' +

    sec("📋", "Metin olarak kopyala", "Panoya kopyala, istediğin yere yapıştır", "of-kopyala", "#1565C0") +
    sec("💬", "WhatsApp ile gönder", "Seçtiğin kişiye doğrudan gönder", "of-whatsapp", "#25D366") +
    sec("✉️", "E-posta ile gönder", "E-posta uygulamanda açar", "of-eposta", "#EA4335") +
    sec("🖨️", "Yazdır / PDF", "Yazdır veya PDF olarak kaydet", "of-yazdir", "#455A64") +
    sec("📊", "Excel / CSV indir", "Tabloyu açar, hesaplar", "of-csv", "#2E7D32") +

    '<p style="font-size:9px;color:#66BB6A;margin:10px 0 0;line-height:1.6;text-align:center;">' +
      'Paylaşılan metinde yalnız özet tutarlar ve kategori kırılımı yer alır.<br/>' +
      'Hasta adı, TC kimlik gibi kişisel bilgiler <b>DAHİL EDİLMEZ</b> (KVKK).' +
    '</p>' +
  '</div>';
}

/* ══════════ CSV OLUŞTUR ══════════ */
function ofCSV(gelirler, giderler) {
  var sonuc = ofUygula(gelirler, giderler);
  var L = [];
  L.push("TUR;TARIH;KATEGORI;ACIKLAMA;TUTAR;ODEME;DURUM");
  function satir(x, tur) {
    return [
      tur,
      (x.date || ""),
      (x.category || "Diğer"),
      ('"' + String(x.description || "").replace(/"/g, '""') + '"'),
      (typeof accNum === "function" ? accNum(x.amount) : x.amount || 0).toFixed(2).replace(".", ","),
      (x.paymentMethod || ""),
      (x.paid === false ? "Odenmedi" : "Odendi")
    ].join(";");
  }
  sonuc.gelir.forEach(function (x) { L.push(satir(x, "GELIR")); });
  sonuc.gider.forEach(function (x) { L.push(satir(x, "GIDER")); });
  return L.join("\r\n");
}

/* ══════════ YAZDIRMA GÖRÜNÜMÜ ══════════ */
function ofYazdirHTML(gelirler, giderler) {
  var sonuc = ofUygula(gelirler, giderler);
  var gelir = accSum(sonuc.gelir, "amount");
  var gider = accSum(sonuc.gider, "amount");
  var net = gelir - gider;
  var kunye = (typeof vergiKunyeOku === "function") ? vergiKunyeOku() : {};
  var donem = (typeof accRangeLabel === "function") ? accRangeLabel(state.accRange) : "—";

  function katTablo(liste, baslik, renk) {
    if (!liste.length) return "";
    var m = {};
    liste.forEach(function (x) { var k = x.category || "Diğer"; m[k] = (m[k] || 0) + accNum(x.amount); });
    var satirlar = Object.entries(m).sort(function (a, b) { return b[1] - a[1]; })
      .map(function (p) {
        return '<tr><td style="padding:6px 10px;border-bottom:1px solid #E0E0E0;">' + escapeHtml(p[0]) + '</td>' +
               '<td style="padding:6px 10px;border-bottom:1px solid #E0E0E0;text-align:right;font-weight:600;color:' + renk + ';">' +
               ofTL(p[1]) + '</td></tr>';
      }).join("");
    return '<h3 style="font-size:13px;margin:18px 0 8px;color:' + renk + ';">' + baslik + '</h3>' +
      '<table style="width:100%;border-collapse:collapse;font-size:11px;">' +
      '<thead><tr style="background:#F5F5F5;"><th style="text-align:left;padding:7px 10px;font-size:10px;">KATEGORİ</th>' +
      '<th style="text-align:right;padding:7px 10px;font-size:10px;">TUTAR</th></tr></thead>' +
      '<tbody>' + satirlar + '</tbody></table>';
  }

  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Gelir-Gider Özeti</title>' +
  '<style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#212121;padding:24px;max-width:760px;margin:0 auto;}' +
  '@media print{body{padding:0;}} .baslik{font-size:19px;font-weight:800;color:#0E7C5B;margin:0;}' +
  '.alt{font-size:11px;color:#78909C;margin:3px 0 0;}</style></head><body>' +
  '<div style="border-bottom:3px solid #0E7C5B;padding-bottom:12px;margin-bottom:16px;">' +
    '<p class="baslik">NUR DİŞ &amp; DENTAL KLİNİK</p>' +
    '<p class="alt">' + (kunye.adres || "YENİKENT MAH. 9124 SK. BEYLERBEYİ PLAZA NO: 2 G, KIZILTEPE/MARDİN (KIZILTEPE DEVLET HASTANESİ KARŞISI)") + '</p>' +
    (kunye.vkn ? '<p class="alt">VKN: ' + kunye.vkn + ' · ' + (kunye.vergiDairesi || "") + '</p>' : '') +
  '</div>' +
  '<h2 style="font-size:15px;margin:0 0 4px;">Gelir-Gider Özeti</h2>' +
  '<p class="alt" style="margin-bottom:14px;">Dönem: <b>' + donem + '</b>' +
    (ofAktifMi() ? ' · Filtre: <b>' + escapeHtml(ofOzetMetni()) + '</b>' : '') +
    '<br/>' + sonuc.gelir.length + ' gelir, ' + sonuc.gider.length + ' gider kaydı</p>' +
  '<table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:6px;">' +
    '<tr style="background:#E8F5E9;"><td style="padding:11px 12px;font-weight:800;color:#1B5E20;">TOPLAM GELİR</td>' +
      '<td style="padding:11px 12px;text-align:right;font-weight:800;color:#1B5E20;font-size:14px;">' + ofTL(gelir) + '</td></tr>' +
    '<tr style="background:#FFEBEE;"><td style="padding:11px 12px;font-weight:800;color:#B71C1C;">TOPLAM GİDER</td>' +
      '<td style="padding:11px 12px;text-align:right;font-weight:800;color:#B71C1C;font-size:14px;">' + ofTL(gider) + '</td></tr>' +
    '<tr style="background:' + (net >= 0 ? "#E3F2FD" : "#FFF3E0") + ';border-top:2px solid #0E7C5B;">' +
      '<td style="padding:12px;font-weight:800;color:' + (net >= 0 ? "#0D47A1" : "#BF360C") + ';">' + (net >= 0 ? "NET KÂR" : "ZARAR") + '</td>' +
      '<td style="padding:12px;text-align:right;font-weight:800;color:' + (net >= 0 ? "#0D47A1" : "#BF360C") + ';font-size:16px;">' + ofTL(Math.abs(net)) + '</td></tr>' +
  '</table>' +
  katTablo(sonuc.gelir, "GELİR KIRILIMI", "#2E7D32") +
  katTablo(sonuc.gider, "GİDER KIRILIMI", "#C62828") +
  '<p style="font-size:9px;color:#B0BEC5;margin-top:26px;border-top:1px solid #EEEEEE;padding-top:8px;">' +
    'Rapor: ' + new Date().toLocaleString("tr-TR") + ' · Nur Diş &amp; Dental Klinik Muhasebe</p>' +
  '</body></html>';
}

/* ══════════════════════════════════════════════════════════════════
   OLAY İŞLEYİCİLERİ
   ══════════════════════════════════════════════════════════════════ */
document.addEventListener("click", function (ev) {
  var el = ev.target && ev.target.closest ? ev.target.closest("[data-action]") : null;
  if (!el) return;
  var a = el.getAttribute("data-action");
  if (a.indexOf("of-") !== 0) return;

  var f = ofDurum();
  function yenile() { if (typeof render === "function") render(); }

  /* Filtre panelini aç / kapat */
  if (a === "of-ac")      { f.acik = true;  yenile(); return; }
  if (a === "of-kapat")   { f.acik = false; yenile(); return; }

  /* Tip seçimi */
  if (a === "of-tip") {
    f.tip = el.getAttribute("data-val");
    yenile(); return;
  }

  /* Kategori seçimi (çoklu) */
  if (a === "of-kategori") {
    var k = el.getAttribute("data-val");
    var i = f.kategoriler.indexOf(k);
    if (i === -1) f.kategoriler.push(k); else f.kategoriler.splice(i, 1);
    yenile(); return;
  }

  /* Uygula */
  if (a === "of-uygula") {
    f.acik = false;
    yenile(); return;
  }

  /* Temizle */
  if (a === "of-temizle") {
    ofSifirla();
    f.acik = false;
    yenile(); return;
  }

  /* PAYLAŞ panelini aç */
  if (a === "of-paylas") {
    window.__ofPaylasAcik = true;
    yenile(); return;
  }
  if (a === "of-paylas-kapat") {
    window.__ofPaylasAcik = false;
    yenile(); return;
  }

  /* ── PAYLAŞIM YÖNTEMLERİ ── */
  var inc = (state.accounting && state.accounting.incomes) || [];
  var exp = (state.accounting && state.accounting.expenses) || [];

  if (a === "of-kopyala") {
    var metin = ofPaylasimMetni(inc, exp);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(metin).then(function () {
        alert("✅ Özet panoya kopyalandı.\n\nArtık istediğin yere yapıştırabilirsin.");
      }).catch(function () {
        ofMetinGoster(metin);
      });
    } else {
      ofMetinGoster(metin);
    }
    return;
  }

  if (a === "of-whatsapp") {
    var m2 = ofPaylasimMetni(inc, exp);
    var url = "https://wa.me/?text=" + encodeURIComponent(m2);
    window.open(url, "_blank");
    return;
  }

  if (a === "of-eposta") {
    var m3 = ofPaylasimMetni(inc, exp);
    var kunye = (typeof vergiKunyeOku === "function") ? vergiKunyeOku() : {};
    var konu = "Gelir-Gider Özeti · " +
      ((typeof accRangeLabel === "function") ? accRangeLabel(state.accRange) : "");
    var mail = "mailto:?subject=" + encodeURIComponent(konu) + "&body=" + encodeURIComponent(m3);
    window.location.href = mail;
    return;
  }

  if (a === "of-yazdir") {
    var w = window.open("", "_blank");
    if (!w) { alert("Açılır pencere engellendi. Lütfen bu site için izin verin."); return; }
    w.document.write(ofYazdirHTML(inc, exp));
    w.document.close();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 500);
    return;
  }

  if (a === "of-csv") {
    var csv = ofCSV(inc, exp);
    /* Excel'in Türkçe karakterleri doğru açması için BOM ekle */
    var blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    var link = document.createElement("a");
    var d = new Date();
    link.href = URL.createObjectURL(blob);
    link.download = "gelir-gider-" + d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0") + ".csv";
    document.body.appendChild(link);
    link.click();
    setTimeout(function () { document.body.removeChild(link); URL.revokeObjectURL(link.href); }, 1000);
    alert("✅ CSV indirildi.\n\nExcel veya Google E-Tablolar ile açabilirsin.");
    return;
  }
}, true);

/* Metni elle kopyalama penceresi (pano API çalışmazsa) */
function ofMetinGoster(metin) {
  var w = window.open("", "_blank");
  if (!w) { alert(metin); return; }
  w.document.write('<html><head><meta charset="utf-8"><title>Özet</title></head>' +
    '<body style="font-family:monospace;padding:16px;font-size:12px;">' +
    '<p style="font-family:sans-serif;font-size:13px;font-weight:700;">Aşağıdaki metni seçip kopyalayın:</p>' +
    '<textarea style="width:100%;height:70vh;font-family:monospace;font-size:12px;padding:10px;" readonly>' +
    escapeHtml(metin) + '</textarea></body></html>');
  w.document.close();
  setTimeout(function () {
    try { var t = w.document.querySelector("textarea"); t.focus(); t.select(); } catch (e) {}
  }, 200);
}

/* input / select değişiklikleri (filtre paneli) */
document.addEventListener("change", function (ev) {
  var el = ev.target;
  if (!el || !el.getAttribute) return;

  var f = ofDurum();
  var ch = el.getAttribute("data-change");
  if (ch === "of-odeme")  { f.odeme  = el.value; if (typeof render === "function") render(); return; }
  if (ch === "of-durum")  { f.durum  = el.value; if (typeof render === "function") render(); return; }

  var inp = el.getAttribute("data-input");
  if (inp === "of-min")   { f.minTutar = el.value; if (typeof render === "function") render(); return; }
  if (inp === "of-max")   { f.maxTutar = el.value; if (typeof render === "function") render(); return; }
}, true);

/* Arama kutusu — yazarken filtrele (debounce) */
document.addEventListener("input", function (ev) {
  var el = ev.target;
  if (!el || !el.getAttribute) return;
  if (el.getAttribute("data-input") !== "of-arama") return;
  var f = ofDurum();
  f.arama = el.value;
  if (window.__ofAramaZaman) clearTimeout(window.__ofAramaZaman);
  window.__ofAramaZaman = setTimeout(function () {
    if (typeof render === "function") render();
  }, 400);
}, true);
