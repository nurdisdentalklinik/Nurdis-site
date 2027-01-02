/* =====================================================================
   DİŞ HEKİMİ RAMAZAN DAĞ — HATIRLATICI (v140)
   =====================================================================
   KULLANICI İSTEĞİ: "Giriş ekranına küçük bir hatırlatıcı ekleyelim.
   Hasta bu saatte aranmak istediğinde günü saati belirleyip notu yazalım,
   o saat geldiğinde bize de uyarıda bulunsun."

   NE YAPAR
   • Yönetici panelinin üstünde (her sekmede) "Hatırlatıcılar" şeridi:
     bekleyen/geciken sayısı, sıradaki hatırlatma, "+ Hatırlatıcı", "Tümü".
   • Hasta dosyasındaki "Hatırlatıcı kur" düğmesi formu hastanın adı ve
     telefonuyla açar.
   • Form: gün, saat, hasta adı, telefon, not. Hızlı seçim: 15 dk, 1 saat,
     yarın 10:00.
   • Saati gelince HANGİ EKRANDA olunursa olsun: uyarı penceresi, kısa sesli
     uyarı, titreşim ve (izin verildiyse) sistem bildirimi.
     Düğmeler: Ara · WhatsApp · 10 dk ertele · Tamamlandı.
   • Kayıtlar Firestore "clinic_reminders" koleksiyonunda tutulur; bütün
     yönetici cihazlarında görünür (firebase-init.js v140). Firebase
     fonksiyonları yoksa kayıt bu cihazda (localStorage) tutulur.

   SINIR: Uyarı uygulama/sekme açıkken çalışır. Uygulama tamamen kapalıyken
   uyarı için sunucu bildirimi (push) gerekir; uygulama açıldığı anda geciken
   hatırlatmalar hemen gösterilir.

   NOT: Formlar ve uyarı penceresi <body>'ye eklenir; render() #screen'i
   yeniden çizdiğinde yazılan metin kaybolmaz.
   ===================================================================== */
