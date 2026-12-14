# BigBullApp Web Sitesi Yol Haritası (`todo.md`)

Bu liste, proje incelemesinde (2026-12-14) tespit edilen tüm hata, eksik ve önerileri içerir.

## 1. Hemen — Gerçek Hatalar ve Tutarsızlıklar

- [x] **Statik `index.html` tooltip ve yüzde metinlerini senkronla:** `scripts/sync-html.mjs` artık `#stats-donut-wrap`, `#bar-cs-row`, `#bar-nuvio-row`, `#bar-passive-row` `data-tooltip` özniteliklerini ve `#stats-category-summary` metnini `data/providers.json` ile senkronluyor; `tests/site.test.mjs` hepsini doğruluyor.
- [x] **`DESIGN.md` sayılarını düzelt:** `computeDesignSync` ile `DESIGN.md` sayıları (`138` CS, `135` Nuvio, `245` Canlı TV, `145` sağlayıcı) `scripts/sync-html.mjs` ve `--check` kapsamına alındı.
- [x] **375px yatay taşmayı gerçekten düzelt:** `src/styles.css` içinde `@media (max-width: 390px)` kuralına `.brand { flex-shrink: 1; }` eklendi; Playwright ve Chrome DevTools'ta `375px`, `350px` ve `320px` (koyu + açık tema, tüm sekmeler ve popover) `0px` taşma ile doğrulandı.
- [x] **`todo.md` dosyasını commit'le:** Tüm değişikliklerle birlikte yerel commit oluşturuldu.
- [x] **`README.md` dosyasını doldur:** Kurulum, `build`/`sync`/`lint`/`test:e2e`/`check:links` komutları, proje yapısı, `data/providers.schema.json`, veri güncelleme/dağıtım akışı, `assets/tv-logos/` CDN rolü ve katkı kuralları eklendi.
- [x] **Footer "Sürüm Notları" linkini doğrula:** `git ls-remote --symref` (`refs/heads/master`) ve `npm run check:links` (`HTTP 200`) ile doğrulandı.
- [x] **Veri güncelleme ve dağıtım akışını belgele:** `bigbullapp-cs` → `providers.json` → `npm run sync` → `ci.yml` → GitHub Pages akışı `README.md` içine eklendi.
- [x] **Cloudstream & Nuvio "Nasıl Kurulur?" rehber alanı ekle (`#rehber`):** Resmi GitHub repo ve Releases bağlantıları (`recloudstream/cloudstream`, `NuvioMedia/NuvioMobile`, `NuvioMedia/NuvioTV`) ve 4 adımlı kurulum kartları eklendi, menü ve footer bağlantıları güncellendi.

## 2. Güvenlik Ağı — Araçlar, Testler, CI

- [x] **`package.json` ekle:** `engines.node >= 22.0.0`, `"type": "module"` ve tüm `build`, `sync`, `lint`, `format`, `test`, `test:e2e`, `check:links`, `check`, `serve` komutları eklendi.
- [x] **Linter ve biçimlendirici ekle:** ESLint (`eslint.config.mjs`), Stylelint (`.stylelintrc.json`), Prettier (`.prettierrc.json`) ve `html-validate` (`.htmlvalidate.json`) kuruldu; `npm run lint` sıfır hata/uyarı ile geçiyor (HTML5 `<button>` içi `<div>` ve `<section>` landmark iyileştirmeleri dahil).
- [x] **Gerçek tarayıcı testleri ekle (Playwright):** `playwright.config.mjs` ve `tests/e2e.spec.mjs` eklendi (`3/3` geçti: masaüstü akış + `#rehber`, mobil 375px taşma kontrolü, `404.html`).
- [x] **Otomatik erişilebilirlik testi ekle:** `@axe-core/playwright` hem koyu hem açık temada 0 ihlal ile geçiyor ve CI'da çalışıyor.
- [x] **CI'ya link kontrolü ve Lighthouse CI ekle:** `scripts/check-links.mjs` (16/16 `200 OK`), `.lighthouserc.json` ve `.github/workflows/ci.yml` güncellendi.
- [x] **`providers.json` için JSON Schema ekle:** `data/providers.schema.json` (Draft 2020-12) oluşturuldu ve `tests/site.test.mjs` içinde şema doğrulaması eklendi.

## 3. SEO ve Paylaşım

