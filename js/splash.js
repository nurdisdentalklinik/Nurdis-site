/* =====================================================================
   DİŞ HEKİMİ RAMAZAN DAĞ — AÇILIŞ (SPLASH) EKRANI · v102
   =====================================================================
   KULLANICI İSTEĞİ (24 Temmuz 2026):
     "Uzaydan dünyaya doğru bir hareket olsun, altta 'uzaydan bakış'
      yazsın. Sonra dünyaya gelsin, dünya animasyonu görünsün. Oradan
      Türkiye'ye, Türkiye haritası görünsün, altında 'Türkiye' yazsın.
      Oradan Mardin'e, antik kent görüntüsü. Oradan Kızıltepe TOKİ'ye.
      Oradan kliniğimize giriş. Açılış müziği. 7 saniye sürsün.
      İlk defa girenlere tek görünsün, her seferinde çıkmasın."

   DAVRANIŞ
   --------
   • 6 sahne × 1.166 ms ≈ 7 saniye
   • Her sahnenin altında etiketi yazar (UZAYDAN BAKIŞ / DÜNYA / ...)
   • Yakınlaşma (zoom) animasyonu: hedefe doğru uçuyoruz hissi
   • Açılış müziği: C majör fanfar (Web Audio, dosya indirmesi YOK)
   • "Geç" → anında kapanır, müzik anında kesilir
   • TEK SEFER: localStorage nurdis_splash_gosterildi = 1
     → ilk ziyarette görünür, sonra bir daha ÇIKMAZ
   • Müzik: mobil tarayıcılar kullanıcı dokunmadan ses çalmaya izin
     vermez → "🔊 Ses" düğmesi var. Dokununca müzik başlar, splash
     KAPANMAZ.

   ⚠️ ESKİ SÜRÜMDEN FARKI
   Eski splash 620 ms'lik 6 sahne (3,1 sn) kullanıyordu ve sahne
   görselleri CSS'te tanımlıydı (hepsi birden iniyordu → açılış yavaş).
   v102'de görseller js/tembel.js ile SIRAYLA yüklenir.
   ===================================================================== */
