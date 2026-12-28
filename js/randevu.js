/* =========================================================
   NUR DİŞ — RANDEVU — 24 saat, misafir randevu, yönetim
   app.js'ten bölündü · index.html yükleme sırası önemli
========================================================= */

/* =========================================================
   NUR DİŞ — RANDEVU YÖNETİM SİSTEMİ v9
   • Misafir randevu (giriş gerekmez)
   • Randevu sonrası WhatsApp konum mesajı
   • Yönetici paneli: düzenle, sil, ara, mesaj at, konum gönder
   • Durum takibi (bekliyor / geldi / gelmedi / iptal)
========================================================= */

/* ---------------- KLİNİK KONUM ---------------- */

const KLINIK_KONUM = {
  /* Adres vergi levhasından okunur (tek kaynak: js/vergi-kunye.js) */
  get adres() {
    try {
      if (typeof vergiKunyeOku === "function") return vergiKunyeOku().adres;
    } catch (e) {}
    return "Yenikent, 9124 Sk. Beylerbeyi Plaza No: 2 G, 47400 Kızıltepe/Mardin";
  },
  /* v100: kliniğin TAM koordinatı — tek kaynak js/vergi-kunye.js */
  get lat() {
    try { if (typeof KLINIK_LAT === "number") return KLINIK_LAT; } catch (e) {}
    return 37.2282399;
  },
  get lon() {
    try { if (typeof KLINIK_LON === "number") return KLINIK_LON; } catch (e) {}
    return 40.6265552;
  },
  telefon: "05051050302"
};

function klinikKonumAyar() {
  const k = Object.assign({}, KLINIK_KONUM, state.konumAyar || {});
  /* v145: Adres ve konum sabit (Google İşletme Profili); kayıtlı eski konum ayarı bunları değiştiremez. */
  k.adres = KLINIK_KONUM.adres; k.lat = KLINIK_KONUM.lat; k.lon = KLINIK_KONUM.lon;
  return k;
}

/* Google Maps konum linki */
function konumLinki() {
  /* v144: Doğrulanmış Google İşletme Profili (yol tarifi + yorumlar). Tek kaynak: js/vergi-kunye.js */
  if (typeof klinikHaritaLinki === "function") return klinikHaritaLinki();
  return "https://maps.google.com/?cid=6751747992823742797";
}

/* Konumun kısa önizlemesi */
function konumKisa() {
  const k = klinikKonumAyar();
  return k.adres || "Yenikent, 9124 Sk. Beylerbeyi Plaza No: 2 G, 47400 Kızıltepe/Mardin";
}

/* ---------------- RANDEVU DURUMLARI ---------------- */

const RANDEVU_DURUM = {
  bekliyor: { ad: "Bekliyor", renk: "#1565C0", bg: "#E3F2FD", ikon: "🕐" },
  onaylandi: { ad: "Onaylandı", renk: "#2E7D32", bg: "#E8F5E9", ikon: "✅" },
  geldi: { ad: "Geldi", renk: "#00695C", bg: "#E0F2F1", ikon: "🟢" },
  gelmedi: { ad: "Gelmedi", renk: "#C62828", bg: "#FFEBEE", ikon: "🔴" },
  iptal: { ad: "İptal", renk: "#757575", bg: "#F5F5F5", ikon: "⚪" }
};

function randevuDurum(r) {
  return RANDEVU_DURUM[r.status] || RANDEVU_DURUM.bekliyor;
}

/* Randevu zamanı geçti mi */
function randevuGecti(r) {
  const d = new Date((r.date || "") + "T" + (r.time || "23:59"));
  return d < new Date();
}

/* Yaklaşma durumu (bugün / yarın / geçmiş) */
function randevuYakinlik(r) {
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  const d = new Date(r.date + "T00:00:00");
  const gun = Math.round((d - bugun) / 86400000);
  if (gun < 0) return { gun, etiket: Math.abs(gun) + " gün önce", renk: "#999" };
  if (gun === 0) return { gun, etiket: "BUGÜN", renk: "#C62828" };
  if (gun === 1) return { gun, etiket: "Yarın", renk: "#E65100" };
  if (gun <= 7) return { gun, etiket: gun + " gün sonra", renk: "#F9A825" };
  return { gun, etiket: gun + " gün sonra", renk: "#2E7D32" };
}

/* ---------------- RANDEVU MESAJLARI ---------------- */

const RANDEVU_MSG = {
  onay:
`İyi günler Sayın {ad}

Randevunuz oluşturuldu ✓

📅 Tarih: {tarih}
🕐 Saat: {saat}
🏥 Nur Diş & Dental Klinik

📍 Konumumuz: {konum}

Randevunuzu iptal etmek veya değiştirmek için bize yazabilirsiniz.`,

  hatirlatma:
`İyi günler Sayın {ad}

Yarın saat {saat} randevunuzu hatırlatmak isteriz.

📅 {tarih}
📍 {konum}

Nur Diş & Dental Klinik`,

  konum:
`Nur Diş & Dental Klinik konumumuz 📍

{adres}

Haritada açmak için: {konum}

Randevu için bize yazabilirsiniz.`,

  iptal:
`Sayın {ad}

{saat} saatindeki randevunuz iptal edilmiştir.

Yeni randevu için bize yazabilirsiniz.

Nur Diş & Dental Klinik`,

  tesekkur:
`Sayın {ad}

Bugün kliniğimizi tercih ettiğiniz için teşekkür ederiz 🤍

Kontrol randevunuzu planlamak için bize yazabilirsiniz.

Nur Diş & Dental Klinik`
};

function randevuMesaj(tip, r) {
  const ozel = (state.randevuSablon || {})[tip];
  let m = (ozel && ozel.trim()) ? ozel : RANDEVU_MSG[tip];
  const k = klinikKonumAyar();
  let tarih = r.date || "";
  try {
    tarih = new Date(r.date + "T00:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long" });
  } catch (e) {}
  m = m.replace(/\{ad\}/g, r.name || "hastamız")
       .replace(/\{saat\}/g, r.time || "")
       .replace(/\{tarih\}/g, tarih)
       .replace(/\{konum\}/g, konumLinki())
       .replace(/\{adres\}/g, k.adres || "")
       .replace(/\{islem\}/g, r.service || "Muayene");
  return m;
}

