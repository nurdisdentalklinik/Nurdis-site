#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
=============================================================================
 NUR DIŞ — STATİK SAYFA ÜRETECİ (madde 13)
=============================================================================
 SORUN: Site tek sayfa + JS ile yükleniyordu. Google "İmplant Kızıltepe"
 aramasında tek bir URL görüyordu; 11 hizmet ve 42 bilgi makalesi
 indekslenemiyordu. En büyük SEO eksiği buydu.

 ÇÖZÜM: Her hizmet ve her makale için AYRI, SUNUCUDAN GELEN HTML sayfası
 üretilir. İçerik JS'e bağımlı değildir (arama motoru okuyabilir),
 her birinde gerçek <title>, <meta description>, canonical ve
 JSON-LD yapısal verisi bulunur.

 KAYNAK VERİ: js/core.js (SERVICES), js/bilgi.js (BI_TEDAVI, BI_MAKALE)
 ÜRETİLEN:
   hizmet/<slug>.html        (11 sayfa)
   rehber/<slug>.html        (14 sayfa)
   bilgi/<slug>.html         (42 sayfa)
   sitemap.xml               (67 URL + ana sayfa)
   blog.html                 (tüm yazıların listesi)

 KULLANIM: python3 build-sayfalar.py
=============================================================================
"""
import re
import os
import json
import html
import datetime

KOK = os.path.dirname(os.path.abspath(__file__))
SITE = "https://nurdisdentalklinik.github.io/Nurdis-site"
KLINIK = "Nur Diş & Dental Klinik"
TEL = "+905051050302"
TEL_GORUNUM = "0505 105 03 02"
ADRES = "Yenikent Mah. 9124 Sk. Beylerbeyi Plaza No: 2 G, Kızıltepe / Mardin (Kızıltepe Devlet Hastanesi karşısı)"
# v143 — Yerel SEO: sitedeki her sayfada AYNI ad/adres/telefon (NAP) ve tek konum.
# Google İşletme Profili ("Diş Hekimi RAMAZAN DAĞ") CID bağlantısı: site ile profil aynı işletme olarak eşleşir.
HARITA = "https://maps.google.com/?cid=6751747992823742797"
ADRES_YAPI = {"@type": "PostalAddress", "streetAddress": "Yenikent Mah. 9124 Sk. Beylerbeyi Plaza No: 2 G",
              "addressLocality": "Kızıltepe", "addressRegion": "Mardin", "postalCode": "47400", "addressCountry": "TR"}
GEO = {"@type": "GeoCoordinates", "latitude": 37.228247, "longitude": 40.626556}
SAATLER = [{"@type": "OpeningHoursSpecification", "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], "opens": "09:00", "closes": "18:00"},
           {"@type": "OpeningHoursSpecification", "dayOfWeek": "Saturday", "opens": "10:00", "closes": "14:00"}]
DILLER = [("tr", "Türkçe", ""), ("en", "English", "en/"), ("de", "Deutsch", "de/"), ("ku", "Kurmancî", "ku/")]
# Not: Arapça (ar/) kullanıcı kararıyla (18 Kasım 2026) kümeye alınmadı; ARAPCA_URET açılırsa buraya eklenmeli.


def klinik_varligi(url=None, dil=None, ek_ad=None):
    """Tüm sayfalarda aynı Dentist varlığı (@id ile ana sayfadaki kayda bağlanır)."""
    v = {"@type": "Dentist", "@id": SITE + "/#klinik", "name": KLINIK,
         "alternateName": [x for x in ["Diş Hekimi Ramazan Dağ", "Dt. Ramazan Dağ", ek_ad] if x],
         "telephone": TEL, "url": SITE + "/", "image": SITE + "/icon-512.png",
         "address": ADRES_YAPI, "geo": GEO, "hasMap": HARITA, "sameAs": [HARITA],
         "openingHoursSpecification": SAATLER, "medicalSpecialty": "Dentistry",
         "areaServed": ["Kızıltepe", "Mardin", "Nusaybin", "Midyat", "Derik", "Artuklu"],
         "employee": {"@type": "Person", "name": "Dt. Ramazan Dağ", "jobTitle": "Diş Hekimi",
                      "alumniOf": "Çukurova Üniversitesi Diş Hekimliği Fakültesi"}}
    if dil:
        v["inLanguage"] = dil
    return v


def ana_hreflang():
    """Ana sayfa dil kümesi: her dil sayfası diğerlerini gösterir (karşılıklı olmalı)."""
    satir = ['<link rel="alternate" hreflang="%s" href="%s/%s" />' % (kod, SITE, yol) for kod, _, yol in DILLER]
    satir.append('<link rel="alternate" hreflang="x-default" href="%s/" />' % SITE)
    return "\n".join(satir)

# ---------------------------------------------------------------------------
# VERİ ÇIKARMA — JS dosyalarından
# ---------------------------------------------------------------------------

def js_oku(dosya):
    with open(os.path.join(KOK, dosya), encoding="utf-8") as f:
        return f.read()


def dizi_cikar(kaynak, ad):
    """const AD = [ ... ]; bloğunu metin olarak döndürür."""
    m = re.search(r"const %s = \[(.*?)\n\];" % ad, kaynak, re.S)
    return m.group(1) if m else ""


def alan(blok, ad):
    """basit \"ad\":\"deger\" alanını çeker (kaçış destekli)."""
    m = re.search(r'%s:\s*"((?:[^"\\]|\\.)*)"' % ad, blok)
    if not m:
        return ""
    return m.group(1).replace('\\"', '"').replace("\\n", " ")


def kayitlara_ayir(blok):
    """Üst seviye { ... } kayıtlarını ayırır."""
    kayitlar = []
    derinlik = 0
    bas = None
    tirnak = False
    kacis = False
    for i, ch in enumerate(blok):
        if kacis:
            kacis = False
            continue
        if ch == "\\":
            kacis = True
            continue
        if ch == '"':
            tirnak = not tirnak
            continue
        if tirnak:
            continue
        if ch == "{":
            if derinlik == 0:
                bas = i
            derinlik += 1
        elif ch == "}":
            derinlik -= 1
            if derinlik == 0 and bas is not None:
                kayitlar.append(blok[bas:i + 1])
                bas = None
    return kayitlar


def slug(deger):
    """Türkçe karakterleri koruyarak URL-güvenli slug üretir."""
    tr = {"ı": "i", "İ": "i", "ş": "s", "Ş": "s", "ğ": "g", "Ğ": "g",
          "ü": "u", "Ü": "u", "ö": "o", "Ö": "o", "ç": "c", "Ç": "c"}
    d = "".join(tr.get(c, c) for c in deger)
    d = re.sub(r"[^a-zA-Z0-9]+", "-", d).strip("-").lower()
    return d or "sayfa"


# ---------------------------------------------------------------------------
# SAYFA ŞABLONU
# ---------------------------------------------------------------------------

