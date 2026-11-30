/* Açılış (splash) ekranı — CSP uyumu için index.html'den taşındı.
   Satır içi <script> yasak olduğundan ayrı dosyada çalışır. */
(function() {
  /* ═══════════════════════════════════════════════════════════════
     KULLANICI ŞİKAYETİ: "Splash giriş çok ağır, giriş tekrar ediyor"

     ÇÖZÜMLER:
       1) Tek seferlik  : aynı OTURUMDA splash bir daha gösterilmez
                          (sessionStorage). Uygulamayı her açışta 4 saniye
                          beklemek zorunda kalmazsınız.
       2) Hızlandırıldı : 5 sahne x 620 ms = 3.1 sn, kapanma 4.2 sn
                          (önce 7 sahne x 800 ms = 5.6 sn / kapanma 7 sn)
       3) 'Geç' + dokunma aynı: anında kapanır

     ⚠️ Aynı oturumda bir kez gösterilir; tarayıcı/uygulama tamamen
        kapatılıp açılırsa yeniden gösterilir (marka karşılaması).
     ═══════════════════════════════════════════════════════════════ */
  /* ⚠️ v75: sessionStorage yerine localStorage kullanılıyor.
     KULLANICI: "Ben o geç sekmesini her seferinde izlemek zorunda
     kalmayalım diye koydum. İLK DEFA GİRENLER GÖRSÜN YETER, isteyen
     geçsin hemen ama beyaz ekran da beklemesin."

     • localStorage → splash yalnızca İLK ziyarette çıkar, sonra bir
       daha çıkmaz (tarayıcı verisi silinmedikçe).
     • "Geç" basıldığında hemen kapanır, beyaz ekran görünmez. */
  var ATLA_ANAHTAR = "nurdis_splash_gosterildi";
  try {
    if (localStorage.getItem(ATLA_ANAHTAR) === "1") {
      /* Bu oturumda zaten gösterildi → splash DOM'dan hemen kaldır.
         (CSS yüzünden kısa bir an görünmemesi için anında silinir.) */
      var esk = document.getElementById("splash-screen");
      if (esk && esk.parentNode) esk.parentNode.removeChild(esk);
      return;
    }
  } catch (e) {}

  var splashClosed = false;
  var currentSlide = 0;
  var totalSlides = 6;

  /* ═══════════════════════════════════════════════════════════════
     SAHNE AKIŞI — KULLANICI İSTEĞİ (24 Temmuz 2026)
     "Uzaydan Dünya'ya, ordan Türkiye'ye, ordan Mardin'e,
      ordan TOKİ'ye, ordan kliniğe"

       1) splash-1-space.webp      → Uzaydan Dünya'ya
       2) splash-3-turkey.jpg      → Türkiye
       3) splash-4-mardin.jpg      → Mardin
       4) splash-5-toki.jpg        → Kızıltepe TOKİ
       5) splash-6-clinic.jpg      → Kliniğimiz
       6) splash-7-door.webp       → Hoş geldiniz

     ⚠️ Sahne sayısı = DOM'daki .splash-slide sayısı = görsel sayısı
        ÜÇÜ EŞİT OLMAZSA SLASH TAKILIR. Sayı değiştirirken üçünü
        birlikte güncelleyin.
     ═══════════════════════════════════════════════════════════════ */
  var sceneLabels = [
    "Uzaydan Dünya'ya",
    'Türkiye',
    'Mardin',
    'Kızıltepe TOKİ',
    'Kliniğimiz',
    'Hoş geldiniz'
  ];


  /* =====================================================================
     "GEÇ" → ANINDA KAPAN (v65)
     ---------------------------------------------------------------------
     KULLANICI İSTEĞİ: "Hazırlanıyor ekranı çıkmasın, sadece splash kalsın,
     geç deyince hemen açılsın, müzik de kesilsin."

     ESKİ DAVRANIŞ (kaldırıldı): Geç'e basınca uygulama henüz çizilmemişse
     splash kaybolmuyor, yerine "Hazırlanıyor…" yazan ayrı bir markalı
     bekleme ekranı geliyordu. Kullanıcı iki aşamalı bekleme görüyordu.

     YENİ DAVRANIŞ:
       1) Geç / dokunma → splash 180 ms içinde kaybolur, HİÇBİR ara ekran yok
       2) Müzik anında kesilir (AudioContext.close + tüm osilatörler durur)
       3) Uygulama çizilmemişse splash'in arkasında zaten hazırlanıyor olur;
          splash saydamlaşarak kaybolduğu için boş ekran görünmez
     ===================================================================== */
  /* ═══════════════════════════════════════════════════════════════
     BEYAZ EKRAN — KESİN ÇÖZÜM (v76)
     ═══════════════════════════════════════════════════════════════
     KULLANICI: "Geç tuşuna basınca ekran beyazda bekliyor."

     ÖNCEKİ DENEME YETMEDİ çünkü:
       • render() hazır olduğunda bile ekran boyanana kadar bir kare
         BOŞ görünebiliyor (tarayıcı repaint gecikmesi).
       • iOS'ta ağır DOM kurulumu sırasında tarayıcı beyaz kare atar.

     KESİN ÇÖZÜM — 3 katman:
       1) İLK ANDAN İTİBAREN ARKA PLAN BOYALI
          body/html zaten açık mavi gradyan. Splash kalkınca da ekran
          BEYAZ OLMAZ, marka renginde kalır.
       2) SPLASH "ANINDA" DEĞİL, EKRAN HAZIRKEN KALKAR
          Önce gerçek ekran çizilir, BİR SONRAKİ KAREDE (double
          requestAnimationFrame) splash kaldırılır. Böylece splash
          kalktığı anda arkada dolu ekran vardır — boşluk imkânsız.
       3) EKRAN HAZIR DEĞİLSE YÜKLEME EKRANI
          Yine de çizilemezse #screen'e markalı yükleme ekranı konur;
          arka plan da marka rengi olduğu için beyazlık görülmez.
     ═══════════════════════════════════════════════════════════════ */

  /* Uygulama çizildi mi? */
  function ekranHazirMi() {
    var el = document.getElementById("screen");
    return !!(el && el.innerHTML && el.innerHTML.length > 300);
  }

  /* Çizimi dene (render + SCREEN_MAP hazır olmalı) */
  function gercekEkraniCiz() {
    try {
      if (typeof render === "function" &&
          typeof SCREEN_MAP !== "undefined" && SCREEN_MAP) {
        render();
        return true;
      }
    } catch (e) {}
    return false;
  }

  /* Markalı yükleme ekranı — beyaz DEĞİL, arka plan marka renginde */
  function yuklemeGoster() {
    var el = document.getElementById("screen");
    if (!el || ekranHazirMi()) return;
    el.innerHTML =
      '<div style="min-height:78vh;display:flex;flex-direction:column;' +
      'align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;">' +
      '<img src="icon-192.png" alt="" style="width:66px;height:66px;border-radius:17px;' +
      'box-shadow:0 6px 22px rgba(14,124,91,.22);" />' +
      '<p style="font-size:16px;font-weight:800;color:#0E7C5B;margin:0;letter-spacing:.02em;">' +
      'Nur Diş &amp; Dental Klinik</p>' +
      '<p style="font-size:12.5px;color:#5A8794;margin:0;">Gülümsemenin adresi</p>' +
      '<div style="width:130px;height:4px;border-radius:99px;background:rgba(14,124,91,.14);' +
      'overflow:hidden;margin-top:4px;">' +
      '<div style="width:42%;height:100%;background:#0E7C5B;border-radius:99px;' +
      'animation:splashYukle 1.15s ease-in-out infinite;"></div></div>' +
      '</div>';
  }

  /* Hazır olana kadar bekle; hazır olunca çağrılan fonksiyonu çalıştır */
  function hazirOlunca(cb, dnm) {
    dnm = dnm || 0;
    if (gercekEkraniCiz()) { if (cb) cb(); return; }
    if (dnm > 60) { if (cb) cb(); return; }      /* ~7.5 sn sonra yine de devam */
    setTimeout(function () { hazirOlunca(cb, dnm + 1); }, 125);
  }

  function splashKaldir(splash, hizli) {
    if (!splash) return;
    splash.classList.add('hide');
    setTimeout(function () { if (splash.parentNode) splash.remove(); }, hizli ? 140 : 400);
  }

  function closeSplash() {
    if (splashClosed) return;
    splashClosed = true;

    /* İlk ziyaret işareti (bir daha gösterme) */
    try { localStorage.setItem(ATLA_ANAHTAR, "1"); } catch (e) {}

    /* 1) MÜZİK ANINDA KESİLSİN */
    muzigiKes();

    /* 2) Slayt döngüsünü durdur */
    if (window.__splashInterval) {
      clearInterval(window.__splashInterval);
      window.__splashInterval = null;
    }
    if (window.__splashTimeout) {
      clearTimeout(window.__splashTimeout);
      window.__splashTimeout = null;
    }

    var splash = document.getElementById('splash-screen');

    /* 3) EKRANI HAZIRLA, SONRA SPLASH'İ KALDIR.
          Sıra önemli: önce çiz → bir kare bekle → sonra kaldır.
          Böylece splash kaybolduğu ANDA arkada dolu ekran olur. */
    hazirOlunca(function () {
      /* Çizim tamamlandı. Ekran hâlâ boşsa markalı yükleme ekranı koy. */
      if (!ekranHazirMi()) yuklemeGoster();

      /* İKİ KARE BEKLE: tarayıcı yeni içeriği boyasın, ondan sonra
         splash'i kaldır. Tek kare yeterli değil (iOS'ta boyama gecikir). */
      var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
      raf(function () {
        raf(function () {
          /* Splash yoksa (zaten kaldırılmış) çık */
          if (!splash || !splash.parentNode) return;

          /* Arka planın marka renginde olduğundan EMİN OL — beyazlık olmasın */
          try {
            var lg = "linear-gradient(160deg,#EDF9FC 0%,#E1F3FA 45%,#D8EFF7 100%)";
            document.body.style.background = lg;
            document.documentElement.style.background = lg;
            document.body.style.backgroundAttachment = "fixed";
          } catch (e) {}

          splash.classList.add('hide');
          setTimeout(function () {
            if (splash.parentNode) splash.remove();
          }, 130);
        });
      });
    }, 0);
  }

  /* ═══════════════════════════════════════════════════════════════
     MÜZİK KESME
     ───────────────────────────────────────────────────────────────
     "Geç"e basılınca müzik ANINDA kesilmeli; splash kapandıktan
     sonra da piyano melodisi çalmamalı. Tüm osilatörler durdurulur
     ve AudioContext tamamen kapatılır.
     ═══════════════════════════════════════════════════════════════ */
  function muzigiKes() {
    /* (a) Ana ses düğümünü sıfırla — çalan her sesi ANINDA keser */
    try {
      var anaGain = window.__splashAnaGain;
      var c0 = window.__splashAudioCtx;
      if (anaGain && c0) {
        try {
          anaGain.gain.cancelScheduledValues(0);
          anaGain.gain.value = 0;
          anaGain.gain.setValueAtTime(0, c0.currentTime);
        } catch (e) {}
      }
    } catch (e) {}

    /* (b) Kayıtlı osilatörleri sustur */
    try {
      (window.__splashOsc || []).forEach(function (o) {
        try { o.stop(0); } catch (e) {}
        try { o.disconnect(); } catch (e) {}
      });
      window.__splashOsc = [];
    } catch (e) {}

    /* (c) Ses düğümünü kapat */
    try {
      var c = window.__splashAudioCtx;
      if (c && c.state !== 'closed') { try { c.close(); } catch (e) {} }
      window.__splashAudioCtx = null;
    } catch (e) {}

    /* (d) Müziği başlatan bekleyen dinleyicileri kaldır */
    try {
      if (window.__splashResume) {
        document.removeEventListener('click', window.__splashResume);
        document.removeEventListener('touchstart', window.__splashResume);
        window.__splashResume = null;
      }
    } catch (e) {}
  }

  window.__splashMuzikKes = muzigiKes;

  // "Geç" butonu
  var skipBtn = document.getElementById('splash-skip');
  if (skipBtn) {
    skipBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      closeSplash();
    });
  }

  // Slayt gösterisi - OTOMATIK BAŞLAR
  var slides = document.querySelectorAll('.splash-slide');
  var sceneLabel = document.getElementById('splash-scene');
  var bar = document.getElementById('splash-bar');
  if (slides[0]) slides[0].classList.add('active');
  if (bar) bar.style.width = (1/totalSlides*100) + '%';

  var slideInterval = setInterval(function() {
    setTimeout(function(){ if (typeof ceviriUygula === 'function') { try { ceviriUygula(document.body); } catch(e){} } }, 60);
    if (splashClosed) { clearInterval(slideInterval); return; }
    if (currentSlide < totalSlides - 1) {
      slides[currentSlide].classList.remove('active');
      currentSlide++;
      slides[currentSlide].classList.add('active');
      if (sceneLabel) sceneLabel.textContent = sceneLabels[currentSlide];
      if (bar) bar.style.width = ((currentSlide+1)/totalSlides*100) + '%';
    }
  }, 1100);
  window.__splashInterval = slideInterval;

  /* ═══════════════════════════════════════════════════════════════
     7 SANİYE SAYACI — İLK BOYAMADAN BAŞLAR (v80)
     ───────────────────────────────────────────────────────────────
     ÖNCEKİ SORUN: sayaç script çalışır çalışmaz başlıyordu. Sayfa
     1-2 saniyede yüklendiği için kullanıcı 7 değil 5 saniye görüyordu.
     ÇÖZÜM: sayaç, splash EKRANA İLK ÇİZİLDİĞİ anda başlar.
     ═══════════════════════════════════════════════════════════════ */
  (function sayaciBaslat() {
    var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
    raf(function () {
      raf(function () {
        if (splashClosed) return;
        window.__splashBasladi = Date.now();
        window.__splashTimeout = setTimeout(closeSplash, 7000);
      });
    });
  })();

  // Dokunma ile atla
  var splash = document.getElementById('splash-screen');
  if (splash) {
    splash.addEventListener('click', closeSplash);
    splash.addEventListener('touchstart', closeSplash);
  }

  /* MÜZİK — tarayıcı izin verirse otomatik başlar.
     NOT: AudioContext window.__splashAudioCtx'e, osilatörler
     window.__splashOsc'e kaydedilir; böylece "Geç" denince
     muzigiKes() hepsini anında susturup ses düğümünü kapatabilir. */
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      var ctx = new AC();
      window.__splashAudioCtx = ctx;
      if (ctx.state === 'suspended') {
        /* Tarayıcı otomatik çalmayı engelledi → ilk dokunuşta başlat.
           "Geç" butonuna basıldığında da bu dinleyici tetiklenir ama
           closeSplash önce çalışıp splashClosed=true yaptığı için
           müzik başlamaz (aşağıdaki kontrol). */
        var resume = function () {
          document.removeEventListener('click', resume);
          document.removeEventListener('touchstart', resume);
          window.__splashResume = null;
          if (splashClosed) return;          /* splash kapandıysa müzik başlatma */
          try { ctx.resume(); } catch (e) {}
          startSplashMusic(ctx);
        };
        window.__splashResume = resume;
        document.addEventListener('click', resume);
        document.addEventListener('touchstart', resume);

        /* ═══════════════════════════════════════════════════════
           MÜZİK BUTONU (v80)
           ───────────────────────────────────────────────────────
           Mobil tarayıcılar (özellikle iOS Safari) kullanıcı
           dokunmadan ses çalmaya izin VERMEZ. Bu yüzden müzik
           kendiliğinden başlamıyordu.

           ÇÖZÜM: splash'in altında küçük "🔊 Müziği aç" butonu
           görünür. Dokununca müzik başlar, splash KAPANMAZ.
           "Geç" ayrı buton — o hemen kapatır ve müziği keser.
           ═══════════════════════════════════════════════════════ */
        try {
          var mb = document.createElement('button');
          mb.id = 'splash-muzik-btn';
          mb.type = 'button';
          mb.textContent = '🔊 Müziği aç';
          mb.setAttribute('style',
            'position:absolute;bottom:76px;left:50%;transform:translateX(-50%);' +
            'background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.34);' +
            'color:#fff;font-family:inherit;font-size:11.5px;font-weight:700;' +
            'letter-spacing:.03em;padding:8px 16px;border-radius:99px;cursor:pointer;' +
            'backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);z-index:100001;');
          mb.addEventListener('click', function (ev) {
            ev.stopPropagation();          /* splash KAPANMASIN */
            ev.preventDefault();
            if (splashClosed) return;
            try { ctx.resume(); } catch (e) {}
            startSplashMusic(ctx);
            mb.remove();
          });
          mb.addEventListener('touchstart', function (ev) {
            ev.stopPropagation();          /* dokunma splash'e gitmesin */
          }, { passive: true });
          var kapEl = document.getElementById('splash-screen');
          if (kapEl) kapEl.appendChild(mb);
        } catch (e) {}
      } else {
        /* Tarayıcı otomatik çalmaya izin verdi → buton gerekmez */
        startSplashMusic(ctx);
        var mbb = document.getElementById('splash-muzik-btn');
        if (mbb && mbb.parentNode) mbb.parentNode.removeChild(mbb);
      }
    }
  } catch(e) {}

  function startSplashMusic(ctx) {
    if (ctx._started || splashClosed) return;
    ctx._started = true;
    if (!window.__splashOsc) window.__splashOsc = [];
    var KAYDET = function (o) { window.__splashOsc.push(o); return o; };
    /* TÜM sesler bu ana gain üzerinden geçer → tek hamlede susdurulabilir */
    var anaGain = ctx.createGain();
    anaGain.gain.value = 1;
    anaGain.connect(ctx.destination);
    window.__splashAnaGain = anaGain;
    var HEDEF = anaGain;
    var t = ctx.currentTime;
    // Güzel piyano benzeri melodi - C majör arpej + melodi
    var melody = [
      // Arpej giriş (yumuşak, akan)
      {f:523.25, s:0.0, d:0.6},  // C5
      {f:659.25, s:0.15, d:0.5}, // E5
      {f:783.99, s:0.3, d:0.5},  // G5
      {f:1046.5, s:0.5, d:0.8},  // C6
      // Melodi (duygusal, sıcak)
      {f:880.0, s:1.3, d:0.5},   // A5
      {f:783.99, s:1.7, d:0.4},  // G5
      {f:698.46, s:2.1, d:0.6},  // F5
      {f:659.25, s:2.6, d:0.5},  // E5
      // Orta bölüm (huzur)
      {f:587.33, s:3.2, d:0.5},  // D5
      {f:523.25, s:3.6, d:0.6},  // C5
      {f:587.33, s:4.1, d:0.4},  // D5
      {f:659.25, s:4.4, d:0.5},  // E5
      // Final (çözüm, yükseliş)
      {f:698.46, s:5.0, d:0.4},  // F5
      {f:783.99, s:5.3, d:0.5},  // G5
      {f:880.0, s:5.7, d:0.4},   // A5
      {f:1046.5, s:6.0, d:1.0},  // C6 (uzun final)
    ];
    melody.forEach(function(n) {
      // Ana ton (piyano benzeri - sine + hafif triangle karışımı)
      var osc = KAYDET(ctx.createOscillator());
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = n.f;
      gain.gain.setValueAtTime(0, t + n.s);
      gain.gain.linearRampToValueAtTime(0.12, t + n.s + 0.03);
      gain.gain.setValueAtTime(0.10, t + n.s + n.d * 0.4);
      gain.gain.exponentialRampToValueAtTime(0.001, t + n.s + n.d);
      osc.connect(gain); gain.connect(HEDEF);
      osc.start(t + n.s); osc.stop(t + n.s + n.d + 0.05);
      // Harmonik (oktav üstü, çok hafif)
      var osc2 = KAYDET(ctx.createOscillator());
      var gain2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.value = n.f * 2;
      gain2.gain.setValueAtTime(0, t + n.s);
      gain2.gain.linearRampToValueAtTime(0.02, t + n.s + 0.03);
      gain2.gain.exponentialRampToValueAtTime(0.001, t + n.s + n.d * 0.7);
      osc2.connect(gain2); gain2.connect(HEDEF);
      osc2.start(t + n.s); osc2.stop(t + n.s + n.d + 0.05);
    });
    // Pad (arka plan ambiyans - C majör akor)
    [261.63, 329.63, 392.00].forEach(function(freq) {
      var osc = KAYDET(ctx.createOscillator());
      var gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.025, t + 1.5);
      gain.gain.setValueAtTime(0.025, t + 5.5);
      gain.gain.linearRampToValueAtTime(0, t + 7);
      osc.connect(gain); gain.connect(HEDEF);
      osc.start(t); osc.stop(t + 7.1);
    });
    // Chime (parlak dokunuşlar)
    [{f:2093, s:0.5}, {f:1568, s:2.1}, {f:1760, s:4.4}, {f:2093, s:6.0}].forEach(function(c) {
      var osc = KAYDET(ctx.createOscillator());
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = c.f;
      gain.gain.setValueAtTime(0.05, t + c.s);
      gain.gain.exponentialRampToValueAtTime(0.001, t + c.s + 1.0);
      osc.connect(gain); gain.connect(HEDEF);
      osc.start(t + c.s); osc.stop(t + c.s + 1.1);
    });
  }
})();
