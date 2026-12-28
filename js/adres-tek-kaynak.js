/* =====================================================================
   NUR DİŞ & DENTAL KLİNİK — Tek Resmi Adres & Yol Tarifi v1
   Dosya: js/adres-tek-kaynak.js
   • Adres metnini her yerde vergi levhası (LEVHA_ADRES) olarak sabitler.
   • Hasta konumu (konumLinki) düğmesi/WhatsApp bağlantısını doğrulanmış
     Google İşletme Profili YOL TARİFİNE (Place ID) bağlar.
   • Google yorum bağlantılarını (CID) değiştirmez.
   ===================================================================== */
(function () {
  "use strict";
  var YEDEK_ADRES = "Yenikent, 9124 Sk. Beylerbeyi Plaza No: 2 G, 47400 Kızıltepe/Mardin"; /* v147: tek adres (js/vergi-kunye.js KLINIK_ADRES ile aynı) */
  var YEDEK_DIR = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent("Diş Hekimi RAMAZAN DAĞ, Kızıltepe") + "&destination_place_id=ChIJI59H7XyBCkARTUE39QYHs10";

  function levha() {
    try { if (typeof window.LEVHA_ADRES === "string" && window.LEVHA_ADRES.trim()) return window.LEVHA_ADRES.trim(); } catch (e) {}
    try { if (typeof LEVHA_ADRES !== "undefined" && LEVHA_ADRES) return String(LEVHA_ADRES); } catch (e) {}
    return YEDEK_ADRES;
  }
  function yolUrl() {
    try {
      if (typeof window.klinikYolTarifiLinki === "function" && !window.klinikYolTarifiLinki.__ndDirWrap) {
        return window.klinikYolTarifiLinki();
      }
    } catch (e) {}
    return YEDEK_DIR;
  }

  function bagla() {
    if (typeof window.vergiKunyeOku === "function" && !window.vergiKunyeOku.__ndDirWrap) {
      var oV = window.vergiKunyeOku;
      var wV = function () {
        var o = {}, k = {};
        try { k = oV.apply(this, arguments) || {}; } catch (e) {}
        for (var a in k) o[a] = k[a];
        o.adres = levha();
        return o;
      };
      wV.__ndDirWrap = true; window.vergiKunyeOku = wV;
    }
    if (typeof window.klinikKonumAyar === "function" && !window.klinikKonumAyar.__ndDirWrap) {
      var oK = window.klinikKonumAyar;
      var wK = function () {
        var o = {}, k = {};
        try { k = oK.apply(this, arguments) || {}; } catch (e) {}
        for (var a in k) o[a] = k[a];
        o.adres = levha();
        return o;
      };
      wK.__ndDirWrap = true; window.klinikKonumAyar = wK;
    }
    if (typeof window.konumLinki === "function" && !window.konumLinki.__ndDirWrap) {
      var wL = function () { return yolUrl(); };
      wL.__ndDirWrap = true; window.konumLinki = wL;
    }
    if (typeof window.konumKisa === "function" && !window.konumKisa.__ndDirWrap) {
      var wS = function () { return levha(); };
      wS.__ndDirWrap = true; window.konumKisa = wS;
    }
  }

  bagla();
  var i = 0, t = setInterval(function () { bagla(); if (++i > 200) clearInterval(t); }, 250);
  window.addEventListener("nurdis-moduller-hazir", bagla);
})();