def sayfa_html(baslik, aciklama, yol, icerik, jsonld, tur="hizmet", dil="tr", hreflang=""):
    """Tam HTML sayfa üretir. Tasarım mevcut siteyle aynı (aynı CSS).
       dil="ar" verilirse RTL düzeni ve Arapça font uygulanır."""
    tam_url = SITE + "/" + yol
    ld = json.dumps(jsonld, ensure_ascii=False, indent=2)
    yon = "rtl" if dil == "ar" else "ltr"
    font_yigin = ("'Noto Naskh Arabic','Segoe UI',Tahoma,Arial,sans-serif"
                  if dil == "ar" else
                  "'Plus Jakarta Sans',system-ui,-apple-system,sans-serif")

    return f"""<!doctype html>
<html lang="{dil}" dir="{yon}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>{html.escape(baslik)}</title>
<meta name="description" content="{html.escape(aciklama)}" />
<meta name="robots" content="index, follow" />
<link rel="canonical" href="{tam_url}" />
{hreflang}

<meta property="og:type" content="article" />
<meta property="og:title" content="{html.escape(baslik)}" />
<meta property="og:description" content="{html.escape(aciklama)}" />
<meta property="og:url" content="{tam_url}" />
<meta property="og:image" content="{SITE}/icon-512.png" />
<meta property="og:locale" content="{ {"tr": "tr_TR", "ar": "ar_AR", "en": "en_US", "de": "de_DE", "ku": "ku_TR"}.get(dil, "tr_TR") }" />
<meta name="twitter:card" content="summary" />

<script type="application/ld+json">
{ld}
</script>

<link rel="icon" href="/icon-192.png" />
<link rel="apple-touch-icon" href="/icon-192.png" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />

<style>
  :root {{
    --teal:#0B6E86; --teal-dark:#075668; --ink:#16323B; --muted:#5D7480;
    --bg:#EAF7FC; --surface:#FFFFFF; --line:#CFE3EC; --cta:#E53935;
  }}
  * {{ box-sizing:border-box; }}
  body {{
    margin:0; background:var(--bg); color:var(--ink);
    font-family:{font_yigin};
    font-size:16px; line-height:1.65; -webkit-font-smoothing:antialiased;
  }}
  a {{ color:var(--teal); }}
  .kap {{ max-width:760px; margin:0 auto; padding:0 16px 60px; }}

  header.ust {{
    background:linear-gradient(160deg,#0B6E86,#0E8FA8); color:#fff;
    padding:16px 16px 22px;
  }}
  .ust-ic {{ max-width:760px; margin:0 auto; display:flex; align-items:center; gap:11px; }}
  .ust-ic img {{ width:44px; height:44px; border-radius:12px; }}
  .ust-ic .marka {{ font-size:10px; letter-spacing:.14em; text-transform:uppercase; opacity:.85; margin:0;
    font-family:'Manrope',sans-serif; font-weight:700; }}
  .ust-ic .ad {{ font-size:16px; font-weight:800; margin:1px 0 0; }}

  .kirinti {{ font-size:12px; color:var(--muted); padding:14px 0 0; }}
  .kirinti a {{ text-decoration:none; }}

  h1 {{ font-family:'Manrope',sans-serif; font-size:27px; line-height:1.25; margin:14px 0 8px; letter-spacing:-.01em; }}
  .ozet {{ font-size:15px; color:var(--muted); margin:0 0 20px; }}

  .kart {{
    background:var(--surface); border:1px solid var(--line); border-radius:16px;
    padding:20px; margin-bottom:14px;
  }}
  .kart h2 {{ font-family:'Manrope',sans-serif; font-size:16px; margin:0 0 8px; color:var(--teal); }}
  .kart p {{ margin:0; font-size:14.5px; }}
  .kart p + p {{ margin-top:9px; }}

  .fiyat {{
    display:inline-block; background:#FFF3E0; color:#E65100; font-weight:800;
    font-size:14px; padding:6px 14px; border-radius:99px; margin-bottom:14px;
  }}

  .cta {{
    display:block; text-align:center; text-decoration:none;
    background:linear-gradient(135deg,#E53935,#FF6F00); color:#fff;
    border-radius:14px; padding:17px; font-weight:800; font-size:16px;
    box-shadow:0 6px 20px rgba(229,57,53,.3); margin:22px 0 12px;
  }}
  .cta-alt {{
    display:flex; gap:9px; margin-bottom:22px;
  }}
  .cta-alt a {{
    flex:1; text-align:center; text-decoration:none; padding:13px;
    border-radius:12px; font-weight:800; font-size:13.5px; color:#fff;
  }}
  .ara {{ background:var(--teal); }}
  .wa {{ background:#25D366; }}

  .ilgili {{ margin-top:26px; }}
  .ilgili h2 {{ font-family:'Manrope',sans-serif; font-size:15px; color:var(--muted);
    text-transform:uppercase; letter-spacing:.09em; margin:0 0 10px; }}
  .ilgili a {{
    display:block; background:var(--surface); border:1px solid var(--line);
    border-radius:12px; padding:13px 15px; margin-bottom:8px; text-decoration:none;
    color:var(--ink); font-size:14px; font-weight:600;
  }}
  .ilgili a span {{ color:var(--muted); font-weight:400; }}

  footer {{ margin-top:34px; padding-top:18px; border-top:1px solid var(--line);
    font-size:12.5px; color:var(--muted); }}
  footer a {{ color:var(--teal); text-decoration:none; }}

  .uyari {{ background:#FFF8E1; border:1px solid #FFE082; border-radius:12px;
    padding:13px 15px; font-size:12.5px; color:#7A5C00; margin-bottom:14px; }}
</style>
</head>
<body>

<header class="ust">
  <div class="ust-ic">
    <img src="/icon-192.png" alt="Nur Diş logo" />
    <div>
      <p class="marka">{html.escape(KLINIK)}</p>
      <p class="ad">{ {"en": "Dentist in Kızıltepe, Mardin", "de": "Zahnarzt in Kızıltepe, Mardin", "ku": "Bijîşkê diranan li Qoserê"}.get(dil, "Gülümsemenin adresi") }</p>
    </div>
  </div>
</header>

<div class="kap">
  <p class="kirinti"><a href="/Nurdis-site/">Ana Sayfa</a> · <a href="/Nurdis-site/blog.html">Bilgi Merkezi</a></p>

  {icerik}

  <footer>
    <p><b>{html.escape(KLINIK)}</b><br/>{html.escape(ADRES)}<br/>
    <a href="tel:{TEL}">{TEL_GORUNUM}</a> · <a href="/Nurdis-site/">nurdisdentalklinik.github.io</a></p>
    <p style="margin-top:10px;">Bu sayfadaki bilgiler genel bilgilendirme amaçlıdır, hekim muayenesinin yerine geçmez.</p>
  </footer>
</div>

</body>
</html>
"""


# ---------------------------------------------------------------------------
# ARAPÇA ÇEVİRİLER (madde 15)
# ---------------------------------------------------------------------------
# Kızıltepe/Mardin bölgesinde Arapça gerçek bir rekabet avantajı. Arayüzde
# zaten 4 dil var; burada ARAPÇA İNDEKSlenebilir sayfalar üretilir.
# Yalnızca hizmetler ve ana bilgi başlıkları çevrilir — tıbbi makale
# gövdeleri hekim onayı olmadan çevrilmemeli (yanlış anlaşılma riski).