/* =========================================================
   MİSAFİR RANDEVU — randevu ekranı (v148: canlı tasarım)
   ---------------------------------------------------------
   Kullanıcı: "Burayı daha canlı renkli yapar mısın, hiç ilgi çekici değil."
   • Renkli başlık, 3D takvim, güven rozetleri
   • 3 adımlı ilerleme (Gün · Saat · Bilgiler); yazdıkça güncellenir
   • Gün kartları (14 gün) + takvimden başka gün
   • Saat kartları (sabah / öğleden sonra / akşam; gece-acil açılır) + dakika kartları
   • Fotoğraflı hekim kartları, hızlı not etiketleri; emoji yok
   İŞLEYİŞ AYNI: state.bookingForm, state.rvSaatGrup, state.rvDakika;
   kimlikler f-date, f-name, f-phone, f-note, f-kvkk; data-action="submit-booking".
   Mesai saatleri yalnızca görsel ipucudur; talep her saate açıktır (eski davranış).
========================================================= */
const RVX_MESAI = { 1: [9, 18], 2: [9, 18], 3: [9, 18], 4: [9, 18], 5: [9, 18], 6: [10, 14] };
const RVX_SAAT_GRUPLARI = [
  { ad: "Sabah", sinif: "sabah", saatler: [7, 8, 9, 10, 11] },
  { ad: "Öğleden sonra", sinif: "ogle", saatler: [12, 13, 14, 15, 16, 17] },
  { ad: "Akşam", sinif: "aksam", saatler: [18, 19, 20, 21] },
  { ad: "Gece · acil", sinif: "gece", saatler: [22, 23, 0, 1, 2, 3, 4, 5, 6], gece: true }
];
const RVX_NOTLAR = ["Diş ağrısı", "Diş eti kanaması", "Kırık diş", "Kontrol", "İmplant bilgisi", "Çocuğum için"];
let _rvxOdak = null, _rvxKonfeti = "";

function rvxGunNesne(iso) { const p = String(iso || "").split("-").map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1); }
function rvxIso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function rvxYerel() {
  const dil = typeof dilGetir === "function" ? dilGetir() : "tr";
  return { tr: "tr-TR", en: "en-GB", ar: "ar", de: "de-DE", es: "es-ES" }[dil] || "tr-TR";
}
function rvxBicim(d, secenek) {
  try { return new Intl.DateTimeFormat(rvxYerel(), secenek).format(d); } catch (e) { return d.toLocaleDateString("tr-TR", secenek); }
}
function rvxTarihYazi(iso) { return rvxBicim(rvxGunNesne(iso), { weekday: "long", day: "numeric", month: "long" }); }
function rvxMesaiDisi(iso, saat) {
  if (!iso) return false;
  const m = RVX_MESAI[rvxGunNesne(iso).getDay()];
  return !m || saat < m[0] || saat >= m[1];
}
/* Buton etkinliğiyle aynı kural (ekran.js refreshDisabled) */
function rvxDurum(f) {
  const tamam = { gun: !!f.date, saat: !!f.time, bilgi: !!(f.name && f.phone) };
  const eksik = [];
  if (!f.date) eksik.push("gün");
  if (!f.time) eksik.push("saat");
  if (!f.name) eksik.push("ad soyad");
  if (!f.phone) eksik.push("telefon");
  return { tamam, eksik, oran: (tamam.gun + tamam.saat + tamam.bilgi) / 3 };
}
function rvxEksikHTML(d) {
  if (!d.eksik.length) return '<span class="rvx-hazir">Her şey hazır</span>';
  return '<span>Eksik:</span> ' + d.eksik.map(x => "<b>" + x + "</b>").join('<span aria-hidden="true">, </span>');
}

