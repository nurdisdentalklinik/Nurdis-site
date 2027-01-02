/* =====================================================================
   DİŞ HEKİMİ RAMAZAN DAĞ — ANA SAYFA VİTRİNİ (v137)
   =====================================================================
   KULLANICI İSTEĞİ: "Burayı biraz daha ilgi çekici yapabilir misin?"
   (Ana sayfadaki rakam bandı ve "Neden Diş Hekimi Ramazan Dağ?" bölümü.)

   NE DEĞİŞTİ
   • Emoji simgeler (🧴 🕐 👨‍⚕️ ⚡ 🛡️ 📷 ⭐) kaldırıldı. Yerlerine gerçekçi
     3D görseller (vitrin/ klasörü) geldi; hekim kartında Dt. Ramazan
     DAĞ'ın GERÇEK fotoğrafı var.
   • Rakam bandının üstünden 3D azı dişi taşar. Rakamlar ekrana girince
     sayarak yükselir, altlarındaki göstergeler dolar.
     Animasyon yalnızca İLK görüşte oynar; ekran yeniden çizilince
     (render) tekrar etmez.
   • "6 Gün Açık" göstergesinde bugünün günü işaretlenir.
   • "Çalışma Saatleri" kartı TÜRKİYE SAATİNE göre şu an açık mı kapalı
     mı olduğunu, sonraki kapanış/açılış saatini gösterir. 30 sn'de bir
     tazelenir; bugünün satırı kalın yazılır.
   • Hekim kartından profile, "Aynı Gün Muayene" kartından aramaya gidilir.
   • Cihazda "hareketi azalt" açıksa hiçbir animasyon oynamaz.

   NASIL BAĞLI
   • index.html'de core.js'ten ÖNCE "defer" ile yüklenir; core.js ana
     sayfayı İLK çizimde yeni bölümle çizer (eski/yeni geçişi görünmez).
   • core.js → vitrinBandHTML(stats) ve vitrinNedenHTML() çağırır.
     Bu dosya yüklenemezse core.js eski bandı çizer (güvenli geri dönüş).
   • CSP: satır içi <script> yok. Stil, style-src 'unsafe-inline' izniyle
     <style id="vt-stil"> olarak eklenir.
   • Çeviri: her yazı ayrı bir öğede durur; i18n.js sözlüğü (v137
     girdileri) ceviriUygula() ile çevirir.
   ===================================================================== */