# ---------------------------------------------------------------------------
# ⚠️ KULLANICI KARARI (18 Kasım 2026): Arapça sayfalar CANLIDA İSTEMEDİ.
# Dosyalar repoda korunuyor; canlıda _redirects ile ana sayfaya yönlendirildi.
# Build tekrar çalıştığında dosyaların üzerine YAZILMASIN diye üretim kapalı.
# Geri açmak için: ARAPCA_URET = True
# ---------------------------------------------------------------------------
ARAPCA_URET = False

AR_HIZMET = {
    "muayene":     ("فحص الأسنان", "فحص شامل لصحة الفم وتخطيط العلاج. الفحص الأول مجاني."),
    "temizlik":    ("تنظيف الأسنان (إزالة الجير)", "إزالة الجير والتصبغات وتلميع الأسنان. غير مؤلم ويستغرق 20-30 دقيقة."),
    "dolgu":       ("حشو الأسنان", "حشوات تجميلية بلون الأسنان. تُنجز في جلسة واحدة."),
    "kanal":       ("علاج قناة الجذر", "علاج عصب الأسنان بدون ألم، في جلسة أو جلستين."),
    "cekim":       ("خلع الأسنان", "خلع بسيط وجراحي تحت التخدير الموضعي."),
    "beyazlatma":  ("تبييض الأسنان", "تبييض احترافي في العيادة بجلسة واحدة ونتيجة واضحة."),
    "implant":     ("زراعة الأسنان", "زراعة من سن واحد إلى الفك الكامل. مدة العلاج 3-6 أشهر."),
    "zirkonyum":   ("تلبيسات الزيركون", "تلبيسات متينة بمظهر طبيعي تعكس الضوء كالأسنان الطبيعية."),
    "ortodonti":   ("تقويم الأسنان", "خيارات التقويم الشفاف والمعدني حسب حالتك."),
    "seffafplak":  ("التقويم الشفاف", "أطقم شفافة قابلة للإزالة لتصحيح الأسنان دون أن يلاحظ أحد."),
    "kopru":       ("جسر الأسنان", "جسر ثابت لتعويض الأسنان المفقودة."),
}

AR_SABLON = {
    "randevu": "احجز موعدًا — الفحص مجاني",
    "ara": "اتصل الآن",
    "wa": "واتساب",
    "nedir": "ما هو هذا العلاج؟",
    "surec": "مراحل العلاج",
    "uyari": "⚠️ هذه الصفحة للمعلومات العامة فقط. التشخيص الدقيق وخطة العلاج تحتاج إلى فحص الطبيب.",
    "diger": "علاجات أخرى",
    "adres": "حي TOKİ، قزلتَبه، ماردين",
    "ana": "الصفحة الرئيسية",
    "bilgi": "مركز المعلومات",
}


def hreflang_etiketleri(yol_tr, yol_ar=None):
    """TR/AR sayfa çiftleri için hreflang etiketleri (Google'a 'bunlar
       aynı içeriğin iki dili' der, iki ayrı site saymaz)."""
    cikti = ['<link rel="alternate" hreflang="tr" href="%s/%s" />' % (SITE, yol_tr)]
    if yol_ar:
        cikti.append('<link rel="alternate" hreflang="ar" href="%s/%s" />' % (SITE, yol_ar))
        cikti.append('<link rel="alternate" hreflang="x-default" href="%s/%s" />' % (SITE, yol_tr))
    return "\n".join(cikti)


def arapca_hizmet_sayfasi(s, ar_veri, digerleri):
    sid = s["id"]
    ad_ar, aciklama_ar = ar_veri
    yol = "ar/hizmet/%s.html" % sid
    yol_tr = "hizmet/%s.html" % sid
    baslik = "%s — قزلتَبه ماردين | %s" % (ad_ar, KLINIK)

    p = []
    p.append('<p class="kirinti"><a href="/Nurdis-site/ar/">%s</a></p>' % AR_SABLON["ana"])
    p.append('<h1>%s</h1>' % html.escape(ad_ar))
    if s["price"] and s["price"].lower() != "muayene sonrası":
        p.append('<div class="fiyat">%s</div>' % html.escape(s["price"]))
    p.append('<p class="ozet">%s</p>' % html.escape(aciklama_ar))

    p.append('<a class="cta" href="/Nurdis-site/#booking">🦷 %s</a>' % AR_SABLON["randevu"])
    p.append('<div class="cta-alt"><a class="ara" href="tel:%s">📞 %s</a>'
             '<a class="wa" href="https://wa.me/905051050302">💬 %s</a></div>'
             % (TEL, AR_SABLON["ara"], AR_SABLON["wa"]))

    p.append('<div class="kart"><h2>%s</h2><p>%s</p></div>' % (AR_SABLON["nedir"], html.escape(aciklama_ar)))
    p.append('<div class="uyari">%s</div>' % AR_SABLON["uyari"])

    if digerleri:
        bag = "".join('<a href="/Nurdis-site/ar/hizmet/%s.html">%s</a>' % (d["id"], html.escape(AR_HIZMET[d["id"]][0]))
                      for d in digerleri[:5] if d["id"] in AR_HIZMET)
        p.append('<div class="ilgili"><h2>%s</h2>%s</div>' % (AR_SABLON["diger"], bag))

    jsonld = {
        "@context": "https://schema.org",
        "@type": "MedicalProcedure",
        "name": ad_ar,
        "description": aciklama_ar,
        "inLanguage": "ar",
        "provider": klinik_varligi()
    }
    return yol, baslik, aciklama_ar, sayfa_html(
        baslik, aciklama_ar, yol, "".join(p), jsonld, dil="ar",
        hreflang=hreflang_etiketleri(yol_tr, yol))


# ---------------------------------------------------------------------------
# İÇERİK ÜRETİCİLERİ
# ---------------------------------------------------------------------------

