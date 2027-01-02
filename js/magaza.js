
/* =====================================================================
   🖼️ ÇOKLU ÜRÜN FOTOĞRAFI (v62)
   ---------------------------------------------------------------------
   ESKİ DURUM: ürün başına TEK görsel vardı (`p.gorsel`). Müşteri ürünün
   sadece bir açısını görebiliyordu. Hepsiburada/Trendyol'da 5-6 foto var.

   YENİ: `p.gorseller = [url1, url2, ...]` (en fazla 6).
   • p.gorsel (kapak) korunuyor → eski ürünler bozulmuyor
   • Kapak = gorseller[0]
   • Detay ekranında: büyük görsel + küçük resim şeridi + ok butonları
   • Kaydırma (swipe) ile de geçiş
   ===================================================================== */

const URUN_MAX_FOTO = 6;

/* Ürünün tüm fotoğrafları (kapak dahil, tekilleştirilmiş) */
function urunFotolari(p) {
  if (!p) return [];
  const liste = [];
  const ekle = (u) => {
    if (!u || typeof u !== "string") return;
    const t = u.trim();
    if (!t) return;
    if (liste.indexOf(t) === -1) liste.push(t);
  };
  /* Önce gorseller dizisi, sonra eski tek gorsel */
  if (Array.isArray(p.gorseller)) p.gorseller.forEach(ekle);
  ekle(p.gorsel);
  return liste.slice(0, URUN_MAX_FOTO);
}

/* Kapak fotoğrafı */
function urunKapak(p) {
  const f = urunFotolari(p);
  return f.length ? f[0] : "";
}

function urunGaleriHTML(p) {
  const fotolar = urunFotolari(p);
  const aktifIdx = Math.min(Math.max(0, state.urunFotoIdx || 0), Math.max(0, fotolar.length - 1));

  /* Fotoğraf yoksa emoji */
  if (!fotolar.length) {
    return `<div style="background:#fff;border-radius:13px;overflow:hidden;border:1px solid #EDEDED;margin-bottom:12px;">
      <div style="width:100%;aspect-ratio:1;background:linear-gradient(135deg,#F1FBF6,#E3F2F7);display:flex;align-items:center;justify-content:center;font-size:80px;">${urunEmoji(p.kategori)}</div>
    </div>`;
  }

  const aktif = fotolar[aktifIdx];

  const oklar = fotolar.length > 1 ? `
    <button data-action="urun-foto" data-yon="-1" style="position:absolute;left:8px;top:50%;transform:translateY(-50%);
      width:34px;height:34px;border-radius:50%;border:none;background:rgba(0,0,0,.45);color:#fff;font-size:17px;
      cursor:pointer;display:flex;align-items:center;justify-content:center;">‹</button>
    <button data-action="urun-foto" data-yon="1" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);
      width:34px;height:34px;border-radius:50%;border:none;background:rgba(0,0,0,.45);color:#fff;font-size:17px;
      cursor:pointer;display:flex;align-items:center;justify-content:center;">›</button>
    <span style="position:absolute;right:10px;bottom:10px;background:rgba(0,0,0,.55);color:#fff;font-size:10px;
      font-weight:700;padding:3px 9px;border-radius:99px;">${aktifIdx + 1}/${fotolar.length}</span>` : "";

  const kucukler = fotolar.length > 1 ? `
    <div style="display:flex;gap:6px;overflow-x:auto;padding:8px 2px 2px;-webkit-overflow-scrolling:touch;">
      ${fotolar.map((u, i) => `
        <button data-action="urun-foto-sec" data-i="${i}" style="flex-shrink:0;padding:0;border-radius:8px;cursor:pointer;
          border:2px solid ${i === aktifIdx ? "#F27A1A" : "transparent"};background:none;overflow:hidden;">
          <img src="${escapeAttr(u)}" alt="" style="width:52px;height:52px;object-fit:cover;display:block;border-radius:6px;" />
        </button>`).join("")}
    </div>` : "";

  return `<div style="background:#fff;border-radius:13px;overflow:hidden;border:1px solid #EDEDED;margin-bottom:12px;">
    <div style="position:relative;background:#F7F7F7;">
      <img src="${escapeAttr(aktif)}" alt="" class="urun-ana-foto" data-idx="${aktifIdx}"
        style="width:100%;aspect-ratio:1;object-fit:cover;display:block;" />
      ${oklar}
    </div>
    ${kucukler ? `<div style="padding:0 10px 8px;">${kucukler}</div>` : ""}
  </div>`;
}

/* =========================================================
   DİŞ HEKİMİ RAMAZAN DAĞ — MAĞAZA v18 (Trendyol tarzı)
   • Ürün kartları, kategori filtresi, arama
   • Ürün detay sayfası, favoriler, stok/discount
   • Yönetici: tam ürün yönetimi (görsel yükleme, stok, indirim)
========================================================= */

/* ---------------- ÜRÜN MODELİ ---------------- */

const MAGAZA_KATEGORI = [
  "Çocuk Ürünleri", "Yetişkin Ürünleri", "Ağız Bakım", "Beyazlatma",
  "Ortodonti", "Protez Bakım", "Cihaz", "Diğer"
];

/* Varsayılan ürünleri state.products'a aktar (ilk kurulum) */
function magazaSeed() {
  /* Mevcut ürünlerde eksik görsel/açıklama varsa varsayılandan tamamla */
  if (state.products && state.products.length) {
    let degisti = false;
    const varsayilan = {};
    PRODUCT_CATEGORIES.forEach(cat => cat.items.forEach(p => { varsayilan[p.id] = p; }));
    state.products.forEach(p => {
      const v = varsayilan[p.id];
      if (!v) return;
      if (!p.gorsel && v.gorsel) { p.gorsel = v.gorsel; degisti = true; }
      if (!p.aciklama && v.aciklama) { p.aciklama = v.aciklama; degisti = true; }
      if (!p.marka && v.marka) { p.marka = v.marka; degisti = true; }
    });
    if (degisti) {
      localStorage.setItem("nurdis_products", JSON.stringify(state.products));
    }
    return;
  }
  const liste = [];
  PRODUCT_CATEGORIES.forEach(cat => {
    cat.items.forEach(p => {
      liste.push({
        id: p.id,
        ad: p.name,
        kategori: cat.name,
        fiyat: p.price,
        indirimFiyat: null,
        stok: 15,
        aciklama: p.aciklama || "",
        marka: p.marka || "Diş Hekimi Ramazan Dağ",
        gorsel: p.gorsel || "",
        aktif: true,
        favori: false,
        puan: 0,
        yorumSayisi: 0,
        satis: 0,
        olusturma: new Date().toISOString()
      });
    });
  });
  state.products = liste;
  localStorage.setItem("nurdis_products", JSON.stringify(liste));
}

