/* =====================================================================
   NUR DİŞ & DENTAL KLİNİK — Randevu Al Ekranı Canlı Renk Teması v1
   Dosya: js/randevu-canli-tema.js

   Yalnızca görünüm katmanıdır:
   • renderBookingV2() fonksiyonuna, formların name/id/change olaylarına,
     submit-booking kayıt mantığına DOKUNMAZ.
   • Yalnızca Randevu Al ekranı (#rv-saat-sec alanı görünürken) etkindir;
     başka ekranlarda sınıflar temizlenir ve tema bırakılır.
   • CSP uyumludur: harici <script> ile yüklenir, <style> etiketi ekler
     (style-src 'unsafe-inline' zaten izinlidir).
   ===================================================================== */
(function () {
  "use strict";

  var STYLE_ID = "nd-rv-canli-style";

  var CSS = [
    "html.nd-rv-live body{background:linear-gradient(165deg,#E8F4FF 0%,#F3EBFF 50%,#FFF3E6 100%) !important;background-attachment:fixed !important;}",
    "html.nd-rv-live #shell{background:transparent !important;}",

    /* Üst mavi panel -> canlı turkuaz / mor degrade + sıcak ışık halesi */
    "html.nd-rv-live #screen .topbar{background:linear-gradient(135deg,#00B4D8 0%,#3B4EDB 52%,#7C3AED 100%) !important;position:relative;box-shadow:0 14px 32px -14px rgba(59,78,219,.45);}",
    "html.nd-rv-live #screen .topbar::after{content:\"\";position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 86% 20%,rgba(251,146,60,.42),transparent 48%),radial-gradient(circle at 12% 85%,rgba(45,212,191,.38),transparent 45%);}",
    "html.nd-rv-live #screen .topbar .topbar-inner{position:relative;z-index:2;}",
    "html.nd-rv-live #screen .topbar .title,html.nd-rv-live #screen .topbar h1{color:#fff !important;font-weight:900 !important;font-size:28px !important;letter-spacing:.2px;text-shadow:0 3px 10px rgba(15,23,42,.25);}",
    "html.nd-rv-live #screen .topbar .subtitle,html.nd-rv-live #screen .topbar .desc{color:rgba(255,255,255,.95) !important;}",

    /* Kart ortak tabanı */
    "html.nd-rv-live .nd-rv-fam-card,html.nd-rv-live .nd-rv-main-card,html.nd-rv-live .nd-rv-guest-card,html.nd-rv-live .nd-rv-loc-card{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}",

    /* Randevu kimin için? kartı — mor/lila canlı kart */
    "html.nd-rv-live .nd-rv-fam-card{background:linear-gradient(135deg,#F5F3FF 0%,#EEF2FF 100%) !important;border:1.5px solid #C4B5FD !important;border-radius:20px !important;padding:16px !important;box-shadow:0 12px 28px -16px rgba(124,58,237,.32) !important;}",
    "html.nd-rv-live .nd-rv-fam-card > p{color:#5B21B6 !important;font-size:13px !important;font-weight:900 !important;margin-bottom:12px !important;}",
    "html.nd-rv-live .nd-rv-fam-card label{border:2px solid #DDD6FE !important;border-radius:14px !important;padding:12px !important;background:#FFFFFF !important;margin-bottom:8px !important;box-shadow:0 4px 12px rgba(124,58,237,.07);transition:transform .15s ease,box-shadow .2s ease;}",
    "html.nd-rv-live .nd-rv-fam-card label:active{transform:scale(.99);}",
    "html.nd-rv-live .nd-rv-fam-card label.nd-rv-picked{background:linear-gradient(135deg,#EDE9FE,#E0F2FE) !important;border-color:#7C3AED !important;box-shadow:0 8px 18px -10px rgba(124,58,237,.4);}",
    "html.nd-rv-live .nd-rv-fam-card label span{color:#2E1065 !important;font-size:13px !important;font-weight:800 !important;}",
    "html.nd-rv-live .nd-rv-fam-card input[type=radio]{accent-color:#7C3AED !important;width:20px !important;height:20px !important;}",
    "html.nd-rv-live button[data-action=\"family-ekle\"]{background:linear-gradient(135deg,#8B5CF6,#4F46E5) !important;color:#fff !important;border:none !important;border-radius:14px !important;padding:13px !important;font-size:13px !important;font-weight:800 !important;box-shadow:0 10px 22px -10px rgba(99,102,241,.65) !important;margin-top:4px !important;}",

    /* Misafir bilgi kartı — sıcak güneş sarısı/şeftali */
    "html.nd-rv-live .nd-rv-guest-card{background:linear-gradient(135deg,#FFF7ED,#FFEDD5) !important;border:1.5px solid #FDBA74 !important;border-radius:16px !important;box-shadow:0 10px 24px -14px rgba(249,115,22,.25) !important;}",
    "html.nd-rv-live .nd-rv-guest-card p{color:#9A3412 !important;font-weight:700 !important;font-size:12px !important;}",

    /* Ana form kartı — beyaz zemin + gökkuşağı şerit */
    "html.nd-rv-live .nd-rv-main-card{position:relative;background:#FFFFFF !important;border:1.5px solid #FFFFFF !important;border-radius:24px !important;padding:22px 18px !important;box-shadow:0 22px 50px -20px rgba(59,78,219,.28),0 4px 14px rgba(15,23,42,.05) !important;overflow:hidden;}",
    "html.nd-rv-live .nd-rv-main-card::before{content:\"\";position:absolute;top:0;left:0;right:0;height:7px;background:linear-gradient(90deg,#FF5A5F,#FB923C,#FACC15,#10B981,#06B6D4,#8B5CF6);}",

    /* Alan etiketleri */
    "html.nd-rv-live .nd-rv-main-card .field{margin-bottom:18px !important;}",
    "html.nd-rv-live .nd-rv-main-card .field > label{display:flex !important;align-items:center;gap:8px;font-size:13px !important;font-weight:800 !important;color:#1E293B !important;margin-bottom:8px !important;}",
    "html.nd-rv-live .nd-rv-main-card .field > label::before{content:\"\";width:10px;height:10px;border-radius:50%;background:#0EA5E9;box-shadow:0 0 0 3px rgba(14,165,233,.18);flex:none;}",
    "html.nd-rv-live .nd-rv-main-card .field > label span{color:#64748B !important;font-weight:600 !important;font-size:11px !important;}",

    /* Input & Select alanları */
    "html.nd-rv-live .nd-rv-main-card input.input,html.nd-rv-live .nd-rv-main-card select.input{background:#F8FAFF !important;border:2px solid #E2E8F0 !important;border-radius:14px !important;padding:13px 14px !important;font-size:15px !important;font-weight:600 !important;color:#0F172A !important;min-height:50px !important;box-shadow:0 3px 10px rgba(15,23,42,.04);transition:border-color .2s,box-shadow .2s,background .2s;}",
    "html.nd-rv-live .nd-rv-main-card input.input::placeholder{color:#94A3B8 !important;font-weight:500;}",
    "html.nd-rv-live .nd-rv-main-card input.input:focus,html.nd-rv-live .nd-rv-main-card select.input:focus{outline:none !important;border-color:#7C3AED !important;background:#fff !important;box-shadow:0 0 0 4px rgba(124,58,237,.18) !important;}",

    /* Hizmet (Muayene) sabit alanı — parlak mavi bilgi çipi */
    "html.nd-rv-live .nd-rv-main-card input.input:disabled{background:linear-gradient(135deg,#E0F2FE,#CFFAFE) !important;color:#0369A1 !important;border:2px solid #7DD3FC !important;font-weight:800 !important;opacity:1 !important;}",

    /* Tarih — mint/teal vurgu */
    "html.nd-rv-live #f-date{background:#F0FDFA !important;border-color:#5EEAD4 !important;}",
    "html.nd-rv-live #f-date:focus{border-color:#0D9488 !important;box-shadow:0 0 0 4px rgba(13,148,136,.18) !important;}",

    /* Saat & Dakika kutucukları — lila pembe minik kart */
    "html.nd-rv-live .nd-rv-time-field{background:linear-gradient(135deg,#F5F3FF,#FDF4FF) !important;border:1.5px solid #E9D5FF !important;border-radius:18px !important;padding:12px !important;}",
    "html.nd-rv-live .nd-rv-time-field > label{color:#5B21B6 !important;}",
    "html.nd-rv-live .nd-rv-time-field > label::before{background:#A855F7 !important;box-shadow:0 0 0 3px rgba(168,85,247,.18) !important;}",
    "html.nd-rv-live .nd-rv-time-field label[for=\"rv-saat-sec\"],html.nd-rv-live .nd-rv-time-field label[for=\"rv-dakika-sec\"]{display:block !important;font-size:12px !important;font-weight:800 !important;color:#6B21A8 !important;margin:0 !important;padding:0 !important;}",
    "html.nd-rv-live #rv-saat-sec,html.nd-rv-live #rv-dakika-sec{display:block;margin-top:6px;background:#FFFFFF !important;border:2px solid #C4B5FD !important;border-radius:12px !important;color:#3B0764 !important;font-weight:700 !important;}",
    "html.nd-rv-live .nd-rv-time-field .rv-saat-pill{display:inline-flex;align-items:center;gap:6px;background:linear-gradient(135deg,#EDE9FE,#E0F2FE);color:#4C1D95 !important;border-radius:99px;padding:5px 12px;margin:9px auto 0 !important;font-size:12px !important;font-weight:800 !important;}",

    /* Hekim tercihi — açık mavi vurgu */
    "html.nd-rv-live #f-doctor{background:#F0F9FF !important;border-color:#BAE6FD !important;}",

    /* Ad soyad ve telefon */
    "html.nd-rv-live #f-name{background:#FFFFFF !important;border-color:#DDD6FE !important;}",
    "html.nd-rv-live #f-name:focus{border-color:#8B5CF6 !important;background:#FFFFFF !important;}",
    "html.nd-rv-live #f-phone{background:#FFFFFF !important;border-color:#67E8F9 !important;}",
    "html.nd-rv-live #f-phone:focus{border-color:#06B6D4 !important;background:#FFFFFF !important;box-shadow:0 0 0 4px rgba(6,182,212,.18) !important;}",

    /* Not — açık sarı */
    "html.nd-rv-live #f-note{background:#FEFCE8 !important;border-color:#FDE047 !important;}",
    "html.nd-rv-live #f-note:focus{border-color:#EAB308 !important;background:#FFFFFF !important;box-shadow:0 0 0 4px rgba(234,179,8,.2) !important;}",

    /* KVKK kutusu — yumuşak nane yeşili */
    "html.nd-rv-live .nd-rv-main-card [style*=\"#F1F8E9\"]{background:#F0FDF4 !important;border:1.5px solid #86EFAC !important;border-radius:14px !important;padding:12px !important;margin-bottom:16px !important;}",
    "html.nd-rv-live .nd-rv-main-card [style*=\"#F1F8E9\"] span{color:#14532D !important;font-size:11.5px !important;}",
    "html.nd-rv-live .nd-rv-main-card [style*=\"#F1F8E9\"] input[type=checkbox]{accent-color:#10B981;width:20px;height:20px;}",

    /* Onay butonu — canlı mercan-turuncu degrade (aktifken parlak) */
    "html.nd-rv-live button[data-action=\"submit-booking\"]{border-radius:18px !important;padding:17px 18px !important;font-size:16px !important;font-weight:900 !important;letter-spacing:.2px;transition:transform .2s ease,box-shadow .25s ease;}",
    "html.nd-rv-live button[data-action=\"submit-booking\"]:not(:disabled){background:linear-gradient(135deg,#FF4E50 0%,#FF8A00 100%) !important;color:#FFFFFF !important;border:none !important;box-shadow:0 16px 30px -10px rgba(255,94,58,.6) !important;animation:ndRvGlow 2.8s ease-in-out infinite;}",
    "html.nd-rv-live button[data-action=\"submit-booking\"]:not(:disabled):active{transform:scale(.98);}",
    "html.nd-rv-live button[data-action=\"submit-booking\"]:disabled{background:linear-gradient(135deg,#A78BFA,#C4B5FD) !important;color:#FFFFFF !important;opacity:.75 !important;border:none !important;box-shadow:none !important;}",
    "@keyframes ndRvGlow{0%,100%{box-shadow:0 16px 30px -10px rgba(255,94,58,.5);}50%{box-shadow:0 18px 38px -8px rgba(255,94,58,.75);}}",

    /* Başarı kartı */
    "html.nd-rv-live .nd-rv-main-card .card{border-radius:18px !important;}",

    /* Alt klinik kartı — zümrüt-turkuaz degrade + beyaz buton */
    "html.nd-rv-live .nd-rv-loc-card{background:linear-gradient(135deg,#10B981,#0D9488 55%,#0891B2) !important;border:none !important;border-radius:20px !important;box-shadow:0 16px 32px -16px rgba(16,185,129,.55) !important;padding:16px !important;}",
    "html.nd-rv-live .nd-rv-loc-card p{color:#FFFFFF !important;font-weight:700 !important;}",
    "html.nd-rv-live .nd-rv-loc-card p:first-child{font-size:13px !important;}",
    "html.nd-rv-live .nd-rv-loc-card a,html.nd-rv-live .nd-rv-loc-card a.btn-primary{background:#FFFFFF !important;color:#0F766E !important;border-radius:12px !important;font-weight:800 !important;padding:11px !important;display:inline-block;text-align:center;}",

    /* Alt menü Randevu sekmesi renkli hap */
    "html.nd-rv-live #navbar .navbtn.active{background:linear-gradient(135deg,#EDE9FE,#E0F2FE);border-radius:14px;color:#4F46E5 !important;font-weight:800 !important;padding-left:10px;padding-right:10px;}",

    "@media (prefers-reduced-motion: reduce){html.nd-rv-live button[data-action=\"submit-booking\"]:not(:disabled){animation:none !important;}}"
  ].join("\n");

  function injectCss() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement("style");
    st.id = STYLE_ID;
    st.type = "text/css";
    st.appendChild(document.createTextNode(CSS));
    (document.head || document.documentElement).appendChild(st);
  }

  function tagOrClear(selector, cls, active) {
    var list = document.querySelectorAll(selector);
    for (var i = 0; i < list.length; i++) {
      if (active) list[i].classList.add(cls);
      else list[i].classList.remove(cls);
    }
  }

  function sync() {
    var screenEl = document.getElementById("screen");
    var hourSelect = document.getElementById("rv-saat-sec");
    var dateInput = document.getElementById("f-date");
    var onBooking = !!(screenEl && hourSelect && dateInput && screenEl.contains(hourSelect));

    document.documentElement.classList.toggle("nd-rv-live", onBooking);
    var clsList = ["nd-rv-fam-card", "nd-rv-main-card", "nd-rv-guest-card", "nd-rv-loc-card", "nd-rv-time-field"];
    if (!onBooking || !screenEl) {
      for (var c = 0; c < clsList.length; c++) tagOrClear("#screen ." + clsList[c], clsList[c], false);
      return;
    }

    // Sadece Randevu ekranı içindeki doğru kartları işaretle
    var cards = screenEl.querySelectorAll(".card");
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      el.classList.toggle("nd-rv-main-card", !!(dateInput && el.contains(dateInput) && el.querySelector('[data-action="submit-booking"]')));
      var txt = el.textContent || "";
      el.classList.toggle("nd-rv-fam-card", txt.indexOf("Randevu kimin için") !== -1 || !!el.querySelector('input[name="booking-hasta"]'));
      el.classList.toggle("nd-rv-guest-card", txt.indexOf("Misafir olarak") !== -1);
      var isLoc = txt.indexOf("Kliniğimiz") !== -1 && !!el.querySelector('a[target="_blank"]');
      el.classList.toggle("nd-rv-loc-card", isLoc);
    }

    if (hourSelect) {
      var f = hourSelect.closest(".field");
      if (f) f.classList.add("nd-rv-time-field");
    }

    // Aile radio seçimleri
    var radios = screenEl.querySelectorAll('input[name="booking-hasta"]');
    for (var r = 0; r < radios.length; r++) {
      var lbl = radios[r].closest("label");
      if (lbl) lbl.classList.toggle("nd-rv-picked", !!radios[r].checked);
    }

    // Seçilen saat pill biçimi
    var timePs = screenEl.querySelectorAll('.nd-rv-time-field p');
    for (var t = 0; t < timePs.length; t++) {
      if ((timePs[t].textContent || "").indexOf("Seçilen saat") === 0) timePs[t].classList.add("rv-saat-pill");
    }
  }

  injectCss();
  sync();
  setInterval(sync, 450);

  if (typeof MutationObserver !== "undefined") {
    var mo = new MutationObserver(function () { sync(); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