def hizmet_sayfasi(s, tedavi, digerleri):
    sid = s["id"]
    ad = s["name"]
    fiyat = s["price"]
    desc = s["desc"]
    img = s["img"]
    info = s.get("info", "")

    yol = "hizmet/%s.html" % sid
    baslik = "%s — Kızıltepe Mardin | %s" % (ad, KLINIK)
    # Açıklama: nokta tekrarını temizle, 155 karakterle sınırla
    temiz_desc = desc.rstrip(".")
    temiz_info = info.rstrip(".")[:110]
    aciklama = ("%s — %s. %s. Mardin Kızıltepe'de ücretsiz muayene ile başlayın."
                % (ad, temiz_desc, temiz_info))[:155]

    parcalar = []
    parcalar.append(f'<h1>{html.escape(ad)}</h1>')
    if fiyat and fiyat.lower() != "muayene sonrası":
        parcalar.append('<div class="fiyat">%s</div>' % html.escape(fiyat))
    parcalar.append('<p class="ozet">%s</p>' % html.escape(desc))

    parcalar.append('<a class="cta" href="/Nurdis-site/#booking">🦷 Ücretsiz Muayene — Randevu Al</a>')
    parcalar.append('<div class="cta-alt"><a class="ara" href="tel:%s">📞 Hemen Ara</a>'
                    '<a class="wa" href="https://wa.me/905051050302?text=%s">💬 WhatsApp</a></div>'
                    % (TEL, html.escape("Merhaba, %s hakkında bilgi almak istiyorum." % ad)))

    parcalar.append('<div class="kart"><h2>Bu tedavi nedir?</h2><p>%s</p></div>' % html.escape(info or desc))

    if tedavi:
        satirlar = []
        if tedavi.get("neZaman"):
            satirlar.append("<p><b>Ne zaman yapılmalı?</b> %s</p>" % html.escape(tedavi["neZaman"]))
        if tedavi.get("seans") or tedavi.get("sure"):
            satirlar.append("<p><b>Seans / süre:</b> %s seans · %s</p>"
                            % (html.escape(tedavi.get("seans", "-")), html.escape(tedavi.get("sure", "-"))))
        if tedavi.get("agri"):
            satirlar.append("<p><b>Ağrı durumu:</b> %s</p>" % html.escape(tedavi["agri"]))
        if tedavi.get("sonrasi"):
            satirlar.append("<p><b>İşlem sonrası:</b> %s</p>" % html.escape(tedavi["sonrasi"]))
        if tedavi.get("bakim"):
            satirlar.append("<p><b>Bakım önerisi:</b> %s</p>" % html.escape(tedavi["bakim"]))
        if satirlar:
            parcalar.append('<div class="kart"><h2>Tedavi süreci</h2>%s</div>' % "".join(satirlar))

    parcalar.append('<div class="uyari">⚠️ Bu sayfa genel bilgi verir. Kesin teşhis ve tedavi planı '
                    'için hekim muayenesi gerekir.</div>')

    if digerleri:
        baglanti = "".join('<a href="/Nurdis-site/hizmet/%s.html">%s <span>· %s</span></a>'
                           % (d["id"], html.escape(d["name"]), html.escape(d["price"]))
                           for d in digerleri[:5])
        parcalar.append('<div class="ilgili"><h2>Diğer tedaviler</h2>%s</div>' % baglanti)

    jsonld = {
        "@context": "https://schema.org",
        "@type": "MedicalProcedure",
        "name": ad,
        "description": desc,
        "procedureType": "https://schema.org/TherapeuticProcedure",
        "howPerformed": info,
        "provider": klinik_varligi()
    }
    return yol, baslik, aciklama, sayfa_html(baslik, aciklama, yol, "".join(parcalar), jsonld)


def rehber_sayfasi(t):
    tid = t["id"]
    ad = t.get("ad", tid)
    yol = "rehber/%s.html" % tid
    baslik = "%s — Aşama Aşama Rehber | %s" % (ad, KLINIK)
    aciklama = "%s: nedir, ne zaman yapılmalı, kaç seans sürer, sonrasında nelere dikkat edilmeli. %s" % (
        ad, t.get("nedir", "")[:120])

    p = []
    p.append(f'<h1>{html.escape(ad)}</h1>')
    p.append('<p class="ozet">%s</p>' % html.escape(t.get("nedir", "")))
    p.append('<a class="cta" href="/Nurdis-site/#booking">🦷 Ücretsiz Muayene — Randevu Al</a>')

    k = []
    for etiket, anahtar in [("Ne zaman yapılmalı?", "neZaman"), ("Kaç seans?", "seans"),
                            ("Ne kadar sürer?", "sure"), ("Ağrı olur mu?", "agri"),
                            ("İşlem sonrası", "sonrasi"), ("Bakım", "bakim")]:
        if t.get(anahtar):
            k.append("<p><b>%s</b> %s</p>" % (etiket, html.escape(t[anahtar])))
    if k:
        p.append('<div class="kart">%s</div>' % "".join(k))

    p.append('<div class="uyari">⚠️ Genel bilgilendirme amaçlıdır; hekim muayenesi yerine geçmez.</div>')

    jsonld = {
        "@context": "https://schema.org",
        "@type": "MedicalWebPage",
        "name": ad,
        "description": t.get("nedir", ""),
        "about": {"@type": "MedicalProcedure", "name": ad},
        "publisher": {"@type": "Organization", "name": KLINIK, "url": SITE}
    }
    return yol, baslik, aciklama, sayfa_html(baslik, aciklama, yol, "".join(p), jsonld)


def makale_sayfasi(m, sira):
    bas = m.get("baslik", "Bilgi")
    y = "bilgi/%s.html" % slug(bas)
    baslik = "%s | %s" % (bas, KLINIK)
    aciklama = m.get("ozet", "")[:155]

    p = []
    p.append('<p class="kirinti" style="padding-top:0;"><span style="color:#8FA9B5;">%s</span></p>'
             % html.escape(m.get("grup", "Bilgi")))
    p.append(f'<h1>{html.escape(bas)}</h1>')
    if m.get("ozet"):
        p.append('<p class="ozet">%s</p>' % html.escape(m["ozet"]))
    p.append('<div class="kart"><p>%s</p></div>' % html.escape(m.get("govde", "")))
    p.append('<a class="cta" href="/Nurdis-site/#booking">🦷 Ücretsiz Muayene — Randevu Al</a>')
    p.append('<div class="uyari">⚠️ Bu içerik genel bilgilendirme amaçlıdır. '
             'Şikayetiniz sürüyorsa hekiminize başvurun.</div>')
    p.append('<div class="ilgili"><h2>Diğer yazılar</h2><a href="/Nurdis-site/blog.html">← Bilgi Merkezine dön</a></div>')

    jsonld = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": bas,
        "description": m.get("ozet", ""),
        "articleBody": m.get("govde", ""),
        "articleSection": m.get("grup", ""),
        "author": {"@type": "Organization", "name": KLINIK},
        "publisher": {"@type": "Organization", "name": KLINIK, "url": SITE},
        "mainEntityOfPage": {"@type": "WebPage", "@id": SITE + "/" + y}
    }
    return y, baslik, aciklama, sayfa_html(baslik, aciklama, y, "".join(p), jsonld)


# ---------------------------------------------------------------------------
# ANA AKIŞ
# ---------------------------------------------------------------------------