(function () {
  "use strict";

  var W = window, D = document;
  var YEREL = "nurdis_hatirlaticilar";
  var liste = [], dinleyici = null, kaynak = "", gosterilen = {}, acikUyari = null, acikPencere = null;
  var SIMGE = W.HATIRLATICI_SIMGE || "./assets/hatirlatici/saat.webp";

  function yonetici() {
    try {
      var k = W.fb && W.fb.getCurrentUser ? W.fb.getCurrentUser() : null;
      /* global state */
      return typeof state !== "undefined" && !!state.adminLoggedIn && !!(k && k.isAdmin);
    } catch (e) { return false; }
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function kisalt(s, n) { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; }
  function isoGun(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function saatYaz(ms) { var d = new Date(ms); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function gunEtiket(ms) {
    var d = new Date(ms), bugun = new Date(); bugun.setHours(0, 0, 0, 0);
    var g = new Date(d); g.setHours(0, 0, 0, 0);
    var fark = Math.round((g - bugun) / 864e5);
    if (fark === 0) return "Bugün " + saatYaz(ms);
    if (fark === 1) return "Yarın " + saatYaz(ms);
    if (fark === -1) return "Dün " + saatYaz(ms);
    return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "short" }) + " " + saatYaz(ms);
  }
  function telTemiz(t) { return String(t || "").replace(/[^\d+]/g, ""); }
  function waAdres(tel, metin) {
    if (typeof W.waLink === "function") return W.waLink(tel, metin);
    var d = String(tel || "").replace(/\D/g, "");
    var num = d.length === 11 && d.charAt(0) === "0" ? "9" + d : d.length === 10 ? "90" + d : d;
    return "https://wa.me/" + num + "?text=" + encodeURIComponent(metin);
  }

  /* ---------------- Kayıt: Firestore, yoksa bu cihaz ---------------- */

  function yerelOku() {
    try { var v = JSON.parse(localStorage.getItem(YEREL) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function yerelYaz(a) { try { localStorage.setItem(YEREL, JSON.stringify(a)); } catch (e) {} }
  function bulutVar() {
    return !!(W.fb && typeof W.fb.hatirlaticiDinle === "function" && typeof W.fb.hatirlaticiEkle === "function" &&
      typeof W.fb.hatirlaticiGuncelle === "function" && typeof W.fb.hatirlaticiSil === "function");
  }
  function baslat() {
    if (!yonetici()) { durdur(); return; }
    if (kaynak) return;
    if (bulutVar()) {
      kaynak = "bulut";
      try {
        dinleyici = W.fb.hatirlaticiDinle(function (items) { liste = items || []; yenile(); kontrol(); },
          function () { durdur(); kaynak = "yerel"; liste = yerelOku(); yenile(); });
      } catch (e) { kaynak = "yerel"; liste = yerelOku(); }
    } else {
      kaynak = "yerel"; liste = yerelOku();
    }
  }
  function durdur() {
    if (dinleyici) { try { dinleyici(); } catch (e) {} }
    dinleyici = null; kaynak = ""; liste = [];
  }
  function ekle(k) {
    k.durum = "bekliyor";
    try { var u = W.fb.getCurrentUser(); if (u && u.email) k.ekleyen = u.email; } catch (e) {}
    if (kaynak === "bulut") return W.fb.hatirlaticiEkle(k);
    k.id = "y" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    liste = yerelOku().concat([k]); yerelYaz(liste); yenile();
    setTimeout(kontrol, 300);
    return Promise.resolve();
  }
  function degistir(id, veri) {
    if (kaynak === "bulut") return W.fb.hatirlaticiGuncelle(id, veri);
    liste = yerelOku().map(function (x) { return x.id === id ? Object.assign({}, x, veri) : x; });
    yerelYaz(liste); yenile();
    return Promise.resolve();
  }
  function sil(id) {
    if (kaynak === "bulut") return W.fb.hatirlaticiSil(id);
    liste = yerelOku().filter(function (x) { return x.id !== id; }); yerelYaz(liste); yenile();
    return Promise.resolve();
  }
  function bekleyenler() {
    return liste.filter(function (x) { return x && x.durum !== "tamam" && Number.isFinite(x.zamanMs); })
      .sort(function (a, b) { return a.zamanMs - b.zamanMs; });
  }

  /* ---------------- Yönetici panelindeki şerit ---------------- */

  function seritHTML() {
    baslat();
    if (!yonetici()) return "";
    var b = bekleyenler(), simdi = Date.now();
    var geciken = b.filter(function (x) { return x.zamanMs <= simdi; }).length, sira = b[0];
    return '<section class="hr-serit" aria-label="Hatırlatıcılar">' +
      '<img class="hr-simge" src="' + SIMGE + '" alt="" width="48" height="48" decoding="async" />' +
      '<div class="hr-serit-metin"><p class="hr-serit-baslik">Hatırlatıcılar <span class="hr-rozet">' + b.length + "</span>" +
      (geciken ? ' <span class="hr-rozet hr-rozet--gec">' + geciken + " geciken</span>" : "") + "</p>" +
      '<p class="hr-serit-alt">' + (sira
        ? "<b>" + esc(gunEtiket(sira.zamanMs)) + "</b> · " + (sira.hastaAd ? esc(sira.hastaAd) + " — " : "") + esc(kisalt(sira.not, 70))
        : "Bekleyen hatırlatma yok. Hastanın aranmak istediği saati kaydedin.") + "</p></div>" +
      '<div class="hr-serit-dugmeler"><button type="button" class="hr-btn hr-btn--ana" data-hr="yeni">+ Hatırlatıcı</button>' +
      (b.length ? '<button type="button" class="hr-btn" data-hr="liste">Tümü</button>' : "") + "</div></section>";
  }

  function yenile() {
    var s = D.querySelector(".hr-serit");
    if (s) { var y = D.createElement("div"); y.innerHTML = seritHTML(); if (y.firstChild) s.replaceWith(y.firstChild); else s.remove(); }
    if (acikPencere && acikPencere.getAttribute("data-tur") === "liste") listeCiz();
  }

  /* ---------------- Pencereler (body'ye eklenir) ---------------- */

  function pencereKapat() {
    if (acikPencere) { acikPencere.remove(); acikPencere = null; }
  }
  function pencereAc(tur, html) {
    pencereKapat();
    var el = D.createElement("div");
    el.className = "hr-ortu";
    el.setAttribute("data-tur", tur);
    el.innerHTML = '<div class="hr-pencere" role="dialog" aria-modal="true" aria-labelledby="hr-baslik">' + html + "</div>";
    el.addEventListener("click", function (e) { if (e.target === el) pencereKapat(); });
    D.body.appendChild(el);
    acikPencere = el;
    var ilk = el.querySelector("input,textarea,button");
    if (ilk) ilk.focus();
    return el;
  }

  function formAc(on) {
    on = on || {};
    var sonra = new Date(Date.now() + 60 * 60000);
    sonra.setMinutes(Math.ceil(sonra.getMinutes() / 15) * 15, 0, 0);
    var hastalar = (typeof _hdHastalar !== "undefined" && Array.isArray(_hdHastalar)) ? _hdHastalar : [];
    var el = pencereAc("form",
      '<div class="hr-pencere-bas"><h3 id="hr-baslik">Yeni hatırlatıcı</h3><button type="button" class="hr-kapat" data-hr="kapat">Kapat</button></div>' +
      '<form class="hr-form" novalidate>' +
      '<div class="hr-hizli" role="group" aria-label="Hızlı saat seçimi">' +
      '<button type="button" data-hr="hizli" data-dk="15">15 dk sonra</button>' +
      '<button type="button" data-hr="hizli" data-dk="60">1 saat sonra</button>' +
      '<button type="button" data-hr="hizli" data-yarin="1">Yarın 10:00</button></div>' +
      '<div class="hr-iki"><label>Gün<input type="date" name="gun" required min="' + isoGun(new Date()) + '" value="' + isoGun(sonra) + '" /></label>' +
      '<label>Saat<input type="time" name="saat" required value="' + saatYaz(sonra.getTime()) + '" /></label></div>' +
      '<label>Hasta adı <span class="hr-istege">(isteğe bağlı)</span><input name="ad" maxlength="80" autocomplete="off" list="hr-hastalar" value="' + esc(on.ad || "") + '" /></label>' +
      '<datalist id="hr-hastalar">' + hastalar.slice(0, 400).map(function (p) { return '<option value="' + esc([p.ad, p.soyad].filter(Boolean).join(" ")) + '"></option>'; }).join("") + "</datalist>" +
      '<label>Telefon <span class="hr-istege">(isteğe bağlı)</span><input name="tel" type="tel" maxlength="20" placeholder="05xx xxx xx xx" value="' + esc(on.tel || "") + '" /></label>' +
      '<label>Not<textarea name="not" required maxlength="300" rows="3" placeholder="Örnek: İmplant fiyatı için geri aranmak istiyor."></textarea></label>' +
      '<p class="hr-hata" role="alert"></p>' +
      '<button type="submit" class="hr-btn hr-btn--ana hr-genis">Kaydet</button></form>' +
      '<p class="hr-dipnot">Saati gelince açık olan bütün yönetici ekranlarında uyarı çıkar.' +
      (kaynak === "yerel" ? " Bu hatırlatıcı yalnızca bu cihazda saklanır." : "") + "</p>");

    var f = el.querySelector("form");
    f.ad.addEventListener("change", function () {
      var p = hastalar.find(function (x) { return [x.ad, x.soyad].filter(Boolean).join(" ") === f.ad.value.trim(); });
      if (p && p.telefon && !f.tel.value) f.tel.value = p.telefon;
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var hata = el.querySelector(".hr-hata");
      var ms = new Date(f.gun.value + "T" + f.saat.value).getTime();
      var not = f.not.value.trim();
      if (!f.gun.value || !f.saat.value || !Number.isFinite(ms)) { hata.textContent = "Gün ve saat seçin."; return; }
      if (ms < Date.now() - 60000) { hata.textContent = "Geçmiş bir saat seçtiniz."; return; }
      if (!not) { hata.textContent = "Kısa bir not yazın."; f.not.focus(); return; }
      var dugme = f.querySelector("[type=submit]");
      dugme.disabled = true;
      ekle({ zamanMs: ms, zaman: new Date(ms).toISOString(), not: not, hastaAd: f.ad.value.trim(), telefon: f.tel.value.trim() })
        .then(function () {
          pencereKapat();
          bildirimIzni();
          tost("Hatırlatıcı kaydedildi: " + gunEtiket(ms));
        })
        .catch(function (err) { dugme.disabled = false; hata.textContent = "Kaydedilemedi: " + ((err && err.message) || "bağlantı hatası"); });
    });
  }

  function listeCiz() {
    var b = bekleyenler(), simdi = Date.now();
    var govde = b.length ? b.map(function (h) {
      return '<li class="hr-oge' + (h.zamanMs <= simdi ? " hr-oge--gec" : "") + '">' +
        '<p class="hr-oge-zaman">' + esc(gunEtiket(h.zamanMs)) + (h.zamanMs <= simdi ? " · gecikti" : "") + "</p>" +
        (h.hastaAd || h.telefon ? '<p class="hr-oge-kisi">' + esc(h.hastaAd || "") + (h.telefon ? " · " + esc(h.telefon) : "") + "</p>" : "") +
        '<p class="hr-oge-not">' + esc(h.not) + "</p>" +
        '<div class="hr-oge-dugmeler">' +
        (h.telefon ? '<a class="hr-btn hr-btn--kucuk" href="tel:' + esc(telTemiz(h.telefon)) + '">Ara</a>' : "") +
        '<button type="button" class="hr-btn hr-btn--kucuk hr-btn--ana" data-hr="tamam" data-id="' + esc(h.id) + '">Tamamlandı</button>' +
        '<button type="button" class="hr-btn hr-btn--kucuk hr-btn--sil" data-hr="sil" data-id="' + esc(h.id) + '">Sil</button></div></li>';
    }).join("") : '<li class="hr-bos">Bekleyen hatırlatma yok.</li>';
    var html = '<div class="hr-pencere-bas"><h3 id="hr-baslik">Hatırlatıcılar</h3><button type="button" class="hr-kapat" data-hr="kapat">Kapat</button></div>' +
      '<ul class="hr-liste">' + govde + '</ul><button type="button" class="hr-btn hr-btn--ana hr-genis" data-hr="yeni">+ Hatırlatıcı</button>';
    if (acikPencere && acikPencere.getAttribute("data-tur") === "liste") acikPencere.firstChild.innerHTML = html;
    else pencereAc("liste", html);
  }

  /* ---------------- Saati gelince uyar ---------------- */

  function kontrol() {
    baslat();
    if (!yonetici() || acikUyari) return;
    var simdi = Date.now();
    var h = bekleyenler().find(function (x) { return x.zamanMs <= simdi && !(gosterilen[x.id] >= x.zamanMs); });
    if (h) uyar(h);
  }

  function uyar(h) {
    gosterilen[h.id] = h.zamanMs;
    ses();
    try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) {}
    sistemBildirimi(h);
    var tel = telTemiz(h.telefon);
    var el = D.createElement("div");
    el.className = "hr-ortu hr-ortu--uyari";
    el.innerHTML = '<div class="hr-pencere hr-uyari" role="alertdialog" aria-modal="true" aria-labelledby="hr-uyari-baslik" aria-describedby="hr-uyari-not">' +
      '<button type="button" class="hr-kapat hr-uyari-kapat" data-hr="uyari-kapat">Kapat</button>' +
      '<img class="hr-uyari-simge" src="' + SIMGE + '" alt="" width="72" height="72" />' +
      '<p class="hr-uyari-ust">Hatırlatma · ' + esc(gunEtiket(h.zamanMs)) + "</p>" +
      '<h3 id="hr-uyari-baslik">' + esc(h.hastaAd || "Hatırlatıcı") + "</h3>" +
      (h.telefon ? '<p class="hr-uyari-tel">' + esc(h.telefon) + "</p>" : "") +
      '<p id="hr-uyari-not" class="hr-uyari-not">' + esc(h.not) + "</p>" +
      (tel ? '<div class="hr-iki"><a class="hr-btn hr-btn--ara" href="tel:' + esc(tel) + '">Ara</a>' +
        '<a class="hr-btn hr-btn--wa" href="' + esc(waAdres(h.telefon, "Merhaba" + (h.hastaAd ? " " + h.hastaAd : "") + ", Diş Hekimi Ramazan Dağ'ten arıyoruz.")) + '" target="_blank" rel="noopener">WhatsApp</a></div>' : "") +
      '<div class="hr-iki"><button type="button" class="hr-btn" data-hr="ertele" data-id="' + esc(h.id) + '">10 dk ertele</button>' +
      '<button type="button" class="hr-btn hr-btn--ana" data-hr="tamam" data-id="' + esc(h.id) + '">Tamamlandı</button></div></div>';
    D.body.appendChild(el);
    acikUyari = el;
    var odak = el.querySelector('[data-hr="tamam"]');
    if (odak) odak.focus();
  }
  function uyariKapat() {
    if (acikUyari) { acikUyari.remove(); acikUyari = null; }
    setTimeout(kontrol, 400);
  }

  var sesBaglam = null;
  function ses() {
    try {
      var C = W.AudioContext || W.webkitAudioContext;
      if (!C) return;
      sesBaglam = sesBaglam || new C();
      if (sesBaglam.state === "suspended") sesBaglam.resume();
      var t0 = sesBaglam.currentTime;
      [0, 0.28, 0.56].forEach(function (t, i) {
        var o = sesBaglam.createOscillator(), g = sesBaglam.createGain();
        o.type = "sine"; o.frequency.value = i === 2 ? 1046 : 880;
        g.gain.setValueAtTime(0.0001, t0 + t);
        g.gain.exponentialRampToValueAtTime(0.22, t0 + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + 0.24);
        o.connect(g); g.connect(sesBaglam.destination);
        o.start(t0 + t); o.stop(t0 + t + 0.26);
      });
    } catch (e) {}
  }
  function bildirimIzni() {
    try { if ("Notification" in W && Notification.permission === "default") Notification.requestPermission(); } catch (e) {}
  }
  function sistemBildirimi(h) {
    try {
      if (!("Notification" in W) || Notification.permission !== "granted") return;
      var baslik = "Hatırlatma · " + saatYaz(h.zamanMs);
      var secenek = { body: (h.hastaAd ? h.hastaAd + " — " : "") + h.not, icon: "icon-192.png?v=160", tag: "hr-" + h.id, renotify: true, requireInteraction: true };
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then(function (r) { r.showNotification(baslik, secenek); }).catch(function () {});
      } else {
        new Notification(baslik, secenek);
      }
    } catch (e) {}
  }

  function tost(metin) {
    var el = D.createElement("div");
    el.className = "hr-tost"; el.setAttribute("role", "status"); el.textContent = metin;
    D.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 3200);
  }

  /* ---------------- Tıklamalar ---------------- */

  D.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-hr]") : null;
    if (!el) return;
    var is = el.getAttribute("data-hr"), id = el.getAttribute("data-id");
    if (is !== "kapat" && is !== "uyari-kapat" && !yonetici()) return;
    e.preventDefault();
    baslat();
    if (is === "yeni") formAc({ ad: el.getAttribute("data-ad") || "", tel: el.getAttribute("data-tel") || "" });
    else if (is === "liste") listeCiz();
    else if (is === "kapat") pencereKapat();
    else if (is === "uyari-kapat") uyariKapat();
    else if (is === "hizli") {
      var f = acikPencere && acikPencere.querySelector("form");
      if (!f) return;
      var d = el.getAttribute("data-yarin") ? new Date(Date.now() + 864e5) : new Date(Date.now() + Number(el.getAttribute("data-dk")) * 60000);
      if (el.getAttribute("data-yarin")) d.setHours(10, 0, 0, 0);
      f.gun.value = isoGun(d); f.saat.value = saatYaz(d.getTime());
    } else if (is === "tamam" || is === "ertele" || is === "sil") {
      if (is === "sil" && !confirm("Bu hatırlatıcı silinsin mi?")) return;
      var islem = is === "tamam" ? degistir(id, { durum: "tamam", tamamZamani: new Date().toISOString() })
        : is === "ertele" ? degistir(id, { zamanMs: Date.now() + 10 * 60000, zaman: new Date(Date.now() + 10 * 60000).toISOString() })
        : sil(id);
      Promise.resolve(islem).then(function () {
        if (el.closest(".hr-ortu--uyari")) uyariKapat();
        tost(is === "tamam" ? "Hatırlatıcı tamamlandı." : is === "ertele" ? "10 dakika sonra tekrar hatırlatılacak." : "Hatırlatıcı silindi.");
      }).catch(function (err) { alert("İşlem yapılamadı: " + ((err && err.message) || "bağlantı hatası")); });
    }
  });
  D.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && acikPencere && !acikUyari) pencereKapat();
  });

  setInterval(kontrol, 15000);
  D.addEventListener("visibilitychange", function () { if (!D.hidden) kontrol(); });
  W.addEventListener("focus", kontrol);
  setTimeout(kontrol, 1500);

  /* ---------------- Stil ---------------- */

  var CSS = `
.hr-serit{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 12px;padding:12px 14px;border-radius:16px;
  background:linear-gradient(135deg,#ffffff,#eef8f4);border:1px solid #b8dccf;box-shadow:0 10px 22px -18px rgba(11,80,70,.6);}
.hr-simge{width:48px;height:48px;flex:none;border-radius:14px;mix-blend-mode:multiply;}
.hr-serit-metin{flex:1 1 180px;min-width:0;}
.hr-serit-baslik{margin:0;font-family:'Manrope',sans-serif;font-size:15px;font-weight:800;color:#173c30;display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.hr-serit-alt{margin:3px 0 0;font-size:12.5px;line-height:1.45;color:#3e5f52;overflow-wrap:anywhere;}
.hr-rozet{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;padding:0 7px;border-radius:11px;background:#0b6e86;color:#fff;font-size:11.5px;font-weight:800;}
.hr-rozet--gec{background:#c62828;}
.hr-serit-dugmeler{display:flex;gap:8px;flex-wrap:wrap;}
.hr-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:42px;padding:0 14px;border-radius:11px;border:1.5px solid #9cc9bb;
  background:#fff;color:#14524a;font:inherit;font-size:13px;font-weight:800;text-decoration:none;cursor:pointer;box-sizing:border-box;}
.hr-btn--ana{background:#0b6e86;border-color:#0b6e86;color:#fff;}
.hr-btn--ara{background:#1565c0;border-color:#1565c0;color:#fff;}
.hr-btn--wa{background:#1fa855;border-color:#1fa855;color:#fff;}
.hr-btn--sil{color:#b3261e;border-color:#e6b8b5;}
.hr-btn--kucuk{min-height:36px;padding:0 11px;font-size:12px;}
.hr-btn:disabled{opacity:.55;cursor:wait;}
.hr-btn:focus-visible,.hr-kapat:focus-visible,.hr-hizli button:focus-visible{outline:3px solid #0b6e86;outline-offset:2px;}
.hr-genis{width:100%;margin-top:4px;}
.hr-ortu{position:fixed;inset:0;z-index:100000;display:flex;align-items:flex-end;justify-content:center;padding:12px;background:rgba(7,32,30,.55);}
@media (min-width:600px){.hr-ortu{align-items:center;}}
.hr-pencere{width:min(440px,100%);max-height:calc(100dvh - 24px);overflow:auto;padding:18px 16px 16px;border-radius:20px;background:#f7fbfa;color:#173c30;
  box-shadow:0 24px 60px -20px rgba(0,0,0,.55);font-family:'Plus Jakarta Sans',sans-serif;box-sizing:border-box;}
.hr-pencere-bas{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;}
.hr-pencere h3{margin:0;font-family:'Manrope',sans-serif;font-size:19px;font-weight:800;}
.hr-kapat{min-height:40px;padding:0 6px;border:0;background:none;color:#14524a;font:inherit;font-size:13px;font-weight:800;text-decoration:underline;cursor:pointer;}
.hr-form label{display:block;margin:0 0 10px;font-size:12.5px;font-weight:800;color:#24483d;}
.hr-istege{font-weight:500;color:#5b7a6e;}
.hr-form input,.hr-form textarea{display:block;width:100%;margin-top:5px;min-height:44px;padding:10px 12px;border:1.5px solid #9cc0b4;border-radius:11px;
  background:#fff;color:#173c30;font:inherit;font-size:15px;font-weight:500;box-sizing:border-box;}
.hr-form textarea{resize:vertical;}
.hr-iki{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;}
.hr-form .hr-iki{margin-top:0;}
.hr-hizli{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px;}
.hr-hizli button{min-height:36px;padding:0 11px;border-radius:18px;border:1px solid #9cc9bb;background:#e6f4ef;color:#14524a;font:inherit;font-size:12px;font-weight:800;cursor:pointer;}
.hr-hata{min-height:1em;margin:0 0 8px;color:#b3261e;font-size:12.5px;font-weight:700;}
.hr-dipnot{margin:10px 0 0;font-size:11.5px;line-height:1.5;color:#557366;}
.hr-liste{list-style:none;margin:0 0 12px;padding:0;}
.hr-oge{padding:11px 12px;margin:0 0 8px;border-radius:13px;background:#fff;border:1px solid #cfe6dc;}
.hr-oge--gec{border-color:#f0b9b4;background:#fff7f6;}
.hr-oge-zaman{margin:0;font-size:12.5px;font-weight:800;color:#0b6e86;}
.hr-oge--gec .hr-oge-zaman{color:#b3261e;}
.hr-oge-kisi{margin:3px 0 0;font-size:13px;font-weight:700;}
.hr-oge-not{margin:4px 0 8px;font-size:13px;line-height:1.45;color:#3e5f52;overflow-wrap:anywhere;}
.hr-oge-dugmeler{display:flex;gap:6px;flex-wrap:wrap;}
.hr-bos{padding:14px;text-align:center;color:#557366;font-size:13px;}
.hr-ortu--uyari{z-index:100001;align-items:center;}
.hr-uyari{position:relative;text-align:center;padding-top:22px;border:2px solid #0b6e86;animation:hr-gel .35s cubic-bezier(.2,.9,.3,1.2) both;}
@keyframes hr-gel{from{opacity:0;transform:translateY(18px) scale(.96);}to{opacity:1;transform:none;}}
.hr-uyari-kapat{position:absolute;top:8px;right:10px;}
.hr-uyari-simge{display:block;width:72px;height:72px;margin:0 auto 6px;mix-blend-mode:multiply;animation:hr-salla 1s ease-in-out 2;}
@keyframes hr-salla{0%,100%{transform:rotate(0);}20%{transform:rotate(-12deg);}40%{transform:rotate(10deg);}60%{transform:rotate(-6deg);}80%{transform:rotate(4deg);}}
.hr-uyari-ust{margin:0;font-size:12px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#0b6e86;}
.hr-uyari h3{margin:4px 0 0;font-size:21px;}
.hr-uyari-tel{margin:2px 0 0;font-size:14px;font-weight:700;color:#24483d;}
.hr-uyari-not{margin:10px 0 4px;padding:10px 12px;border-radius:12px;background:#fff;border:1px solid #cfe6dc;font-size:14px;line-height:1.5;text-align:left;overflow-wrap:anywhere;}
.hr-tost{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));z-index:100002;transform:translateX(-50%);max-width:calc(100vw - 32px);
  padding:11px 16px;border-radius:12px;background:#0b2a2e;color:#fff;font-size:13px;font-weight:600;box-shadow:0 12px 30px -12px rgba(0,0,0,.6);}
@media (prefers-reduced-motion:reduce){.hr-uyari,.hr-uyari-simge{animation:none;}}`;

  if (!D.getElementById("hr-stil")) {
    var st = D.createElement("style");
    st.id = "hr-stil"; st.textContent = CSS;
    (D.head || D.documentElement).appendChild(st);
  }

  W.hatirlaticiSeritHTML = seritHTML;
  W.hatirlaticiYeni = formAc;
})();
