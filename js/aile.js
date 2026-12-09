/* =====================================================================
   NUR DİŞ — AİLE MODÜLÜ (v108)
   ---------------------------------------------------------------------
   KAPSAM (kullanıcı kararı: "A + B")
     A) AİLE SAĞLIK KARTI — hizmetin parçası (indirim YOK)
        · Üye ekleme: çocuk / eş / kardeş / anne-baba
        · Doğum tarihi → otomatik yaş + yaş katmanı
        · Randevuda "Kimin için?" seçici
        · Randevuya aileId / uyeId / veliUid yazılması
        · Bildirim metninde hasta adı + yaş
        · Aile takvimi (tüm üyelerin randevuları tek ekran)
        · Aile blok randevu (2-3 üye aynı gün)
        · Üye sağlık özeti (son muayene, çürük riski, seri)
        · Ergen mahremiyeti (12-17 sınırlı veli erişimi)

     B) MAĞAZA AİLE İNDİRİMİ — ticari ürün (YASAL)
        · Aile paketi kuponu (%15) — SADECE ürünlerde
        · Aile üyesi başına puan çarpanı
        · "Aileni ekle → 100 puan" (ürün alışverişinde geçerli)

   ⚠️ YASAL SINIR — DEĞİŞTİRME
   12 Kasım 2025 / RG 33075 "Sağlık Hizmetlerinde Tanıtım ve Bilgilendirme
   Faaliyetleri Hakkında Yönetmelik" m.5(1)(l) ve m.5(1)(m):
     • Sağlık hizmeti özendirme / çekiliş / hediye konusu YAPILAMAZ
     • Tanıtımda ücret, indirim, kampanya, promosyon YER ALAMAZ
   Bu yüzden bu modülde HİÇBİR indirim/hediye tedaviye bağlanmaz.
   Kupon ve puanlar YALNIZCA mağaza ürünlerinde geçerlidir.
   Bu sınırı bozan kod eklersen ceza: 100.000 ₺'den az olmamak üzere
   geçen ayın brüt cirosunun %1'i + tekrarında 2 gün kapatma.

   VERİ MODELİ
   state.familyMembers: [{
     id, ad, yakinlik, dogumTarihi, age,
     telefon, uyeUid, velayet,
     rizalar: { tedavi, tanitim, pazarlama, foto },
     brushReminderTime, streak, lastBrushDate,
     olusturma
   }]
   localStorage: nurdis_family_members
   Firestore  : user_profiles/{uid}.familyMembers  (+ setDoc full overwrite)

   RANDEVU ENTEGRASYONU
   Randevu kaydına şu alanlar eklenir:
     aileId, uyeId, veliUid, hastaAd, hastaYas, hastaYakinlik
   Worker bunları image/push metninde kullanır.
   ===================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /*  SABİTLER                                                          */
  /* ------------------------------------------------------------------ */

  /* ⚠️ v110 — EŞİKLER ARTIK HUKUK MOTORUNDAN GELİR (tek kaynak).
     js/hukuk.js → window.NurdisHukuk.YAS
     Yüklenmemişse aşağıdaki yedek değerler kullanılır; ikisi AYNI olmalı. */
  var HUKUK = window.NurdisHukuk || null;
  var ERGEN_YAS = (HUKUK && HUKUK.YAS && HUKUK.YAS.ERGEN_RIZA) || 12;
  var YETISKIN_YAS = (HUKUK && HUKUK.YAS && HUKUK.YAS.YETISKIN) || 18;
  var GECERLI_IRADE_YAS = (HUKUK && HUKUK.YAS && HUKUK.YAS.GECERLI_IRADE) || 15;

  var YAKINLIKLAR = [
    { id: "cocuk",    ad: "Çocuğum",        ikon: "🧒" },
    { id: "es",       ad: "Eşim",           ikon: "💑" },
    { id: "kardes",   ad: "Kardeşim",       ikon: "👦" },
    { id: "annebaba", ad: "Annem / Babam",  ikon: "👴" },
    { id: "diger",    ad: "Diğer",          ikon: "👤" }
  ];

  /* B) Mağaza aile indirimi ayarları — SADECE ÜRÜNLERDE */
  var AILE_AYAR = {
    uyeBasinaPuanCarpani: 1,     /* her aile üyesi için +1 kat puan */
    maksPuanCarpani: 3,          /* tavan: 3 kat */
    ailePaketiIndirim: 15,       /* %15 — sadece ürünler */
    ailePaketiMinUrun: 2,        /* en az 2 farklı ürün */
    uyeEklePuan: 100             /* "aileni ekle" ödülü (ürün puanı) */
  };

  /* ------------------------------------------------------------------ */
  /*  YARDIMCILAR                                                       */
  /* ------------------------------------------------------------------ */

  /* state, core.js içinde `let` ile tanımlı → window üzerinde DEĞİL.
     Bu yüzden global kapsamdan doğrudan okuyoruz (script klasik mod). */
  function _state() {
    try {
      if (typeof state !== "undefined" && state) return state;
    } catch (e) {}
    return window.state || {};
  }

  function _esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function _liste() {
    if (!Array.isArray(_state().familyMembers)) _state().familyMembers = [];
    return _state().familyMembers;
  }

  function _uid() {
    try { return (_state().user && _state().user.uid) || ""; } catch (e) { return ""; }
  }

  /* "2018-03-12" → tam yaş (yıl) */
  function yasHesapla(dogumTarihi) {
    if (!dogumTarihi) return null;
    var d = new Date(dogumTarihi);
    if (isNaN(d.getTime())) return null;
    var bugun = new Date();
    var yas = bugun.getFullYear() - d.getFullYear();
    var ayFark = bugun.getMonth() - d.getMonth();
    if (ayFark < 0 || (ayFark === 0 && bugun.getDate() < d.getDate())) yas--;
    return yas >= 0 && yas < 130 ? yas : null;
  }

  /* Yaş katmanı: bebek | cocuk | ergen | yetiskin */
  function yasKatmani(yas) {
    if (yas == null) return "bilinmiyor";
    if (yas < 3) return "bebek";
    if (yas < ERGEN_YAS) return "cocuk";
    if (yas < YETISKIN_YAS) return "ergen";
    return "yetiskin";
  }

  /* Veli bu üyenin hangi verilerini görebilir?
     ⚠️ v110 — karar artık HUKUK MOTORUNDA (window.NurdisHukuk.erisimMatrisi).
     Burada yalnızca eski "tam/sinirli/yok" sözlüğüne çevriliyor ki
     v108 arayüzü bozulmasın. */
  function erisimSeviyesi(uye) {
    var yas = uye && uye.age != null ? uye.age : yasHesapla(uye && uye.dogumTarihi);
    if (HUKUK && HUKUK.erisimMatrisi) {
      var riza = !!(uye && uye.riza && uye.riza.verildi);
      var m = HUKUK.erisimMatrisi(yas, riza);
      if (m.katman === "veli") return "tam";        /* 0-11  */
      if (m.katman === "bilinmiyor") return "yok";
      if (m.katman === "yetiskin") return "yok";    /* 18+   */
      return "sinirli";                             /* 12-17 */
    }
    /* yedek (hukuk.js yüklenmezse — v108 davranışı) */
    var kat = yasKatmani(yas);
    if (kat === "bebek" || kat === "cocuk") return "tam";
    if (kat === "ergen") return "sinirli";
    return "yok";
  }

  function katmanEtiket(uye) {
    var s = erisimSeviyesi(uye);
    if (s === "tam") return { ad: "Tam erişim", ikon: "✅", renk: "#2E7D32", not: "0-11 yaş: tüm kayıtları görürsünüz." };
    if (s === "sinirli") {
      var y = uye && uye.age != null ? uye.age : yasHesapla(uye && uye.dogumTarihi);
      var onbes = (y != null && y >= GECERLI_IRADE_YAS);
      return { ad: "Sınırlı erişim", ikon: "🔒", renk: "#E65100",
               not: onbes
                 ? "15-17 yaş: irade geçerli kabul edilir. Randevu alabilirsiniz; sağlık detayları yalnız üyenin izniyle görünür. Üye izni istediği an geri alabilir."
                 : "12-14 yaş: randevu oluşturabilirsiniz; tedavi detayları ergen mahremiyeti kapsamında gizlidir." };
    }
    if (s === "yok") return { ad: "Erişim yok", ikon: "🚫", renk: "#C62828", not: "18 yaş ve üzeri: kendi hesabıyla giriş yapmalı veya size davet göndermeli." };
    return { ad: "Yaş girilmedi", ikon: "❔", renk: "#757575", not: "Doğum tarihi girilirse erişim düzeyi hesaplanır." };
  }

  function _kaydet() {
    try {
      localStorage.setItem("nurdis_family_members", JSON.stringify(_liste()));
    } catch (e) {}
    /* Buluta: user_profiles tamamen yazılır (setDoc) — diğer alanları koru */
    try {
      if (window.fb && _state().fbReady && _state().user && _state().user.uid) {
        var p = Object.assign({}, _state().userProfile || {}, { familyMembers: _liste() });
        window.fb.saveUserProfile(_state().user.uid, p).catch(function () {});
      }
    } catch (e) {}
  }

  function _bildir(baslik, metin) {
    try {
      if (typeof window.showNotif === "function") window.showNotif(baslik, metin);
      else if (typeof window._showInAppNotif === "function") window._showInAppNotif(baslik, metin);
    } catch (e) {}
  }

  function _ciz() {
    try { if (typeof window.render === "function") window.render(); } catch (e) {}
  }

  /* ------------------------------------------------------------------ */
  /*  A) AİLE ÜYESİ EKLEME EKRANI                                       */
  /* ------------------------------------------------------------------ */

  function renderFamilyAdd() {
    var duzenlenenId = _state()._editingFamilyMember;
    var uye = duzenlenenId ? _liste().filter(function (m) { return m.id === duzenlenenId; })[0] : null;
    var r = (uye && uye.rizalar) || {};

    var yakinlikSecenek = YAKINLIKLAR.map(function (y) {
      var sec = (uye && uye.yakinlik === y.id) ? "selected" : "";
      return '<option value="' + y.id + '" ' + sec + '>' + y.ikon + " " + y.ad + "</option>";
    }).join("");

    var velayetSecenek = [
      { id: "birlikte", ad: "Birlikte velayet" },
      { id: "anne", ad: "Velayet annede" },
      { id: "baba", ad: "Velayet babada" },
      { id: "belge", ad: "Velayet belgesi ekleyeceğim" }
    ].map(function (v) {
      var sec = (uye && uye.velayet === v.id) ? "selected" : "";
      return '<option value="' + v.id + '" ' + sec + '>' + v.ad + "</option>";
    }).join("");

    var kvkk = (typeof window.kvkkKlinikBilgi === "function") ? window.kvkkKlinikBilgi() : {};

    return (typeof window.topbar === "function" ? window.topbar(
      duzenlenenId ? "Üyeyi Düzenle" : "Aile Üyesi Ekle",
      duzenlenenId ? "Bilgileri güncelleyin." : "Çocuğunuz, eşiniz veya bir yakınınız.",
      { back: "account" }
    ) : "") +
    '<div class="content">' +

      '<div class="card p5">' +
        '<div class="field"><label>Ad Soyad</label>' +
          '<input class="input" id="fm-ad" placeholder="Örn: Mehmet Yılmaz" value="' + _esc(uye && uye.ad ? uye.ad : (uye && uye.name) || "") + '" /></div>' +

        '<div class="field"><label>Yakınlık</label>' +
          '<select class="input" id="fm-yakinlik">' + yakinlikSecenek + "</select></div>" +

        '<div class="field"><label>Doğum Tarihi <span style="color:var(--muted);font-weight:400;">(yaş otomatik hesaplanır)</span></label>' +
          '<input class="input" type="date" id="fm-dogum" value="' + _esc(uye && uye.dogumTarihi || "") + '" /></div>' +

        '<div class="field"><label>Telefon <span style="color:var(--muted);font-weight:400;">(isteğe bağlı — 13+ için önerilir)</span></label>' +
          '<input class="input" type="tel" id="fm-telefon" placeholder="05xx xxx xx xx" value="' + _esc(uye && uye.telefon || "") + '" /></div>' +

        '<div class="field"><label>Velayet Durumu</label>' +
          '<select class="input" id="fm-velayet">' + velayetSecenek + "</select>" +
          '<p style="font-size:9.5px;color:var(--muted);margin:4px 0 0;line-height:1.5;">Kişisel Sağlık Verileri Yönetmeliği (3 Aralık 2025) uyarınca çocuk verilerine erişimde velayet durumu esas alınır.</p>' +
        "</div>" +

        '<div class="field"><label>Fırçalama Hatırlatma Saati</label>' +
          '<input class="input" type="time" id="fm-firca" value="' + _esc(uye && uye.brushReminderTime || "20:00") + '" /></div>' +
      "</div>" +

      /* ---- KVKK: AYDINLATMA ve RIZA AYRI (Aydınlatma Tebliği) ---- */
      /* ⚠️ AYDINLATMA — Kurul 18.02.2026/2026/347: rıza İSTENMEZ */
      '<div class="card p5 mt3" style="background:#E8F5E9;border:1px solid #A5D6A7;">' +
        '<p style="font-size:11.5px;font-weight:800;color:#1B5E20;margin:0 0 8px;">📄 Aydınlatma Metni</p>' +
        '<p style="font-size:10.5px;color:#1B5E20;line-height:1.65;margin:0 0 8px;">' +
          '<b>Veri sorumlusu:</b> ' + (kvkk.unvan || "Nur Diş & Dental Klinik") + '<br/>' +
          '<b>Amaç:</b> Randevu oluşturma, tedavi ve bakım hizmetinin yürütülmesi, ' +
          'aile bireylerinin sağlık takibi.<br/>' +
          '<b>Hukuki sebep:</b> KVKK m.6/3-e — sır saklama yükümlülüğü altındaki sağlık ' +
          'kuruluşunca tedavi ve bakım amacıyla işleme. <b>Bu işlem için açık rızanız aranmaz.</b><br/>' +
          '<b>Aktarım:</b> Yurt içinde, yalnızca hizmetin gerektirdiği ölçüde.<br/>' +
          '<b>Süre:</b> Mevzuatta öngörülen saklama süresi.<br/>' +
          '<b>Haklarınız:</b> KVKK m.11 — bilgi, düzeltme, silme, itiraz.' +
        "</p>" +
        '<p style="font-size:9.5px;color:#2E7D32;margin:0;line-height:1.5;">' +
          "Bu metin bilgilendirmedir; onay istemez. Okuduğunuzu teyit etmeniz yeterlidir." +
        "</p>" +
      "</div>" +

      /* ⚠️ AÇIK RIZA — ayrı başlık, ayrı metin, HEPSİ İSTEĞE BAĞLI */
      '<div class="card p5 mt2" style="background:#F1F8E9;border:1px solid #C5E1A5;">' +
        '<p style="font-size:11.5px;font-weight:800;color:#33691E;margin:0 0 6px;">✍️ Açık Rıza (isteğe bağlı)</p>' +
        '<p style="font-size:10px;color:#33691E;line-height:1.6;margin:0 0 10px;">' +
          "Aşağıdakiler <b>hizmetin şartı değildir</b>. İşaretlemezseniz de aile profili " +
          "çalışır, randevu alabilirsiniz. Her birini ayrı ayrı, dilediğiniz zaman geri alabilirsiniz." +
        "</p>" +
        _rizaKutu("tanitim", "Sağlığı koruyucu bilgi ve kontrol hatırlatmaları (6 ay)", false, r.tanitim) +
        _rizaKutu("pazarlama", "Mağaza ürün duyuruları (tedavi hizmetleri kapsam dışıdır)", false, r.pazarlama) +
        _rizaKutu("foto", "Tedavi öncesi/sonrası fotoğraf paylaşımı", false, r.foto) +
        _rizaKutu("fotoYayin", "Fotoğrafın klinik tanıtımında (internet/sosyal medya) kullanımı", false, r.fotoYayin) +

        '<p style="font-size:9px;color:#558B2F;margin:8px 0 0;line-height:1.5;">' +
          (kvkk.unvan || "Nur Diş & Dental Klinik") + " · Aydınlatma metni için " +
          '<button type="button" data-action="goto" data-screen="kvkk" style="background:none;border:none;padding:0;color:#2E7D32;text-decoration:underline;font-size:9px;cursor:pointer;font-weight:700;">buraya dokunun</button>.' +
        "</p>" +
      "</div>" +

      '<button class="btn-primary" data-action="family-kaydet" style="width:100%;margin-top:14px;">💾 Kaydet</button>' +
      '<button data-action="goto" data-screen="account" style="width:100%;margin-top:8px;background:transparent;border:1px solid var(--line);border-radius:10px;padding:11px;font-size:12px;font-weight:700;color:var(--muted);cursor:pointer;">Vazgeç</button>' +
    "</div>";
  }

  /* v109 — üye kartı içinde geçmiş + kontrol hatırlatması kutusu */
  function uyeGecmisKutu(m) {
    var ic = "";
    try { ic += (window.uyeGecmisiHTML ? window.uyeGecmisiHTML(m.id) : ""); } catch (e) {}
    var kh = "";
    try { kh += (window.kontrolHTML ? window.kontrolHTML(m.id) : ""); } catch (e) {}
    if (!ic && !kh) return "";
    var bas = "border-top:1px dashed var(--line);margin-top:9px;padding-top:9px;";
    return '<div style="' + bas + '">' +
      (ic ? '<p style="font-size:9px;font-weight:800;color:var(--muted);margin:0 0 4px;">GEÇMİŞ RANDEVULAR</p>' + ic : "") +
      kh +
      "</div>";
  }

  function _rizaKutu(id, metin, zorunlu, secili) {
    return '<label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer;padding:6px 0;border-bottom:1px solid rgba(0,0,0,.05);">' +
      '<input type="checkbox" id="fm-riza-' + id + '" ' + (secili ? "checked" : "") + ' style="margin-top:2px;flex-shrink:0;" />' +
      '<span style="font-size:10.5px;color:#33691E;line-height:1.55;">' + _esc(metin) +
      (zorunlu ? ' <b style="color:#2E7D32;">(profil için)</b>' : " <i>(isteğe bağlı)</i>") +
      "</span></label>";
  }

  /* ------------------------------------------------------------------ */
  /*  A) AİLE SEKMESİ (hesap merkezi içinde)                            */
  /* ------------------------------------------------------------------ */

  function aileSekmesiHTML() {
    var liste = _liste();
    var uid = _uid();

    var girisUyari = !uid
      ? '<div class="card p4 mb3" style="background:#FFF8E1;border:1px solid #FFD54F;">' +
          '<p style="font-size:11.5px;color:#8D6E00;margin:0;line-height:1.6;">' +
            "🔐 <b>Aile profili için giriş yapmalısınız.</b> Aile üyeleriniz hesabınıza bağlanır ve " +
            "cihaz değiştirdiğinizde kaybolmaz." +
          "</p>" +
          '<button class="btn-primary" data-action="goto" data-screen="account" style="margin-top:10px;width:100%;font-size:12px;">Giriş Yap / Kayıt Ol</button>' +
        "</div>"
      : "";

    var kartlar = liste.length
      ? liste.map(function (m) {
          var yas = m.age != null ? m.age : yasHesapla(m.dogumTarihi);
          var kt = katmanEtiket(m);
          var yk = YAKINLIKLAR.filter(function (y) { return y.id === m.yakinlik; })[0] || { ikon: "👤", ad: m.yakinlik || "Üye" };
          return '<div class="card p3 mb2" style="background:var(--bg);border-left:3px solid ' + kt.renk + ';">' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
              '<div style="flex:1;min-width:0;">' +
                '<p class="desc" style="margin:0;font-weight:700;">' + yk.ikon + " " + _esc(m.ad || m.name || "—") + "</p>" +
                '<p class="footnote" style="margin:3px 0 0;">' +
                  _esc(yk.ad) + (yas != null ? " · " + yas + " yaş" : "") +
                  (m.streak ? " · 🔥 " + m.streak + " gün" : "") +
                "</p>" +
                '<p class="footnote" style="margin:4px 0 0;color:' + kt.renk + ';">' + kt.ikon + " " + kt.ad + "</p>" +
              "</div>" +
              '<div style="display:flex;gap:5px;flex-shrink:0;">' +
                '<button class="qty-btn" style="padding:5px 9px;" data-action="family-duzenle" data-id="' + _esc(m.id) + '">✏️</button>' +
                '<button class="qty-btn" style="padding:5px 9px;background:var(--bad);color:#fff;" data-action="family-sil" data-id="' + _esc(m.id) + '">🗑️</button>' +
              "</div>" +
            "</div>" +
            '<button data-action="family-randevu" data-id="' + _esc(m.id) + '" style="width:100%;margin-top:9px;background:#fff;border:1px solid ' + kt.renk + ';border-radius:8px;padding:8px;font-size:11px;font-weight:700;color:' + kt.renk + ';cursor:pointer;">📅 Bu üye için randevu al</button>' +
            /* v109 — Faz 2: ergen riza kapisi, gecmis+hatirlatma, yetiskin daveti
               rizaHTML/davetHTML kart biciminde gelir; kart ICINE koymak
               ic ice kart gorunumu yaratir. Bu yuzden kartin DISINA,
               ayri bir kapsayiciya aliniyor. */
          "</div>" +
          ((typeof window.rizaHTML === "function") ? window.rizaHTML(m.id) : "") +
          ((typeof window.uyeGecmisiHTML === "function") ? uyeGecmisKutu(m) : "") +
          ((typeof window.davetHTML === "function") ? window.davetHTML(m.id) : "") +
          "";
        }).join("")
      : '<p class="footnote">Henüz aile üyesi eklenmedi. Çocuğunuz veya bir yakınınız için randevu almak, sağlık takibini görmek için ekleyin.</p>';

    /* Aile takvimi */
    var takvim = aileTakvimiHTML();

    /* B) Mağaza aile avantajı */
    var avantaj = aileAvantajHTML();

    return '<div class="card p4 mb3">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
          '<p class="section-label" style="margin:0;">👨‍👩‍👧‍👦 Aile Üyeleri' + (liste.length ? " (" + liste.length + ")" : "") + "</p>" +
          '<button class="qty-btn" style="width:auto;padding:6px 14px;" data-action="family-ekle">+ Ekle</button>' +
        "</div>" +
        girisUyari + kartlar +
      "</div>" +
      /* v109 — BLOK RANDEVU karti: uye kartlarinin HEMEN altinda,
         takvimden once. Kullanicinin ilk gordugu eylem olsun. */
      ((typeof window.blokRandevuHTML === "function") ? window.blokRandevuHTML() : "") +
      takvim +
      avantaj;
  }

  /* ------------------------------------------------------------------ */
  /*  A) AİLE TAKVİMİ                                                   */
  /* ------------------------------------------------------------------ */

  function _aileRandevulari() {
    var uid = _uid();
    var uyeler = _liste();
    var uyeIdler = {};
    var uyeIdUid = {};
    uyeler.forEach(function (m) { uyeIdler[m.id] = m; if (m.uyeUid) uyeIdUid[m.uyeUid] = m; });

    var hepsi = (_state().appointments || []).filter(function (a) {
      if (!a) return false;
      if (a.uyeId && uyeIdler[a.uyeId]) return true;
      if (a.veliUid && uid && a.veliUid === uid) return true;
      if (a.uid && uyeIdUid[a.uid]) return true;
      return false;
    });

    var bugun = new Date(); bugun.setHours(0, 0, 0, 0);
    return hepsi.filter(function (a) {
      var d = new Date(a.date + "T" + (a.time || "00:00"));
      return !isNaN(d.getTime()) && d >= bugun && a.status !== "iptal";
    }).sort(function (a, b) {
      return new Date(a.date + "T" + (a.time || "00:00")) - new Date(b.date + "T" + (b.time || "00:00"));
    });
  }

  function aileTakvimiHTML() {
    var rv = _aileRandevulari();
    if (!rv.length) {
      return '<div class="card p4 mb3">' +
        '<p class="section-label" style="margin:0 0 8px;">📅 Aile Takvimi</p>' +
        '<p class="footnote" style="margin:0;">Yaklaşan aile randevusu yok. Üye kartından “Bu üye için randevu al” diyebilirsiniz.</p>' +
        "</div>";
    }
    var satirlar = rv.slice(0, 12).map(function (a) {
      var uye = _liste().filter(function (m) { return m.id === a.uyeId; })[0];
      var ad = a.hastaAd || (uye ? uye.ad : "") || a.name || "—";
      var yas = a.hastaYas != null ? a.hastaYas : (uye ? (uye.age != null ? uye.age : yasHesapla(uye.dogumTarihi)) : null);
      return '<div style="display:flex;gap:9px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);">' +
        '<div style="background:var(--teal);color:#fff;border-radius:8px;padding:6px 8px;text-align:center;flex-shrink:0;min-width:52px;">' +
          '<div style="font-size:9px;opacity:.85;line-height:1;">' + _esc((a.date || "").slice(5)) + "</div>" +
          '<div style="font-size:12px;font-weight:800;line-height:1.2;">' + _esc(a.time || "--:--") + "</div>" +
        "</div>" +
        '<div style="flex:1;min-width:0;">' +
          '<p class="desc" style="margin:0;font-weight:700;font-size:12px;">' + _esc(ad) +
            (yas != null ? ' <span style="font-weight:400;opacity:.65;">(' + yas + " yaş)</span>" : "") + "</p>" +
          '<p class="footnote" style="margin:2px 0 0;">' + _esc(a.service || "Muayene") +
            (a.doctor ? " · " + _esc(String(a.doctor).slice(0, 12)) : "") + "</p>" +
        "</div>" +
        '<span style="font-size:9.5px;font-weight:700;color:' + (a.status === "onaylandi" ? "#2E7D32" : "#E65100") + ';">' +
          _esc(a.status === "onaylandi" ? "Onaylı" : "Bekliyor") + "</span>" +
      "</div>";
    }).join("");

    return '<div class="card p4 mb3">' +
      '<p class="section-label" style="margin:0 0 8px;">📅 Aile Takvimi</p>' +
      satirlar +
      '<p class="footnote" style="margin:9px 0 0;">Ailenizin tüm yaklaşan randevuları tek ekranda.</p>' +
      "</div>";
  }

  /* ------------------------------------------------------------------ */
  /*  B) MAĞAZA AİLE AVANTAJI — sadece ÜRÜNLERDE                        */
  /* ------------------------------------------------------------------ */

  function aileAvantajHTML() {
    var adet = _liste().length;
    if (adet < 1) {
      return '<div class="card p4 mb3" style="background:#FFF3E0;border:1px solid #FFB74D;">' +
        '<p class="section-label" style="margin:0 0 6px;">🎁 Mağaza Aile Avantajı</p>' +
        '<p class="footnote" style="margin:0 0 9px;line-height:1.6;">' +
          "Ailenizi ekleyin; <b>mağaza ürünlerinde</b> geçerli aile paketi avantajından yararlanın." +
        "</p>" +
        '<button class="btn-primary" data-action="family-ekle" style="width:100%;background:#EF6C00;font-size:12px;">👨‍👩‍👧 Aile Üyesi Ekle</button>' +
        '<p style="font-size:9px;color:#E65100;margin:8px 0 0;line-height:1.5;">ℹ️ Bu indirim yalnızca mağaza ürünleri içindir; tedavi hizmetlerinde uygulanmaz.</p>' +
        "</div>";
    }

    var carpan = Math.min(1 + (adet - 1) * AILE_AYAR.uyeBasinaPuanCarpani, AILE_AYAR.maksPuanCarpani);

    return '<div class="card p4 mb3" style="background:linear-gradient(135deg,#FFF3E0,#FFE0B2);border:1px solid #FFB74D;">' +
      '<p class="section-label" style="margin:0 0 8px;">🎁 Mağaza Aile Avantajı</p>' +
      '<div style="display:flex;gap:8px;margin-bottom:9px;">' +
        '<div style="flex:1;background:#fff;border-radius:9px;padding:9px;text-align:center;">' +
          '<div style="font-size:17px;font-weight:800;color:#EF6C00;">%' + AILE_AYAR.ailePaketiIndirim + "</div>" +
          '<div style="font-size:9px;color:#8D6E00;line-height:1.3;">Aile paketi<br/>indirimi</div>' +
        "</div>" +
        '<div style="flex:1;background:#fff;border-radius:9px;padding:9px;text-align:center;">' +
          '<div style="font-size:17px;font-weight:800;color:#EF6C00;">×' + carpan + "</div>" +
          '<div style="font-size:9px;color:#8D6E00;line-height:1.3;">Puan<br/>çarpanı</div>' +
        "</div>" +
        '<div style="flex:1;background:#fff;border-radius:9px;padding:9px;text-align:center;">' +
          '<div style="font-size:17px;font-weight:800;color:#EF6C00;">' + adet + "</div>" +
          '<div style="font-size:9px;color:#8D6E00;line-height:1.3;">Aile<br/>üyesi</div>' +
        "</div>" +
      "</div>" +
      '<p class="footnote" style="margin:0 0 9px;line-height:1.6;">' +
        "Aile paketi: <b>" + AILE_AYAR.ailePaketiMinUrun + " veya daha fazla ürün</b> alırken %" + AILE_AYAR.ailePaketiIndirim + " indirim. " +
        "Kupon kodunuzu mağaza sepetinde kullanabilirsiniz." +
      "</p>" +
      '<button data-action="family-kupon" style="width:100%;background:#fff;border:1px solid #EF6C00;border-radius:9px;padding:10px;font-size:12px;font-weight:800;color:#EF6C00;cursor:pointer;">🎟️ Aile Kuponumu Al</button>' +
      '<p style="font-size:9px;color:#E65100;margin:9px 0 0;line-height:1.5;">' +
        "ℹ️ Yasal bilgi: Bu indirim <b>yalnızca mağaza ürünleri</b> içindir. " +
        "Sağlık hizmetlerinde (muayene, tedavi) indirim/kampanya uygulanması " +
        "12 Kasım 2025 tarihli yönetmelik uyarınca yasaktır, bu yüzden tedaviye uygulanmaz." +
      "</p>" +
      "</div>";
  }

  /* ------------------------------------------------------------------ */
  /*  A) RANDEVU: "KİMİN İÇİN?" SEÇİCİ                                  */
  /* ------------------------------------------------------------------ */

  function aileSeciciHTML() {
    var uid = _uid();
    if (!uid) return "";
    var liste = _liste();
    var secili = _state().bookingHastaId;

    var kendimSec = !secili || secili === "kendim";
    var satirlar = [
      '<label style="display:flex;align-items:center;gap:9px;padding:9px;border:1.5px solid ' + (kendimSec ? "var(--teal)" : "var(--line)") +
      ';border-radius:10px;background:' + (kendimSec ? "#E0F2F1" : "#fff") + ';cursor:pointer;margin-bottom:6px;">' +
        '<input type="radio" name="booking-hasta" value="kendim" ' + (kendimSec ? "checked" : "") +
          ' data-change="aile-booking-sec" style="flex-shrink:0;" />' +
        '<span style="font-size:12px;font-weight:700;">🙋 Kendim</span>' +
      "</label>"
    ];

    liste.forEach(function (m) {
      var yas = m.age != null ? m.age : yasHesapla(m.dogumTarihi);
      var sec = secili === m.id;
      var kt = katmanEtiket(m);
      var yk = YAKINLIKLAR.filter(function (y) { return y.id === m.yakinlik; })[0] || { ikon: "👤" };
      var engel = katmanEtiket(m).ad === "Erişim yok";
      satirlar.push(
        '<label style="display:flex;align-items:center;gap:9px;padding:9px;border:1.5px solid ' + (sec ? "var(--teal)" : "var(--line)") +
        ';border-radius:10px;background:' + (sec ? "#E0F2F1" : "#fff") + ';cursor:pointer;margin-bottom:6px;' + (engel ? "opacity:.55;" : "") + '">' +
          '<input type="radio" name="booking-hasta" value="' + _esc(m.id) + '" ' + (sec ? "checked" : "") + (engel ? " disabled" : "") +
            ' data-change="aile-booking-sec" style="flex-shrink:0;" />' +
          '<span style="font-size:12px;font-weight:700;flex:1;">' + yk.ikon + " " + _esc(m.ad || m.name) +
            (yas != null ? ' <span style="font-weight:400;color:var(--muted);">(' + yas + " yaş)</span>" : "") +
            (engel ? ' <span style="font-size:9px;color:#C62828;">— kendi hesabı gerekli</span>' : "") +
          "</span>" +
        "</label>"
      );
    });

    return '<div class="card p4 mb3" style="background:#E0F2F1;border:1px solid #80CBC4;">' +
      '<p style="font-size:11.5px;font-weight:800;color:#00695C;margin:0 0 9px;">👤 Randevu kimin için?</p>' +
      satirlar.join("") +
      '<button data-action="family-ekle" style="width:100%;background:transparent;border:1px dashed #00897B;border-radius:9px;padding:8px;font-size:11px;font-weight:700;color:#00695C;cursor:pointer;margin-top:2px;">+ Yeni aile üyesi ekle</button>' +
      "</div>";
  }

  /* Seçilen üyenin bilgilerini forma doldur */
  function randevuHastaBilgisi() {
    var secili = _state().bookingHastaId;
    if (!secili || secili === "kendim") {
      return { uyeId: "", aileId: "", veliUid: "", hastaAd: "", hastaYas: null, hastaYakinlik: "kendim", telefon: "" };
    }
    var m = _liste().filter(function (x) { return x.id === secili; })[0];
    if (!m) return { uyeId: "", aileId: "", veliUid: "", hastaAd: "", hastaYas: null, hastaYakinlik: "kendim", telefon: "" };
    var yas = m.age != null ? m.age : yasHesapla(m.dogumTarihi);
    return {
      uyeId: m.id,
      aileId: _uid() + "_aile",
      veliUid: _uid(),
      hastaAd: m.ad || m.name || "",
      hastaYas: yas,
      hastaYakinlik: m.yakinlik || "diger",
      telefon: m.telefon || ""
    };
  }

  /* ------------------------------------------------------------------ */
  /*  B) MAĞAZA: AİLE KUPONU + PUAN ÇARPANI                              */
  /* ------------------------------------------------------------------ */

  function aileKuponKodu() {
    var uid = _uid() || "misafir";
    return "AILE" + String(uid).replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase();
  }

  /* Aile kuponunu kupon listesine ekler (varsa dokunmaz) */
  function aileKuponuOlustur() {
    var adet = _liste().length;
    if (adet < 1) return { ok: false, mesaj: "Önce aile üyesi ekleyin." };
    if (!Array.isArray(_state().kuponlar)) _state().kuponlar = [];

    var kod = aileKuponKodu();
    var var_ = _state().kuponlar.filter(function (k) {
      return String(k.kod || "").toUpperCase() === kod;
    })[0];
    if (var_) return { ok: true, kod: kod, yeni: false, kupon: var_ };

    var kupon = {
      kod: kod,
      tip: "yuzde",
      deger: AILE_AYAR.ailePaketiIndirim,
      minTutar: 0,
      minUrun: AILE_AYAR.ailePaketiMinUrun,
      aktif: true,
      aileKuponu: true,
      sadeceUrun: true,          /* ⚠️ YASAL SINIR: tedaviye uygulanamaz */
      aciklama: "Aile Paketi — " + AILE_AYAR.ailePaketiMinUrun + "+ üründe %" + AILE_AYAR.ailePaketiIndirim,
      sonTarih: null
    };
    _state().kuponlar.push(kupon);
    try { if (typeof window.persist === "function") window.persist("nurdis_kuponlar", _state().kuponlar); } catch (e) {}
    return { ok: true, kod: kod, yeni: true, kupon: kupon };
  }

  /* Aile puan çarpanı — sepetteki ürün puanı için */
  function ailePuanCarpani() {
    var adet = _liste().length;
    if (adet < 1) return 1;
    return Math.min(1 + (adet - 1) * AILE_AYAR.uyeBasinaPuanCarpani, AILE_AYAR.maksPuanCarpani);
  }

  /* ------------------------------------------------------------------ */
  /*  AİLE ÜYESİ CRUD                                                   */
  /* ------------------------------------------------------------------ */

  function uyeEkle(veri) {
    var liste = _liste();
    var yas = yasHesapla(veri.dogumTarihi);
    var uye = {
      id: "fm_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      ad: veri.ad,
      name: veri.ad,                       /* eski alanla uyum */
      yakinlik: veri.yakinlik || "diger",
      relation: veri.yakinlik || "diger",  /* eski alanla uyum */
      dogumTarihi: veri.dogumTarihi || "",
      age: yas,
      telefon: veri.telefon || "",
      velayet: veri.velayet || "birlikte",
      uyeUid: "",
      /* ⚠️ v110 HUKUK DÜZELTMESİ — varsayılan "tedavi: true" KALDIRILDI.
         Açık rıza olumlu irade beyanıdır; VARSAYILAN EVET olamaz (KVKK m.3/1-a).
         Ayrıca tedavi/bakım amacıyla işlemede rıza zaten ARANMAZ (m.6/3-e).
         Bu alan artık yalnızca kayıt/denetim izi olarak false tutulur. */
      rizalar: veri.rizalar || { tedavi: false, tanitim: false, pazarlama: false, foto: false, fotoYayin: false },
      brushReminderTime: veri.brushReminderTime || "20:00",
      streak: 0,
      lastBrushDate: null,
      olusturma: new Date().toISOString()
    };
    liste.push(uye);
    _kaydet();
    return uye;
  }

  function uyeGuncelle(id, veri) {
    var liste = _liste();
    var i = -1;
    for (var k = 0; k < liste.length; k++) if (liste[k].id === id) { i = k; break; }
    if (i === -1) return null;
    var yas = yasHesapla(veri.dogumTarihi);
    liste[i] = Object.assign({}, liste[i], veri, {
      ad: veri.ad != null ? veri.ad : liste[i].ad,
      name: veri.ad != null ? veri.ad : liste[i].name,
      dogumTarihi: veri.dogumTarihi != null ? veri.dogumTarihi : liste[i].dogumTarihi,
      age: yas
    });
    _kaydet();
    return liste[i];
  }

  function uyeSil(id) {
    _state().familyMembers = _liste().filter(function (m) { return m.id !== id; });
    _kaydet();
  }

  /* ------------------------------------------------------------------ */
  /*  AKSİYONLAR                                                        */
  /* ------------------------------------------------------------------ */

  function aileAction(action, el) {
    if (!action || action.indexOf("family-") !== 0 && action !== "aile-booking-sec") return false;

    /* ---- Ekle / düzenle ekranı ---- */
    if (action === "family-ekle" || action === "add-family-member") {
      _state()._editingFamilyMember = null;
      _state().screen = "family-add";
      window.scrollTo(0, 0);
      _ciz();
      return true;
    }

    if (action === "family-duzenle" || action === "edit-family-member") {
      _state()._editingFamilyMember = el.dataset.id;
      _state().screen = "family-add";
      window.scrollTo(0, 0);
      _ciz();
      return true;
    }

    /* ---- Kaydet ---- */
    if (action === "family-kaydet" || action === "save-family-member") {
      var ad = ((document.getElementById("fm-ad") || document.getElementById("fm-name") || {}).value || "").trim();
      var yakinlik = (document.getElementById("fm-yakinlik") || document.getElementById("fm-relation") || {}).value || "diger";
      var dogum = (document.getElementById("fm-dogum") || {}).value || "";
      var telefon = ((document.getElementById("fm-telefon") || {}).value || "").replace(/[^0-9]/g, "");
      var velayet = (document.getElementById("fm-velayet") || {}).value || "birlikte";
      var firca = (document.getElementById("fm-firca") || document.getElementById("fm-brush-time") || {}).value || "20:00";

      if (!ad || ad.length < 2) { alert("Ad soyad girin (en az 2 karakter)."); return true; }

      var rizalar = {
        tedavi: !!(document.getElementById("fm-riza-tedavi") || {}).checked,
        tanitim: !!(document.getElementById("fm-riza-tanitim") || {}).checked,
        pazarlama: !!(document.getElementById("fm-riza-pazarlama") || {}).checked,
        foto: !!(document.getElementById("fm-riza-foto") || {}).checked,
        fotoYayin: !!(document.getElementById("fm-riza-fotoYayin") || {}).checked
      };
      /* ⚠️ v110 HUKUK DÜZELTMESİ — ZORUNLU RIZA KALDIRILDI
         v108'de burada "tedavi" kutusu zorunluydu. YANLIŞTI:
           • KVKK m.6/3-e: sır saklama yükümlülüğü altındaki sağlık
             kuruluşu tedavi/bakım için veri işlerken AÇIK RIZA ARANMAZ.
           • Kurul 02.05.2023/2023/692: sağlık hizmetinin ön adımı olan
             randevuyu rızaya bağlamak "özgür irade" unsurunu sakatlar.
           • Kurul 18.02.2026/2026/347 (RG 24.03.2026/33203):
             aydınlatma metni ile açık rıza metni AYRI olmalı; aydınlatma
             için rıza İSTENEMEZ.
         Artık: hizmet verilir, aydınlatma yapılır, rıza SADECE zorunlu
         olmayan işlemler için (tanıtım/pazarlama/foto) alınır. */
      var veri = { ad: ad, yakinlik: yakinlik, dogumTarihi: dogum, telefon: telefon, velayet: velayet, brushReminderTime: firca, rizalar: rizalar };
      var mevcutId = _state()._editingFamilyMember;
      var uye;

      if (mevcutId) {
        uye = uyeGuncelle(mevcutId, veri);
      } else {
        uye = uyeEkle(veri);
        /* B) İlk üye eklenince mağaza puanı ver — SADECE ürünlerde geçerli */
        try {
          if (_state().familyMembers.length === 1 && typeof window.puanKazan === "function") {
            window.puanKazan({ total: 0, id: "aile_" + uye.id, aileBonus: AILE_AYAR.uyeEklePuan });
          }
        } catch (e) {}
        /* Aile kuponunu otomatik hazırla */
        try { aileKuponuOlustur(); } catch (e) {}
      }

      _state()._editingFamilyMember = null;
      try { if (typeof window.checkBadges === "function") window.checkBadges(); } catch (e) {}
      _state().screen = "account";
      _state().hesapSekme = "aile";
      _ciz();
      _bildir("👨‍👩‍👧 Kaydedildi", ad + " aile üyelerinize eklendi.");
      return true;
    }

    /* ---- Sil ---- */
    if (action === "family-sil" || action === "remove-family-member") {
      var id = el.dataset.id;
      var u = _liste().filter(function (m) { return m.id === id; })[0];
      if (!confirm("“" + (u ? (u.ad || u.name) : "Bu üye") + "” aile listesinden silinsin mi?\n\nGeçmiş randevuları ve tedavi kayıtları SİLİNMEZ; yalnızca aile bağlantısı kaldırılır.")) return true;
      uyeSil(id);
      _state().hesapSekme = "aile";
      _ciz();
      _bildir("🗑️ Silindi", "Aile bağlantısı kaldırıldı.");
      return true;
    }

    /* ---- Bu üye için randevu al ---- */
    if (action === "family-randevu") {
      var uid = el.dataset.id;
      var mm = _liste().filter(function (m) { return m.id === uid; })[0];
      if (!mm) return true;
      if (erisimSeviyesi(mm) === "yok") {
        alert("Bu üye 18 yaş ve üzerinde.\n\nErgen/yetişkin mahremiyeti gereği randevusunu sizin adınıza oluşturamazsınız. Kendi hesabıyla giriş yapması gerekir.");
        return true;
      }
      _state().bookingHastaId = uid;
      _state().bookingForm = _state().bookingForm || {};
      _state().bookingForm.name = mm.ad || mm.name || "";
      _state().bookingForm.phone = mm.telefon || mm.veriTelefon || _state().bookingForm.phone || "";
      _state().screen = "booking";
      window.scrollTo(0, 0);
      _ciz();
      return true;
    }

    /* ---- Randevu formunda üye seçimi ---- */
    if (action === "aile-booking-sec") {
      return true; /* change olayında işleniyor */
    }

    /* ---- Aile kuponu ---- */
    if (action === "family-kupon") {
      var r = aileKuponuOlustur();
      if (!r.ok) { alert(r.mesaj); return true; }
      var adet = _liste().length;
      alert(
        (r.yeni ? "🎟️ Aile kuponunuz oluşturuldu!\n\n" : "🎟️ Aile kuponunuz zaten var.\n\n") +
        "Kod: " + r.kod + "\n" +
        "İndirim: %" + AILE_AYAR.ailePaketiIndirim + "\n" +
        "Koşul: " + AILE_AYAR.ailePaketiMinUrun + " veya daha fazla ürün\n\n" +
        "⚠️ Bu kupon YALNIZCA mağaza ürünlerinde geçerlidir.\n" +
        "Sağlık hizmetlerinde (muayene, tedavi) kullanılamaz — " +
        "12 Kasım 2025 tarihli yönetmelik gereği."
      );
      _ciz();
      return true;
    }

    return false;
  }

  /* ------------------------------------------------------------------ */
  /*  OLAY BAĞLANTISI — randevu formu üye seçimi                        */
  /* ------------------------------------------------------------------ */

  function secimDegisti(e) {
    var t = e.target;
    if (!t || t.name !== "booking-hasta") return;
    var deger = t.value;

    if (!deger || deger === "kendim") {
      _state().bookingHastaId = "";
      try { _ciz(); } catch (err) {}
      return;
    }

    var m = _liste().filter(function (x) { return x.id === deger; })[0];
    if (!m) return;

    _state().bookingHastaId = deger;
    _state().bookingForm = _state().bookingForm || {};
    _state().bookingForm.name = m.ad || m.name || "";
    if (m.telefon) _state().bookingForm.phone = m.telefon;

    try { _ciz(); } catch (err) {}
  }

  /* ------------------------------------------------------------------ */
  /*  DIŞA AÇMA                                                         */
  /* ------------------------------------------------------------------ */

  window.NurdisAile = {
    YAKINLIKLAR: YAKINLIKLAR,
    AILE_AYAR: AILE_AYAR,
    ERGEN_YAS: ERGEN_YAS,
    YETISKIN_YAS: YETISKIN_YAS,

    yasHesapla: yasHesapla,
    yasKatmani: yasKatmani,
    erisimSeviyesi: erisimSeviyesi,
    katmanEtiket: katmanEtiket,

    renderFamilyAdd: renderFamilyAdd,
    aileSekmesiHTML: aileSekmesiHTML,
    aileTakvimiHTML: aileTakvimiHTML,
    aileAvantajHTML: aileAvantajHTML,
    aileSeciciHTML: aileSeciciHTML,
    randevuHastaBilgisi: randevuHastaBilgisi,

    aileKuponKodu: aileKuponKodu,
    aileKuponuOlustur: aileKuponuOlustur,
    ailePuanCarpani: ailePuanCarpani,

    uyeEkle: uyeEkle,
    uyeGuncelle: uyeGuncelle,
    uyeSil: uyeSil,
    liste: _liste,

    aileAction: aileAction,
    aileRandevulari: _aileRandevulari
  };

  /* Global fonksiyon adları (SCREEN_MAP ve eski kod bunları arıyor) */
  window.renderFamilyAdd = renderFamilyAdd;
  window.aileAction = aileAction;
  window.aileSekmesiHTML = aileSekmesiHTML;
  window.aileSeciciHTML = aileSeciciHTML;
  window.randevuHastaBilgisi = randevuHastaBilgisi;
  window.aileKuponuOlustur = aileKuponuOlustur;
  window.ailePuanCarpani = ailePuanCarpani;
  window.aileKuponKodu = aileKuponKodu;
  window.aileTakvimiHTML = aileTakvimiHTML;

  /* change olayını yakala (randevu formu radyo butonları) */
  document.addEventListener("change", secimDegisti, true);

  /* Modül yüklendi bilgisi */
  try { console.log("[aile] modülü yüklendi — A+B, yasal sınır korunuyor"); } catch (e) {}
})();