# ---------------------------------------------------------------------------
# v143 — DİĞER DİLLERDE BULUNABİLİRLİK: İngilizce, Almanca, Kürtçe (Kurmancî)
# Kısa, doğrulanabilir bilgi: ad, adres, saat, hekim, tedaviler, SSS.
# Fiyat yazılmaz (değişebilir); tıbbi makaleler çevrilmez.
# ---------------------------------------------------------------------------
HIZMET_SIRASI = ["muayene", "temizlik", "dolgu", "kanal", "cekim", "beyazlatma", "implant", "zirkonyum", "ortodonti", "seffafplak", "kopru"]
ADRES_EN = "Yenikent Mah. 9124 Sk. Beylerbeyi Plaza No: 2 G, 47400 Kızıltepe / Mardin, Turkey"
DIL_SAYFALARI = {
  "en": {
    "baslik": "Dentist in Kızıltepe, Mardin | Nur Diş & Dental Klinik — Dt. Ramazan Dağ",
    "aciklama": "Nur Diş & Dental Klinik in Kızıltepe, Mardin (Turkey): dental implants, root canal treatment, zirconia crowns, teeth whitening and orthodontics with Dt. Ramazan Dağ. First examination free. Call or WhatsApp +90 505 105 03 02.",
    "yerel_ad": "Nur Dental Clinic Kızıltepe",
    "h1": "Nur Diş & Dental Klinik — dentist in Kızıltepe, Mardin",
    "giris": "Our clinic is opposite Kızıltepe State Hospital. Dt. Ramazan Dağ, a graduate of the Çukurova University Faculty of Dentistry, plans every treatment personally. The first examination and your treatment plan are free.",
    "randevu": "Book an appointment online", "ara": "Call +90 505 105 03 02", "wa": "Message on WhatsApp",
    "hizmetler_baslik": "Treatments",
    "hizmetler": {"muayene": ("Dental check-up", "free first examination and treatment plan"), "temizlik": ("Scaling and cleaning", "tartar removal and polishing"),
      "dolgu": ("Fillings", "tooth-coloured composite fillings"), "kanal": ("Root canal treatment", "under local anaesthesia"),
      "cekim": ("Tooth extraction", "simple and surgical, including wisdom teeth"), "beyazlatma": ("Teeth whitening", "in-office whitening in one visit"),
      "implant": ("Dental implants", "from a single tooth to a full arch"), "zirkonyum": ("Zirconia crowns", "natural-looking and durable"),
      "ortodonti": ("Orthodontics", "braces"), "seffafplak": ("Clear aligners", "removable and nearly invisible"), "kopru": ("Dental bridges", "fixed bridges for missing teeth")},
    "hekim_baslik": "Your dentist", "hekim": "Dt. Ramazan Dağ — dentist in charge, Çukurova University Faculty of Dentistry, 5 years of clinical experience. Interests: root canal treatment, implants and aesthetic dentistry.",
    "saat_baslik": "Opening hours", "saatler": ["Monday–Friday: 09:00–18:00", "Saturday: 10:00–14:00", "Sunday: closed"],
    "adres_baslik": "Address", "adres": ADRES_EN + " — opposite Kızıltepe State Hospital", "harita": "Open in Google Maps",
    "sss": [("Is the first examination free?", "Yes. The first examination and your treatment plan are free of charge."),
            ("Where is the clinic?", ADRES_EN + ", opposite Kızıltepe State Hospital."),
            ("Can I book without an account?", "Yes. You can book online as a guest with your name and phone number, or call or message us on WhatsApp."),
            ("How long does an implant treatment take?", "Usually 2–3 visits. The implant needs about 3–6 months to fuse with the bone; a temporary tooth can be used meanwhile.")],
    "uyari": "This page gives general information and does not replace a dental examination.",
    "tr_not": "Our main website and online booking are in Turkish:"},
  "de": {
    "baslik": "Zahnarzt in Kızıltepe, Mardin | Nur Diş & Dental Klinik — Dt. Ramazan Dağ",
    "aciklama": "Nur Diş & Dental Klinik in Kızıltepe, Mardin (Türkei): Zahnimplantate, Wurzelbehandlung, Zirkonkronen, Bleaching und Kieferorthopädie mit Dt. Ramazan Dağ. Erste Untersuchung kostenlos. Telefon/WhatsApp +90 505 105 03 02.",
    "yerel_ad": "Zahnarztpraxis Nur Diş Kızıltepe",
    "h1": "Nur Diş & Dental Klinik — Zahnarzt in Kızıltepe, Mardin",
    "giris": "Unsere Praxis liegt gegenüber dem Staatskrankenhaus Kızıltepe. Dt. Ramazan Dağ, Absolvent der Zahnmedizinischen Fakultät der Çukurova-Universität, plant jede Behandlung persönlich. Die erste Untersuchung und der Behandlungsplan sind kostenlos.",
    "randevu": "Online-Termin vereinbaren", "ara": "Anrufen: +90 505 105 03 02", "wa": "Per WhatsApp schreiben",
    "hizmetler_baslik": "Behandlungen",
    "hizmetler": {"muayene": ("Zahnärztliche Untersuchung", "erste Untersuchung und Behandlungsplan kostenlos"), "temizlik": ("Professionelle Zahnreinigung", "Zahnsteinentfernung und Politur"),
      "dolgu": ("Füllungen", "zahnfarbene Kompositfüllungen"), "kanal": ("Wurzelbehandlung", "unter örtlicher Betäubung"),
      "cekim": ("Zahnentfernung", "einfach und chirurgisch, auch Weisheitszähne"), "beyazlatma": ("Bleaching", "professionelle Zahnaufhellung in einer Sitzung"),
      "implant": ("Zahnimplantate", "vom Einzelzahn bis zum ganzen Kiefer"), "zirkonyum": ("Zirkonkronen", "natürlich aussehend und belastbar"),
      "ortodonti": ("Kieferorthopädie", "feste Zahnspange"), "seffafplak": ("Aligner", "herausnehmbare, kaum sichtbare Schienen"), "kopru": ("Zahnbrücken", "festsitzender Ersatz bei Zahnlücken")},
    "hekim_baslik": "Ihr Zahnarzt", "hekim": "Dt. Ramazan Dağ — verantwortlicher Zahnarzt, Zahnmedizinische Fakultät der Çukurova-Universität, 5 Jahre klinische Erfahrung. Schwerpunkte: Wurzelbehandlung, Implantologie und ästhetische Zahnmedizin.",
    "saat_baslik": "Öffnungszeiten", "saatler": ["Montag–Freitag: 09:00–18:00", "Samstag: 10:00–14:00", "Sonntag: geschlossen"],
    "adres_baslik": "Adresse", "adres": "Yenikent Mah. 9124 Sk. Beylerbeyi Plaza No: 2 G, 47400 Kızıltepe / Mardin, Türkei — gegenüber dem Staatskrankenhaus Kızıltepe", "harita": "In Google Maps öffnen",
    "sss": [("Ist die erste Untersuchung kostenlos?", "Ja. Die erste Untersuchung und der Behandlungsplan sind kostenlos."),
            ("Wo befindet sich die Praxis?", "Yenikent Mah. 9124 Sk. Beylerbeyi Plaza No: 2 G, 47400 Kızıltepe / Mardin, gegenüber dem Staatskrankenhaus Kızıltepe."),
            ("Kann ich ohne Konto einen Termin buchen?", "Ja. Online als Gast nur mit Name und Telefonnummer – oder per Anruf bzw. WhatsApp."),
            ("Wie lange dauert eine Implantatbehandlung?", "Meist 2–3 Sitzungen. Das Implantat braucht etwa 3–6 Monate, um mit dem Knochen zu verwachsen; in der Zeit kann ein Provisorium getragen werden.")],
    "uyari": "Diese Seite dient der allgemeinen Information und ersetzt keine zahnärztliche Untersuchung.",
    "tr_not": "Unsere Hauptseite und die Online-Terminbuchung sind auf Türkisch:"},
  "ku": {
    "baslik": "Bijîşkê diranan li Qoserê (Kızıltepe), Mêrdîn | Nur Diş & Dental Klinik",
    "aciklama": "Nur Diş & Dental Klinik li Qoserê (Kızıltepe), Mêrdîn: implant, dermankirina kanalê, zirkonyum, spîkirina diranan û ortodontî bi Dt. Ramazan Dağ re. Muayeneya yekem belaş e. Telefon/WhatsApp: 0505 105 03 02.",
    "yerel_ad": "Klînîka Diranan a Nur Diş Qoser",
    "h1": "Nur Diş & Dental Klinik — bijîşkê diranan li Qoserê (Kızıltepe)",
    "giris": "Klînîka me li hember Nexweşxaneya Dewletê ya Qoserê ye. Dt. Ramazan Dağ, ku ji Fakulteya Bijîşkiya Diranan a Zanîngeha Çukurovayê mezûn bûye, her dermankirinê bi xwe plan dike. Muayeneya yekem û plana dermankirinê belaş in.",
    "randevu": "Randevûyê serhêl bigirin", "ara": "Telefon bikin: 0505 105 03 02", "wa": "Li WhatsAppê binivîsin",
    "hizmetler_baslik": "Dermankirin",
    "hizmetler": {"muayene": ("Kontrola diranan", "muayeneya yekem û plana dermankirinê belaş"), "temizlik": ("Paqijkirina diranan", "rakirina kevirê diranan û biriqandin"),
      "dolgu": ("Dagirtina diranan", "dagirtina bi rengê diranan"), "kanal": ("Dermankirina kanalê", "bi bêhişkirina herêmî"),
      "cekim": ("Kişandina diranan", "hêsan û emeliyatî, diranên aqil jî"), "beyazlatma": ("Spîkirina diranan", "di yek seansê de"),
      "implant": ("Implant", "ji yek diranî heta hemû çenê"), "zirkonyum": ("Kaplamaya zirkonyumê", "xwezayî û xurt"),
      "ortodonti": ("Ortodontî", "têlên diranan"), "seffafplak": ("Plakên zelal", "têne derxistin û hema nayên dîtin"), "kopru": ("Pira diranan", "ji bo diranên kêm")},
    "hekim_baslik": "Bijîşkê we", "hekim": "Dt. Ramazan Dağ — bijîşkê diranan ê berpirsiyar, Fakulteya Bijîşkiya Diranan a Zanîngeha Çukurovayê, 5 sal tecrûbeya klînîkî.",
    "saat_baslik": "Demjimêrên kar", "saatler": ["Duşem–În: 09:00–18:00", "Şemî: 10:00–14:00", "Yekşem: girtî"],
    "adres_baslik": "Navnîşan", "adres": "Yenikent Mah. 9124 Sk. Beylerbeyi Plaza No: 2 G, Qoser (Kızıltepe) / Mêrdîn — li hember Nexweşxaneya Dewletê ya Qoserê", "harita": "Li Google Mapsê veke",
    "sss": [("Muayeneya yekem belaş e?", "Erê. Muayeneya yekem û plana dermankirinê belaş in."),
            ("Klînîk li ku ye?", "Yenikent Mah. 9124 Sk. Beylerbeyi Plaza No: 2 G, Qoser (Kızıltepe) / Mêrdîn, li hember Nexweşxaneya Dewletê ya Qoserê."),
            ("Ez bê hesab dikarim randevûyê bigirim?", "Erê. Hûn dikarin tenê bi nav û hejmara telefonê randevûyê bigirin, an jî telefon bikin yan li WhatsAppê binivîsin."),
            ("Dermankirina implantê çiqas dom dike?", "Bi gelemperî 2–3 seans. Implant di nava 3–6 mehan de bi hestî re dibe yek; di vê navberê de diranekî demkî tê bikaranîn.")],
    "uyari": "Ev rûpel agahiyên giştî dide û şûna muayeneya bijîşkê diranan nagire.",
    "tr_not": "Malpera me ya sereke û randevûya serhêl bi tirkî ne:"},
}