function renderBookingV2() {
  const f = state.bookingForm;
  rvxStilEkle();
  requestAnimationFrame(rvxSonrasi);

  const seciliSaatGrubu = state.rvSaatGrup != null ? String(state.rvSaatGrup).padStart(2, "0") : (f.time ? f.time.slice(0, 2) : "");
  const seciliDakika = state.rvDakika != null ? state.rvDakika : (f.time ? f.time.slice(3, 5) : "");
  const saatNo = seciliSaatGrubu === "" ? null : Number(seciliSaatGrubu);
  const gece = saatNo != null && (saatNo >= 22 || saatNo < 7);
  const misafir = !(state.user && !state.user.isGuest);
  const durum = rvxDurum(f);
  const canSubmit = f.date && f.time && f.name && f.phone;
  const bugun = rvxIso(new Date());
  const pazar = f.date && !RVX_MESAI[rvxGunNesne(f.date).getDay()];

  /* Gün kartları: bugünden itibaren 14 gün */
  const gunKartlari = Array.from({ length: 14 }, (_, i) => {
    const d = rvxGunNesne(bugun); d.setDate(d.getDate() + i);
    const iso = rvxIso(d), sec = f.date === iso, kapali = !RVX_MESAI[d.getDay()];
    const ad = i === 0 ? "Bugün" : i === 1 ? "Yarın" : rvxBicim(d, { weekday: "short" });
    return `<button type="button" class="rvx-gun${sec ? " rvx-secili" : ""}${kapali ? " rvx-kapali" : ""}" data-rv="tarih" data-deger="${iso}" aria-pressed="${sec}">
      <span class="rvx-gun-ad">${escapeHtml(ad)}</span><span class="rvx-gun-no">${d.getDate()}</span><span class="rvx-gun-ay">${escapeHtml(rvxBicim(d, { month: "short" }))}</span>${kapali ? '<span class="rvx-gun-etiket">kapalı</span>' : ""}
    </button>`;
  }).join("");

  /* Saat kartları */
  const geceGrubu = RVX_SAAT_GRUPLARI[RVX_SAAT_GRUPLARI.length - 1];
  const geceSecili = saatNo != null && geceGrubu.saatler.includes(saatNo);
  const geceAcik = !!state.rvxGeceAcik || geceSecili;
  const saatGruplari = RVX_SAAT_GRUPLARI.filter(g => !g.gece || geceAcik).map(g => `
      <div class="rvx-saat-grup rvx-${g.sinif}">
        <p class="rvx-grup-ad"><i aria-hidden="true"></i><span>${g.ad}</span></p>
        <div class="rvx-saatler" role="group" aria-label="${escapeAttr(g.ad)}">${g.saatler.map(h => {
          const x = String(h).padStart(2, "0"), sec = x === seciliSaatGrubu, disi = rvxMesaiDisi(f.date, h);
          return `<button type="button" class="rvx-saat${sec ? " rvx-secili" : ""}${disi ? " rvx-disi" : ""}" data-rv="saat" data-deger="${x}" aria-pressed="${sec}">${x}</button>`;
        }).join("")}</div>
      </div>`).join("");
  const geceDugme = geceSecili ? "" :
    `<button type="button" class="rvx-gece-ac" data-rv="gece" aria-expanded="${geceAcik}">${geceAcik ? "Gece saatlerini gizle" : "Gece / acil saatleri göster"}</button>`;
  const dakikalar = ["00", "15", "30", "45"].map(x => {
    const sec = x === seciliDakika && seciliSaatGrubu !== "";
    return `<button type="button" class="rvx-dk${sec ? " rvx-secili" : ""}" data-rv="dakika" data-deger="${x}" aria-pressed="${sec}"${seciliSaatGrubu === "" ? " disabled" : ""}>${seciliSaatGrubu === "" ? ":" + x : seciliSaatGrubu + ":" + x}</button>`;
  }).join("");

  /* Hekim kartları */
  const dr = doktorlar();
  const hekimler = dr.length ? [{ id: "", ad: "Fark etmez", alt: "Uygun hekim atanır", foto: "icon-192.png" }].concat(
    dr.map(d => ({ id: d.id, ad: ((d.unvan || "") + " " + (d.adSoyad || "")).trim(), alt: (d.uzmanliklar || [])[0] || "", foto: d.foto || "" }))) : [];
  const hekimHTML = hekimler.length ? `
    <section class="rvx-kart rvx-k-hekim" aria-labelledby="rvx-b-hekim">
      <div class="rvx-kart-bas"><h2 id="rvx-b-hekim"><span>Hekim tercihi</span> <small>isteğe bağlı</small></h2></div>
      <div class="rvx-hekimler" role="group" aria-labelledby="rvx-b-hekim">${hekimler.map(h => {
        const sec = (f.doctor || "") === h.id;
        const harf = (h.ad.replace(/^(Dt\.|Dr\.|Uzm\.|Prof\.)\s*/i, "").charAt(0) || "?").toLocaleUpperCase("tr-TR");
        const avatar = h.foto ? `<img class="rvx-hekim-foto" src="${escapeAttr(h.foto)}" alt="" loading="lazy" />` : `<span class="rvx-hekim-foto rvx-harf">${escapeHtml(harf)}</span>`;
        return `<button type="button" class="rvx-hekim${sec ? " rvx-secili" : ""}" data-rv="hekim" data-deger="${escapeAttr(h.id)}" aria-pressed="${sec}">${avatar}<span class="rvx-hekim-ad">${escapeHtml(h.ad)}</span>${h.alt ? `<span class="rvx-hekim-alt">${escapeHtml(h.alt)}</span>` : ""}</button>`;
      }).join("")}</div>
    </section>` : "";

  /* Hızlı not etiketleri */
  const notlar = String(f.note || "").split(",").map(s => s.trim());
  const notCipleri = RVX_NOTLAR.map(n => {
    const var_ = notlar.includes(n);
    return `<button type="button" class="rvx-not-cip${var_ ? " rvx-secili" : ""}" data-rv="not" data-deger="${escapeAttr(n)}" aria-pressed="${var_}">${escapeHtml(n)}</button>`;
  }).join("");

  const yolTarifi = typeof klinikYolTarifiLinki === "function" ? klinikYolTarifiLinki() : konumLinki();
  const tarif = typeof KLINIK_TARIF !== "undefined" ? KLINIK_TARIF : "Kızıltepe Devlet Hastanesi karşısı";

  let statusHtml = "";
  if (state.bookingStatus === "done" && state.lastBooking) {
    const b = state.lastBooking;
    const anahtar = String(b.createdAt || "") + b.date + b.time;
    const konfeti = _rvxKonfeti !== anahtar;
    _rvxKonfeti = anahtar;
    const renkler = ["#FF8A00", "#FF3D71", "#8B5CF6", "#14B8A6", "#FACC15", "#3B82F6"];
    statusHtml = `<div class="rvx-basari" role="status">
      ${konfeti ? `<div class="rvx-konfeti" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--g:${(i % 6) * 0.08}s;--k:${renkler[i % renkler.length]}"></i>`).join("")}</div>` : ""}
      <img class="rvx-basari-simge" src="assets/randevu/onay-3d.webp" alt="" width="84" height="84" />
      <h3>Randevunuz oluşturuldu</h3>
      <p class="rvx-basari-zaman">${accTarihTR(b.date)} · ${escapeHtml(b.time)}</p>
      <p>Randevu detaylarını ve konumumuzu WhatsApp'ınıza gönderelim mi?</p>
      <a href="${waLink(b.phone, randevuMesaj("onay", b))}" target="_blank" rel="noopener" class="rvx-btn rvx-btn-wa">WhatsApp'a gönder</a>
      <a href="${yolTarifi}" target="_blank" rel="noopener" class="rvx-btn rvx-btn-konum">Yol tarifini aç</a>
    </div>`;
  }
  if (state.bookingStatus === "error") statusHtml = `<p class="status-err rvx-hata" role="alert">Kaydedilemedi, lütfen tekrar deneyin.</p>`;
  if (state.bookingStatus === "done_offline") statusHtml = `<div class="rvx-uyari-kutu" role="status">
      <span>Randevunuz alındı ancak şu an sunucuya iletilemedi. Kliniğe ulaştığında bilgilendirileceksiniz.</span> <b>Kayıt cihazınızda güvende.</b>
    </div>`;

  return `
    <div class="topbar rvx-hero">
      <div class="topbar-inner">
        <img src="icon-192.png" class="logo-badge-img" alt="Nur Diş logo" />
        <div class="rvx-hero-metin">
          <p class="eyebrow">Nur Diş &amp; Dental Klinik</p>
          <h1 class="title">Randevu Al</h1>
          <p class="subtitle">Giriş yapmadan, 1 dakikada.</p>
        </div>
        <span class="rvx-hero-gorsel" aria-hidden="true"><img src="assets/randevu/takvim-3d.webp" alt="" width="76" height="76" /></span>
      </div>
      <div class="rvx-rozetler">
        <span class="rvx-rozet"><i aria-hidden="true"></i><span>İlk muayene ücretsiz</span></span>
        <span class="rvx-rozet"><i aria-hidden="true"></i><span>Aynı gün acil muayene</span></span>
        ${misafir ? '<span class="rvx-rozet"><i aria-hidden="true"></i><span>Hesap gerekmez</span></span>' : ""}
      </div>
      ${scallop()}
    </div>
    <div class="content rvx">
      <div class="rvx-ilerleme" id="rvx-ilerleme">
        <ol class="rvx-adimlar" aria-label="Randevu adımları">
          <li class="rvx-adim${durum.tamam.gun ? " rvx-tamam" : ""}" data-adim="gun"><span class="rvx-adim-no" aria-hidden="true">1</span><span>Tarih</span></li>
          <li class="rvx-adim${durum.tamam.saat ? " rvx-tamam" : ""}" data-adim="saat"><span class="rvx-adim-no" aria-hidden="true">2</span><span>Saat</span></li>
          <li class="rvx-adim${durum.tamam.bilgi ? " rvx-tamam" : ""}" data-adim="bilgi"><span class="rvx-adim-no" aria-hidden="true">3</span><span>Bilgiler</span></li>
        </ol>
        <div class="rvx-cubuk" aria-hidden="true"><i style="width:${Math.round(durum.oran * 100)}%"></i></div>
      </div>

      <div class="rvx-hizmet">
        <img src="vitrin/dis-3d.webp" alt="" width="40" height="52" />
        <span class="rvx-hizmet-metin"><span class="rvx-hizmet-ad">Diş muayenesi</span><span class="rvx-hizmet-alt">Ağız içi kontrol ve size özel tedavi planı</span></span>
        <span class="rvx-ucretsiz">Ücretsiz</span>
      </div>

      ${(typeof aileSeciciHTML === "function") ? aileSeciciHTML() : ""}

      <section class="rvx-kart rvx-k-gun" aria-labelledby="rvx-b-gun">
        <div class="rvx-kart-bas"><span class="rvx-no" aria-hidden="true">1</span><h2 id="rvx-b-gun">Gün seçin</h2></div>
        <div class="rvx-gunler" role="group" aria-labelledby="rvx-b-gun">${gunKartlari}</div>
        <div class="rvx-takvim"><label for="f-date">Başka bir gün</label><input class="input rvx-tarih" type="date" id="f-date" value="${escapeAttr(f.date)}" min="${bugun}" /></div>
        ${pazar ? '<p class="rvx-not-kutu rvx-not-gun">Pazar günü kliniğimiz kapalıdır; talebiniz klinik tarafından değerlendirilecektir.</p>' : ""}
      </section>

      <section class="rvx-kart rvx-k-saat" aria-labelledby="rvx-b-saat">
        <div class="rvx-kart-bas"><span class="rvx-no" aria-hidden="true">2</span><h2 id="rvx-b-saat">Saat seçin</h2><img class="rvx-bas-simge" src="vitrin/saat.webp" alt="" width="38" height="38" /></div>
        ${saatGruplari}
        ${geceDugme}
        <p class="rvx-grup-ad rvx-dk-bas"><span>Dakika</span></p>
        <div class="rvx-dakikalar" role="group" aria-label="Dakika">${dakikalar}</div>
        ${f.date ? '<p class="rvx-ipucu">Soluk saatler mesai dışıdır; talebiniz klinik tarafından değerlendirilir.</p>' : ""}
        ${gece ? '<p class="rvx-not-kutu rvx-not-gece"><b>Gece / acil saat</b> <span>Randevu talebiniz klinik tarafından değerlendirilecektir.</span></p>' : ""}
        ${f.date ? `<div class="rvx-ozet" aria-live="polite"><img src="vitrin/saat.webp" alt="" width="40" height="40" /><span><b>${escapeHtml(rvxTarihYazi(f.date))}</b><span class="rvx-ozet-saat">${f.time ? escapeHtml(f.time) : "Saat seçin"}</span></span></div>` : ""}
      </section>

      ${hekimHTML}

      <section class="rvx-kart rvx-k-bilgi" aria-labelledby="rvx-b-bilgi">
        <div class="rvx-kart-bas"><span class="rvx-no" aria-hidden="true">3</span><h2 id="rvx-b-bilgi">Bilgileriniz</h2></div>
        ${typeof gvTuzakAlani === "function" ? gvTuzakAlani() : ""}
        <label class="rvx-alan" for="f-name"><img class="rvx-alan-simge" src="assets/hasta-simge/kisi.webp" alt="" /><span class="rvx-alan-ic"><span class="rvx-alan-ad">Ad Soyad</span><input class="rvx-input" id="f-name" autocomplete="name" placeholder="Adınız Soyadınız" value="${escapeAttr(f.name)}" /></span></label>
        <label class="rvx-alan" for="f-phone"><img class="rvx-alan-simge" src="assets/hasta-simge/telefon.webp" alt="" /><span class="rvx-alan-ic"><span class="rvx-alan-ad">Telefon</span><input class="rvx-input" id="f-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="05xx xxx xx xx" value="${escapeAttr(f.phone)}" /></span></label>
        <label class="rvx-alan" for="f-note"><img class="rvx-alan-simge" src="assets/hasta-simge/dis.webp" alt="" /><span class="rvx-alan-ic"><span class="rvx-alan-ad">Not (isteğe bağlı)</span><input class="rvx-input" id="f-note" placeholder="Örn: diş ağrım var" value="${escapeAttr(f.note || "")}" /></span></label>
        <div class="rvx-not-cipler" role="group" aria-label="Hızlı not">${notCipleri}</div>
        <label class="rvx-kvkk">
          <input type="checkbox" id="f-kvkk" ${f.kvkk ? "checked" : ""} />
          <img src="icon-kvkk.webp" alt="" width="34" height="34" />
          <span>
            <b>Kişisel verilerimin işlenmesine açık rıza veriyorum (isteğe bağlı).</b><br/>
            Randevu ve tedavi amacıyla ad, telefon ve sağlık bilgilerimin
            <button type="button" data-action="goto" data-screen="kvkk" class="rvx-bag">KVKK Aydınlatma Metni</button>
            kapsamında işlenmesini kabul ediyorum.
          </span>
        </label>
      </section>

      <div class="rvx-gonder">
        <p class="rvx-eksik" id="rvx-eksik" aria-live="polite">${rvxEksikHTML(durum)}</p>
        <button class="btn-primary rvx-onay" data-action="submit-booking" ${!canSubmit || state.bookingStatus === "saving" ? "disabled" : ""}>
          <span>${state.bookingStatus === "saving" ? "Kaydediliyor…" : "Randevuyu Onayla"}</span>
        </button>
        ${statusHtml}
      </div>

      <section class="rvx-klinik">
        <img class="rvx-klinik-foto" src="foto/klinik-ekip.webp" alt="Nur Diş klinik ekibi tedavi sırasında" loading="lazy" />
        <div class="rvx-klinik-metin">
          <p class="rvx-klinik-bas">Kliniğimiz</p>
          <p class="rvx-klinik-adres">${escapeHtml(konumKisa())}</p>
          <p class="rvx-klinik-tarif">${escapeHtml(tarif)}</p>
          <a href="${yolTarifi}" target="_blank" rel="noopener" class="rvx-btn rvx-btn-konum">Yol tarifi</a>
        </div>
      </section>

      ${state.myAppointments.length ? `<p class="section-label">Bu oturumda aldığınız randevular</p>
      ${state.myAppointments.slice().reverse().map(a => {
        const d = rvxGunNesne(a.date);
        return `<div class="rvx-gecmis"><span class="rvx-gecmis-tarih"><b>${d.getDate() || ""}</b><span>${escapeHtml(rvxBicim(d, { month: "short" }))}</span></span>
          <span class="rvx-gecmis-metin"><b>${escapeHtml(a.name)}</b><span>${accTarihTR(a.date)} · ${escapeHtml(a.time)}</span></span></div>`;
      }).join("")}` : ""}
    </div>`;
}

/* Çizimden sonra: seçili günü ortala, tıklanan kartın odağını geri ver */
function rvxSonrasi() {
  if (typeof state === "undefined" || state.screen !== "booking") return;
  const serit = document.querySelector(".rvx-gunler"), sec = serit && serit.querySelector(".rvx-secili");
  if (serit && sec) {
    const a = serit.getBoundingClientRect(), b = sec.getBoundingClientRect();
    serit.scrollLeft += (b.left - a.left) - (serit.clientWidth - sec.offsetWidth) / 2;
  }
  if (_rvxOdak) {
    const el = document.querySelector(_rvxOdak);
    if (el) try { el.focus({ preventScroll: true }); } catch (e) {}
    _rvxOdak = null;
  }
}

/* Yazarken ilerleme ve eksik listesi (yeniden çizmeden) */
function rvxIlerlemeYenile() {
  const kok = document.getElementById("rvx-ilerleme");
  if (!kok) return;
  const d = rvxDurum(state.bookingForm || {});
  kok.querySelectorAll(".rvx-adim").forEach(li => li.classList.toggle("rvx-tamam", !!d.tamam[li.getAttribute("data-adim")]));
  const cubuk = kok.querySelector(".rvx-cubuk i");
  if (cubuk) cubuk.style.width = Math.round(d.oran * 100) + "%";
  const ek = document.getElementById("rvx-eksik");
  if (ek) {
    ek.innerHTML = rvxEksikHTML(d);
    if (typeof ceviriUygula === "function") { try { ceviriUygula(ek); } catch (e) {} }
  }
}

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-rv]") : null;
  if (!el || el.disabled || typeof state === "undefined" || state.screen !== "booking") return;
  const tur = el.getAttribute("data-rv"), deger = el.getAttribute("data-deger") || "";
  const f = state.bookingForm || (state.bookingForm = {});
  if (tur === "not") {
    const giris = document.getElementById("f-note");
    const parcalar = String(giris ? giris.value : (f.note || "")).split(",").map(s => s.trim()).filter(Boolean);
    const i = parcalar.indexOf(deger);
    if (i >= 0) parcalar.splice(i, 1); else parcalar.push(deger);
    f.note = parcalar.join(", ");
    if (giris) giris.value = f.note;
    el.classList.toggle("rvx-secili", i < 0);
    el.setAttribute("aria-pressed", String(i < 0));
    return;
  }
  if (tur === "tarih") {
    f.date = deger; state.bookingStatus = "idle";
  } else if (tur === "saat" || tur === "dakika") {
    const saat = tur === "saat" ? deger : (state.rvSaatGrup == null ? "" : String(state.rvSaatGrup).padStart(2, "0"));
    let dakika = tur === "dakika" ? deger : (state.rvDakika == null ? "" : String(state.rvDakika));
    if (tur === "saat" && !/^(?:00|15|30|45)$/.test(dakika)) dakika = "00"; // saat seçilince :00 hazır gelir
    const saatGecerli = /^(?:[01]\d|2[0-3])$/.test(saat), dakikaGecerli = /^(?:00|15|30|45)$/.test(dakika);
    state.rvSaatGrup = saatGecerli ? Number(saat) : null;
    state.rvDakika = dakikaGecerli ? dakika : null;
    f.time = saatGecerli && dakikaGecerli ? saat + ":" + dakika : "";
    state.bookingStatus = "idle";
  } else if (tur === "gece") {
    state.rvxGeceAcik = !state.rvxGeceAcik;
  } else if (tur === "hekim") {
    f.doctor = deger;
  } else {
    return;
  }
  const kacis = window.CSS && CSS.escape ? CSS.escape(deger) : deger.replace(/"/g, '\\"');
  _rvxOdak = '[data-rv="' + tur + '"]' + (tur === "gece" ? "" : '[data-deger="' + kacis + '"]');
  render();
});

document.addEventListener("input", function (e) {
  if (typeof state === "undefined" || state.screen !== "booking") return;
  const id = e.target && e.target.id;
  if (id === "f-name" || id === "f-phone") rvxIlerlemeYenile();
  if (id === "f-note") {
    const notlar = String(e.target.value || "").split(",").map(s => s.trim());
    document.querySelectorAll(".rvx-not-cip").forEach(c => {
      const var_ = notlar.includes(c.getAttribute("data-deger"));
      c.classList.toggle("rvx-secili", var_);
      c.setAttribute("aria-pressed", String(var_));
    });
  }
});

function rvxStilEkle() {
  if (document.getElementById("rvx-stil")) return;
  const st = document.createElement("style");
  st.id = "rvx-stil";
  st.textContent = `
.rvx-hero{background:radial-gradient(120% 90% at 100% 0%,rgba(255,138,0,.55) 0%,rgba(255,138,0,0) 55%),radial-gradient(90% 80% at 0% 100%,rgba(124,58,237,.38) 0%,rgba(124,58,237,0) 62%),linear-gradient(135deg,#0B6E86 0%,#0E93AC 46%,#14B8A6 100%);overflow:hidden;}
.rvx-hero .topbar-inner{padding-inline-end:116px;}
.rvx-hero .subtitle{text-align:start;color:#E6FFFB;font-weight:600;}
.rvx-hero-gorsel{position:absolute;inset-inline-end:18px;top:20px;width:86px;height:86px;border-radius:26px;background:#fff;display:grid;place-items:center;box-shadow:0 18px 30px -14px rgba(3,40,48,.55),inset 0 -4px 10px rgba(11,110,134,.12);transform:rotate(-7deg);animation:rvx-suzul 5s ease-in-out infinite;}
.rvx-hero-gorsel img{width:76px;height:76px;object-fit:contain;}
@keyframes rvx-suzul{0%,100%{transform:translateY(0) rotate(-7deg);}50%{transform:translateY(-6px) rotate(-3deg);}}
.rvx-rozetler{display:flex;flex-wrap:wrap;gap:7px;padding:0 22px 18px;position:relative;}
.rvx-rozet{display:inline-flex;align-items:center;gap:7px;padding:7px 11px;border-radius:999px;background:rgba(255,255,255,.17);border:1px solid rgba(255,255,255,.38);color:#fff;font-size:12.5px;font-weight:700;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);}
.rvx-rozet i{width:8px;height:8px;border-radius:50%;background:#FFD166;box-shadow:0 0 0 3px rgba(255,209,102,.3);}
.rvx-rozet:nth-child(2) i{background:#FF8FAB;box-shadow:0 0 0 3px rgba(255,143,171,.3);}
.rvx-rozet:nth-child(3) i{background:#7CFFCB;box-shadow:0 0 0 3px rgba(124,255,203,.3);}
.rvx{color:#123a3a;}
.rvx-ilerleme{position:sticky;top:0;z-index:6;margin:0 -20px 12px;padding:10px 20px 10px;background:rgba(241,250,248,.94);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid rgba(11,110,134,.08);}
.rvx-adimlar{display:flex;gap:6px;list-style:none;margin:0;padding:0;}
.rvx-adim{flex:1;display:flex;align-items:center;justify-content:center;gap:7px;font-size:13px;font-weight:800;color:#5F7C82;}
.rvx-adim-no{position:relative;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:#fff;border:2px solid #CFE3E8;color:#5F7C82;font-size:12.5px;transition:background .3s,border-color .3s,color .3s;}
.rvx-adim.rvx-tamam{color:#0B6E86;}
.rvx-adim.rvx-tamam .rvx-adim-no{background:linear-gradient(135deg,#14B8A6,#0B6E86);border-color:transparent;color:transparent;}
.rvx-adim.rvx-tamam .rvx-adim-no::after{content:"";position:absolute;left:7px;top:7px;width:9px;height:5px;border:2.5px solid #fff;border-top:0;border-right:0;transform:rotate(-45deg);}
.rvx-cubuk{height:6px;border-radius:6px;background:#DCEBEF;margin-top:8px;overflow:hidden;}
.rvx-cubuk i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#FF8A00,#FF3D71,#8B5CF6);transition:width .5s cubic-bezier(.2,.8,.2,1);}
.rvx-hizmet{display:flex;align-items:center;gap:12px;padding:12px 14px;margin:0 0 14px;border-radius:20px;background:linear-gradient(135deg,#FFF4E6,#FFE8EF);border:1px solid #FFD8C2;}
.rvx-hizmet img{width:40px;height:52px;object-fit:contain;filter:drop-shadow(0 6px 8px rgba(120,60,20,.25));flex:none;}
.rvx-hizmet-metin{flex:1;min-width:0;}
.rvx-hizmet-ad{display:block;font-family:'Manrope',sans-serif;font-weight:800;font-size:15.5px;color:#6B2E12;}
.rvx-hizmet-alt{display:block;font-size:12.5px;line-height:1.4;color:#8A4B2D;margin-top:1px;}
.rvx-ucretsiz{flex:none;padding:6px 11px;border-radius:999px;background:linear-gradient(135deg,#22C55E,#16A34A);color:#fff;font-size:12.5px;font-weight:800;box-shadow:0 8px 14px -8px rgba(22,163,74,.8);}
.rvx-kart{position:relative;background:#fff;border:1px solid #E1EEF1;border-radius:22px;padding:18px 14px 16px;margin:0 0 14px;box-shadow:0 16px 30px -24px rgba(8,74,86,.55);overflow:hidden;}
.rvx-kart::before{content:"";position:absolute;inset:0 0 auto 0;height:5px;background:linear-gradient(90deg,#FF8A00,#FF3D71);}
.rvx-k-saat::before{background:linear-gradient(90deg,#12B5CB,#8B5CF6);}
.rvx-k-hekim::before{background:linear-gradient(90deg,#F59E0B,#14B8A6);}
.rvx-k-bilgi::before{background:linear-gradient(90deg,#14B8A6,#22C55E);}
.rvx-kim::before{background:linear-gradient(90deg,#8B5CF6,#EC4899);}
.rvx-kart-bas{display:flex;align-items:center;gap:10px;margin:0 0 12px;}
.rvx-kart-bas h2{margin:0;flex:1;font-family:'Manrope',sans-serif;font-size:17px;font-weight:800;color:#103a3a;}
.rvx-kart-bas h2 small{font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;font-weight:600;color:#6E8A90;}
.rvx-no{flex:none;width:30px;height:30px;border-radius:10px;display:grid;place-items:center;font-family:'Manrope',sans-serif;font-weight:800;font-size:15px;color:#fff;background:linear-gradient(135deg,#FF8A00,#FF3D71);box-shadow:0 8px 14px -8px rgba(255,61,113,.8);}
.rvx-k-saat .rvx-no{background:linear-gradient(135deg,#12B5CB,#8B5CF6);box-shadow:0 8px 14px -8px rgba(139,92,246,.8);}
.rvx-k-bilgi .rvx-no{background:linear-gradient(135deg,#14B8A6,#16A34A);box-shadow:0 8px 14px -8px rgba(22,163,74,.7);}
.rvx-bas-simge{width:38px;height:38px;object-fit:contain;flex:none;}
.rvx-gunler{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x proximity;margin:0 -14px;padding:10px 14px 10px;scrollbar-width:none;-webkit-overflow-scrolling:touch;}
.rvx-gunler::-webkit-scrollbar{display:none;}
.rvx-gun{position:relative;flex:0 0 64px;height:82px;scroll-snap-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:18px;border:1.5px solid #DDEBF0;background:linear-gradient(180deg,#FFFFFF,#F2F8FA);color:#123a3a;font:inherit;cursor:pointer;transition:transform .2s,box-shadow .2s;}
.rvx-gun-ad{font-size:12px;font-weight:700;color:#5F7C82;}
.rvx-gun-no{font-family:'Manrope',sans-serif;font-size:24px;font-weight:800;line-height:1.05;}
.rvx-gun-ay{font-size:11.5px;color:#6E8A90;}
.rvx-gun.rvx-kapali{background:linear-gradient(180deg,#FFFFFF,#FBF3F4);border-style:dashed;border-color:#F1C9CF;}
.rvx-gun-etiket{position:absolute;top:-8px;inset-inline-end:-4px;padding:2px 6px;border-radius:999px;background:#FFE1E6;color:#B4233C;font-size:10px;font-weight:800;}
.rvx-gun.rvx-secili{background:linear-gradient(150deg,#FF8A00 0%,#FF3D71 100%);border-color:transparent;color:#fff;transform:translateY(-3px);box-shadow:0 14px 22px -12px rgba(255,61,113,.85);}
.rvx-gun.rvx-secili .rvx-gun-ad,.rvx-gun.rvx-secili .rvx-gun-ay{color:rgba(255,255,255,.92);}
.rvx-takvim{display:flex;align-items:center;gap:10px;margin-top:4px;}
.rvx-takvim label{font-size:13px;font-weight:700;color:#0B6E86;white-space:nowrap;}
.rvx .rvx-tarih{flex:1;min-width:0;height:44px;border-radius:14px;border:1.5px solid #DDEBF0;background:#F7FBFC;padding:0 12px;font-size:15px;color:#123a3a;}
.rvx-saat-grup{margin:0 0 10px;}
.rvx-grup-ad{display:flex;align-items:center;gap:7px;margin:0 0 7px;font-size:12.5px;font-weight:800;color:#45636A;}
.rvx-grup-ad i{width:10px;height:10px;border-radius:50%;background:var(--rvx-c1);box-shadow:0 0 0 3px var(--rvx-c3);}
.rvx-saatler{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;}
.rvx-saat{height:44px;border-radius:13px;border:1.5px solid var(--rvx-c2);background:var(--rvx-c3);color:var(--rvx-c4);font:inherit;font-family:'Manrope',sans-serif;font-size:16px;font-weight:800;cursor:pointer;transition:transform .15s,box-shadow .2s;}
.rvx-saat.rvx-disi{background:#fff;border-style:dashed;opacity:.62;font-weight:700;}
.rvx-saat.rvx-secili{background:linear-gradient(140deg,var(--rvx-c1),var(--rvx-c5));border-color:transparent;color:#fff;opacity:1;box-shadow:0 10px 18px -10px var(--rvx-c1);transform:translateY(-2px);}
.rvx-sabah{--rvx-c1:#F59E0B;--rvx-c2:#FAD7A0;--rvx-c3:#FFF6E5;--rvx-c4:#92400E;--rvx-c5:#FF6A00;}
.rvx-ogle{--rvx-c1:#0EA5A4;--rvx-c2:#A6E6DF;--rvx-c3:#E8FAF7;--rvx-c4:#0F5F5A;--rvx-c5:#0B6E86;}
.rvx-aksam{--rvx-c1:#8B5CF6;--rvx-c2:#D9CCFF;--rvx-c3:#F4F0FF;--rvx-c4:#5B33C9;--rvx-c5:#6D28D9;}
.rvx-gece{--rvx-c1:#4F46E5;--rvx-c2:#CBD0FF;--rvx-c3:#EEF0FF;--rvx-c4:#3730A3;--rvx-c5:#1E1B4B;}
.rvx-gece-ac{display:block;width:100%;min-height:42px;margin:2px 0 12px;border-radius:13px;border:1.5px dashed #B8BEFF;background:#F5F6FF;color:#3730A3;font:inherit;font-size:13px;font-weight:800;cursor:pointer;}
.rvx-dk-bas{margin-top:4px;}
.rvx-dakikalar{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;}
.rvx-dk{height:48px;border-radius:14px;border:1.5px solid #CDEAF0;background:linear-gradient(180deg,#fff,#EEF9FB);color:#0B5563;font:inherit;font-family:'Manrope',sans-serif;font-size:16px;font-weight:800;cursor:pointer;}
.rvx-dk:disabled{opacity:.45;cursor:not-allowed;}
.rvx-dk.rvx-secili{background:linear-gradient(140deg,#12B5CB,#0B6E86);color:#fff;border-color:transparent;box-shadow:0 10px 18px -10px rgba(11,110,134,.9);}
.rvx-ipucu{margin:10px 0 0;font-size:12px;line-height:1.5;color:#5F7C82;}
.rvx-not-kutu{margin:10px 0 0;padding:10px 12px;border-radius:14px;font-size:12.5px;line-height:1.5;}
.rvx-not-gun{background:#FFF1F2;border:1px solid #FECDD3;color:#9F1239;}
.rvx-not-gece{background:#F3EEFF;border:1px solid #D9CCFF;color:#4C1D95;}
.rvx-ozet{display:flex;align-items:center;gap:12px;margin-top:14px;padding:10px 14px;border-radius:18px;background:linear-gradient(135deg,#0B6E86,#12B5CB 60%,#14B8A6);color:#fff;box-shadow:0 14px 24px -16px rgba(11,110,134,.9);}
.rvx-ozet img{width:40px;height:40px;border-radius:12px;background:#fff;object-fit:contain;padding:3px;flex:none;}
.rvx-ozet b{display:block;font-family:'Manrope',sans-serif;font-size:14.5px;}
.rvx-ozet-saat{display:block;font-family:'Manrope',sans-serif;font-size:21px;font-weight:800;letter-spacing:.02em;}
.rvx-hekimler{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;}
.rvx-hekim{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 8px;border-radius:18px;border:1.5px solid #E2EEF1;background:linear-gradient(180deg,#fff,#F6FAFB);font:inherit;color:#123a3a;cursor:pointer;text-align:center;}
.rvx-hekim-foto{width:56px;height:56px;border-radius:50%;object-fit:cover;object-position:center 22%;box-shadow:0 0 0 3px #fff,0 0 0 5px #E2EEF1;display:grid;place-items:center;}
.rvx-harf{background:linear-gradient(135deg,#F59E0B,#14B8A6);color:#fff;font-family:'Manrope',sans-serif;font-weight:800;font-size:22px;}
.rvx-hekim-ad{font-weight:800;font-size:13.5px;line-height:1.25;}
.rvx-hekim-alt{font-size:11.5px;line-height:1.3;color:#5F7C82;}
.rvx-hekim.rvx-secili{border-color:#F59E0B;background:linear-gradient(180deg,#FFFBEB,#FFF3D6);box-shadow:0 12px 20px -14px rgba(245,158,11,.9);}
.rvx-hekim.rvx-secili .rvx-hekim-foto{box-shadow:0 0 0 3px #fff,0 0 0 5px #F59E0B;}
.rvx-alan{display:flex;align-items:center;gap:12px;padding:8px 12px 8px 8px;margin:0 0 10px;border-radius:18px;border:1.5px solid #DDEBF0;background:#fff;transition:border-color .2s,box-shadow .2s;cursor:text;}
.rvx-alan:focus-within{border-color:#12B5CB;box-shadow:0 0 0 4px rgba(18,181,203,.18);}
.rvx-alan-simge{width:44px;height:44px;border-radius:14px;object-fit:cover;flex:none;}
.rvx-alan-ic{flex:1;min-width:0;display:flex;flex-direction:column;}
.rvx-alan-ad{font-size:12px;font-weight:800;color:#4A6A70;}
.rvx .rvx-input{width:100%;border:0;background:transparent;padding:2px 0 0;margin:0;font:inherit;font-size:16px;color:#0F2E2E;outline:none;min-height:28px;}
.rvx .rvx-input:focus{background:transparent;outline:none;}
.rvx .rvx-input::placeholder{color:#93A9AE;}
.rvx-not-cipler{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 12px;}
.rvx-not-cip{min-height:36px;padding:0 13px;border-radius:999px;border:1.5px solid #CDEBE4;background:#F0FBF8;color:#0F6B5F;font:inherit;font-size:13px;font-weight:700;cursor:pointer;}
.rvx-not-cip.rvx-secili{background:linear-gradient(135deg,#14B8A6,#0B6E86);border-color:transparent;color:#fff;}
.rvx-kvkk{display:flex;align-items:flex-start;gap:10px;padding:12px;border-radius:16px;background:linear-gradient(135deg,#F2FBF6,#EEF7FF);border:1px solid #CFE8DA;cursor:pointer;}
.rvx-kvkk input{width:20px;height:20px;margin:2px 0 0;flex:none;accent-color:#16A34A;}
.rvx-kvkk img{width:34px;height:34px;border-radius:10px;object-fit:cover;flex:none;}
.rvx-kvkk span{font-size:12px;line-height:1.55;color:#2F5B44;}
.rvx-bag{background:none;border:0;padding:0;color:#15803D;text-decoration:underline;font:inherit;font-weight:800;cursor:pointer;}
.rvx-gonder{margin:4px 0 16px;}
.rvx-eksik{margin:0 0 9px;text-align:center;font-size:13px;color:#5F7C82;}
.rvx-eksik b{color:#C2410C;font-weight:800;}
.rvx-hazir{color:#15803D;font-weight:800;}
.rvx .rvx-onay{position:relative;overflow:hidden;min-height:58px;border-radius:20px;background:linear-gradient(135deg,#FF8A00 0%,#FF3D71 100%);font-family:'Manrope',sans-serif;font-size:17.5px;font-weight:800;box-shadow:0 18px 30px -16px rgba(255,61,113,.85);}
.rvx .rvx-onay::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-60%;background:linear-gradient(100deg,rgba(255,255,255,0),rgba(255,255,255,.35),rgba(255,255,255,0));transform:skewX(-18deg);animation:rvx-parilti 2.8s ease-in-out infinite;}
.rvx .rvx-onay:disabled{background:linear-gradient(135deg,#C5D3D8,#AFC1C7);box-shadow:none;cursor:not-allowed;}
.rvx .rvx-onay:disabled::after{display:none;}
@keyframes rvx-parilti{0%,55%{left:-60%;}100%{left:130%;}}
.rvx-basari{position:relative;overflow:hidden;margin-top:14px;padding:18px 16px 16px;border-radius:22px;background:linear-gradient(160deg,#ECFDF3 0%,#FFFFFF 70%);border:1.5px solid #A7F3C6;text-align:center;}
.rvx-basari-simge{width:84px;height:84px;object-fit:contain;mix-blend-mode:multiply;animation:rvx-zipla .7s cubic-bezier(.3,1.6,.5,1) both;}
.rvx-basari h3{margin:6px 0 4px;font-family:'Manrope',sans-serif;font-size:20px;font-weight:800;color:#14532D;}
.rvx-basari-zaman{display:inline-block;margin:2px 0 10px;padding:6px 12px;border-radius:999px;background:#DCFCE7;color:#166534;font-weight:800;font-size:14px;}
.rvx-basari p{font-size:13px;color:#2F5B44;margin:0 0 10px;}
.rvx-btn{display:flex;align-items:center;justify-content:center;min-height:48px;padding:0 14px;border-radius:16px;font-weight:800;font-size:14.5px;text-decoration:none;color:#fff;margin-top:8px;}
.rvx-btn-wa{background:linear-gradient(135deg,#25D366,#16A34A);box-shadow:0 12px 20px -14px rgba(22,163,74,.9);}
.rvx-btn-konum{background:linear-gradient(135deg,#2563EB,#0B6E86);box-shadow:0 12px 20px -14px rgba(37,99,235,.9);}
.rvx-konfeti{position:absolute;inset:0;pointer-events:none;}
.rvx-konfeti i{position:absolute;top:-14px;left:var(--x);width:8px;height:12px;border-radius:2px;background:var(--k);animation:rvx-dus 1.7s ease-in var(--g) both;}
@keyframes rvx-dus{0%{transform:translateY(0) rotate(0);opacity:1;}100%{transform:translateY(280px) rotate(540deg);opacity:0;}}
@keyframes rvx-zipla{from{transform:scale(.3);opacity:0;}to{transform:scale(1);opacity:1;}}
.rvx-uyari-kutu{margin-top:12px;padding:12px 14px;border-radius:16px;background:#FFF8E1;border:1px solid #FDE68A;color:#854D0E;font-size:12.5px;line-height:1.5;}
.rvx-hata{padding:10px 12px;border-radius:14px;background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C;font-weight:700;}
.rvx-klinik{display:flex;gap:12px;align-items:stretch;padding:12px;margin:0 0 14px;border-radius:22px;background:#fff;border:1px solid #E1EEF1;box-shadow:0 16px 30px -24px rgba(8,74,86,.55);}
.rvx-klinik-foto{width:96px;min-height:118px;border-radius:16px;object-fit:cover;flex:none;}
.rvx-klinik-metin{flex:1;min-width:0;display:flex;flex-direction:column;}
.rvx-klinik-bas{margin:0;font-family:'Manrope',sans-serif;font-weight:800;font-size:15px;color:#103a3a;}
.rvx-klinik-adres{margin:3px 0 0;font-size:12.5px;line-height:1.45;color:#3E5F64;}
.rvx-klinik-tarif{margin:2px 0 6px;font-size:12px;font-weight:700;color:#0B6E86;}
.rvx-klinik .rvx-btn{margin-top:auto;min-height:42px;}
.rvx-gecmis{display:flex;align-items:center;gap:12px;padding:10px 12px;margin:0 0 8px;border-radius:16px;background:#fff;border:1px solid #E1EEF1;}
.rvx-gecmis-tarih{flex:none;width:46px;height:50px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(150deg,#FF8A00,#FF3D71);color:#fff;}
.rvx-gecmis-tarih b{font-family:'Manrope',sans-serif;font-size:18px;line-height:1;}
.rvx-gecmis-tarih span{font-size:10.5px;font-weight:700;}
.rvx-gecmis-metin b{display:block;font-size:13.5px;}
.rvx-gecmis-metin span{display:block;font-size:12px;color:#5F7C82;}
.rvx-kim-liste{display:grid;gap:8px;}
.rvx-kim-sec{display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:16px;border:1.5px solid #E5E7F5;background:#FAFAFF;cursor:pointer;transition:background .2s,border-color .2s;}
.rvx-kim-sec input{width:20px;height:20px;margin:0;accent-color:#8B5CF6;flex:none;}
.rvx-kim-avatar{width:40px;height:40px;border-radius:50%;object-fit:cover;flex:none;display:grid;place-items:center;font-family:'Manrope',sans-serif;font-weight:800;font-size:17px;color:#fff;}
.rvx-kim-ad{flex:1;min-width:0;font-weight:800;font-size:14.5px;color:#1F2550;}
.rvx-kim-ad small{font-weight:600;color:#6B7280;font-size:12px;}
.rvx-kim-sec.rvx-secili{border-color:#8B5CF6;background:linear-gradient(135deg,#F5F0FF,#FDF2F8);box-shadow:0 10px 18px -14px rgba(139,92,246,.9);}
.rvx-kim-sec.rvx-engel{opacity:.55;cursor:not-allowed;}
.rvx-kim-ekle{display:block;width:100%;min-height:44px;margin-top:10px;border-radius:14px;border:1.5px dashed #C4B5FD;background:#fff;color:#6D28D9;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer;}
.rvx button:focus-visible,.rvx a:focus-visible,.rvx input:focus-visible{outline:3px solid #FF3D71;outline-offset:2px;}
@media (min-width:768px){.rvx-gun{flex-basis:74px;}.rvx-saatler{grid-template-columns:repeat(9,minmax(0,1fr));}.rvx-hekimler{grid-template-columns:repeat(3,minmax(0,1fr));}}
@media (prefers-reduced-motion:reduce){.rvx-hero-gorsel,.rvx .rvx-onay::after,.rvx-konfeti i,.rvx-basari-simge{animation:none !important;}.rvx-gun,.rvx-saat,.rvx-cubuk i,.rvx-adim-no{transition:none !important;}}
`;
  (document.head || document.documentElement).appendChild(st);
}

/* =========================================================
   YÖNETİCİ: RANDEVU YÖNETİMİ
========================================================= */

function randevuFiltrele(r, filtre) {
  if (filtre === "tumu") return true;
  if (filtre === "bugun") { const y = randevuYakinlik(r); return y.gun === 0; }
  if (filtre === "gelecek") { const y = randevuYakinlik(r); return y.gun >= 0 && r.status !== "iptal"; }
  if (filtre === "gecmis") { const y = randevuYakinlik(r); return y.gun < 0; }
  return r.status === filtre;
}