- [x] **Sağlayıcı listesini JS'siz görünür yap:** `scripts/sync-html.mjs` artık `<noscript id="providers-noscript">` içine A–Z sıralı tüm 145 sağlayıcıyı statik HTML olarak basıyor.
- [x] **1200×630 `og:image` hazırla ve `twitter:card` değerini `summary_large_image` yap:** `assets/og-card.jpg` (1200×630, 111 KB progressive JPEG) üretildi ve bağlandı.
- [x] **JSON-LD ekle:** `WebSite` ve `SoftwareApplication` (`softwareVersion` senkronlu) `@graph` bloğu eklendi ve testlerle doğrulandı.
- [x] **`404.html` ekle:** Liquid Glass temasına uyumlu, katı CSP'li ve hash'li CSS bağlantılı `404.html` eklendi.
- [x] **Web manifest ekle (`manifest.webmanifest`):** Oluşturuldu, `index.html` içine bağlandı ve test edildi.
- [x] **`sitemap.xml` sadeleştir:** Kullanılmayan `<changefreq>` ve `<priority>` kaldırıldı.

## 4. Performans

- [x] **CSS ve JS'i minify et, dosya adlarına içerik hash'i ekle:** `scripts/build.mjs` (`esbuild` + `lightningcss`) `dist/app.<hash>.js`, `dist/styles.<hash>.css`, `dist/liquid-glass.<hash>.js` üretip `index.html` ve `404.html` referanslarını otomatik güncelliyor (`--check` CI'da aktif).
- [x] **`assets/icons/` PNG'lerini (139 adet) WebP'ye çevir:** 139 simge 88×88 WebP'ye dönüştürüldü (**515 KB → 374 KB, %27.4 küçülme**); `scripts/sync-icons.mjs` WebP üretecek şekilde güncellendi, `safeIconPath()` dış `.png` yollarını otomatik `.webp`'ye eşleyerek geriye dönük uyumluluk sağlıyor.
- [x] **`assets/tv-logos/` kararını ver:** CanliTV / Nuvio canlı TV eklentileri için statik CDN olduğu doğrulandı, korundu ve `README.md` içinde belgelendi.
- [x] **Forced reflow'u gider:** `initScrollTop()` başlangıç `window.scrollY` okuması `requestAnimationFrame` içine alınarak 30 ms'lik forced reflow kaldırıldı.
- [x] **`pointermove` dinleyicisini `requestAnimationFrame` ile sınırla:** `src/js/glass.js` içinde `rAF` + `{ passive: true }` + `clearHover` iptali uygulandı.

## 5. Kod Kalitesi ve Bakım

- [x] **`app.js` dosyasını ES modüllerine böl:** `src/js/` altında 7 odaklanmış ES modülüne (`constants`, `stats`, `theme`, `clipboard`, `render`, `glass`, `main`) ayrıldı, birim testler saf yardımcı fonksiyonları doğrudan içe aktararak test ediyor.
- [x] **Inline script CSP hash bakımını otomatikleştir:** `scripts/sync-html.mjs` (`syncCspScriptHashes`) inline `<script>` SHA-256 hash'lerini otomatik senkronluyor (böylece 450 B tema betiği dış dosyaya taşınarak render-blocking LCP gecikmesi yaratılmadan elle hash bakımı tamamen ortadan kalktı).
- [x] **Sağlayıcı sayılarını tek kaynaktan üret:** `src/js/stats.js` (`computeProviderSummary`) ve `scripts/sync-html.mjs` (`computeProviderStats`) ile tekil hesaplama katmanına geçildi.
- [x] **Kategori sayım tanımını netleştir:** Filtre panelindeki başlık `Kategori (etikete göre)` olarak netleştirildi.
- [x] **`src/styles.css` `!important` kullanımlarını gözden geçir:** 16 kullanımın tamamı doğrulandı (`[hidden]`, `.visually-hidden`, `prefers-reduced-motion`, `@media print`); gereksiz override yok.

## 6. Uzun Vadeli

- [x] **Sayı ve metin kaynağını tekilleştir:** `npm run sync` komutu `data/providers.json` kaynağından `index.html`, `DESIGN.md` ve `sitemap.xml` dosyalarını tek seferde güncelliyor.
- [x] **Performans bütçesi tanımla:** `tests/site.test.mjs` içine hash'li `dist/` paketleri (gzip) ve `assets/icons/` toplam boyut üst sınırları eklendi (CI'da otomatik çalışır).