def dil_sayfasi(kod):
    v = DIL_SAYFALARI[kod]
    yol = kod + "/"
    menu = " · ".join('<a href="/Nurdis-site/%s"%s>%s</a>' % (y, ' aria-current="page"' if k == kod else "", html.escape(ad)) for k, ad, y in DILLER)
    hizmet = "".join("<li><b>%s</b> — %s</li>" % tuple(html.escape(x) for x in v["hizmetler"][h]) for h in HIZMET_SIRASI)
    sss = "".join('<div class="kart"><h2>%s</h2><p>%s</p></div>' % (html.escape(q), html.escape(c)) for q, c in v["sss"])
    icerik = ('<p class="kirinti">%s</p>' % menu
              + "<h1>%s</h1>" % html.escape(v["h1"])
              + '<p class="ozet">%s</p>' % html.escape(v["giris"])
              + '<a class="cta" href="/Nurdis-site/#booking">%s</a>' % html.escape(v["randevu"])
              + '<div class="cta-alt"><a class="ara" href="tel:%s">%s</a><a class="wa" href="https://wa.me/905051050302">%s</a></div>' % (TEL, html.escape(v["ara"]), html.escape(v["wa"]))
              + '<div class="kart"><h2>%s</h2><ul>%s</ul></div>' % (html.escape(v["hizmetler_baslik"]), hizmet)
              + '<div class="kart"><h2>%s</h2><p>%s</p></div>' % (html.escape(v["hekim_baslik"]), html.escape(v["hekim"]))
              + '<div class="kart"><h2>%s</h2><p>%s</p></div>' % (html.escape(v["saat_baslik"]), "<br/>".join(html.escape(x) for x in v["saatler"]))
              + '<div class="kart"><h2>%s</h2><p>%s</p><p><a href="%s">%s</a></p></div>' % (html.escape(v["adres_baslik"]), html.escape(v["adres"]), HARITA, html.escape(v["harita"]))
              + sss
              + '<div class="uyari">%s</div>' % html.escape(v["uyari"])
              + '<p style="font-size:13px;color:#5D7480;">%s <a href="/Nurdis-site/">nurdisdentalklinik.github.io/Nurdis-site</a></p>' % html.escape(v["tr_not"]))
    sayfa_url = SITE + "/" + yol
    jsonld = {"@context": "https://schema.org", "@graph": [
        {**klinik_varligi(None, None, v["yerel_ad"]), "description": v["aciklama"],
         "availableService": [{"@type": "MedicalProcedure", "name": v["hizmetler"][h][0]} for h in HIZMET_SIRASI]},
        {"@type": "WebPage", "@id": sayfa_url, "url": sayfa_url, "name": v["baslik"], "inLanguage": kod, "about": {"@id": SITE + "/#klinik"}},
        {"@type": "FAQPage", "inLanguage": kod, "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": c}} for q, c in v["sss"]]}]}
    return yol, sayfa_html(v["baslik"], v["aciklama"], yol, icerik, jsonld, dil=kod, hreflang=ana_hreflang())