function urunler() {
  magazaSeed();
  return (state.products || []).filter(p => p.aktif !== false);
}

function tumUrunler() {
  magazaSeed();
  return state.products || [];
}

function urunBul(id) {
  return (state.products || []).find(p => p.id === id);
}

/* Etkin fiyat (indirim varsa) */
function urunFiyat(p) {
  if (!p) return 0;
  const ind = accNum(p.indirimFiyat);
  const asil = accNum(p.fiyat);
  return (ind > 0 && ind < asil) ? ind : asil;
}

function urunIndirimYuzde(p) {
  const asil = accNum(p.fiyat);
  const ind = accNum(p.indirimFiyat);
  if (!(ind > 0 && ind < asil)) return 0;
  return Math.round((1 - ind / asil) * 100);
}

function urunStokta(p) {
  return accNum(p && p.stok) > 0;
}

function urunKaydet() {
  localStorage.setItem("nurdis_products", JSON.stringify(state.products || []));
  if (typeof saveAccountingToFirebase === "function") saveAccountingToFirebase();
}

/* ---------------- RENDER: MAĞAZA (Trendyol tarzı) ---------------- */

function renderStoreV2() {
  if (state.checkoutStatus === "form") return renderCheckout();

  const arama = (state.magazaArama || "").toLowerCase().trim();
  const seciliKat = state.magazaKategori || "tumu";
  const sirala = state.magazaSirala || "onerilen";

  let liste = urunler();

  if (arama) {
    liste = liste.filter(p =>
      (p.ad || "").toLowerCase().includes(arama) ||
      (p.marka || "").toLowerCase().includes(arama) ||
      (p.kategori || "").toLowerCase().includes(arama) ||
      (p.aciklama || "").toLowerCase().includes(arama)
    );
  }
  if (seciliKat !== "tumu") liste = liste.filter(p => p.kategori === seciliKat);
  if (state.magazaFavori) liste = liste.filter(p => p.favori);

  /* Sıralama */
  if (sirala === "fiyatArtan") liste.sort((a, b) => urunFiyat(a) - urunFiyat(b));
  else if (sirala === "fiyatAzalan") liste.sort((a, b) => urunFiyat(b) - urunFiyat(a));
  else if (sirala === "indirim") liste.sort((a, b) => urunIndirimYuzde(b) - urunIndirimYuzde(a));
  else if (sirala === "yeni") liste.sort((a, b) => new Date(b.olusturma || 0) - new Date(a.olusturma || 0));

  const kategoriler = ["tumu", ...MAGAZA_KATEGORI];
  const katVar = kategoriler.filter(k => k === "tumu" || tumUrunler().some(p => p.kategori === k));

  const katChip = katVar.map(k => {
    const aktif = seciliKat === k;
    const ad = k === "tumu" ? "Tümü" : k;
    return `<button data-action="magaza-kategori" data-k="${escapeAttr(k)}" style="flex:0 0 auto;padding:7px 13px;border-radius:18px;font-size:10.5px;font-weight:700;font-family:'Plus Jakarta Sans',sans-serif;white-space:nowrap;border:1px solid ${aktif ? "#F27A1A" : "var(--line)"};background:${aktif ? "#F27A1A" : "rgba(255,255,255,.85)"};color:${aktif ? "#fff" : "var(--ink)"};cursor:pointer;">${escapeHtml(ad)}</button>`;
  }).join("");

  const siralaChip = (v, l) => {
    const aktif = sirala === v;
    return `<button data-action="magaza-sirala" data-v="${v}" style="flex:0 0 auto;padding:5px 10px;border-radius:14px;font-size:9.5px;font-weight:700;font-family:'Plus Jakarta Sans',sans-serif;white-space:nowrap;border:1px solid ${aktif ? "#333" : "var(--line)"};background:${aktif ? "#333" : "transparent"};color:${aktif ? "#fff" : "#666"};cursor:pointer;">${l}</button>`;
  };

  /* Ürün kartı — 2 sütun grid */
  const kartlar = liste.map(p => {
    const fiyat = urunFiyat(p);
    const ind = urunIndirimYuzde(p);
    const stok = urunStokta(p);
    const adet = state.cart[p.id] || 0;

    return `<div style="background:#fff;border-radius:12px;overflow:hidden;border:1px solid #EDEDED;box-shadow:0 1px 4px rgba(0,0,0,.04);position:relative;display:flex;flex-direction:column;">
      ${ind > 0 ? `<div style="position:absolute;top:6px;left:6px;background:#F27A1A;color:#fff;font-size:9px;font-weight:800;padding:3px 6px;border-radius:5px;z-index:2;">%${ind} İNDİRİM</div>` : ""}
      <button data-action="magaza-favori" data-id="${p.id}" style="position:absolute;top:6px;right:6px;background:rgba(255,255,255,.95);border:none;width:28px;height:28px;border-radius:50%;cursor:pointer;font-size:14px;z-index:2;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,.1);">${p.favori ? "❤️" : "🤍"}</button>

      <div data-action="magaza-urun" data-id="${p.id}" style="cursor:pointer;">
        ${urunKapak(p)
          ? `<img src="${urunKapak(p)}" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;display:block;background:#F7F7F7;" />`
          : `<div style="width:100%;aspect-ratio:1;background:linear-gradient(135deg,#F1FBF6,#E3F2F7);display:flex;align-items:center;justify-content:center;font-size:38px;">${urunEmoji(p.kategori)}</div>`}
      </div>

      <div style="padding:8px 9px 10px;flex:1;display:flex;flex-direction:column;">
        <p data-action="magaza-urun" data-id="${p.id}" style="font-size:11px;font-weight:600;margin:0 0 3px;line-height:1.35;color:#333;cursor:pointer;height:30px;overflow:hidden;">${escapeHtml(p.ad)}</p>
        ${p.marka ? `<p style="font-size:9px;color:#999;margin:0 0 4px;">${escapeHtml(p.marka)}</p>` : ""}

        <div style="display:flex;align-items:center;gap:3px;margin-bottom:4px;min-height:14px;">
          ${accNum(p.puan) > 0
            ? `<span style="font-size:12px;color:#FFB300;">★</span><span style="font-size:9.5px;color:#666;font-weight:700;">${accNum(p.puan).toFixed(1)}</span><span style="font-size:9px;color:#999;">(${accNum(p.yorumSayisi)})</span>`
            : `<span style="font-size:9px;color:#bbb;">Yeni ürün</span>`}
        </div>

        <div style="margin-top:auto;">
          ${ind > 0 ? `<p style="font-size:9.5px;color:#999;text-decoration:line-through;margin:0;">${accTL0(p.fiyat)}</p>` : ""}
          <p style="font-size:13.5px;font-weight:800;color:#F27A1A;margin:0 0 6px;">${accTL0(fiyat)}</p>

          ${stok
            ? (adet > 0
              ? `<div style="display:flex;align-items:center;justify-content:space-between;background:#F27A1A;border-radius:7px;padding:2px;">
                   <button data-action="cart-dec" data-id="${p.id}" style="background:none;border:none;color:#fff;font-size:15px;font-weight:700;width:26px;height:24px;cursor:pointer;">−</button>
                   <span style="color:#fff;font-size:11.5px;font-weight:800;">${adet}</span>
                   <button data-action="cart-inc" data-id="${p.id}" style="background:none;border:none;color:#fff;font-size:15px;font-weight:700;width:26px;height:24px;cursor:pointer;">+</button>
                 </div>`
              : `<button data-action="cart-inc" data-id="${p.id}" style="width:100%;background:#fff;border:1.5px solid #F27A1A;color:#F27A1A;border-radius:7px;padding:6px;font-size:10.5px;font-weight:800;cursor:pointer;font-family:inherit;">Sepete Ekle</button>`)
            : `<button disabled style="width:100%;background:#F0F0F0;border:none;color:#999;border-radius:7px;padding:6px;font-size:10.5px;font-weight:700;">Tükendi</button>`}
        </div>
      </div>
    </div>`;
  }).join("");

  const count = cartCount();
  const toplam = cartTotal();

  return `
    <div class="topbar" style="background:linear-gradient(135deg,#F27A1A,#FF9F43);">
      <div class="topbar-inner">
        <button class="backbtn" data-action="goto" data-screen="home" style="position:relative;">←</button>
        <img src="icon-192.png?v=160" class="logo-badge-img" alt="" />
        <div style="flex:1;min-width:0;">
          <p class="eyebrow" style="color:rgba(255,255,255,.85);">Diş Hekimi Ramazan Dağ Mağaza</p>
          <h1 class="title">Ağız Bakım Ürünleri</h1>
        </div>
        ${state.user && state.user.uid ? `
        <button data-action="goto" data-screen="account"
          style="background:rgba(255,255,255,.25);border:1.5px solid rgba(255,255,255,.5);color:#fff;width:36px;height:36px;border-radius:50%;font-size:14px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          ${escapeHtml(((state.userProfile && state.userProfile.firstName) || state.user.name || "M").charAt(0).toUpperCase())}
        </button>` : `
        <button data-action="magaza-giris"
          style="background:#fff;border:none;color:#F27A1A;padding:7px 12px;border-radius:16px;font-size:10.5px;font-weight:800;cursor:pointer;flex-shrink:0;white-space:nowrap;">
          Giriş Yap
        </button>`}
      </div>
      ${scallop()}
    </div>

    <div class="content" style="padding-bottom:${count > 0 ? "150px" : "30px"};">

      ${magazaProfilSeridi()}

      <!-- ARAMA -->
      <div style="position:relative;margin-bottom:10px;">
        <input class="input" id="magaza-arama" placeholder="🔍 Ürün, marka veya kategori ara..." value="${escapeAttr(state.magazaArama || "")}" data-action-blur="magaza-ara" style="font-size:12.5px;padding:11px 12px;border-radius:11px;border:1px solid #E0E0E0;background:#fff;" />
        ${state.magazaArama ? `<button data-action="magaza-arama-temizle" style="position:absolute;right:9px;top:50%;transform:translateY(-50%);background:#EEE;border:none;width:22px;height:22px;border-radius:50%;cursor:pointer;font-size:12px;color:#666;display:flex;align-items:center;justify-content:center;">✕</button>` : ""}
      </div>

      <!-- KATEGORİ -->
      <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;margin-bottom:4px;">${katChip}</div>

      <!-- SIRALAMA + FAVORİ -->
      <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:10px;align-items:center;">
        ${siralaChip("onerilen", "Önerilen")}
        ${siralaChip("fiyatArtan", "Fiyat ↑")}
        ${siralaChip("fiyatAzalan", "Fiyat ↓")}
        ${siralaChip("indirim", "İndirim")}
        ${siralaChip("yeni", "Yeni")}
        <button data-action="magaza-favoriler" style="flex:0 0 auto;padding:5px 10px;border-radius:14px;font-size:9.5px;font-weight:700;font-family:'Plus Jakarta Sans',sans-serif;white-space:nowrap;border:1px solid ${state.magazaFavori ? "#E91E63" : "var(--line)"};background:${state.magazaFavori ? "#E91E63" : "transparent"};color:${state.magazaFavori ? "#fff" : "#666"};cursor:pointer;">${state.magazaFavori ? "❤️ Favoriler" : "🤍 Favoriler"}</button>
      </div>

      <p style="font-size:10.5px;color:#888;margin:0 0 10px;">${liste.length} ürün${arama ? ' · "' + escapeHtml(state.magazaArama) + '"' : ""}</p>

      ${liste.length
        ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:9px;">${kartlar}</div>`
        : `<div class="card p5" style="text-align:center;">
             <div style="font-size:40px;margin-bottom:10px;">🔍</div>
             <p class="name" style="font-size:14px;margin:0 0 4px;">Ürün bulunamadı</p>
             <p class="desc" style="margin:0;">Arama kriterlerinizi değiştirin</p>
           </div>`}

      <div style="background:#FFF8F0;border:1px solid #FFE0C2;border-radius:11px;padding:11px;margin-top:14px;">
        <p style="font-size:10px;color:#B25E00;margin:0;line-height:1.65;">
          🚚 <b>Teslimat:</b> Klinikten teslim veya kargo<br/>
          💳 <b>Ödeme:</b> Nakit, kredi kartı, havale<br/>
          🛡️ <b>Orijinal ürün garantisi</b>
        </p>
      </div>
    </div>

    ${count > 0 ? `
    <div style="position:fixed;bottom:70px;left:0;right:0;max-width:430px;margin:0 auto;padding:0 12px;z-index:18;">
      <button data-action="goto-checkout" style="width:100%;background:#F27A1A;border:none;border-radius:11px;padding:13px;color:#fff;font-size:13px;font-weight:800;font-family:inherit;cursor:pointer;display:flex;justify-content:space-between;align-items:center;box-shadow:0 4px 14px rgba(242,122,26,.35);">
        <span>🛒 ${count} ürün</span>
        <span>${accTL(toplam)} →</span>
      </button>
    </div>` : ""}`;
}

function urunEmoji(kategori) {
  const m = {
    "Çocuk Ürünleri": "🧒", "Yetişkin Ürünleri": "🪥", "Ağız Bakım": "🦷",
    "Beyazlatma": "✨", "Ortodonti": "😁", "Protez Bakım": "🦿",
    "Cihaz": "⚙️", "Diğer": "📦"
  };
  return m[kategori] || "🦷";
}

/* ---------------- ÜRÜN DETAY ---------------- */

function renderMagazaUrun() {
  const p = urunBul(state.magazaUrunId);
  if (!p) return `${topbar("Ürün", "", { back: "store" })}<div class="content"><p class="footnote">Ürün bulunamadı.</p></div>`;

  const fiyat = urunFiyat(p);
  const ind = urunIndirimYuzde(p);
  const stok = accNum(p.stok);
  const adet = state.cart[p.id] || 0;

  return `
    <div class="topbar" style="background:linear-gradient(135deg,#F27A1A,#FF9F43);">
      <div class="topbar-inner">
        <button class="backbtn" data-action="goto" data-screen="store" style="position:relative;">←</button>
        <div style="flex:1;">
          <h1 class="title" style="font-size:15px;line-height:1.3;">${escapeHtml(p.ad)}</h1>
        </div>
        <button data-action="magaza-favori" data-id="${p.id}" style="background:rgba(255,255,255,.2);border:none;width:34px;height:34px;border-radius:50%;cursor:pointer;font-size:16px;">${p.favori ? "❤️" : "🤍"}</button>
      </div>
      ${scallop()}
    </div>

    <div class="content" style="padding-bottom:${adet > 0 ? "150px" : "30px"};">
      ${urunGaleriHTML(p)}

      ${ind > 0 ? `<div style="background:#FFF3E0;border:1px solid #FFCC80;border-radius:9px;padding:8px;margin-bottom:10px;text-align:center;">
        <span style="font-size:11px;font-weight:800;color:#E65100;">🔥 %${ind} İNDİRİM · ${accTL0(accNum(p.fiyat) - fiyat)} kazancınız</span>
      </div>` : ""}

      ${typeof magazaAIKartiHTML === "function" ? magazaAIKartiHTML(p) : ""}

      ${typeof urunYorumlarHTML === "function" ? urunYorumlarHTML(p.id) : ""}

      <div class="card p4 mb3">
        ${p.marka ? `<p style="font-size:10px;color:#F27A1A;font-weight:700;margin:0 0 4px;">${escapeHtml(p.marka)}</p>` : ""}
        <p style="font-size:14px;font-weight:700;margin:0 0 8px;line-height:1.4;color:#222;">${escapeHtml(p.ad)}</p>

        <div style="display:flex;align-items:center;gap:5px;margin-bottom:10px;">
          ${accNum(p.puan) > 0
            ? `<span style="font-size:14px;color:#FFB300;">${"★".repeat(Math.round(accNum(p.puan)))}</span>
               <span style="font-size:11px;color:#666;font-weight:700;">${accNum(p.puan).toFixed(1)}</span>
               <span style="font-size:10px;color:#999;">· ${accNum(p.yorumSayisi)} değerlendirme</span>`
            : `<span style="font-size:10px;color:#bbb;">Henüz değerlendirilmedi</span>`}
        </div>

        <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:10px;">
          ${ind > 0 ? `<span style="font-size:13px;color:#999;text-decoration:line-through;">${accTL0(p.fiyat)}</span>` : ""}
          <span style="font-size:24px;font-weight:800;color:#F27A1A;">${accTL0(fiyat)}</span>
        </div>

        <p style="font-size:10.5px;margin:0;color:${stok > 0 ? "#2E7D32" : "#C62828"};font-weight:700;">
          ${stok > 5 ? "✓ Stokta (" + stok + " adet)" : stok > 0 ? "⚠️ Son " + stok + " ürün!" : "✗ Tükendi"}
        </p>
      </div>

      ${p.aciklama ? `<div class="card p4 mb3">
        <p style="font-size:11.5px;font-weight:700;margin:0 0 6px;color:#333;">Ürün Açıklaması</p>
        <p style="font-size:11px;color:#555;margin:0;line-height:1.75;">${escapeHtml(p.aciklama).replace(/\n/g, "<br/>")}</p>
      </div>` : ""}

      <div class="card p4 mb3" style="background:#F7F7F7;">
        <p style="font-size:11px;font-weight:700;margin:0 0 8px;color:#333;">Teslimat & Ödeme</p>
        <p style="font-size:10.5px;color:#666;margin:0;line-height:1.8;">
          🚚 Klinikten teslim veya kargo<br/>
          💳 Nakit · Kredi kartı · Havale/EFT<br/>
          🛡️ Orijinal ürün garantisi<br/>
          ↩️ Açılmamış ürünlerde 14 gün iade
        </p>
      </div>

      ${stok > 0 ? `<div class="card p4 mb3">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span style="font-size:12px;font-weight:700;color:#333;">Adet</span>
          <div style="display:flex;align-items:center;gap:10px;">
            <button data-action="cart-dec" data-id="${p.id}" style="width:34px;height:34px;background:#F0F0F0;border:none;border-radius:9px;font-size:18px;font-weight:700;cursor:pointer;color:#333;">−</button>
            <span style="font-size:15px;font-weight:800;min-width:24px;text-align:center;">${adet}</span>
            <button data-action="cart-inc" data-id="${p.id}" style="width:34px;height:34px;background:#F27A1A;border:none;border-radius:9px;font-size:18px;font-weight:700;cursor:pointer;color:#fff;">+</button>
          </div>
        </div>
      </div>` : ""}
    </div>

    ${adet > 0 ? `
    <div style="position:fixed;bottom:70px;left:0;right:0;max-width:430px;margin:0 auto;padding:0 12px;z-index:18;">
      <button data-action="goto-checkout" style="width:100%;background:#F27A1A;border:none;border-radius:11px;padding:13px;color:#fff;font-size:13px;font-weight:800;font-family:inherit;cursor:pointer;display:flex;justify-content:space-between;box-shadow:0 4px 14px rgba(242,122,26,.35);">
        <span>🛒 ${adet} adet · ${accTL(fiyat * adet)}</span>
        <span>Sepete Git →</span>
      </button>
    </div>` : ""}`;
}

/* ---------------- YÖNETİCİ: ÜRÜN YÖNETİMİ ---------------- */

function renderAccMagaza() {
  const liste = tumUrunler();
  const aktifSayi = liste.filter(p => p.aktif !== false).length;
  const tukenenSayi = liste.filter(p => accNum(p.stok) <= 0 && p.aktif !== false).length;
  const indirimliSayi = liste.filter(p => urunIndirimYuzde(p) > 0).length;
  const toplamDeger = liste.filter(p => p.aktif !== false).reduce((s, p) => s + accNum(p.stok) * urunFiyat(p), 0);

  const ed = state.magazaUrunEdit;
  let formHtml = "";

  if (ed !== null && ed !== undefined) {
    const p = liste.find(x => x.id === ed) || {
      id: "", ad: "", kategori: "Yetişkin Ürünleri", fiyat: "", indirimFiyat: "",
      stok: 10, aciklama: "", marka: "", gorsel: "", aktif: true
    };

    formHtml = `<div class="card p4 mb3" style="border:2px solid #F27A1A;background:#FFF8F0;">
      <p style="font-size:13px;font-weight:700;margin:0 0 10px;color:#B25E00;">${p.id ? "✏️ Ürünü Düzenle" : "➕ Yeni Ürün"}</p>

      <div class="field"><label>Ürün adı *</label>
        <input class="input" id="mp-ad" value="${escapeAttr(p.ad || "")}" placeholder="Örn: Elektrikli Diş Fırçası Pro" style="font-size:12px;" />
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <div class="field"><label>Kategori *</label>
          <select class="input" id="mp-kategori" style="font-size:11.5px;">
            ${MAGAZA_KATEGORI.map(k => `<option ${p.kategori === k ? "selected" : ""}>${k}</option>`).join("")}
          </select>
        </div>
        <div class="field"><label>Marka</label>
          <input class="input" id="mp-marka" value="${escapeAttr(p.marka || "")}" placeholder="Örn: Oral-B" style="font-size:11.5px;" />
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
        <div class="field"><label>Fiyat (₺) *</label>
          <input class="input" type="number" step="0.01" id="mp-fiyat" value="${accNum(p.fiyat) || ""}" style="font-size:11.5px;" />
        </div>
        <div class="field"><label>İndirimli (₺)</label>
          <input class="input" type="number" step="0.01" id="mp-indirim" value="${accNum(p.indirimFiyat) || ""}" placeholder="yok" style="font-size:11.5px;" />
        </div>
        <div class="field"><label>Stok</label>
          <input class="input" type="number" id="mp-stok" value="${accNum(p.stok)}" style="font-size:11.5px;" />
        </div>
      </div>

      <div class="field"><label>Ürün açıklaması</label>
        <textarea id="mp-aciklama" placeholder="Ürünün özellikleri, kullanım şekli, içerik..." style="width:100%;min-height:80px;font-size:11.5px;padding:9px;border:1px solid var(--line);border-radius:8px;font-family:inherit;line-height:1.5;resize:vertical;">${escapeHtml(p.aciklama || "")}</textarea>
      </div>

      <div class="field">
        <label>Ürün fotoğrafları <span style="font-weight:400;color:var(--muted);font-size:10px;">(en fazla ${URUN_MAX_FOTO} adet)</span></label>

        <!-- Mevcut fotoğraflar -->
        ${(() => {
          const fotolar = urunFotolari(p);
          if (!fotolar.length) {
            return `<div style="width:100%;height:80px;border-radius:10px;background:#F0F0F0;display:flex;align-items:center;justify-content:center;font-size:26px;margin-bottom:8px;">📷</div>`;
          }
          return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:9px;">
            ${fotolar.map((u, i) => `
              <div style="position:relative;">
                <img src="${escapeAttr(u)}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:9px;border:2px solid ${i === 0 ? "#F27A1A" : "var(--line)"};display:block;" />
                ${i === 0 ? `<span style="position:absolute;bottom:-3px;left:50%;transform:translateX(-50%);background:#F27A1A;color:#fff;font-size:7px;font-weight:800;padding:1px 5px;border-radius:99px;white-space:nowrap;">KAPAK</span>` : ""}
                <button data-action="mp-foto-sil" data-id="${p.id || "yeni"}" data-i="${i}"
                  style="position:absolute;top:-5px;right:-5px;width:19px;height:19px;border-radius:50%;border:none;background:#E53935;color:#fff;
                  font-size:11px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;">×</button>
                ${i > 0 ? `<button data-action="mp-foto-kapak" data-id="${p.id || "yeni"}" data-i="${i}"
                  style="position:absolute;top:-5px;left:-5px;width:19px;height:19px;border-radius:50%;border:none;background:#1E88E5;color:#fff;
                  font-size:9px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;" title="Kapak yap">★</button>` : ""}
              </div>`).join("")}
          </div>`;
        })()}

        <input type="file" id="mp-gorsel-dosya" accept="image/*" multiple style="font-size:10.5px;width:100%;" />
        <p style="font-size:8.5px;color:#888;margin:3px 0 6px;line-height:1.5;">
          Birden fazla fotoğraf seçebilirsin · otomatik küçültülür (${URUN_MAX_FOTO} adede kadar)
        </p>
        <div style="display:flex;gap:6px;">
          <input class="input" id="mp-gorsel-url" placeholder="veya görsel URL'si yapıştır" style="font-size:11px;flex:1;" />
          <button class="btn-primary" style="width:auto;padding:0 12px;font-size:11px;background:#1E88E5;" data-action="mp-foto-url-ekle" data-id="${p.id || "yeni"}">Ekle</button>
        </div>
      </div>

      <label style="display:flex;align-items:center;gap:8px;font-size:11.5px;margin-bottom:12px;cursor:pointer;">
        <input type="checkbox" id="mp-aktif" ${p.aktif !== false ? "checked" : ""} />
        <span>Mağazada satışta (aktif)</span>
      </label>

      <div style="display:flex;gap:8px;">
        <button class="btn-primary" style="background:#F27A1A;font-size:12px;padding:11px;" data-action="mp-kaydet" data-id="${p.id || ""}">💾 Kaydet</button>
        <button class="btn-primary" style="background:#757575;font-size:12px;padding:11px;" data-action="mp-iptal">İptal</button>
      </div>
    </div>`;
  }

  const satirlar = liste.map(p => {
    const ind = urunIndirimYuzde(p);
    const stok = accNum(p.stok);
    const pasif = p.aktif === false;
    return `<div class="card p3 mb2" style="${pasif ? "opacity:.5;" : ""}">
      <div style="display:flex;gap:10px;">
        ${p.gorsel
          ? `<img src="${p.gorsel}" alt="" style="width:54px;height:54px;object-fit:cover;border-radius:9px;flex-shrink:0;border:1px solid var(--line);" />`
          : `<div style="width:54px;height:54px;border-radius:9px;background:#F5F5F5;display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;">${urunEmoji(p.kategori)}</div>`}
        <div style="flex:1;min-width:0;">
          <p style="font-size:12px;font-weight:700;margin:0;line-height:1.3;">${escapeHtml(p.ad)} ${pasif ? "· <span style='color:#999;font-weight:400;'>(pasif)</span>" : ""}</p>
          <p style="font-size:9.5px;color:var(--muted);margin:2px 0 0;">${escapeHtml(p.kategori || "")}${p.marka ? " · " + escapeHtml(p.marka) : ""}</p>
          <div style="display:flex;gap:8px;margin-top:4px;font-size:10px;">
            <span style="color:#F27A1A;font-weight:800;">${accTL0(urunFiyat(p))}</span>
            ${ind > 0 ? `<span style="color:#999;text-decoration:line-through;">${accTL0(p.fiyat)}</span><span style="color:#E65100;font-weight:700;">%${ind}</span>` : ""}
            <span style="color:${stok > 0 ? "#2E7D32" : "#C62828"};font-weight:700;">${stok > 0 ? stok + " adet" : "Tükendi"}</span>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
          <button data-action="mp-duzenle" data-id="${p.id}" style="background:#FFF3E0;border:none;border-radius:6px;padding:5px 8px;cursor:pointer;font-size:11px;">✏️</button>
          <button data-action="mp-stok-arttir" data-id="${p.id}" style="background:#E8F5E9;border:none;border-radius:6px;padding:5px 8px;cursor:pointer;font-size:10px;">+10</button>
          <button data-action="mp-sil" data-id="${p.id}" style="background:#FFEBEE;border:none;border-radius:6px;padding:5px 8px;cursor:pointer;font-size:11px;color:#C62828;">🗑️</button>
        </div>
      </div>
    </div>`;
  }).join("") || `<p class="footnote">Henüz ürün yok.</p>`;

  return `
    <div class="card p4 mb3" style="background:linear-gradient(135deg,#E65100,#F27A1A);color:#fff;border:none;">
      <p style="font-size:13px;font-weight:700;margin:0 0 2px;">🛒 Mağaza Yönetimi</p>
      <p style="font-size:10.5px;opacity:.9;margin:0 0 10px;">${liste.length} ürün · ${aktifSayi} satışta</p>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
        <div style="background:rgba(255,255,255,.18);border-radius:9px;padding:7px;text-align:center;">
          <p style="font-size:8.5px;margin:0;opacity:.9;">TÜKENEN</p>
          <p style="font-size:15px;font-weight:800;margin:2px 0 0;">${tukenenSayi}</p>
        </div>
        <div style="background:rgba(255,255,255,.18);border-radius:9px;padding:7px;text-align:center;">
          <p style="font-size:8.5px;margin:0;opacity:.9;">İNDİRİMLİ</p>
          <p style="font-size:15px;font-weight:800;margin:2px 0 0;">${indirimliSayi}</p>
        </div>
        <div style="background:rgba(255,255,255,.18);border-radius:9px;padding:7px;text-align:center;">
          <p style="font-size:8.5px;margin:0;opacity:.9;">STOK DEĞERİ</p>
          <p style="font-size:12px;font-weight:800;margin:4px 0 0;">${accTL0(toplamDeger)}</p>
        </div>
      </div>
    </div>

    ${formHtml}
    ${ed === null || ed === undefined ? `<button class="btn-primary mb3" style="background:#F27A1A;font-size:12.5px;padding:12px;" data-action="mp-yeni">➕ Yeni Ürün Ekle</button>` : ""}

    <p class="section-label">Ürünler (${liste.length})</p>
    ${satirlar}

    <div class="card p4 mb3" style="background:#FFF8F0;border:1px solid #FFE0C2;margin-top:12px;">
      <p style="font-size:11.5px;font-weight:700;color:#B25E00;margin:0 0 6px;">💡 Ürün ekleme ipuçları</p>
      <p style="font-size:10.5px;color:#8D4E00;margin:0;line-height:1.7;">
        • <b>Görsel:</b> kare (1:1) fotoğraf en iyi görünür — galeriden seç, otomatik küçültülür<br/>
        • <b>İndirimli fiyat:</b> asıl fiyattan düşük girersen "%X İNDİRİM" etiketi otomatik çıkar<br/>
        • <b>Stok:</b> 0 girersen "Tükendi" görünür, satın alınamaz<br/>
        • <b>Pasif:</b> işaretini kaldırırsan ürün mağazada görünmez (silmeden gizle)
      </p>
    </div>

    <div class="card p4 mb3" style="background:#E3F2FD;border:1px solid #90CAF9;">
      <p style="font-size:11.5px;font-weight:700;color:#0D47A1;margin:0 0 6px;">🔗 Mağazayı Test Et</p>
      <p style="font-size:10.5px;color:#1565C0;margin:0 0 9px;line-height:1.6;">
        Müşterinin gördüğü ekranı kontrol et — görsel, fiyat, stok doğru mu?
      </p>
      <button class="btn-primary" style="background:#1565C0;font-size:11.5px;padding:10px;" data-action="goto" data-screen="store">🛒 Mağazayı Aç</button>
    </div>`;
}

/* ---------------- AKSİYONLAR ---------------- */

function magazaAction(action, el) {
  /* --- mağaza profil şeridi --- */
  if (action === "magaza-giris") {
    state.hesapMod = "giris";
    state.hesapHata = "";
    state.screen = "account";
    render();
    window.scrollTo(0, 0);
    return true;
  }

  if (action === "magaza-son-siparis") {
    state.hesapSekme = "siparisler";
    state.hesapSiparisAcik = el.dataset.id;
    state.screen = "account";
    render();
    window.scrollTo(0, 0);
    return true;
  }

  /* --- müşteri tarafı --- */
  if (action === "magaza-kategori") { state.magazaKategori = el.dataset.k; render(); window.scrollTo(0, 0); return true; }
  if (action === "magaza-sirala") { state.magazaSirala = el.dataset.v; render(); return true; }
  if (action === "magaza-favoriler") { state.magazaFavori = !state.magazaFavori; render(); return true; }
  if (action === "magaza-urun") { state.magazaUrunId = el.dataset.id; state.screen = "magaza-urun"; render(); window.scrollTo(0, 0); return true; }

  if (action === "magaza-favori") {
    const p = urunBul(el.dataset.id);
    if (!p) return true;
    p.favori = !p.favori;
    urunKaydet();
    render();
    return true;
  }

  if (action === "magaza-ara") {
    state.magazaArama = document.getElementById("magaza-arama")?.value || "";
    render();
    return true;
  }
  if (action === "magaza-arama-temizle") { state.magazaArama = ""; render(); return true; }

  /* --- yönetici tarafı --- */
  if (action === "mp-yeni") { state.magazaUrunEdit = ""; render(); window.scrollTo(0, 0); return true; }
  if (action === "mp-duzenle") { state.magazaUrunEdit = el.dataset.id; render(); window.scrollTo(0, 0); return true; }
  if (action === "mp-iptal") { state.magazaUrunEdit = undefined; render(); return true; }

  if (action === "mp-kaydet") {
    const id = el.dataset.id;
    const ad = (document.getElementById("mp-ad")?.value || "").trim();
    const fiyat = accNum(document.getElementById("mp-fiyat")?.value);
    if (!ad) { alert("Ürün adı gerekli."); return true; }
    if (!(fiyat > 0)) { alert("Geçerli bir fiyat girin."); return true; }

    const indirim = accNum(document.getElementById("mp-indirim")?.value);
    if (indirim > 0 && indirim >= fiyat) { alert("İndirimli fiyat, normal fiyattan düşük olmalı."); return true; }

    const urlGorsel = (document.getElementById("mp-gorsel-url")?.value || "").trim();
    const mevcut = id ? urunBul(id) : null;
    const mevcutGorsel = mevcut ? (mevcut.gorsel || "") : "";

    const rec = {
      id: id || ("u_" + Date.now()),
      ad,
      kategori: document.getElementById("mp-kategori")?.value || "Diğer",
      marka: (document.getElementById("mp-marka")?.value || "").trim(),
      fiyat,
      indirimFiyat: indirim > 0 ? indirim : null,
      stok: accNum(document.getElementById("mp-stok")?.value),
      aciklama: (document.getElementById("mp-aciklama")?.value || "").trim(),
      gorsel: urlGorsel || mevcutGorsel,
      aktif: !!document.getElementById("mp-aktif")?.checked,
      favori: mevcut ? mevcut.favori : false,
      puan: mevcut ? mevcut.puan : 0,
      yorumSayisi: mevcut ? mevcut.yorumSayisi : 0,
      satis: mevcut ? mevcut.satis : 0,
      olusturma: mevcut ? mevcut.olusturma : new Date().toISOString()
    };

    const kaydet = () => {
      if (!state.products) state.products = [];
      if (id) {
        const old = state.products.find(x => x.id === id);
        Object.assign(old, rec);
      } else {
        state.products.push(rec);
      }
      urunKaydet();
      state.magazaUrunEdit = undefined;
      alert("✅ Ürün kaydedildi.");
      render();
    };

    /* ---- ÇOKLU FOTOĞRAF: seçilen tüm dosyaları sırayla küçült ---- */
    const dosyaInput = document.getElementById("mp-gorsel-dosya");
    const dosyalar = dosyaInput && dosyaInput.files ? Array.from(dosyaInput.files) : [];
    if (dosyalar.length && typeof dosyaHazirla === "function") {
      dosyaInput.disabled = true;

      /* Ürünün mevcut fotoğrafları + yeni seçilenler (en fazla 6) */
      const mevcut = Array.isArray(rec.gorseller) ? rec.gorseller.slice() : [];
      if (!mevcut.length && rec.gorsel) mevcut.push(rec.gorsel);
      const kalanYer = Math.max(0, URUN_MAX_FOTO - mevcut.length);
      const islenecek = dosyalar.slice(0, kalanYer);

      if (!islenecek.length) {
        dosyaInput.disabled = false;
        alert("Bu ürün için en fazla " + URUN_MAX_FOTO + " fotoğraf ekleyebilirsin.\n\nÖnce mevcutlardan birini sil.");
        kaydet();
        return true;
      }

      /* Sırayla işle (paralel değil — bellek dostu) */
      (async () => {
        const yeniFotolar = [];
        for (const d of islenecek) {
          try {
            const r = await dosyaHazirla(d, 900, 110);
            if (r && r.dataUrl) yeniFotolar.push(r.dataUrl);
          } catch (e) { /* tek dosya hata verirse diğerleri devam etsin */ }
        }
        rec.gorseller = mevcut.concat(yeniFotolar).slice(0, URUN_MAX_FOTO);
        rec.gorsel = rec.gorseller[0] || "";          /* kapak = ilk foto */
        kaydet();
      })();
      return true;
    }

    kaydet();
    return true;
  }

  /* ---- ÜRÜN FOTOĞRAFLARI (müşteri tarafı) ---- */
  if (action === "urun-foto") {
    const p = urunBul(state.magazaUrunId);
    if (!p) return true;
    const n = urunFotolari(p).length;
    if (!n) return true;
    const yon = parseInt(el.dataset.yon, 10) || 1;
    state.urunFotoIdx = ((state.urunFotoIdx || 0) + yon + n) % n;
    render();
    return true;
  }

  if (action === "urun-foto-sec") {
    state.urunFotoIdx = parseInt(el.dataset.i, 10) || 0;
    render();
    return true;
  }

  /* ---- ÜRÜN FOTOĞRAFLARI (yönetici) ---- */
  if (action === "mp-foto-sil") {
    const p = urunBul(el.dataset.id) ||
      (state.magazaUrunEdit ? state.products.find(x => x.id === state.magazaUrunEdit) : null) ||
      (state._yeniUrunTaslak || null);
    if (!p) return true;
    const i = parseInt(el.dataset.i, 10) || 0;
    const fotolar = urunFotolari(p).slice();
    fotolar.splice(i, 1);
    p.gorseller = fotolar;
    p.gorsel = fotolar[0] || "";
    if (p.id && urunBul(p.id)) urunKaydet();
    render();
    return true;
  }

  if (action === "mp-foto-kapak") {
    const p = urunBul(el.dataset.id) ||
      (state.magazaUrunEdit ? state.products.find(x => x.id === state.magazaUrunEdit) : null);
    if (!p) return true;
    const i = parseInt(el.dataset.i, 10) || 0;
    const fotolar = urunFotolari(p).slice();
    if (i <= 0 || i >= fotolar.length) return true;
    const secilen = fotolar.splice(i, 1)[0];
    fotolar.unshift(secilen);
    p.gorseller = fotolar;
    p.gorsel = fotolar[0];
    urunKaydet();
    render();
    return true;
  }

  if (action === "mp-foto-url-ekle") {
    const alan = document.getElementById("mp-gorsel-url");
    const url = (alan && alan.value || "").trim();
    if (!url) { alert("Görsel adresi girin."); return true; }
    if (!/^https?:\/\//i.test(url) && !/^data:image\//i.test(url)) {
      alert("Geçerli bir adres girin (https:// ile başlamalı).");
      return true;
    }
    const p = urunBul(el.dataset.id) ||
      (state.magazaUrunEdit ? state.products.find(x => x.id === state.magazaUrunEdit) : null);
    if (!p) {
      /* Yeni ürün henüz kaydedilmedi → taslakta tut */
      state._yeniUrunFotolar = state._yeniUrunFotolar || [];
      if (state._yeniUrunFotolar.length >= URUN_MAX_FOTO) { alert("En fazla " + URUN_MAX_FOTO + " fotoğraf."); return true; }
      state._yeniUrunFotolar.push(url);
      alert("Adres eklendi. Ürünü kaydedince fotoğraf listeye girer.");
      render();
      return true;
    }
    const fotolar = urunFotolari(p).slice();
    if (fotolar.length >= URUN_MAX_FOTO) { alert("En fazla " + URUN_MAX_FOTO + " fotoğraf ekleyebilirsin."); return true; }
    fotolar.push(url);
    p.gorseller = fotolar;
    p.gorsel = fotolar[0];
    urunKaydet();
    render();
    return true;
  }

  if (action === "mp-sil") {
    const p = urunBul(el.dataset.id);
    if (!p) return true;
    if (!confirm('"' + p.ad + '" silinsin mi?\n\n(Bu işlem geri alınamaz. Gizlemek isterseniz "Aktif" işaretini kaldırın.)')) return true;
    state.products = (state.products || []).filter(x => x.id !== el.dataset.id);
    delete state.cart[el.dataset.id];
    urunKaydet();
    render();
    return true;
  }

  if (action === "mp-stok-arttir") {
    const p = urunBul(el.dataset.id);
    if (!p) return true;
    p.stok = accNum(p.stok) + 10;
    urunKaydet();
    render();
    return true;
  }

  return false;
}

/* =====================================================================
   👤 MAĞAZA PROFİL ŞERİDİ (Trendyol tarzı)
   ---------------------------------------------------------------------
   Mağazaya giren müşteri profilini buradan görür: adı, puanı,
   sipariş sayısı ve hızlı erişim butonları (Siparişlerim, Adreslerim,
   Kuponlarım, Favorilerim). Giriş yapmamışsa "giriş yap" çağrısı.
   ===================================================================== */

function magazaProfilSeridi() {
  const girisVar = !!(state.user && state.user.uid && !state.user.isGuest);

  /* --- Giriş yapmamış --- */
  if (!girisVar) {
    return `<div class="card p4 mb3" style="background:linear-gradient(135deg,#FFF3E0,#FFE0B2);border:1px solid #FFCC80;padding:13px;">
      <div style="display:flex;align-items:center;gap:11px;">
        <div style="width:40px;height:40px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font-size:19px;flex-shrink:0;">👤</div>
        <div style="flex:1;min-width:0;">
          <p style="margin:0;font-size:12.5px;font-weight:800;color:#B25E00;">Hoş geldiniz!</p>
          <p style="margin:2px 0 0;font-size:10.5px;color:#C77700;line-height:1.4;">
            Sipariş takibi ve kuponlar için giriş yapın
          </p>
        </div>
        <button data-action="magaza-giris"
          style="background:#F27A1A;border:none;color:#fff;padding:8px 13px;border-radius:9px;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap;flex-shrink:0;">
          Giriş
        </button>
      </div>
    </div>`;
  }

  /* --- Giriş yapmış --- */
  const p = state.userProfile || {};
  const u = state.user || {};
  const adSoyad = (p.firstName && p.lastName) ? (p.firstName + " " + p.lastName)
                 : (u.name || (u.email ? u.email.split("@")[0] : "Müşteri"));
  const siparisAdet = (typeof benimSiparislerim === "function") ? benimSiparislerim().length : 0;
  const adresAdet = (typeof adreslerim === "function") ? adreslerim().length : 0;
  const kuponAdet = (typeof kuponlarim === "function") ? kuponlarim().filter(k => !k.kullanildi).length : 0;
  const favoriAdet = (state.products || []).filter(x => x.favori).length;
  const puan = (typeof puanlarim === "function") ? (puanlarim().bakiye || 0) : 0;

  /* Son sipariş durumu */
  const siparisler = (typeof benimSiparislerim === "function") ? benimSiparislerim() : [];
  const sonSiparis = siparisler[0];
  let sonSiparisHTML = "";
  if (sonSiparis) {
    const d = (typeof siparisDurum === "function") ? siparisDurum(sonSiparis.durum || "yeni") : { ad: "", ikon: "", renk: "#666", arka: "#eee" };
    sonSiparisHTML = `
      <button data-action="magaza-son-siparis" data-id="${sonSiparis.id}"
        style="width:100%;text-align:left;background:#fff;border:1px solid var(--line);border-radius:10px;padding:9px 11px;margin-top:9px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="min-width:0;">
          <p style="margin:0;font-size:9.5px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;">Son siparişim</p>
          <p style="margin:3px 0 0;font-size:11.5px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            ${escapeHtml((typeof siparisUrunleri === "function" ? siparisUrunleri(sonSiparis) : "").slice(0, 34))}
          </p>
        </div>
        <span style="font-size:9.5px;font-weight:800;background:${d.arka};color:${d.renk};padding:3px 8px;border-radius:5px;white-space:nowrap;flex-shrink:0;">
          ${d.ikon} ${d.ad}
        </span>
      </button>`;
  }

  const hizliBtn = (ekran, ikon, ad, sayi) => `
    <button data-action="goto" data-screen="${ekran}"
      style="flex:1;min-width:0;background:#fff;border:1px solid var(--line);border-radius:11px;padding:10px 4px;cursor:pointer;text-align:center;position:relative;">
      <p style="margin:0;font-size:17px;line-height:1;">${ikon}</p>
      <p style="margin:4px 0 0;font-size:9px;font-weight:700;color:var(--ink);line-height:1.2;">${ad}</p>
      ${sayi > 0 ? `<span style="position:absolute;top:3px;right:3px;background:#F27A1A;color:#fff;font-size:8px;font-weight:800;min-width:14px;height:14px;border-radius:7px;display:flex;align-items:center;justify-content:center;padding:0 3px;">${sayi}</span>` : ""}
    </button>`;

  return `<div class="card p4 mb3" style="background:linear-gradient(135deg,#F27A1A,#FF9F43);border:none;color:#fff;padding:13px;">
    <!-- Üst: avatar + ad -->
    <div style="display:flex;align-items:center;gap:10px;">
      <button data-action="goto" data-screen="account"
        style="width:42px;height:42px;border-radius:50%;background:rgba(255,255,255,.28);border:1.5px solid rgba(255,255,255,.5);color:#fff;font-size:17px;font-weight:800;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
        ${escapeHtml((adSoyad || "M").charAt(0).toUpperCase())}
      </button>
      <div style="flex:1;min-width:0;">
        <p style="margin:0;font-size:13px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(adSoyad)}</p>
        <p style="margin:2px 0 0;font-size:10px;opacity:.9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
          ${puan > 0 ? "💎 " + accNum(puan).toLocaleString("tr-TR") + " puan" : escapeHtml(u.email || "")}
        </p>
      </div>
      <button data-action="goto" data-screen="account"
        style="background:rgba(255,255,255,.22);border:none;color:#fff;padding:6px 11px;border-radius:8px;font-size:10px;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;">
        Hesabım →
      </button>
    </div>

    ${sonSiparisHTML}

    <!-- Hızlı erişim -->
    <div style="display:flex;gap:6px;margin-top:9px;">
      ${hizliBtn("account", "📦", "Siparişler", siparisAdet)}
      ${hizliBtn("account", "📍", "Adresler", adresAdet)}
      ${hizliBtn("account", "🎟️", "Kuponlar", kuponAdet)}
      ${hizliBtn("account", "❤️", "Favoriler", favoriAdet)}
    </div>
  </div>`;
}