(function () {
  "use strict";

  var ATLA_ANAHTAR = "nurdis_splash_gosterildi";

  /* ── TEK SEFER KONTROLÜ ────────────────────────────────────────── */
  var gosterildi = false;
  try { gosterildi = localStorage.getItem(ATLA_ANAHTAR) === "1"; } catch (e) {}
  if (gosterildi) {
    var esk = document.getElementById("splash-screen");
    if (esk && esk.parentNode) esk.parentNode.removeChild(esk);
    /* modül yükleyiciye hemen başla (splash yok, beklemeyelim) */
    try {
      if (typeof window.__nurdisModulleriBaslat === "function") window.__nurdisModulleriBaslat();
    } catch (e) {}
    return;
  }

  var kap = document.getElementById("splash-screen");
  if (!kap) return;

  /* ── SAHNE TANIMLARI ──────────────────────────────────────────── */
  var SAHNELER = [
    { dosya: "splash-1-space.jpg",      etiket: "Uzaydan Bakış",    alt: "Dünya'ya yaklaşıyoruz" },
    { dosya: "splash-2-continents.jpg", etiket: "Dünya",            alt: "Anadolu görünüyor" },
    { dosya: "splash-3-turkey.jpg",     etiket: "Türkiye",          alt: "Mardin'e doğru" },
    { dosya: "splash-4-mardin.jpg",     etiket: "Mardin",           alt: "Antik kent" },
    { dosya: "splash-5-toki.jpg",       etiket: "Kızıltepe TOKİ",   alt: "İlçemiz" },
    { dosya: "splash-6-clinic.jpg?v=160",     etiket: "Diş Hekimi Ramazan Dağ", alt: "Yeni logo" }
  ];

  var SAHNE_SURESI = 1166;      /* 6 × 1.166 ≈ 7,0 saniye */
  var TOPLAM = SAHNELER.length * SAHNE_SURESI;

  var slaytlar = kap.querySelectorAll(".splash-slide");
  var etiketEl = document.getElementById("splash-scene");
  var barEl = document.getElementById("splash-bar");
  var gecBtn = document.getElementById("splash-skip");
  var sesBtn = document.getElementById("splash-ses");

  var kapandi = false;
  var sahne = 0;
  var sahneTimer = null;
  var kapatTimer = null;

  /* ── KAPANIŞ ──────────────────────────────────────────────────── */
  function kapat(aninda) {
    if (kapandi) return;
    kapandi = true;
    try { clearInterval(sahneTimer); } catch (e) {}
    try { clearTimeout(kapatTimer); } catch (e) {}
    muzigiKes();

    /* İlk kare arkada hazır olsun — beyaz/siyah boşluk olmasın */
    var ekran = document.getElementById("screen");
    if (ekran && ekran.innerHTML.length < 200) {
      try {
        var hedef = (typeof state !== "undefined" && state && state.screen) || "home";
        var fn = (window.SCREEN_MAP && window.SCREEN_MAP[hedef]) || window.renderHome;
        if (typeof fn === "function") {
          ekran.innerHTML = fn();
          var isk = document.getElementById("ilk-iskelet");
          if (isk && isk.parentNode) isk.parentNode.removeChild(isk);
        }
      } catch (e) {}
    }

    /* "gösterildi" işaretini YALNIZCA splash gerçekten göründüyse koy */
    try { localStorage.setItem(ATLA_ANAHTAR, "1"); } catch (e) {}

    kap.classList.add("hide");
    setTimeout(function () {
      if (kap.parentNode) kap.remove();
      /* modülleri şimdi hızla yükle */
      try {
        if (typeof window.__nurdisModulleriBaslat === "function") window.__nurdisModulleriBaslat();
      } catch (e) {}
    }, aninda ? 260 : 480);
  }

  /* ── SAHNE GEÇİŞİ ─────────────────────────────────────────────── */
  function sahneGoster(i) {
    if (kapandi) return;
    sahne = i;
    for (var k = 0; k < slaytlar.length; k++) slaytlar[k].classList.remove("active", "zoom");

    var el = slaytlar[i];
    if (el) {
      /* görseli TALEP ANINDA yükle — hepsini baştan indirmeyelim */
      if (!el.style.backgroundImage) {
        el.style.backgroundImage = "url('" + SAHNELER[i].dosya + "')";
      }
      /* iki kare bekle: arka plan boyansın, sonra geçiş animasyonu */
      void el.offsetWidth;
      el.classList.add("active");
      if (i > 0) el.classList.add("zoom");
    }

    /* etiket */
    if (etiketEl) {
      etiketEl.classList.remove("gorunur");
      (function (idx) {
        setTimeout(function () {
          if (kapandi) return;
          etiketEl.innerHTML = SAHNELER[idx].etiket +
            "<small>" + SAHNELER[idx].alt + "</small>";
          etiketEl.classList.add("gorunur");
        }, 60);
      })(i);
    }

    /* ilerleme çubuğu */
    if (barEl) barEl.style.width = Math.round(((i + 1) / SAHNELER.length) * 100) + "%";

    /* sıradaki sahne görselini önceden çek (geçiş takılmasın) */
    if (i + 1 < SAHNELER.length) {
      var on = new Image();
      on.src = SAHNELER[i + 1].dosya;
      var ileriEl = slaytlar[i + 1];
      if (ileriEl && !ileriEl.style.backgroundImage) {
        ileriEl.style.backgroundImage = "url('" + SAHNELER[i + 1].dosya + "')";
      }
    }

    if (i + 1 < SAHNELER.length) {
      sahneTimer = setTimeout(function () { sahneGoster(i + 1); }, SAHNE_SURESI);
    }
  }

  /* ── MÜZİK — AÇILIŞ FANFARI ───────────────────────────────────────
     Web Audio ile üretilir; hiçbir ses dosyası indirilmez (0 KB).
     C majör arpej + yükselen melodi + pad + chime = "açılış" hissi. */
  var audioCtx = null, oscKayit = [], anaGain = null, muzikBasladi = false;

  function muzikBaslat() {
    if (muzikBasladi || kapandi) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      muzikBasladi = true;

      anaGain = audioCtx.createGain();
      anaGain.gain.value = 0.9;
      anaGain.connect(audioCtx.destination);
      var t = audioCtx.currentTime;
      var K = function (o) { oscKayit.push(o); return o; };

      /* melodi — zamanlama 7 saniyeye yayıldı */
      var melodi = [
        { f: 523.25, s: 0.00, d: 0.55 },  /* C5  */
        { f: 659.25, s: 0.16, d: 0.55 },  /* E5  */
        { f: 783.99, s: 0.32, d: 0.55 },  /* G5  */
        { f: 1046.5, s: 0.50, d: 0.95 },  /* C6  */
        { f: 880.00, s: 1.35, d: 0.50 },  /* A5  */
        { f: 783.99, s: 1.75, d: 0.45 },  /* G5  */
        { f: 698.46, s: 2.15, d: 0.55 },  /* F5  */
        { f: 659.25, s: 2.65, d: 0.50 },  /* E5  */
        { f: 587.33, s: 3.25, d: 0.50 },  /* D5  */
        { f: 523.25, s: 3.70, d: 0.65 },  /* C5  */
        { f: 587.33, s: 4.30, d: 0.40 },  /* D5  */
        { f: 659.25, s: 4.65, d: 0.50 },  /* E5  */
        { f: 698.46, s: 5.15, d: 0.45 },  /* F5  */
        { f: 783.99, s: 5.55, d: 0.45 },  /* G5  */
        { f: 880.00, s: 5.95, d: 0.40 },  /* A5  */
        { f: 1046.5, s: 6.30, d: 1.20 }   /* C6 final */
      ];

      melodi.forEach(function (n) {
        var o = K(audioCtx.createOscillator());
        var g = audioCtx.createGain();
        o.type = "sine";
        o.frequency.value = n.f;
        g.gain.setValueAtTime(0, t + n.s);
        g.gain.linearRampToValueAtTime(0.13, t + n.s + 0.025);
        g.gain.setValueAtTime(0.11, t + n.s + n.d * 0.4);
        g.gain.exponentialRampToValueAtTime(0.001, t + n.s + n.d);
        o.connect(g); g.connect(anaGain);
        o.start(t + n.s); o.stop(t + n.s + n.d + 0.05);

        /* oktav üstü ince parlaklık */
        var o2 = K(audioCtx.createOscillator());
        var g2 = audioCtx.createGain();
        o2.type = "triangle";
        o2.frequency.value = n.f * 2;
        g2.gain.setValueAtTime(0, t + n.s);
        g2.gain.linearRampToValueAtTime(0.022, t + n.s + 0.03);
        g2.gain.exponentialRampToValueAtTime(0.001, t + n.s + n.d * 0.7);
        o2.connect(g2); g2.connect(anaGain);
        o2.start(t + n.s); o2.stop(t + n.s + n.d + 0.05);
      });

      /* pad — C majör akor, 7 sn boyunca */
      [261.63, 329.63, 392.00].forEach(function (f) {
        var o = K(audioCtx.createOscillator());
        var g = audioCtx.createGain();
        o.type = "triangle"; o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.028, t + 1.4);
        g.gain.setValueAtTime(0.028, t + 5.6);
        g.gain.linearRampToValueAtTime(0, t + 7.0);
        o.connect(g); g.connect(anaGain);
        o.start(t); o.stop(t + 7.1);
      });

      /* chime — parlak dokunuşlar */
      [{ f: 2093, s: 0.5 }, { f: 1568, s: 2.1 }, { f: 1760, s: 4.4 }, { f: 2093, s: 6.3 }]
        .forEach(function (c) {
          var o = K(audioCtx.createOscillator());
          var g = audioCtx.createGain();
          o.type = "sine"; o.frequency.value = c.f;
          g.gain.setValueAtTime(0.055, t + c.s);
          g.gain.exponentialRampToValueAtTime(0.001, t + c.s + 1.0);
          o.connect(g); g.connect(anaGain);
          o.start(t + c.s); o.stop(t + c.s + 1.1);
        });

      if (sesBtn) sesBtn.textContent = "🔊 Ses açık";
    } catch (e) { /* ses çalınamazsa splash sessiz devam eder */ }
  }

  function muzigiKes() {
    try {
      if (anaGain && audioCtx) {
        anaGain.gain.cancelScheduledValues(0);
        anaGain.gain.setValueAtTime(0, audioCtx.currentTime);
      }
    } catch (e) {}
    try {
      oscKayit.forEach(function (o) { try { o.stop(0); } catch (e) {} try { o.disconnect(); } catch (e) {} });
      oscKayit = [];
    } catch (e) {}
    try {
      if (audioCtx && audioCtx.state !== "closed") audioCtx.close();
      audioCtx = null;
    } catch (e) {}
  }

  /* ── BAŞLAT ───────────────────────────────────────────────────── */
  sahneGoster(0);

  /* 7 saniye sonra kendiliğinden kapan */
  kapatTimer = setTimeout(function () { kapat(false); }, TOPLAM + 120);

  /* "Geç" → anında kapan, müzik kesilir */
  if (gecBtn) {
    gecBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      kapat(true);
    });
  }

  /* Splash'in herhangi bir yerine dokunmak da atlar */
  kap.addEventListener("click", function () { kapat(true); });

  /* Ses düğmesi — splash KAPANMAZ, sadece müzik başlar */
  if (sesBtn) {
    sesBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (muzikBasladi) { muzigiKes(); muzikBasladi = false; sesBtn.textContent = "🔇 Ses"; }
      else { muzikBasladi = false; muzikBaslat(); }
    });
  }

  /* Tarayıcı otomatik çalmaya izin verdiyse müziği hemen başlat */
  try {
    var AC0 = window.AudioContext || window.webkitAudioContext;
    if (AC0) {
      var test = new AC0();
      if (test.state === "running") { try { test.close(); } catch (e) {} muzikBaslat(); }
      else { try { test.close(); } catch (e) {} }
    }
  } catch (e) {}

  /* İlk kullanıcı dokunuşunda müziği başlatmayı dene (tek deneme) */
  var ilkDokunus = function () {
    document.removeEventListener("touchstart", ilkDokunus);
    document.removeEventListener("click", ilkDokunus);
    if (!kapandi && !muzikBasladi) muzikBaslat();
  };
  document.addEventListener("touchstart", ilkDokunus, { passive: true });
  document.addEventListener("click", ilkDokunus);

  /* Dışa aç (test için) */
  window.__splashDurum = function () {
    return { kapandi: kapandi, sahne: sahne, toplamSahne: SAHNELER.length, muzik: muzikBasladi };
  };
})();