def llms_metni(hizmetler):
    """Yapay zekâ asistanları için kısa, doğrulanabilir klinik özeti (llms.txt)."""
    s = ["# Nur Diş & Dental Klinik (Diş Hekimi Ramazan Dağ)", "",
         "> Mardin Kızıltepe'de diş kliniği. Sorumlu diş hekimi Dt. Ramazan Dağ (Çukurova Üniversitesi Diş Hekimliği Fakültesi, 5 yıl klinik deneyim). İlk muayene ve tedavi planı ücretsizdir.", "",
         "- Adres: " + ADRES, "- Telefon / WhatsApp: " + TEL_GORUNUM + " (" + TEL + ")",
         "- Çalışma saatleri: Pazartesi–Cuma 09:00–18:00, Cumartesi 10:00–14:00, Pazar kapalı",
         "- Google Haritalar (İşletme Profili): " + HARITA, "- Online randevu (hesap gerekmez): " + SITE + "/#booking",
         "- Hizmet verilen bölge: Kızıltepe, Mardin, Nusaybin, Midyat, Derik, Artuklu", "", "## Tedaviler"]
    for h in hizmetler:
        s.append("- [%s](%s/hizmet/%s.html): %s Fiyat bilgisi: %s." % (h["name"], SITE, h["id"], h["desc"], h["price"]))
    s += ["", "## Diğer diller", "- English: %s/en/" % SITE, "- Deutsch: %s/de/" % SITE, "- Kurmancî: %s/ku/" % SITE,
          "", "## Bilgi kaynakları", "- Diş sağlığı rehberi ve makaleler: %s/blog.html" % SITE,
          "", "## English summary",
          "Nur Diş & Dental Klinik is a dental clinic in Kızıltepe, Mardin, Turkey, opposite Kızıltepe State Hospital. Dentist in charge: Dt. Ramazan Dağ. Treatments: implants, root canal treatment, zirconia crowns, teeth whitening, orthodontics, clear aligners, bridges, fillings, extractions and cleaning. First examination free. Phone/WhatsApp: +90 505 105 03 02. Hours: Mon–Fri 09:00–18:00, Sat 10:00–14:00."]
    return "\n".join(s) + "\n"


