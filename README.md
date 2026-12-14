# BigBullApp Web Sitesi

BigBullApp (Cloudstream + Nuvio) resmi web sayfası ve statik varlık deposu: <https://bigbullapp.github.io/>

## Özellikler

- **Kurulum Konsolu:** Cloudstream depo adresi / kısa kodları ve Nuvio eklenti / katalog / rozet bağlantıları için tek tık kopyalama ve derin bağlantı (`?install=cloudstream`, `?install=nuvio-katalog`).
- **Adım Adım Kurulum Rehberi (`#rehber`):** Cloudstream (`recloudstream/cloudstream`) ve Nuvio (`NuvioMedia/NuvioMobile`, `NuvioMedia/NuvioTV`) resmi GitHub Releases indirme bağlantıları ve kurulum adımları.
- **Sağlayıcı Dizini:** Arama, kategori (etikete göre), platform, durum (Aktif / Pasif / VPN), sıralama, Kart / Tablo görünümü ve filtrelere göre canlı güncellenen istatistik grafiği.
- **Güvenlik ve Erişilebilirlik:** Katı Content-Security-Policy (otomatik senkronlanan SHA-256 hash), koyu/açık tema, klavye navigasyonu, `prefers-reduced-motion` / `prefers-contrast` / `forced-colors` desteği ve JS kapalı ortamlar için statik `<noscript>` sağlayıcı listesi.

## Yerel Geliştirme

Gereksinim: **Node.js >= 22** (kurulum için `npm ci`). İsteğe bağlı olarak simge ve rozet üretimi için Python 3 + Pillow.

```bash
# Bağımlılıkları kur
npm ci

# ES modüllerini ve CSS'i derle, minify et ve içerik hash'li dist/ üret
npm run build

# index.html, DESIGN.md ve sitemap.xml dosyalarını data/providers.json ile senkronla
npm run sync

# Yerel geliştirme sunucusu (http://127.0.0.1:4173)
npm run serve

# Tüm statik doğrulama (build:check + sync:check + ESLint + Stylelint + html-validate + birim testler)
npm run check

# Gerçek tarayıcı E2E ve axe-core erişilebilirlik testleri (Playwright)
npm run test:e2e

# Dış bağlantı kontrolü
npm run check:links
```

## Proje Yapısı ve Varlıklar

| Yol | Amaç |
|---|---|
| `src/js/*.js`, `src/styles.css`, `src/liquid-glass.js` | Modüler ES kaynak kodları ve Liquid Glass tasarım sistemi (bkz. `DESIGN.md`). |
| `dist/app.<hash>.js`, `dist/styles.<hash>.css`, `dist/liquid-glass.<hash>.js` | `esbuild` + `lightningcss` ile üretilmiş minify + içerik hash'li üretim varlıkları. |
| `index.html`, `404.html`, `manifest.webmanifest`, `robots.txt`, `sitemap.xml` | Kök HTML sayfaları, PWA manifesti ve arama motoru meta dosyaları. |
| `data/providers.json`, `data/providers.schema.json` | Sağlayıcı envanteri (tek veri kaynağı) ve JSON Schema (Draft 2020-12) sözleşmesi. |
| `assets/icons/` | Sağlayıcı kartları için normalize edilmiş 88×88 yerel WebP simgeler. |
| `assets/tv-logos/` | **CanliTV / Nuvio canlı TV eklentileri için GitHub Pages üzerinden sunulan statik kanal logosu CDN'i** (web sayfasından doğrudan çağrılmaz; eklenti istemcileri bu URL'leri tüketir, silinmemelidir). |
| `badges/` | Nuvio ve Stremio akış kartı rozet paketi (`bigbull-badges.json`, 110 rozet) ve regex derleyici (`compile-badge-regex.mjs`). |
| `scripts/` | `build.mjs` (minify+hash), `sync-html.mjs` (HTML/CSP/DESIGN/sitemap senkronu), `sync-icons.mjs` (88×88 WebP), `generate-badges.mjs`, `check-links.mjs`, `serve.mjs`. |
| `tests/` | `site.test.mjs` (şema, CSP, SEO, rozet regex, WebP/PNG bütünlüğü, performans bütçesi, birim testler) ve `e2e.spec.mjs` (Playwright + `axe-core`). |

## Veri Güncelleme ve Dağıtım Akışı

1. Sağlayıcı kaynak kodu ve eklentiler ana depoda bulunur: <https://github.com/F0Rextasy/bigbullapp-cs>
2. Ana depodaki yayın/güncelleme otomasyonu yeni `data/providers.json` dosyasını bu depoya aktarır ve `node scripts/sync-html.mjs` ile `index.html`, `DESIGN.md` ve `sitemap.xml` dosyalarını günceller ("Sağlayıcı dizini güncellendi" commit'leri).
3. `main` dalına yapılan her push ve PR'da `.github/workflows/ci.yml` çalışır (`npm run check`, Playwright + `axe-core`, dış link kontrolü ve Lighthouse CI); GitHub Pages doğrudan `main` dalının kök dizininden yayın yapar (`.nojekyll` ile Jekyll devre dışıdır).

## Katkı Kuralları

- `src/` altında değişiklik yaptıktan sonra `npm run build` çalıştırın.
- `data/providers.json` üzerinde değişiklik yaptıktan sonra `npm run sync` çalıştırın.
- Commit öncesi `npm run check` ve `npm run test:e2e` komutlarının hatasız geçtiğini doğrulayın.
- Yeni simge eklendiğinde `assets/icons/` altında 88×88 WebP formatını koruyun ve sahipsiz (orphan) simge bırakmayın.