(function () {
  "use strict";

  var W = window;
  var TEL = "tel:+905051050302";
  // Google yorumları bağlantısı; yol tarifi/harita bağlantıları ayrı kalır.
  var GOOGLE_YORUMLAR = 'https://www.google.com/search?sca_esv=02e1602d6eaec3b4&authuser=0&biw=392&bih=714&sxsrf=AKL5yDgAdaoYyAvJyj--VMtrp6S4-RDa6g:1798570508533&q=di%C5%9F+hekimi+ramazan+da%C4%9F+k%C4%B1z%C4%B1ltepe+yorumlar%C4%B1&uds=AE2AFgbf06ZzDvczg9XBG5Z3qflXwwYnBKarETEvAi5A8HYsH1LmV0fOc9VXz3Av3KhqrLT8hjO0t1jFzYNooUx6nJBp3vlAfgcWo3Z6mM683Kbuk0uTU-K0QA7sUPv8v7hlh0U2-aZPMUYRAt4eGvD-cMy7K45emTJx7iXy6SzGRPcYCsLZhnSR3Z_8DbgjnTfGVuaU9OKVouVAZ5vvWTPEZsfFC3HN8g76rSGT79FuM7bHSrHJLuXEpAQhsjIv4zF6KmiZdnhuRRAJmxErFM120R2mbSV3Z-VJGagmAvmpKDfRosNBeZ4Ci_aZQzdN_jrD8LwPwoIM-FXiaog2lo-UDjvHzTSCCijrcJv3vOHIIzMQ6vaVmvLdSJciKxXtA4rTWHgNZxDI&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95c_nRGlQQ82oqjXRbX3uIMhOLRDFmY6Kuz5GwdjQhjP70YMlcxVRtdsraBK8b010HvTmILYDdAdgUNNgib1UWufw0gT-6zXEaoCoAOpNLoj6YYjT3RoMBQkz-CCAPZ0jvGPRkNNw%3D&sa=X&ved=2ahUKEwiCno6ipfmYAxX-UMMIHfVDPNYQxKsJKAN6BAgSEAE&ictx=1&stq=1&cs=1&lei=DAI0a4LoH_6hjfYP9YfxsQ0';

  /* Çalışma saatleri — Türkiye saati, gece yarısından itibaren DAKİKA.
     0 = Pazar … 6 = Cumartesi. Saatler değişirse YALNIZCA burası
     güncellenir: kart satırları ve "şu an açık" durumu buradan üretilir. */
  var SAATLER = {
    1: [540, 1080], 2: [540, 1080], 3: [540, 1080], 4: [540, 1080], 5: [540, 1080],
    6: [600, 840]
  };
  var GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

  /* Görsel yolları. Önizleme sayfası W.VITRIN_GORSELLER ile değiştirebilir. */
  var GORSEL = {
    dis: "vitrin/logo-dis.webp",   /* v161: klinik logosu (RD dişi) — icon-512.png'den arka planı ayrılmış */
    hijyen: "vitrin/hijyen.webp",
    saat: "vitrin/saat.webp",
    acil: "vitrin/acil.webp",
    yildiz: "vitrin/yildiz.webp",
    hekim: "vitrin/hekim.webp",
    ekip: "foto/klinik-ekip.webp",
    tedavi: "foto/klinik-tedavi.webp"
  };
  function gorsel(ad) {
    var m = W.VITRIN_GORSELLER;
    return (m && m[ad]) || GORSEL[ad];
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function hhmm(dk) { return pad(Math.floor(dk / 60)) + ":" + pad(dk % 60); }
  function aralik(a) { return hhmm(a[0]) + "–" + hhmm(a[1]); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var hareketAz = false;
  try { hareketAz = W.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  var canli = !hareketAz && "IntersectionObserver" in W && "MutationObserver" in W;

  /* Bölüm daha önce canlandıysa (veya animasyon kapalıysa) son haliyle çizilir. */
  function hazirMi(ad) { return !canli || !!(W.__vtGoruldu && W.__vtGoruldu[ad]); }

  /* ---------------- Türkiye saati ve açık/kapalı durumu ---------------- */

  function trSaat() {
    var d = new Date();
    try {
      var p = {};
      new Intl.DateTimeFormat("en-US", {
        timeZone: "Europe/Istanbul", weekday: "short", hour: "numeric", minute: "numeric", hour12: false
      }).formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
      var g = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
      if (g != null) return { gun: g, dk: (parseInt(p.hour, 10) % 24) * 60 + parseInt(p.minute, 10) };
    } catch (e) {}
    return { gun: d.getDay(), dk: d.getHours() * 60 + d.getMinutes() };
  }

  function durum() {
    var t = trSaat(), b = SAATLER[t.gun];
    if (b && t.dk >= b[0] && t.dk < b[1]) return { acik: true, ek: ["Kapanış", hhmm(b[1])] };
    if (b && t.dk < b[0]) return { acik: false, ek: ["Açılış", "Bugün", hhmm(b[0])] };
    for (var i = 1; i <= 7; i++) {
      var g = (t.gun + i) % 7;
      if (SAATLER[g]) return { acik: false, ek: ["Açılış", i === 1 ? "Yarın" : GUNLER[g], hhmm(SAATLER[g][0])] };
    }
    return { acik: false, ek: [] };
  }
  function durumAnahtar(d) { return (d.acik ? "1|" : "0|") + d.ek.join("|"); }
  function durumSinif(d) { return "vt-durum vt-durum--" + (d.acik ? "acik" : "kapali"); }
  function durumIc(d) {
    return '<b><span class="vt-nokta" aria-hidden="true"></span><span>' + (d.acik ? "Şu an açık" : "Şu an kapalı") + "</span></b>" +
      '<span class="vt-durum-ek">' + d.ek.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join(" ") + "</span>";
  }
  function durumHTML() {
    var d = durum();
    return '<p class="' + durumSinif(d) + '" data-vt-durum="' + esc(durumAnahtar(d)) + '">' + durumIc(d) + "</p>";
  }

  /* ---------------- 1) RAKAM BANDI ---------------- */

  function olcerHTML(s, hedef, on, son, bugun) {
    var tip = s.olcer || (on === "%" || son === "%" ? "cubuk" : s.tr === "Gün Açık" ? "gun" : "parca");
    var h = "", i;
    if (tip === "cubuk") {
      h = '<i style="--i:0"></i>';
    } else if (tip === "gun") {
      /* Pazartesi → Pazar: kapalı gün sönük, bugün halkalı */
      for (i = 1; i <= 7; i++) {
        var g = i % 7, c = [];
        if (!SAATLER[g]) c.push("vt-bos");
        if (g === bugun) c.push("vt-bugun");
        h += '<i style="--i:' + (i - 1) + '"' + (c.length ? ' class="' + c.join(" ") + '"' : "") + "></i>";
      }
    } else {
      for (i = 0; i < Math.max(1, Math.min(hedef, 12)); i++) h += '<i style="--i:' + i + '"></i>';
    }
    return '<div class="vt-olcer vt-olcer--' + tip + '" aria-hidden="true">' + h + "</div>";
  }

  function vitrinBandHTML(stats) {
    var bugun = trSaat().gun;
    var kutular = (stats || []).map(function (s, i) {
      var m = String(s.n).match(/^(\D*)(\d+)(\D*)$/);
      var on = m ? m[1] : "", hedef = m ? parseInt(m[2], 10) : 0, son = m ? m[3] : "";
      var sayac = m ? ' data-vt-hedef="' + hedef + '" data-vt-on="' + esc(on) + '" data-vt-son="' + esc(son) + '"' : "";
      return '<div class="vt-kutu" style="--s:' + i + '">' +
        '<p class="vt-sayi"><span aria-hidden="true"' + sayac + ">" + esc(s.n) + '</span><span class="vt-gizli">' + esc(s.n) + "</span></p>" +
        '<p class="vt-etiket">' + esc(s.tr) + "</p>" +
        (s.en ? '<p class="vt-etiket-en">' + esc(s.en) + "</p>" : "") +
        olcerHTML(s, hedef, on, son, bugun) +
        "</div>";
    }).join("");

    return `
    <section class="vt-band mb5${hazirMi("band") ? " vt-hazir" : ""}" data-vt-izle="band" aria-labelledby="vt-band-baslik">
      <div class="vt-band-zemin" aria-hidden="true"></div>
      <div class="vt-band-logo" aria-hidden="true">
        <span class="vt-band-hale"></span>
        <img class="vt-band-dis" src="${gorsel("dis")}" alt="" width="96" height="152" loading="lazy" decoding="async" />
        <i class="vt-pirilti" style="--x:6%;--y:10%;--g:0s"></i><i class="vt-pirilti" style="--x:88%;--y:4%;--g:1.1s"></i><i class="vt-pirilti" style="--x:96%;--y:46%;--g:2.2s"></i>
      </div>
      <div class="vt-band-ust">
        <p class="vt-band-konum">Kızıltepe · Mardin</p>
        <h2 id="vt-band-baslik" class="vt-band-baslik">Rakamlarla Diş Hekimi Ramazan Dağ</h2>
        <p class="vt-band-alt">Kliniğimizi birkaç rakamla tanıyın.</p>
      </div>
      <div class="vt-kutular">${kutular}</div>
    </section>`;
  }

  /* ---------------- 2) NEDEN DİŞ HEKİMİ RAMAZAN DAĞ? ---------------- */

  var TELEFON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';

  function vitrinNedenHTML() {
    var gun = trSaat().gun;
    var satir = gun === 0 ? 2 : gun === 6 ? 1 : 0;
    var bugun = function (i) { return satir === i ? ' class="vt-bugun"' : ""; };
    var yorum = GOOGLE_YORUMLAR;

    return `
    <section class="card vt-neden mb5${hazirMi("neden") ? " vt-hazir" : ""}" data-vt-izle="neden" aria-labelledby="vt-neden-baslik">
      <h2 id="vt-neden-baslik" class="vt-neden-baslik">Neden Diş Hekimi Ramazan Dağ?</h2>

      <div class="vt-kartlar">
        <article class="vt-kart" style="--s:0">
          <span class="vt-simge-kap"><img class="vt-simge" src="${gorsel("hijyen")}" alt="" width="60" height="60" loading="lazy" decoding="async" /></span>
          <h3>Hijyen &amp; Sterilizasyon</h3>
          <p>Her hasta için tek kullanımlık malzeme; aletler otoklavda steril edilir.</p>
        </article>

        <article class="vt-kart" style="--s:1">
          <span class="vt-simge-kap"><img class="vt-simge" src="${gorsel("saat")}" alt="" width="60" height="60" loading="lazy" decoding="async" /></span>
          <h3>Çalışma Saatleri</h3>
          ${durumHTML()}
          <ul class="vt-saatler">
            <li${bugun(0)}><span>Hafta içi</span><span dir="ltr">${aralik(SAATLER[1])}</span></li>
            <li${bugun(1)}><span>Cumartesi</span><span dir="ltr">${aralik(SAATLER[6])}</span></li>
            <li${bugun(2)}><span>Pazar kapalı</span></li>
          </ul>
        </article>

        <article class="vt-kart" style="--s:2">
          <img class="vt-simge vt-simge--foto" src="${gorsel("hekim")}" alt="Dt. Ramazan DAĞ" width="54" height="54" loading="lazy" decoding="async" />
          <h3>Hekim</h3>
          <p><span class="vt-ad">Dt. Ramazan DAĞ</span><span class="vt-satir">Çukurova Üniv. Diş Hek.</span><span class="vt-satir">5 yıl klinik deneyim</span></p>
          <span class="vt-bosluk"></span>
          <button type="button" class="vt-bag" data-action="goto" data-screen="doctors"><span>Profili gör</span><span aria-hidden="true">→</span></button>
        </article>

        <article class="vt-kart" style="--s:3">
          <span class="vt-simge-kap"><img class="vt-simge" src="${gorsel("acil")}" alt="" width="60" height="60" loading="lazy" decoding="async" /></span>
          <h3>Aynı Gün Muayene</h3>
          <p>Diş ağrısı, diş iltihabı veya şişlikte aynı gün muayene için arayın.</p>
          <a class="vt-bag" href="dis-agrisi-iltihabi.html"><span>Ne yapmalıyım?</span><span aria-hidden="true">→</span></a>
          <span class="vt-bosluk"></span>
          <a class="vt-ara" href="${TEL}">${TELEFON_SVG}<span>Hemen ara</span></a>
        </article>
      </div>

      ${klinikFotolarHTML()}

      <a class="vt-google" href="${esc(yorum)}" target="_blank" rel="noopener">
        <img src="${gorsel("yildiz")}" alt="" width="30" height="30" loading="lazy" decoding="async" />
        <span>Google'da değerlendir / yorumları gör</span>
      </a>
    </section>`;
  }

  // Görseller yalnızca yönetici tarafından yayınlanan genel içerikten gelir.
  function klinikFotolarHTML() {
    var photos = (W.__klinikFotolar || []).filter(function (src) {
      return typeof src === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src) && src.length <= 300000;
    }).slice(0, 4);
    if (!photos.length) return "";
    return '<div class="vt-fotolar" aria-label="Klinikten fotoğraflar">' + photos.map(function(src, i) {
      return '<figure style="--s:' + (i + 4) + '"><img src="' + esc(src) + '" alt="Klinikten fotoğraf ' + (i + 1) + '" loading="lazy" decoding="async" /></figure>';
    }).join('') + '</div><p class="vt-not">Kliniğimizden kareler</p>';
  }

  /* ---------------- 3) STİL ---------------- */

  var CSS = `
.vt-gizli{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;}

/* Rakam bandı */
.vt-band{position:relative;margin-top:44px;border-radius:22px;padding:18px 14px 14px;color:#fff;isolation:isolate;}
.vt-band-zemin{position:absolute;inset:0;z-index:-1;border-radius:inherit;overflow:hidden;
  background:radial-gradient(120% 85% at 88% 0%,rgba(41,190,214,.75) 0%,rgba(41,190,214,0) 58%),linear-gradient(155deg,#08495A 0%,#0B6E86 48%,#0E93AC 100%);
  box-shadow:0 22px 44px -22px rgba(6,64,80,.75),inset 0 1px 0 rgba(255,255,255,.2);}
.vt-band-zemin::after{content:"";position:absolute;top:-30%;bottom:-30%;left:-70%;width:45%;
  background:linear-gradient(100deg,rgba(255,255,255,0),rgba(255,255,255,.17),rgba(255,255,255,0));transform:skewX(-18deg);}
.vt-band.vt-acik .vt-band-zemin::after{animation:vt-parilti 1.7s .25s ease-out both;}
@keyframes vt-parilti{to{left:135%;}}
/* v161: yüzen diş = klinik logosu (RD). Logodaki altın parıltı: arkada nefes alan hâle + küçük ışıltılar */
.vt-band-logo{position:absolute;top:-56px;inset-inline-end:10px;width:96px;pointer-events:none;animation:vt-suzul 6s ease-in-out infinite;}
.vt-band-dis{position:relative;display:block;width:100%;height:auto;
  filter:drop-shadow(0 0 10px rgba(255,218,140,.55)) drop-shadow(0 16px 14px rgba(3,38,48,.5));}
.vt-band-hale{position:absolute;left:50%;top:36%;width:175%;aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%);
  background:radial-gradient(circle,rgba(255,232,165,.62) 0%,rgba(255,214,120,.26) 34%,rgba(255,214,120,0) 66%);animation:vt-hale 4.5s ease-in-out infinite;}
@keyframes vt-hale{0%,100%{opacity:.7;transform:translate(-50%,-50%) scale(.92);}50%{opacity:1;transform:translate(-50%,-50%) scale(1.05);}}
.vt-pirilti{position:absolute;left:var(--x);top:var(--y);width:14px;height:14px;margin:-7px 0 0 -7px;opacity:0;
  background:radial-gradient(circle,#fff 0 22%,#FFE7A8 40%,rgba(255,231,168,0) 72%);
  clip-path:polygon(50% 0,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0 50%,40% 40%);animation:vt-pirilti 3.3s ease-in-out infinite;animation-delay:var(--g);}
@keyframes vt-pirilti{0%,100%{opacity:0;transform:scale(.3) rotate(0);}45%{opacity:1;transform:scale(1) rotate(45deg);}70%{opacity:0;transform:scale(.4) rotate(90deg);}}
@keyframes vt-suzul{0%,100%{transform:translateY(0) rotate(-5deg);}50%{transform:translateY(-6px) rotate(2deg);}}
.vt-band-ust{padding-inline-end:108px;min-height:80px;}
.vt-band-konum{margin:0;font-size:10.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#9EE3F1;}
.vt-band-baslik{margin:3px 0 0;font-family:'Manrope',sans-serif;font-size:21px;font-weight:800;line-height:1.15;color:#fff;}
.vt-band-alt{margin:5px 0 0;font-size:12.5px;line-height:1.45;color:#CDEEF6;}
.vt-kutular{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px;}
.vt-kutu{position:relative;border-radius:16px;padding:13px 12px 12px;
  background:linear-gradient(180deg,rgba(255,255,255,.15),rgba(255,255,255,.06));border:1px solid rgba(255,255,255,.2);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 10px 20px -16px rgba(0,0,0,.6);
  transition:opacity .5s ease,transform .5s cubic-bezier(.2,.8,.2,1);transition-delay:calc(var(--s) * 80ms);}
.vt-sayi{margin:0;font-family:'Manrope',sans-serif;font-size:31px;font-weight:800;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:#fff;
  text-shadow:0 2px 10px rgba(0,40,52,.35);}
.vt-etiket{margin:8px 0 0;font-size:13px;font-weight:700;line-height:1.25;color:#E8F8FC;}
.vt-etiket-en{margin:2px 0 0;font-size:10.5px;color:#9FD4E3;}
.vt-olcer{display:flex;gap:3px;height:6px;margin-top:11px;}
.vt-olcer i{position:relative;flex:1;border-radius:4px;background:rgba(255,255,255,.16);overflow:hidden;}
.vt-olcer i::after{content:"";position:absolute;inset:0;border-radius:inherit;transform-origin:left center;
  background:linear-gradient(180deg,#F4FDFF 0%,#86DCEE 100%);box-shadow:0 0 8px rgba(134,220,238,.8);
  transition:transform .35s ease-out;transition-delay:calc(var(--i) * 80ms + 160ms);}
[dir="rtl"] .vt-olcer i::after{transform-origin:right center;}
[dir="rtl"] .vt-bag span[aria-hidden]{display:inline-block;transform:scaleX(-1);}
.vt-olcer--cubuk i::after{transition-duration:1.25s;transition-timing-function:cubic-bezier(.25,.8,.25,1);}
.vt-olcer i.vt-bos{background:transparent;box-shadow:inset 0 0 0 1px rgba(255,255,255,.28);}
.vt-olcer i.vt-bos::after{display:none;}
.vt-olcer--gun{height:7px;}
.vt-olcer i.vt-bugun{overflow:visible;box-shadow:0 0 0 2px #0B6E86,0 0 0 3.5px #fff;}
.vt-js .vt-band:not(.vt-hazir):not(.vt-acik) .vt-kutu{opacity:0;transform:translateY(12px);}
.vt-js .vt-band:not(.vt-hazir):not(.vt-acik) .vt-olcer i::after{transform:scaleX(0);}

/* Neden Diş Hekimi Ramazan Dağ? */
.card.vt-neden{padding:18px 14px 14px;}
.vt-neden-baslik{margin:0 0 12px;font-family:'Manrope',sans-serif;font-size:19px;font-weight:800;color:var(--ink,#173c30);}
.vt-kartlar{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.vt-kart{position:relative;display:flex;flex-direction:column;align-items:flex-start;min-width:0;
  background:#fff;border:1px solid #D4E9DD;border-radius:16px;padding:12px 12px 13px;
  box-shadow:0 1px 0 #fff inset,0 12px 24px -18px rgba(16,70,50,.45);
  transition:opacity .55s ease,transform .55s cubic-bezier(.2,.8,.2,1);transition-delay:calc(var(--s) * 90ms);}
.vt-kart h3{margin:8px 0 4px;font-family:'Manrope',sans-serif;font-size:14px;font-weight:800;line-height:1.25;color:#173c30;}
.vt-kart p{margin:0;font-size:12px;line-height:1.5;color:#3D5E51;}
.vt-simge-kap{display:grid;place-items:center;width:62px;height:62px;border-radius:18px;
  background:radial-gradient(circle at 50% 36%,#FFFFFF 0%,#EFF8F3 52%,#D9EEE3 100%);
  box-shadow:inset 0 1px 0 #fff,inset 0 -3px 8px rgba(16,90,60,.08),0 9px 16px -10px rgba(16,70,50,.5);}
.vt-simge{display:block;width:56px;height:56px;object-fit:contain;mix-blend-mode:multiply;}
.vt-simge--foto{width:56px;height:56px;object-fit:cover;border-radius:50%;mix-blend-mode:normal;
  box-shadow:0 0 0 3px #fff,0 0 0 4px #CDE5D8,0 8px 16px -6px rgba(16,70,50,.45);}
.vt-simge-kap,.vt-simge--foto{transition:transform .65s cubic-bezier(.34,1.56,.64,1);transition-delay:calc(var(--s) * 90ms + 140ms);}
.vt-ad{display:block;font-weight:800;color:#173c30;}
.vt-satir{display:block;}
.vt-bosluk{flex:1 0 10px;}
.vt-durum{display:flex;flex-direction:column;gap:1px;width:100%;box-sizing:border-box;margin:2px 0 8px !important;padding:6px 8px;border-radius:10px;font-size:11.5px !important;line-height:1.35 !important;}
.vt-durum b{display:flex;align-items:center;gap:6px;font-weight:800;}
.vt-durum-ek{padding-inline-start:14px;font-size:11px;}
.vt-durum--acik{background:#E2F4E9;color:#17663A !important;}
.vt-durum--kapali{background:#FBEAE8;color:#9C2B22 !important;}
.vt-nokta{flex:none;width:8px;height:8px;border-radius:50%;background:currentColor;}
.vt-durum--acik .vt-nokta{animation:vt-nabiz 1.8s ease-out infinite;}
@keyframes vt-nabiz{0%{box-shadow:0 0 0 0 rgba(23,102,58,.5);}100%{box-shadow:0 0 0 7px rgba(23,102,58,0);}}
.vt-saatler{list-style:none;width:100%;margin:0;padding:0;font-size:11px;color:#3D5E51;}
.vt-saatler span:last-child{white-space:nowrap;}
.vt-saatler li{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 6px;padding:4px 0;border-top:1px dashed #D6E8DE;}
.vt-saatler li:first-child{border-top:0;}
.vt-saatler li.vt-bugun{font-weight:800;color:#173c30;}
a.vt-bag{text-decoration:none;}
.vt-bag{display:inline-flex;align-items:center;gap:5px;min-height:36px;margin:0;padding:0;border:0;background:none;
  font:inherit;font-size:12.5px;font-weight:800;color:#0B6E86;cursor:pointer;}
.vt-ara{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;min-height:40px;padding:0 10px;border-radius:11px;box-sizing:border-box;
  background:linear-gradient(135deg,#E53935,#FF6F00);color:#fff;font-size:12.5px;font-weight:800;text-decoration:none;
  box-shadow:0 8px 16px -8px rgba(229,57,53,.7);}
.vt-fotolar{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;}
.vt-fotolar figure{position:relative;margin:0;aspect-ratio:4/5;overflow:hidden;border-radius:14px;background:#D9EAE2;
  box-shadow:0 12px 24px -18px rgba(16,70,50,.55);
  transition:opacity .6s ease,transform .6s cubic-bezier(.2,.8,.2,1);transition-delay:calc(var(--s) * 90ms);}
.vt-fotolar img{display:block;width:100%;height:100%;object-fit:cover;transition:transform 1.8s cubic-bezier(.2,.8,.2,1);transition-delay:calc(var(--s) * 90ms);}
.vt-fotolar figcaption{position:absolute;left:0;right:0;bottom:0;padding:26px 10px 9px;font-size:12px;font-weight:800;color:#fff;
  background:linear-gradient(180deg,rgba(5,32,25,0),rgba(5,32,25,.75));}
.vt-not{margin:7px 0 0;text-align:center;font-size:11px;color:#4F7A63;}
.vt-google{display:flex;align-items:center;justify-content:center;gap:8px;min-height:46px;margin-top:12px;padding:0 12px;
  background:#fff;border:1px solid #CDE5D8;border-radius:12px;text-decoration:none;font-size:12.5px;font-weight:800;color:#1B5E3A;}
.vt-google img{width:30px;height:30px;object-fit:contain;mix-blend-mode:multiply;}
.vt-js .vt-neden:not(.vt-hazir):not(.vt-acik) .vt-kart,
.vt-js .vt-neden:not(.vt-hazir):not(.vt-acik) .vt-fotolar figure{opacity:0;transform:translateY(16px);}
.vt-js .vt-neden:not(.vt-hazir):not(.vt-acik) .vt-simge-kap,
.vt-js .vt-neden:not(.vt-hazir):not(.vt-acik) .vt-simge--foto{transform:scale(.5) rotate(-10deg);}
.vt-js .vt-neden:not(.vt-hazir):not(.vt-acik) .vt-fotolar img{transform:scale(1.14);}

@media (min-width:768px){
  .vt-kutular,.vt-kartlar{grid-template-columns:repeat(4,1fr);}
  .vt-band-logo{width:112px;top:-68px;inset-inline-end:24px;}
  .vt-band-ust{min-height:92px;padding-inline-end:140px;}
  .vt-fotolar figure{aspect-ratio:16/9;}
}
@media (prefers-reduced-motion:reduce){
  .vt-band-logo,.vt-band-hale,.vt-durum--acik .vt-nokta,.vt-band.vt-acik .vt-band-zemin::after{animation:none;}
  .vt-pirilti{display:none;}
  .vt-band *,.vt-neden *{transition:none !important;}
}`;

  if (!document.getElementById("vt-stil")) {
    var stil = document.createElement("style");
    stil.id = "vt-stil";
    stil.textContent = CSS;
    (document.head || document.documentElement).appendChild(stil);
  }

  /* ---------------- 4) CANLANDIRMA ---------------- */

  function say(el) {
    var hedef = parseInt(el.getAttribute("data-vt-hedef"), 10) || 0;
    var on = el.getAttribute("data-vt-on") || "", son = el.getAttribute("data-vt-son") || "";
    var sure = 900 + Math.min(hedef, 12) * 45, bas = 0;
    function kare(t) {
      if (!bas) bas = t;
      var k = Math.min(1, (t - bas) / sure);
      el.textContent = on + Math.round(hedef * (1 - Math.pow(1 - k, 3))) + son;
      if (k < 1 && el.isConnected) requestAnimationFrame(kare);
    }
    el.textContent = on + "0" + son;
    requestAnimationFrame(kare);
  }

  function ac(el) {
    W.__vtGoruldu = W.__vtGoruldu || {};
    W.__vtGoruldu[el.getAttribute("data-vt-izle")] = true;
    el.classList.add("vt-acik");
    Array.prototype.forEach.call(el.querySelectorAll("[data-vt-hedef]"), say);
  }

  if (canli) {
    document.documentElement.classList.add("vt-js");
    var izlenen = [], bekliyor = false, kapi = false;

    /* Sayfa açılırken üstteki parçalar (PWA kartı, ücretsiz muayene düğmesi…)
       modüller yüklendikçe eklenir; bant bir an görünür alana girip animasyon
       kimse görmeden bitiyordu (ölçüldü). Bu yüzden canlandırma kullanıcı İLK
       KEZ kaydırınca (ya da yüklemeden 1,2 sn sonra) başlar ve bölüm en az
       150 ms görünür kalmalıdır. */
    var gorunur = function (el) {
      var r = el.getBoundingClientRect();
      return el.isConnected && r.top < innerHeight * 0.85 && r.bottom > innerHeight * 0.1;
    };
    var izleyici = new IntersectionObserver(function (girdiler) {
      girdiler.forEach(function (g) { if (g.isIntersecting && kapi) dene(g.target); });
    }, { rootMargin: "0px 0px -15% 0px" });
    var dene = function (el) {
      setTimeout(function () {
        if (!kapi || el.classList.contains("vt-acik") || !gorunur(el)) return;
        izleyici.unobserve(el);
        ac(el);
      }, 150);
    };
    var kapiyiAc = function () {
      if (kapi) return;
      kapi = true;
      izlenen.forEach(function (el) { if (gorunur(el)) dene(el); });
    };
    addEventListener("scroll", kapiyiAc, { passive: true, once: true });
    var yuklendi = function () { setTimeout(kapiyiAc, 1200); };
    if (document.readyState === "complete") yuklendi(); else addEventListener("load", yuklendi);

    var bagla = function () {
      bekliyor = false;
      /* render() eski düğümleri attı: onları izlemeyi bırak (bellek sızmasın) */
      izlenen = izlenen.filter(function (el) {
        if (el.isConnected) return true;
        izleyici.unobserve(el);
        return false;
      });
      Array.prototype.forEach.call(document.querySelectorAll("[data-vt-izle]:not([data-vt-bagli])"), function (el) {
        el.setAttribute("data-vt-bagli", "1");
        if (el.classList.contains("vt-hazir")) return;
        izlenen.push(el);
        izleyici.observe(el);
      });
    };
    new MutationObserver(function () {
      if (!bekliyor) { bekliyor = true; requestAnimationFrame(bagla); }
    }).observe(document.documentElement, { childList: true, subtree: true });
    bagla();
    /* Önizleme/test: beklemeden başlat */
    W.vitrinBasla = kapiyiAc;
  }

  /* Açık/kapalı durumu: sayfa açık kaldıkça kendini tazeler. */
  setInterval(function () {
    var els = document.querySelectorAll("[data-vt-durum]");
    if (!els.length) return;
    var d = durum(), anahtar = durumAnahtar(d);
    Array.prototype.forEach.call(els, function (el) {
      if (el.getAttribute("data-vt-durum") === anahtar) return;
      el.setAttribute("data-vt-durum", anahtar);
      el.className = durumSinif(d);
      el.innerHTML = durumIc(d);
      if (typeof W.ceviriUygula === "function") { try { W.ceviriUygula(el); } catch (e) {} }
    });
  }, 30000);

  W.vitrinBandHTML = vitrinBandHTML;
  W.vitrinNedenHTML = vitrinNedenHTML;
  /* Önizleme/test: animasyonu yeniden oynatmak için */
  W.vitrinSifirla = function () { W.__vtGoruldu = {}; };
})();