def main():
    core = js_oku("js/core.js")
    bilgi = js_oku("js/bilgi.js")

    # --- Hizmetler ---
    s_blok = dizi_cikar(core, "SERVICES")
    hizmetler = []
    for kayit in kayitlara_ayir(s_blok):
        hid = alan(kayit, "id") or re.search(r'id:\s*"([^"]+)"', kayit).group(1)
        hizmetler.append({
            "id": hid,
            "name": alan(kayit, "name"),
            "price": alan(kayit, "price"),
            "desc": alan(kayit, "desc"),
            "img": alan(kayit, "img"),
            "info": alan(kayit, "info"),
        })

    # --- Tedavi rehberleri ---
    t_blok = dizi_cikar(bilgi, "BI_TEDAVI")
    tedaviler = {}
    for kayit in kayitlara_ayir(t_blok):
        tid = alan(kayit, "id")
        tedaviler[tid] = {
            "id": tid, "ad": alan(kayit, "ad"),
            "nedir": alan(kayit, "nedir"), "neZaman": alan(kayit, "neZaman"),
            "seans": alan(kayit, "seans"), "sure": alan(kayit, "sure"),
            "agri": alan(kayit, "agri"), "sonrasi": alan(kayit, "sonrasi"),
            "bakim": alan(kayit, "bakim"),
        }

    # --- Makaleler ---
    m_blok = dizi_cikar(bilgi, "BI_MAKALE")
    makaleler = []
    for kayit in kayitlara_ayir(m_blok):
        makaleler.append({
            "grup": alan(kayit, "grup"), "ikon": alan(kayit, "ikon"),
            "baslik": alan(kayit, "baslik"), "ozet": alan(kayit, "ozet"),
            "govde": alan(kayit, "govde"),
        })

    print("Bulunan: %d hizmet, %d tedavi rehberi, %d makale" %
          (len(hizmetler), len(tedaviler), len(makaleler)))

    os.makedirs(os.path.join(KOK, "hizmet"), exist_ok=True)
    os.makedirs(os.path.join(KOK, "rehber"), exist_ok=True)
    os.makedirs(os.path.join(KOK, "bilgi"), exist_ok=True)

    urller = [("/", 1.0, "weekly")]

    # Hizmet sayfaları
    for i, s in enumerate(hizmetler):
        digerleri = [d for d in hizmetler if d["id"] != s["id"]]
        t = tedaviler.get(s["id"]) or (
            tedaviler.get("plak") if s["id"] == "seffafplak" else None)
        yol, baslik, aciklama, html_metin = hizmet_sayfasi(s, t, digerleri)
        with open(os.path.join(KOK, yol), "w", encoding="utf-8") as f:
            f.write(html_metin)
        urller.append(("/" + yol, 0.9, "monthly"))
        print("  hizmet/%s.html" % s["id"])

    # Rehber sayfaları
    for t in tedaviler.values():
        yol, baslik, aciklama, html_metin = rehber_sayfasi(t)
        with open(os.path.join(KOK, yol), "w", encoding="utf-8") as f:
            f.write(html_metin)
        urller.append(("/" + yol, 0.8, "monthly"))
    print("  %d rehber sayfası" % len(tedaviler))

    # Makale sayfaları
    for i, m in enumerate(makaleler):
        yol, baslik, aciklama, html_metin = makale_sayfasi(m, i)
        with open(os.path.join(KOK, yol), "w", encoding="utf-8") as f:
            f.write(html_metin)
        urller.append(("/" + yol, 0.7, "monthly"))
    print("  %d makale sayfası" % len(makaleler))

    # --- ARAPÇA SAYFALAR (madde 15) — kullanıcı isteğiyle ÜRETİM KAPALI ---
    if not ARAPCA_URET:
        print("  (Arapça sayfa üretimi KAPALI — mevcut dosyalar korunuyor)")
    os.makedirs(os.path.join(KOK, "ar", "hizmet"), exist_ok=True)
    ar_sayfa = 0
    for s_h in (hizmetler if ARAPCA_URET else []):
        if s_h["id"] not in AR_HIZMET:
            continue
        digerleri = [d for d in hizmetler if d["id"] != s_h["id"]]
        yol, baslik, aciklama, html_metin = arapca_hizmet_sayfasi(s_h, AR_HIZMET[s_h["id"]], digerleri)
        with open(os.path.join(KOK, yol), "w", encoding="utf-8") as f:
            f.write(html_metin)
        urller.append(("/" + yol, 0.8, "monthly"))
        ar_sayfa += 1

    if ARAPCA_URET:
        # Arapça ana sayfa
        ar_kartlar = "".join(
            '<a href="/Nurdis-site/ar/hizmet/%s.html">%s <span>· %s</span></a>'
            % (h["id"], html.escape(AR_HIZMET[h["id"]][0]), html.escape(AR_HIZMET[h["id"]][1][:55]))
            for h in hizmetler if h["id"] in AR_HIZMET)
        ar_icerik = (
            '<h1>عيادة نور لطب الأسنان</h1>'
            '<p class="ozet">%s — %s</p>' % (ADRES, "رعاية أسنان موثوقة في قزلتَبه، ماردين")
            + '<a class="cta" href="/Nurdis-site/#booking">🦷 %s</a>' % AR_SABLON["randevu"]
            + '<div class="cta-alt"><a class="ara" href="tel:%s">📞 %s</a>'
              '<a class="wa" href="https://wa.me/905051050302">💬 %s</a></div>'
              % (TEL, AR_SABLON["ara"], AR_SABLON["wa"])
            + '<div class="ilgili"><h2>العلاجات</h2>%s</div>' % ar_kartlar
            + '<div class="uyari">%s</div>' % AR_SABLON["uyari"]
            + '<p style="font-size:13px;color:#5D7480;">الموقع بالتركية: '
              '<a href="/Nurdis-site/">nurdisdentalklinik.github.io</a></p>'
        )
        ar_jsonld = {"@context": "https://schema.org", **klinik_varligi(SITE + "/ar/", "ar", "عيادة نور لطب الأسنان")}
        ar_ana = sayfa_html("عيادة نور لطب الأسنان — قزلتَبه ماردين | Nur Diş",
                            "عيادة أسنان في قزلتَبه ماردين. زراعة، تقويم، تبييض، علاج عصب. الفحص الأول مجاني.",
                            "ar/", ar_icerik, ar_jsonld, dil="ar",
                            hreflang=ana_hreflang())
        with open(os.path.join(KOK, "ar", "index.html"), "w", encoding="utf-8") as f:
            f.write(ar_ana)
        urller.append(("/ar/", 0.9, "monthly"))
        ar_sayfa += 1
    print("  %d Arapça sayfa (ar/)" % ar_sayfa)

    # --- v143: diğer dillerdeki ana sayfalar ---
    for kod in DIL_SAYFALARI:
        yol, metin = dil_sayfasi(kod)
        os.makedirs(os.path.join(KOK, kod), exist_ok=True)
        with open(os.path.join(KOK, kod, "index.html"), "w", encoding="utf-8") as f:
            f.write(metin)
        urller.append(("/" + yol, 0.9, "monthly"))
        print("  %s/index.html" % kod)
    with open(os.path.join(KOK, "llms.txt"), "w", encoding="utf-8") as f:
        f.write(llms_metni(hizmetler))
    print("  llms.txt")

    # --- sitemap.xml ---
    bugun = datetime.date.today().isoformat()
    satirlar = ['<?xml version="1.0" encoding="UTF-8"?>',
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    # Ana sayfa + mevcut statik
    kume = ["/" + y for _, _, y in DILLER]
    alternatif = "".join('<xhtml:link rel="alternate" hreflang="%s" href="%s/%s"/>' % (k, SITE, y) for k, _, y in DILLER) \
        + '<xhtml:link rel="alternate" hreflang="x-default" href="%s/"/>' % SITE

    def url_satiri(yol, oncelik, siklik):
        ek = alternatif if yol in kume else ""
        return ("  <url><loc>%s%s</loc><lastmod>%s</lastmod><changefreq>%s</changefreq><priority>%.1f</priority>%s</url>"
                % (SITE, yol, bugun, siklik, oncelik, ek))
    satirlar.append(url_satiri("/", 1.0, "weekly"))
    satirlar.append(url_satiri("/blog.html", 1.0, "weekly"))
    for yol, oncelik, siklik in urller[1:]:
        satirlar.append(url_satiri(yol, oncelik, siklik))
    satirlar.append("</urlset>")
    with open(os.path.join(KOK, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write("\n".join(satirlar))
    print("  sitemap.xml (%d URL)" % (len(urller) + 1))

    # --- blog.html: bilgi merkezi ---
    gruplar = {}
    for m in makaleler:
        gruplar.setdefault(m.get("grup", "Genel"), []).append(m)

    bloklar = []
    bloklar.append('<h1>Bilgi Merkezi</h1>')
    bloklar.append('<p class="ozet">Ağız ve diş sağlığı hakkında %d yazı, '
                   '%d tedavi rehberi. Hekiminiz onaylı içerikler.</p>'
                   % (len(makaleler), len(tedaviler)))

    bloklar.append('<div class="ilgili"><h2>Tedavi rehberleri</h2>')
    for t in tedaviler.values():
        bloklar.append('<a href="/Nurdis-site/rehber/%s.html">%s <span>· aşama aşama</span></a>'
                       % (t["id"], html.escape(t["ad"])))
    bloklar.append('</div>')

    for grup, liste in gruplar.items():
        bloklar.append('<div class="ilgili"><h2>%s</h2>' % html.escape(grup))
        for m in liste:
            bloklar.append('<a href="/Nurdis-site/bilgi/%s.html">%s <span>· %s</span></a>'
                           % (slug(m["baslik"]), html.escape(m["baslik"]),
                              html.escape(m.get("ozet", "")[:60])))
        bloklar.append('</div>')

    bloklar.append('<a class="cta" href="/Nurdis-site/#booking">🦷 Ücretsiz Muayene — Randevu Al</a>')

    jsonld = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": "Bilgi Merkezi",
        "description": "Ağız ve diş sağlığı yazıları ve tedavi rehberleri",
        "publisher": {"@type": "Organization", "name": KLINIK, "url": SITE}
    }
    icerik = sayfa_html("Bilgi Merkezi — Ağız ve Diş Sağlığı Yazıları | " + KLINIK,
                        "Ağız ve diş sağlığı hakkında %d yazı ve %d tedavi rehberi."
                        % (len(makaleler), len(tedaviler)),
                        "blog.html", "".join(bloklar), jsonld)
    with open(os.path.join(KOK, "blog.html"), "w", encoding="utf-8") as f:
        f.write(icerik)
    print("  blog.html")

    # --- robots.txt: sitemap satırını güncelle ---
    robots_yolu = os.path.join(KOK, "robots.txt")
    if os.path.exists(robots_yolu):
        r = open(robots_yolu, encoding="utf-8").read()
        if "Sitemap:" not in r:
            r = r.rstrip() + "\n\nSitemap: %s/sitemap.xml\n" % SITE
            open(robots_yolu, "w", encoding="utf-8").write(r)
            print("  robots.txt: sitemap eklendi")

    print("\nTOPLAM: %d sayfa üretildi." % (len(hizmetler) + len(tedaviler) + len(makaleler) + 1))


if __name__ == "__main__":
    main()
