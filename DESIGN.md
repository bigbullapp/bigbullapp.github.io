# BigBullApp Web Tasarım Sistemi

Dial: ENERGY 2 / RHYTHM 2 / MOTION 2

Design Read: Reading this as: Turkish streaming plugin repository for Cloudstream and Nuvio viewers, returning to the iconic BigBullApp illustrated mascot identity set against an expansive widescreen backdrop with restrained Liquid Glass surfaces, dial ENERGY 2 / RHYTHM 2 / MOTION 2.

## Yon (Direction)

- **Product:** Cloudstream ve Nuvio istemcileri için 139 Cloudstream modülü, 136 aktif Nuvio eklentisi ve 245 canlı TV kanalını tek kurulum adresinde sunan Türkçe sağlayıcı deposu (toplam 144 sağlayıcı).
- **Character:** editoryal, optik, davetkar
- **World:** BigBullApp'in ikonik kulaklıklı karakterinin geniş ekran altın halesi üzerinde süzülen yalın optik cam paneller (Liquid Glass).
- **Moments:**
  1. Hero arkasını kaplayan dev BigBullApp illüstrasyonu üzerinde yüzen Liquid Glass üst bar ve Kurulum konsolu.
  2. Cam kenarlıklı (specular rim-light) çerçevelere oturan 144 sağlayıcıyı kapsayan 3 sütunlu dizin (Kart/Tablo görünümü, dinamik KPI/grafik filtreleme) ve yenilenmiş Liquid Glass alt bilgi paneli.
- **Signature:** İkonik BigBullApp altın (`#F4B942`) vurgusu, optik cam kenar yansıması ve dokunsal `tabular-nums` indeks sayıları.

## Renk Sistemi

### Koyu Tema (Varsayilan, `data-theme="dark"`)

- `--dark-bg-canvas`: `#070B18`
- `--dark-bg-surface`: `#0E152B`
- `--dark-bg-card`: `rgba(16, 26, 54, 0.72)`
- `--dark-bg-glass`: `rgba(14, 22, 46, 0.28)`
- `--dark-border-glass`: `rgba(255, 255, 255, 0.28)`
- `--dark-border-hairline`: `rgba(182, 206, 255, 0.18)`
- `--dark-border-control`: `rgba(206, 222, 255, 0.44)` (`>= 3:1` WCAG 1.4.11)
- `--dark-text-primary`: `#F3F6FF`
- `--dark-text-secondary`: `#BFCBE8`
- `--dark-text-muted`: `#8FA3CF`
- `--dark-accent`: `#F4B942`
- `--dark-accent-hover`: `#F7C96A`
- `--dark-accent-ink`: `#070B18`
- `--dark-status-ok`: `#34D399`
- `--dark-status-live`: `#F4B942`
- `--dark-status-off`: `#8FA3CF`
- `--dark-status-err`: `#F87171`

### Acik Tema (`data-theme="light"`)

- `--light-bg-canvas`: `#EEF2FA`
- `--light-bg-surface`: `#FFFFFF`
- `--light-bg-card`: `rgba(255, 255, 255, 0.78)`
- `--light-bg-glass`: `rgba(255, 255, 255, 0.42)`
- `--light-border-glass`: `rgba(255, 255, 255, 0.85)`
- `--light-border-hairline`: `rgba(29, 53, 128, 0.14)`
- `--light-border-control`: `rgba(29, 53, 128, 0.60)` (`>= 3:1` WCAG 1.4.11)
- `--light-text-primary`: `#0F1733`
- `--light-text-secondary`: `#344166`
- `--light-text-muted`: `#505E82`
- `--light-accent`: `#1D3580`
- `--light-accent-hover`: `#142663`
- `--light-accent-ink`: `#FFFFFF`
- `--light-accent-signal`: `#9A5B00`
- `--light-status-ok`: `#0F7A4D`
- `--light-status-live`: `#9A5B00`
- `--light-status-off`: `#505E82`
- `--light-status-err`: `#B91C1C`

## Typography

### Font Aileleri

- Display (`--font-display`): `Newsreader`, Georgia, serif (weights 500)
- Arayuz / Govde (`--font-sans`): `Schibsted Grotesk`, system-ui, sans-serif (weights 400, 500, 600)
- Kod / Sayaclar (`--font-mono`): `JetBrains Mono`, ui-monospace, monospace (weights 400, 600)

### Boyut Olcegi (Yalniz Bu 7 Adim)

- `12px` (`0.75rem`): Tus kapaklari ve meta veriler
- `14px` (`0.875rem`): Navigasyon, butonlar, filtre haplari, kart alt durumlari
- `16px` (`1rem`): Govde metni, hero aciklamasi, arama girdisi
- `20px` (`1.25rem`): Saglayici kart basliklari (`h3`) ve alt basliklar
- `28px` (`1.75rem`): Kurulum panel basligi (`h2`)
- `36px` (`2.25rem`): Bolum basliklari (`h2`) ve mobil `h1`
- `52px` (`3.25rem`): Masaustu `h1`

## Liquid Glass, Kose & Bosluk Olcegi

- **Kromatik Kirilma Motoru (`liquid-glass.js`, Yalnizca Hover Aninda):** Kaydirma sirasinda statik bozulmayi ve yuvarlak imlec parlamasini onlemek icin SVG `feDisplacementMap` + 3 kanalli `feColorMatrix`/`feBlend` kirilmasi yalnizca fareyle ilgili cam panelin (`.header-glass`, `.install-glass`, `.stats-chart-glass`, `.search-bar-glass`, `.filter-icon-btn`, `.filter-popover`, `.mobile-drawer`, `.footer-glass`, `.scroll-top-btn`, `.btn-glass`) uzerine gelindiginde o ogeye uygulanir ve fare ayrildiginda kaldirilir (`destroy()`); tum cam paneller ve kartlar icin tam kenar optik spekuler parlamasi (`.is-glass-hover`) hem koyu hem acik temada calisir.
- **Cam Yuzeyler:** Yuzen Ust Bar, Kurulum Konsolu, Animasyonlu Konsantrik Optik Durum Grafigi (donen tik halkasi, nabizli optik hale, ic Nuvio halkasi + dis aktiflik halkasi + 4 KPI kutusu + pariltili gradyan cubuklar), Arama Cubugu, Filtre Popover'i (`#filter-popover`), Footer Paneli ve Hero `.btn-glass` butonlari. Kategori haplari ve `Platform / Durum / Sirala` secicileri tek bir kompakt ikon popover'ina (`#filter-popover`) toplanmistir; aktif filtreler `.providers-toolbar` icinde cikarilabilir cam haplar olarak gosterilir.
- **Kartlar & Tablo:** Kartlar (`--radius-panel: 24px`) 60fps kaydirma icin `backdrop-filter` olmadan optik spekuler ust kenar isigi kullanir; `Kart / Tablo` degistirici dogrudan saglayici listesinin ustundedir ve tablo 4 sutundan (`Saglayici`, `Tur`, `Cloudstream`, `Nuvio`) olusur.
- Tum bosluklar `4px` izgarasinda (`--space-1..16`, `4px..64px`), z-index katmanlari (`--z-ambient..--z-skip`), destek renkleri (`--support-*`) ve ortam gradyanlari (`--ambient-bg`) tokenlastirilmistir.
