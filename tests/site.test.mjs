import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import zlib from "node:zlib";
import { compileBadgePattern } from "../badges/compile-badge-regex.mjs";
import { SPECS as BADGE_SPECS } from "../scripts/generate-badges.mjs";
import { computeDesignSync, computeHtmlSync, computeSitemapSync, syncCspScriptHashes, syncHtml } from "../scripts/sync-html.mjs";
import { resolveInstallTarget } from "../src/js/constants.js";
import { computeProviderSummary, safeIconPath } from "../src/js/stats.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readUtf8(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function getBuiltDistFile(prefix, ext) {
  const distDir = path.join(ROOT, "dist");
  const match = fs.readdirSync(distDir).find((f) => f.startsWith(`${prefix}.`) && f.endsWith(ext));
  assert.ok(match, `Missing built asset dist/${prefix}.*${ext} — run npm run build`);
  return path.join("dist", match);
}

function readWebpInfo(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length >= 30, `WebP too small: ${filePath}`);
  assert.equal(buf.subarray(0, 4).toString("ascii"), "RIFF", `Invalid RIFF header: ${filePath}`);
  assert.equal(buf.subarray(8, 12).toString("ascii"), "WEBP", `Invalid WEBP signature: ${filePath}`);
  const chunk = buf.subarray(12, 16).toString("ascii");
  let width = 0;
  let height = 0;
  if (chunk === "VP8X") {
    width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
  } else if (chunk === "VP8L") {
    const bits = buf.readUInt32LE(21);
    width = (bits & 0x3fff) + 1;
    height = ((bits >> 14) & 0x3fff) + 1;
  } else if (chunk === "VP8 ") {
    width = buf.readUInt16LE(26) & 0x3fff;
    height = buf.readUInt16LE(28) & 0x3fff;
  }
  return { width, height, bytes: buf.length };
}

function readPngInfo(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length >= 24, `PNG too small: ${filePath}`);
  assert.ok(buf.subarray(0, 8).equals(PNG_MAGIC), `Invalid PNG signature: ${filePath}`);
  assert.equal(buf.subarray(12, 16).toString("ascii"), "IHDR", `Missing IHDR: ${filePath}`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bytes: buf.length,
    sha256: crypto.createHash("sha256").update(buf).digest("hex")
  };
}

test("data/stats.json is removed and unreferenced", () => {
  assert.equal(fs.existsSync(path.join(ROOT, "data", "stats.json")), false);
  for (const rel of ["index.html", "src/js/main.js", "src/styles.css", "README.md", "DESIGN.md"]) {
    assert.equal(readUtf8(rel).includes("stats.json"), false, `${rel} must not reference stats.json`);
  }
});

test("providers.json counts, schema, and icons are valid and consistent", () => {
  const data = JSON.parse(readUtf8("data/providers.json"));
  assert.equal(typeof data.version, "string");
  assert.ok(Array.isArray(data.providers) && data.providers.length > 0);

  const csCount = data.providers.filter((p) => p.cloudstream).length;
  const passiveCount = data.providers.filter((p) => p.passive).length;
  const nuvioCount = data.providers.filter((p) => (p.nuvio || p.nuvioAddon) && !p.passive).length;

  assert.equal(data.stats.cloudstream, csCount);
  assert.equal(data.stats.passive, passiveCount);
  assert.equal(data.stats.nuvioActive, nuvioCount, `nuvioActive (${data.stats.nuvioActive}) must equal provider-level active Nuvio count (${nuvioCount})`);
  assert.ok(data.stats.nuvioTotal >= nuvioCount, `nuvioTotal (${data.stats.nuvioTotal}) < active provider nuvioCount (${nuvioCount})`);
  if (typeof data.stats.nuvioPlugins === "number") {
    assert.ok(data.stats.nuvioPlugins >= 0 && data.stats.nuvioPlugins <= data.stats.nuvioTotal);
  }
  assert.ok(Number.isInteger(data.stats.liveChannels) && data.stats.liveChannels >= 160, `liveChannels (${data.stats.liveChannels}) out of range`);

  const safeIconRe = /^assets\/(?:icons\/[a-z0-9._-]+\.(?:png|webp)|brand-mark\.webp)$/i;
  const referencedIcons = new Set();
  for (const p of data.providers) {
    assert.equal(typeof p.name, "string");
    assert.ok(p.name.trim().length > 0);
    assert.match(p.icon, safeIconRe, `Unsafe icon path for ${p.name}: ${p.icon}`);
    const resolvedIcon =
      p.icon.endsWith(".png") && fs.existsSync(path.join(ROOT, p.icon.replace(/\.png$/i, ".webp")))
        ? p.icon.replace(/\.png$/i, ".webp")
        : p.icon;
    assert.equal(fs.existsSync(path.join(ROOT, resolvedIcon)), true, `Missing icon file: ${p.icon}`);
    referencedIcons.add(resolvedIcon);
  }
  for (const file of fs.readdirSync(path.join(ROOT, "assets", "icons"))) {
    assert.equal(referencedIcons.has(`assets/icons/${file}`), true, `Orphaned icon in assets/icons/: ${file}`);
  }

  // Validate against data/providers.schema.json contract
  const schema = JSON.parse(readUtf8("data/providers.schema.json"));
  const allowedTop = new Set(Object.keys(schema.properties));
  for (const key of Object.keys(data)) {
    assert.ok(allowedTop.has(key), `Unexpected top-level key in providers.json: ${key}`);
  }
  assert.match(data.version, new RegExp(schema.properties.version.pattern));
  const allowedStats = new Set(Object.keys(schema.properties.stats.properties));
  for (const key of Object.keys(data.stats)) {
    assert.ok(allowedStats.has(key), `Unexpected stats key: ${key}`);
    assert.ok(Number.isInteger(data.stats[key]) && data.stats[key] >= 0, `Invalid stats.${key}`);
  }
  const itemProps = schema.properties.providers.items.properties;
  const allowedItemKeys = new Set(Object.keys(itemProps));
  const allowedCats = new Set(itemProps.category.enum);
  for (const p of data.providers) {
    for (const req of schema.properties.providers.items.required) {
      assert.ok(Object.hasOwn(p, req), `Provider ${p.name} missing required key: ${req}`);
    }
    for (const key of Object.keys(p)) {
      assert.ok(allowedItemKeys.has(key), `Provider ${p.name} has unexpected key: ${key}`);
    }
    assert.ok(allowedCats.has(p.category), `Provider ${p.name} has invalid category: ${p.category}`);
    assert.ok(Array.isArray(p.tags) && p.tags.length >= 1, `Provider ${p.name} must have >=1 tag`);
    assert.equal(new Set(p.tags).size, p.tags.length, `Provider ${p.name} has duplicate tags`);
    for (const t of p.tags) {
      assert.ok(allowedCats.has(t), `Provider ${p.name} has invalid tag: ${t}`);
    }
  }
});

test("index.html matches providers.json counts, security headers, SEO, and a11y", () => {
  const data = JSON.parse(readUtf8("data/providers.json"));
  const html = readUtf8("index.html");

  // Version & stat parity
  assert.match(html, new RegExp(`id="repo-version">v${data.version.replaceAll(".", "\\.")}<`));
  assert.match(html, new RegExp(`id="footer-version">v${data.version.replaceAll(".", "\\.")}<`));
  assert.match(html, new RegExp(`id="stat-cs">${data.stats.cloudstream}<`));
  assert.match(html, new RegExp(`id="stat-nuvio">${data.stats.nuvioActive}<`));
  assert.match(html, new RegExp(`id="stat-channels">${data.stats.liveChannels}<`));
  assert.match(html, new RegExp(`id="bar-nuvio-val">${data.stats.nuvioActive} / ${data.providers.length}<`));
  assert.ok(html.includes(`${data.stats.liveChannels} canlı TV kanalı`));
  assert.ok(html.includes("https://katalog.bigbullapp.com/collections.json"));
  assert.ok(html.includes('data-copy-json="https://katalog.bigbullapp.com/collections.json"'));

  // Security: strict CSP with SHA-256 hashes, Referrer-Policy, no inline styles
  const cspMatch = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i.exec(html);
  assert.ok(cspMatch, "Missing Content-Security-Policy meta tag");
  const csp = cspMatch[1];
  assert.ok(csp.includes("connect-src 'self' https://katalog.bigbullapp.com"), "CSP must allow katalog.bigbullapp.com for mobile JSON copy");
  assert.ok(csp.includes("img-src 'self' data:"), "CSP must allow data: URIs for liquid-glass.js SVG displacement maps");
  assert.equal(csp.includes("'unsafe-inline'"), false, "CSP must not use unsafe-inline");
  assert.match(html, /<meta\s+name="referrer"\s+content="strict-origin-when-cross-origin">/i);
  assert.equal(/\sstyle="/i.test(html), false, "index.html must not contain inline style attributes");

  const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(inlineScripts.length, 2);
  for (const scriptBody of inlineScripts) {
    const normalized = scriptBody.replace(/\r\n?/g, "\n");
    const hash = "sha256-" + crypto.createHash("sha256").update(normalized, "utf8").digest("base64");
    assert.ok(csp.includes(`'${hash}'`), `CSP missing hash '${hash}' for inline script`);
  }

  // SEO, manifest, JSON-LD, tooltips, noscript & preloads
  assert.match(html, /<link\s+rel="canonical"\s+href="https:\/\/bigbullapp\.github\.io\/">/i);
  assert.match(html, /<meta\s+property="og:image"\s+content="https:\/\/bigbullapp\.github\.io\/assets\/og-card\.jpg">/i);
  assert.match(html, /<meta\s+property="og:image:width"\s+content="1200">/i);
  assert.match(html, /<meta\s+property="og:image:height"\s+content="630">/i);
  assert.match(html, /<meta\s+name="twitter:card"\s+content="summary_large_image">/i);
  assert.match(html, /<meta\s+name="theme-color"\s+content="#070B18">/i);
  assert.match(html, /<link\s+rel="manifest"\s+href="manifest\.webmanifest">/i);
  assert.match(html, /<link\s+rel="preload"\s+href="data\/providers\.json"\s+as="fetch"\s+crossorigin>/i);

  // Static tooltips, category summary & noscript parity
  const total = data.providers.length;
  const active = total - data.stats.passive;
  const pct = Math.round((active / total) * 100);
  const csActive = data.providers.filter((p) => p.cloudstream && !p.passive).length;
  assert.ok(html.includes(`data-tooltip="Aktif: %${pct} (${active} / ${total}) · Pasif: ${data.stats.passive}"`));
  assert.ok(html.includes(`data-tooltip="Cloudstream Aktif: %${((csActive / total) * 100).toFixed(1)} (${csActive} / ${total})"`));
  assert.ok(html.includes(`data-tooltip="Nuvio Plugin Aktif: %${((data.stats.nuvioActive / total) * 100).toFixed(1)} (${data.stats.nuvioActive} / ${total})"`));
  assert.ok(html.includes(`data-tooltip="Pasif / Bakımda: %${((data.stats.passive / total) * 100).toFixed(1)} (${data.stats.passive} / ${total})"`));
  assert.match(html, /id="stats-category-summary">Dağılım: [^<]+<\/span>/);
  assert.match(html, /<noscript id="providers-noscript">[\s\S]*AniArsiv[\s\S]*<\/noscript>/);

  // JSON-LD structured data
  const ldMatch = /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i.exec(html);
  assert.ok(ldMatch, "Missing JSON-LD structured data script");
  const ld = JSON.parse(ldMatch[1]);
  assert.ok(Array.isArray(ld["@graph"]) && ld["@graph"].length >= 2);
  const appNode = ld["@graph"].find((n) => n["@type"] === "SoftwareApplication");
  assert.ok(appNode && appNode.softwareVersion === `v${data.version}`);

  // Manifest, 404 page & OG card image
  const manifest = JSON.parse(readUtf8("manifest.webmanifest"));
  assert.equal(manifest.short_name, "BigBullApp");
  assert.equal(fs.existsSync(path.join(ROOT, "404.html")), true);
  const ogBuf = fs.readFileSync(path.join(ROOT, "assets", "og-card.jpg"));
  assert.equal(ogBuf[0], 0xff);
  assert.equal(ogBuf[1], 0xd8);
  assert.ok(ogBuf.length < 250_000, `assets/og-card.jpg should stay <250KB, got ${ogBuf.length}`);

  // Hero 680w fix & no hardcoded dark src on #hero-bg-img (prevents light theme double fetch)
  assert.ok(html.includes("bg-mascot-dark-800.webp 680w"));
  assert.ok(html.includes("bg-mascot-light-800.webp 680w"));
  assert.equal(html.includes("800w"), false);
  const heroTag = /<img\b[^>]*\bid="hero-bg-img"[^>]*>/.exec(html);
  assert.ok(heroTag);
  assert.equal(/(?:^|\s)src=/.test(heroTag[0]), false, "#hero-bg-img must not hardcode src before theme script");

  // Accessibility: landmark focus, heading hierarchy, no aria-live on .providers-stage; role=status/alert on state boxes
  assert.match(html, /<main id="icerik" tabindex="-1">/);
  assert.match(html, /<h2 id="install-heading" tabindex="-1">Kurulum<\/h2>/);
  assert.match(html, /<div class="footer-nav-col">\s*<h2>Dizin<\/h2>/);
  assert.match(html, /<div class="footer-nav-col">\s*<h2>Topluluk<\/h2>/);
  assert.match(html, /href="https:\/\/t\.me\/bigbull_app"[^>]*>Sorun Bildir<\/a>/);
  assert.match(html, /id="scroll-top-btn"[^>]*aria-label="Yukarı çık"/);
  assert.equal(/<div class="footer-nav-col">\s*<h3>/.test(html), false, "Footer columns must use h2, not skipped h3");
  assert.match(html, /<div class="providers-stage">/);
  assert.match(html, /id="state-empty"[^>]*role="status"/);
  assert.match(html, /id="state-error"[^>]*role="alert"/);
  // CSP-safe initial paint SVG donut & bars
  assert.match(html, /id="donut-active-arc"[^>]*stroke-dasharray="/);
  assert.match(html, /id="bar-cs-fill"[^>]*width="/);
  assert.match(html, /id="bar-nuvio-fill"[^>]*width="/);
  assert.match(html, /id="bar-passive-fill"[^>]*width="/);

  // robots.txt, sitemap.xml & install guide links
  const robots = readUtf8("robots.txt");
  assert.ok(robots.includes("Sitemap: https://bigbullapp.github.io/sitemap.xml"));
  const sitemap = readUtf8("sitemap.xml");
  assert.ok(sitemap.includes("<loc>https://bigbullapp.github.io/</loc>"));
  assert.equal(sitemap.includes("<changefreq>"), false, "sitemap.xml should omit ignored <changefreq>");
  assert.ok(html.includes('id="rehber"'), "Missing #rehber install guide section");
  assert.ok(html.includes("https://github.com/recloudstream/cloudstream/releases"));
  assert.ok(html.includes("https://github.com/NuvioMedia/NuvioMobile/releases"));
  assert.ok(html.includes("https://github.com/NuvioMedia/NuvioTV/releases"));
});

test("performance budgets stay within limits", () => {
  const gzipSize = (rel) => zlib.gzipSync(fs.readFileSync(path.join(ROOT, rel))).length;
  const builtApp = getBuiltDistFile("app", ".js");
  const builtCss = getBuiltDistFile("styles", ".css");
  const builtGlass = getBuiltDistFile("liquid-glass", ".js");
  assert.ok(gzipSize(builtApp) < 14_000, `${builtApp} gzip budget exceeded: ${gzipSize(builtApp)}`);
  assert.ok(gzipSize(builtCss) < 14_000, `${builtCss} gzip budget exceeded: ${gzipSize(builtCss)}`);
  assert.ok(gzipSize(builtGlass) < 3_500, `${builtGlass} gzip budget exceeded: ${gzipSize(builtGlass)}`);
  assert.ok(gzipSize("index.html") < 16_000, `index.html gzip budget exceeded: ${gzipSize("index.html")}`);
  const iconsBytes = fs.readdirSync(path.join(ROOT, "assets", "icons"))
    .reduce((sum, f) => sum + fs.statSync(path.join(ROOT, "assets", "icons", f)).size, 0);
  assert.ok(iconsBytes < 450_000, `assets/icons/ total size budget exceeded: ${iconsBytes}`);
});

test("ES modules expose pure helpers and PNG->WebP icon safety", () => {
  assert.equal(resolveInstallTarget("toString"), null);
  assert.equal(resolveInstallTarget("cloudstream").tabId, "tab-cs");
  assert.equal(safeIconPath("assets/icons/aniarsiv.png"), "assets/icons/aniarsiv.webp");
  assert.equal(safeIconPath("assets/icons/aniarsiv.webp"), "assets/icons/aniarsiv.webp");
  assert.equal(safeIconPath("https://evil.com/x.png"), "assets/brand-mark.webp");

  const summary = computeProviderSummary([
    { cloudstream: true, passive: false, nuvio: true, nuvioAddon: false },
    { cloudstream: true, passive: true, nuvio: true, nuvioAddon: false }
  ]);
  assert.equal(summary.total, 2);
  assert.equal(summary.activeCount, 1);
  assert.equal(summary.passiveCount, 1);
  assert.equal(summary.csActiveCount, 1);
  assert.equal(summary.nuvioActiveCount, 1);

  const cspSynced = syncCspScriptHashes('<meta http-equiv="Content-Security-Policy" content="script-src \'self\' \'sha256-old\'"><script>1+1</script>');
  assert.equal(cspSynced.includes("sha256-old"), false);
  assert.match(cspSynced, /script-src 'self' 'sha256-[A-Za-z0-9+/=]+'/);
});

test("badges/bigbull-badges.json regexes compile in JS RegExp and handle Turkish & tvplus guards", () => {
  const badges = JSON.parse(readUtf8("badges/bigbull-badges.json"));
  assert.equal(badges.filters.length, 110);

  const byId = new Map();
  for (const f of badges.filters) {
    const rxCompat = compileBadgePattern(f.pattern);
    assert.ok(rxCompat instanceof RegExp);
    byId.set(f.id, rxCompat);

    const relIcon = f.imageURL.replace("https://bigbullapp.github.io/", "").split("?")[0];
    assert.equal(fs.existsSync(path.join(ROOT, relIcon)), true, `Missing badge icon: ${relIcon}`);
  }

  assert.equal(byId.get("tvplus").test("TV+ 1080p"), true);
  assert.equal(byId.get("tvplus").test("TVPlus WEB-DL"), true);
  assert.equal(byId.get("tvplus").test("Apple TV+ 4K"), false);
  assert.equal(byId.get("tvplus").test("Apple.TV+.1080p"), false);
  assert.equal(byId.get("tvplus").test("Apple-TV+"), false);
  assert.equal(byId.get("apple-tv").test("Apple TV+ 4K"), true);

  assert.equal(byId.get("dual-audio").test("Çift Sesli 1080p"), true);
  assert.equal(byId.get("dual-audio").test("çift ses 720p"), true);
  assert.equal(byId.get("multi-sub").test("Çoklu Altyazı 1080p"), true);
  assert.equal(byId.get("tr-sub").test("TR Altyazı 1080p"), true);
  assert.equal(byId.get("tr-sub").test("Altyazılı 1080p"), true);
  assert.equal(byId.get("tr-sub").test("Çoklu Altyazı 1080p"), false);
  assert.equal(byId.get("tr-turkish").test("TR Altyazı 1080p"), true);
  assert.equal(byId.get("tr-turkish").test("Türkçe Dublaj"), true);
  assert.equal(byId.get("tr-turkish").test("🇹🇷 1080p WEB-DL"), true);

  // International language & Debrid positive + false-positive guards
  assert.equal(byId.get("lang-en").test("🇬🇧 English 2160p"), true);
  assert.equal(byId.get("lang-de").test("Dark.S01E01.1080p.GER.WEB-DL"), true);
  assert.equal(byId.get("lang-de").test("La.Casa.De.Papel.S01E01.1080p"), false);
  assert.equal(byId.get("lang-it").test("IT.2017.2160p.UHD.BluRay"), false);
  assert.equal(byId.get("lang-it").test("Movie.2024.1080p [IT] 🇮🇹"), true);
  assert.equal(byId.get("lang-el").test("El.Camino.2019.1080p.NF"), false);
  assert.equal(byId.get("lang-el").test("Greek 1080p 🇬🇷"), true);
  assert.equal(byId.get("lang-ja").test("One.Piece.1080p.JPN.WEB-DL"), true);
  assert.equal(byId.get("lang-ko").test("Squid.Game.2160p.🇰🇷"), true);
  assert.equal(byId.get("lang-az").test("Azərbaycan 1080p 🇦🇿"), true);
  assert.equal(byId.get("multi-lang").test("Movie.2024.MULTi.1080p"), true);
  assert.equal(byId.get("multi-lang").test("Multi Audio 1080p"), false);
  assert.equal(byId.get("real-debrid").test("[RD+] Torrentio 4K"), true);
  assert.equal(byId.get("torbox").test("[TB+] Comet 1080p"), true);

  // Badge spec parity: scripts/generate-badges.mjs SPECS matches badges/bigbull-badges.json 1:1
  const specIds = BADGE_SPECS.map((s) => s.id);
  const packIds = badges.filters.map((f) => f.id);
  assert.deepEqual(specIds, packIds, "generate-badges.mjs SPECS IDs must match bigbull-badges.json filter IDs 1:1");
});

test("all image assets are valid, 88x88 WebP/PNG icons are normalized, and tv-logos has no duplicates", () => {
  const iconsDir = path.join(ROOT, "assets", "icons");
  for (const file of fs.readdirSync(iconsDir)) {
    const full = path.join(iconsDir, file);
    const info = file.endsWith(".webp") ? readWebpInfo(full) : readPngInfo(full);
    assert.equal(info.width, 88, `${file} width expected 88, got ${info.width}`);
    assert.equal(info.height, 88, `${file} height expected 88, got ${info.height}`);
  }

  const tvDir = path.join(ROOT, "assets", "tv-logos");
  const seenHashes = new Map();
  for (const file of fs.readdirSync(tvDir)) {
    const info = readPngInfo(path.join(tvDir, file));
    assert.equal(seenHashes.has(info.sha256), false, `Duplicate tv-logo: ${file} === ${seenHashes.get(info.sha256)}`);
    seenHashes.set(info.sha256, file);
  }

  const badgesDir = path.join(ROOT, "badges", "icons");
  for (const file of fs.readdirSync(badgesDir)) {
    readPngInfo(path.join(badgesDir, file));
  }

  const logoInfo = readPngInfo(path.join(ROOT, "assets", "logo.png"));
  assert.ok(logoInfo.bytes < 60_000, `assets/logo.png should be optimized (<60KB), got ${logoInfo.bytes}`);
});

test("src/styles.css removes dead CSS/backdrop-filter and fixes layout/font rules", () => {
  const css = readUtf8("src/styles.css");
  assert.equal(css.includes("@keyframes hero-rise"), false);
  assert.equal(css.includes("@keyframes panel-rise"), false);
  assert.equal(css.includes("light-dark("), false);
  assert.equal(css.includes("--radius-lg"), false);
  assert.equal(css.includes("--dur-slow"), false);
  assert.equal(css.includes("@container stats-chart"), false);
  assert.equal(css.includes("-76px"), false);
  assert.ok(css.includes("U+2191-2193"));
  assert.match(css, /\.field-group\s*\{[^}]*min-inline-size:\s*0;/);
  assert.match(css, /\.mobile-menu-btn\s*\{[^}]*justify-content:\s*center;/);
  assert.match(css, /\.provider-card\s*\{[^}]*grid-template-rows:\s*1fr auto;/);
  const cardBlock = /\.provider-card\s*\{[\s\S]*?\}/.exec(css)[0];
  assert.equal(cardBlock.includes("backdrop-filter"), false);
  assert.match(css, /\.copy-btn\.is-copy-failed\s*\{[^}]*border-color:\s*var\(--status-err\);/);
  assert.match(css, /\.clear-btn\s*\{[^}]*min-block-size:\s*44px;/);
  assert.match(css, /\.footer-nav-col h2\s*\{/);
  assert.equal(css.includes(".footer-nav-col h3"), false);
  assert.match(css, /\.footer-nav-col a\s*\{[^}]*min-block-size:\s*44px;/);
  assert.ok(css.includes("prefers-reduced-motion: reduce"));
});

function createDomEnv(searchQuery, providersPayload, options = {}) {
  const elements = new Map();
  const listeners = new Map();

  function makeEl(id, tagName = "div") {
    const attrs = new Map();
    const classes = new Set();
    const el = {
      id,
      tagName: tagName.toUpperCase(),
      hidden: false,
      disabled: false,
      textContent: "",
      value: "",
      tabIndex: 0,
      children: [],
      parentNode: null,
      style: {},
      className: "",
      focused: false,
      classList: {
        add(c) { classes.add(c); },
        remove(c) { classes.delete(c); },
        toggle(c, force) {
          if (force === undefined) {
            if (classes.has(c)) classes.delete(c); else classes.add(c);
          } else if (force) classes.add(c); else classes.delete(c);
        },
        contains(c) { return classes.has(c); }
      },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === "class") el.className = String(v); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      removeAttribute(k) { attrs.delete(k); },
      addEventListener(type, fn) {
        if (!listeners.has(el)) listeners.set(el, {});
        (listeners.get(el)[type] ||= []).push(fn);
      },
      dispatch(type, event = {}) {
        const list = (listeners.get(el) || {})[type] || [];
        for (const fn of list) fn({ target: el, preventDefault() {}, ...event });
      },
      appendChild(child) {
        if (child && child._isFrag) {
          for (const c of child.children) {
            c.parentNode = el;
            el.children.push(c);
          }
          child.children = [];
          return child;
        }
        child.parentNode = el;
        el.children.push(child);
        return child;
      },
      replaceChild(newChild, oldChild) {
        const idx = el.children.indexOf(oldChild);
        if (idx !== -1) {
          newChild.parentNode = el;
          el.children[idx] = newChild;
        }
      },
      removeChild(child) {
        const idx = el.children.indexOf(child);
        if (idx !== -1) el.children.splice(idx, 1);
      },
      querySelector(sel) {
        if (sel === ".copy-label") {
          return el.children.find((c) => c.className.split(/\s+/).includes("copy-label")) || null;
        }
        if (sel === "svg") {
          return el.children.find((c) => c.tagName === "SVG") || null;
        }
        return null;
      },
      querySelectorAll(sel) {
        if (sel === '[role="tab"]') return [elements.get("tab-cs"), elements.get("tab-nuvio")];
        if (sel === ".cat-pill") return el.children.filter((c) => c.classList.contains("cat-pill"));
        return [];
      },
      closest(sel) {
        if (sel === ".cat-pill" && el.classList.contains("cat-pill")) return el;
        return null;
      },
      focus() { el.focused = true; documentRef.activeElement = el; },
      select() {},
      scrollIntoView() {}
    };
    Object.defineProperty(el, "textContent", {
      get() { return el._text || ""; },
      set(v) {
        el._text = String(v);
        if (v === "") el.children = [];
      }
    });
    if (id) elements.set(id, el);
    return el;
  }

  for (const id of [
    "theme-toggle", "hero-bg-img", "mobile-menu-btn", "mobile-nav",
    "repo-version", "footer-version", "stat-cs", "stat-nuvio", "stat-channels",
    "stats-donut-wrap", "donut-active-arc", "donut-passive-arc", "donut-nuvio-arc", "chart-active-pct", "chart-total",
    "chart-active", "chart-passive", "chart-channels", "stats-scope-badge", "stats-category-summary", "stats-updated",
    "bar-cs-row", "bar-nuvio-row", "bar-passive-row", "bar-cs-pct", "bar-nuvio-pct", "bar-passive-pct", "bar-cs-val", "bar-cs-fill",
    "bar-nuvio-val", "bar-nuvio-fill", "bar-passive-val", "bar-passive-fill",
    "stats-chart-caption", "panel-cs", "panel-nuvio", "tab-cs", "tab-nuvio",
    "install-heading", "install-cta-banner", "install-cta-text", "install-cta-link", "install-cta-dismiss",
    "copy-announcer", "provider-search", "clear-search-btn", "filter-popover-btn", "filter-popover", "filter-active-badge", "popover-reset-btn",
    "platform-select", "status-select", "sort-select",
    "view-cards-btn", "view-table-btn", "provider-table-wrap", "provider-table-body",
    "category-filters", "active-filter-chips", "provider-count", "state-loading", "state-empty",
    "state-error", "reset-filters-btn", "retry-load-btn", "provider-grid",
    "load-more-bar", "load-more-btn", "show-all-btn", "kurulum", "icerik", "scroll-top-btn"
  ]) {
    makeEl(id);
  }
  elements.get("tab-cs").setAttribute("aria-controls", "panel-cs");
  elements.get("tab-nuvio").setAttribute("aria-controls", "panel-nuvio");
  elements.get("install-cta-banner").hidden = true;
  elements.get("filter-popover").hidden = true;
  elements.get("filter-popover-btn").setAttribute("aria-expanded", "false");
  elements.get("filter-active-badge").hidden = true;
  elements.get("platform-select").value = "all";
  elements.get("status-select").value = "all";
  elements.get("sort-select").value = "name-asc";

  const viewCardsBtn = elements.get("view-cards-btn");
  viewCardsBtn.setAttribute("data-view", "cards");
  viewCardsBtn.setAttribute("aria-pressed", "true");
  const viewTableBtn = elements.get("view-table-btn");
  viewTableBtn.setAttribute("data-view", "table");
  viewTableBtn.setAttribute("aria-pressed", "false");

  const kpiFilterButtons = ["all", "active", "passive"].map((statusKey) => {
    const btn = makeEl(`kpi-filter-${statusKey}`, "button");
    btn.setAttribute("data-status-filter", statusKey);
    btn.setAttribute("aria-pressed", String(statusKey === "all"));
    return btn;
  });

  const tableSortButtons = ["name", "cloudstream", "nuvio"].map((col) => {
    const btn = makeEl(`table-sort-${col}`, "button");
    btn.setAttribute("data-sort-col", col);
    return btn;
  });

  const catBar = elements.get("category-filters");
  const catPills = new Map();
  for (const catId of ["all", "dizi", "film", "anime", "asya", "cizgi", "tv", "belgesel", "canli"]) {
    const pill = makeEl("", "button");
    pill.classList.add("cat-pill");
    pill.setAttribute("data-cat", catId);
    pill.setAttribute("aria-pressed", String(catId === "all"));
    catBar.appendChild(pill);
    catPills.set(catId, pill);
  }

  const copyButtons = [];
  if (options.jsonCopyUrl) {
    const btn = makeEl("json-copy-btn", "button");
    btn.classList.add("copy-btn");
    btn.setAttribute("data-copy-json", options.jsonCopyUrl);
    const svg = makeEl("", "svg");
    svg.setAttribute("data-icon", "copy");
    const lbl = makeEl("", "span");
    lbl.setAttribute("class", "copy-label");
    lbl.textContent = "JSON (Mobil)";
    btn.appendChild(svg);
    btn.appendChild(lbl);
    copyButtons.push(btn);
  }

  const themeColorMeta = makeEl("", "meta");
  const heroBgImg = elements.get("hero-bg-img");
  heroBgImg.setAttribute("data-dark-src", "assets/bg-mascot-dark.webp");
  heroBgImg.setAttribute("data-light-src", "assets/bg-mascot-light.webp");
  heroBgImg.setAttribute("data-dark-srcset", "assets/bg-mascot-dark-800.webp 680w");
  heroBgImg.setAttribute("data-light-srcset", "assets/bg-mascot-light-800.webp 680w");
  const storage = new Map([["bb-theme", "dark"]]);

  let hrefAssigned = null;
  let fetchArgs = null;
  const fetchCalls = [];
  const docListeners = {};

  const documentRef = {
    documentElement: makeEl("html", "html"),
    activeElement: null,
    readyState: "interactive",
    getElementById(id) { return elements.get(id) || null; },
    querySelector(sel) {
      if (sel === 'meta[name="theme-color"]') return themeColorMeta;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === '[role="tab"]') return [elements.get("tab-cs"), elements.get("tab-nuvio")];
      if (sel === "[data-status-filter]") return kpiFilterButtons;
      if (sel === "[data-view]") return [viewCardsBtn, viewTableBtn];
      if (sel === "[data-sort-col]") return tableSortButtons;
      if (sel === ".copy-btn") return copyButtons;
      return [];
    },
    createElement(tag) { return makeEl("", tag); },
    createElementNS(_ns, tag) { return makeEl("", tag); },
    createDocumentFragment() { return { _isFrag: true, children: [], appendChild(c) { this.children.push(c); } }; },
    body: makeEl("body", "body"),
    execCommand: options.execCommand || (() => false),
    addEventListener(t, fn) { (docListeners[t] ||= []).push(fn); }
  };

  const fetchImpl = async (url, init) => {
    fetchArgs = { url, init };
    fetchCalls.push({ url, init });
    if (options.customFetch && url !== "data/providers.json") {
      return options.customFetch(url, init);
    }
    return {
      ok: true,
      status: 200,
      json: async () => providersPayload
    };
  };

  let scrolledTo = null;
  const windowRef = {
    scrollY: 0,
    scrollTo(opts) { scrolledTo = opts; },
    location: {
      search: searchQuery,
      pathname: "/",
      get href() { return hrefAssigned; },
      set href(v) { hrefAssigned = v; }
    },
    history: { replaceState() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
    fetch: fetchImpl,
    Blob: options.Blob || globalThis.Blob,
    ClipboardItem: options.ClipboardItem,
    addEventListener() { throw new Error("Must not wait for window load"); }
  };

  const sandbox = {
    window: windowRef,
    document: documentRef,
    navigator: options.navigator || {},
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => { storage.set(k, String(v)); }
    },
    URLSearchParams,
    AbortSignal: globalThis.AbortSignal,
    fetch: fetchImpl,
    setTimeout,
    clearTimeout
  };
  sandbox.window.document = documentRef;

  vm.runInNewContext(readUtf8(getBuiltDistFile("app", ".js")), sandbox);
  return {
    elements,
    catPills,
    documentRef,
    windowRef,
    docListeners,
    themeColorMeta,
    storage,
    fetchCalls,
    getScrolledTo: () => scrolledTo,
    getHrefAssigned: () => hrefAssigned,
    getFetchArgs: () => fetchArgs
  };
}

test("app.js blocks ?install=toString prototype hijack and shows CTA banner for valid ?install", async () => {
  const payload = JSON.parse(readUtf8("data/providers.json"));

  const protoEnv = createDomEnv("?install=toString", payload);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(protoEnv.getHrefAssigned(), null);
  assert.equal(protoEnv.elements.get("install-cta-banner").hidden, true);

  const validEnv = createDomEnv("?install=cloudstream", payload);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(validEnv.getHrefAssigned(), null);
  assert.equal(validEnv.elements.get("install-cta-banner").hidden, false);
  assert.equal(
    validEnv.elements.get("install-cta-link").getAttribute("href"),
    "cloudstreamrepo://repo.bigbullapp.com/repo.json"
  );
  assert.equal(validEnv.getFetchArgs().url, "data/providers.json");
  assert.equal(validEnv.getFetchArgs().init, undefined);

  // Dismissing install CTA banner returns focus to #install-heading
  validEnv.elements.get("install-cta-dismiss").dispatch("click");
  assert.equal(validEnv.elements.get("install-cta-banner").hidden, true);
  assert.equal(validEnv.documentRef.activeElement, validEnv.elements.get("install-heading"));

  // E2 custom domain consistency: no stale *.applio.workers.dev URLs
  for (const rel of ["index.html", "src/js/constants.js", "src/js/main.js"]) {
    assert.equal(readUtf8(rel).includes("applio.workers.dev"), false, `${rel} must use bigbullapp.com custom domains`);
  }
  assert.ok(readUtf8("index.html").includes("https://repo.bigbullapp.com/repo.json"));
  assert.ok(readUtf8("index.html").includes("https://katalog.bigbullapp.com/manifest.json"));
  assert.equal(readUtf8("index.html").includes("/live/manifest.json"), false);
});

test("scripts/sync-html.mjs keeps index.html in sync, updates SVG metrics CSP-safely, and updates sitemap lastmod", () => {
  const status = syncHtml({ checkOnly: true });
  assert.equal(status.changed, false);

  const html = readUtf8("index.html");
  const mockData = {
    version: "9.9.9",
    stats: { cloudstream: 199, passive: 1, nuvioTotal: 196, nuvioPlugins: 196, nuvioActive: 195, liveChannels: 321 },
    providers: Array.from({ length: 200 }, (_, i) => ({
      name: `P${i}`,
      category: "dizi",
      tags: ["dizi"],
      cloudstream: i > 0,
      passive: i === 0,
      nuvio: i > 0 && i <= 195,
      nuvioAddon: false
    }))
  };
  const synced = computeHtmlSync(html, mockData);
  assert.ok(synced.includes('id="repo-version">v9.9.9<'));
  assert.ok(synced.includes('id="footer-version">v9.9.9<'));
  assert.ok(synced.includes("199 modül, 195 eklenti ve 321 canlı TV kanalı."));
  assert.ok(synced.includes('id="stat-cs">199<'));
  assert.ok(synced.includes('id="stat-nuvio">195<'));
  assert.ok(synced.includes('id="stat-channels">321<'));
  assert.ok(synced.includes('id="bar-nuvio-val">195 / 200<'));
  assert.ok(synced.includes('data-cat="all" aria-pressed="true">Tümü (200)<'));
  assert.ok(synced.includes('data-cat="dizi" aria-pressed="false">Dizi (200)<'));
  assert.match(synced, /id="bar-cs-fill"[^>]*width="99\.5"/);
  assert.match(synced, /id="bar-nuvio-fill"[^>]*width="97\.5"/);
  assert.match(synced, /id="bar-passive-fill"[^>]*width="0\.5"/);
  assert.match(synced, /id="donut-active-arc"[^>]*stroke-dasharray="287\.58 289\.03"/);
  assert.ok(synced.includes('data-tooltip="Aktif: %100 (199 / 200) · Pasif: 1"'));
  assert.ok(synced.includes('data-tooltip="Cloudstream Aktif: %99.5 (199 / 200)"'));
  assert.ok(synced.includes('data-tooltip="Nuvio Plugin Aktif: %97.5 (195 / 200)"'));
  assert.ok(synced.includes('data-tooltip="Pasif / Bakımda: %0.5 (1 / 200)"'));
  assert.ok(synced.includes('"softwareVersion": "v9.9.9"'));
  assert.ok(synced.includes("<li><strong>P0</strong> (Pasif)</li>"));
  assert.equal(/\sstyle="/i.test(synced), false, "Synced HTML must remain CSP-safe with zero inline styles");

  const syncedDesign = computeDesignSync(readUtf8("DESIGN.md"), mockData);
  assert.ok(syncedDesign.includes("199 Cloudstream modülü, 195 aktif Nuvio eklentisi ve 321 canlı TV kanalını"));
  assert.ok(syncedDesign.includes("toplam 200 sağlayıcı"));
  assert.ok(syncedDesign.includes("oturan 200 sağlayıcıyı kapsayan"));

  const updatedSitemap = computeSitemapSync(readUtf8("sitemap.xml"), "2026-12-31");
  assert.ok(updatedSitemap.includes("<lastmod>2026-12-31</lastmod>"));
});

test("app.js sanitizes icons, computes provider-level Nuvio count, debounces search, appends on Show All, and preserves focus", async () => {
  const baseData = JSON.parse(readUtf8("data/providers.json"));
  const expectedTotal = baseData.providers.length;
  const expectedNuvioActive = baseData.providers.filter((p) => (p.nuvio || p.nuvioAddon) && !p.passive).length;
  const testData = {
    version: baseData.version,
    stats: baseData.stats,
    providers: [
      { name: null, type: "Dizi", category: "dizi", tags: ["dizi"], icon: "https://evil.com/leak.png", cloudstream: true, passive: false, nuvio: true, nuvioAddon: false },
      ...baseData.providers.slice(0, 24)
    ]
  };

  const env = createDomEnv("", testData);
  await new Promise((r) => setTimeout(r, 20));

  const grid = env.elements.get("provider-grid");
  assert.equal(grid.children.length, 18);
  const unknownCard = grid.children.find((c) =>
    c.children[0].children[1].children[0].children[0].textContent === "Bilinmeyen Sağlayıcı"
  );
  assert.ok(unknownCard, "Normalized unknown provider card must render in initial slice");
  assert.equal(unknownCard.children[0].children[0].src, "assets/brand-mark.webp");

  const fullEnv = createDomEnv("", baseData);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(fullEnv.elements.get("bar-nuvio-val").textContent, `${expectedNuvioActive} / ${expectedTotal}`);
  assert.equal(fullEnv.elements.get("stat-nuvio").textContent, String(expectedNuvioActive));

  const sentinelNode = grid.children[0];
  env.elements.get("show-all-btn").dispatch("click");
  assert.equal(grid.children.length, 25);
  assert.equal(grid.children[0], sentinelNode, "Show All must append incrementally without wiping existing DOM nodes");
  assert.equal(env.elements.get("load-more-bar").hidden, true);
  assert.equal(env.documentRef.activeElement, grid.children[18], "Focus must move to first newly appended card");

  // Search debounce (~120ms) & Turkish case folding ("İ" -> "i")
  const searchInput = fullEnv.elements.get("provider-search");
  searchInput.value = "İZLE";
  searchInput.dispatch("input");
  assert.equal(fullEnv.elements.get("clear-search-btn").hidden, false);
  await new Promise((r) => setTimeout(r, 180));
  assert.ok(fullEnv.elements.get("provider-grid").children.length >= 1);
  assert.notEqual(fullEnv.elements.get("provider-count").textContent, `${expectedTotal} sağlayıcı`);
});

test("app.js supports category/platform filtering and resetFilters", async () => {
  const baseData = JSON.parse(readUtf8("data/providers.json"));
  const env = createDomEnv("", baseData);
  await new Promise((r) => setTimeout(r, 20));

  const expectedAnime = baseData.providers.filter((p) => p.tags.includes("anime") || p.category === "anime").length;
  const animePill = env.catPills.get("anime");
  env.elements.get("category-filters").dispatch("click", { target: animePill });
  assert.equal(animePill.getAttribute("aria-pressed"), "true");
  assert.equal(env.catPills.get("all").getAttribute("aria-pressed"), "false");
  assert.equal(env.elements.get("provider-count").textContent, `${expectedAnime} sağlayıcı`);

  // Combine with platform filter ("nuvio")
  const expectedAnimeNuvio = baseData.providers.filter(
    (p) => (p.tags.includes("anime") || p.category === "anime") && (p.nuvio || p.nuvioAddon)
  ).length;
  const platformSelect = env.elements.get("platform-select");
  platformSelect.value = "nuvio";
  platformSelect.dispatch("change");
  assert.equal(env.elements.get("provider-count").textContent, `${expectedAnimeNuvio} sağlayıcı`);

  // Trigger empty state with impossible search, then click resetFilters
  const searchInput = env.elements.get("provider-search");
  searchInput.value = "zzzz-nonexistent-provider-xyz";
  searchInput.dispatch("input");
  await new Promise((r) => setTimeout(r, 180));
  assert.equal(env.elements.get("state-empty").hidden, false);
  assert.equal(env.elements.get("provider-count").textContent, "0 sağlayıcı");

  env.elements.get("reset-filters-btn").dispatch("click");
  assert.equal(searchInput.value, "");
  assert.equal(platformSelect.value, "all");
  assert.equal(env.catPills.get("all").getAttribute("aria-pressed"), "true");
  assert.equal(animePill.getAttribute("aria-pressed"), "false");
  assert.equal(env.elements.get("clear-search-btn").hidden, true);
  assert.equal(env.elements.get("state-empty").hidden, true);
  assert.equal(env.elements.get("provider-count").textContent, `${baseData.providers.length} sağlayıcı`);
});

test("app.js copyRemoteJson fetches only once on error, guards in-flight clicks, passes AbortSignal, and restores SVG on failure", async () => {
  const baseData = JSON.parse(readUtf8("data/providers.json"));
  const jsonUrl = "https://katalog.bigbullapp.com/collections.json";

  let rejectFetch;
  let remoteFetchCount = 0;
  let remoteFetchInit = null;

  class MockClipboardItem {
    constructor(items) {
      this.items = items;
    }
  }

  const env = createDomEnv("", baseData, {
    jsonCopyUrl: jsonUrl,
    ClipboardItem: MockClipboardItem,
    navigator: {
      clipboard: {
        write: async (items) => {
          await items[0].items["text/plain"];
        }
      }
    },
    customFetch: (_url, init) => {
      remoteFetchCount += 1;
      remoteFetchInit = init;
      return new Promise((_resolve, reject) => {
        rejectFetch = reject;
      });
    }
  });
  await new Promise((r) => setTimeout(r, 20));

  const btn = env.elements.get("json-copy-btn");
  // Simulate button previously in .is-copied state (showing check SVG)
  btn.classList.add("is-copied");
  const initialSvg = btn.querySelector("svg");

  // First click starts fetch and sets aria-busy + disabled
  btn.dispatch("click");
  assert.equal(remoteFetchCount, 1);
  assert.equal(btn.getAttribute("aria-busy"), "true");
  assert.equal(btn.disabled, true);
  assert.ok(remoteFetchInit && remoteFetchInit.signal, "fetchJsonText must pass AbortSignal.timeout(10000)");

  // Second click while in-flight must be ignored
  btn.dispatch("click");
  assert.equal(remoteFetchCount, 1, "In-flight guard must prevent concurrent duplicate fetches");

  // Fail the fetch: must NOT fetch a second time, must clear busy/disabled, add is-copy-failed, and restore copy SVG
  rejectFetch(new Error("Network down"));
  await new Promise((r) => setTimeout(r, 30));

  assert.equal(remoteFetchCount, 1, "Failed fetchJsonText must NOT be retried a second time in .catch()");
  assert.equal(btn.getAttribute("aria-busy"), null);
  assert.equal(btn.disabled, false);
  assert.equal(btn.classList.contains("is-copied"), false);
  assert.equal(btn.classList.contains("is-copy-failed"), true);
  assert.notEqual(btn.querySelector("svg"), initialSvg, "markCopyFailed must replace check SVG with copy SVG");
  assert.equal(btn.querySelector(".copy-label").textContent, "Kopyalanamadı");
});

test("app.js toggles dark/light theme, updates theme-color, hero image, ARIA state, and localStorage", async () => {
  const baseData = JSON.parse(readUtf8("data/providers.json"));
  const env = createDomEnv("", baseData);
  await new Promise((r) => setTimeout(r, 20));

  const root = env.documentRef.documentElement;
  const toggle = env.elements.get("theme-toggle");
  const heroImg = env.elements.get("hero-bg-img");

  assert.equal(root.getAttribute("data-theme"), "dark");
  assert.equal(env.themeColorMeta.getAttribute("content"), "#070B18");
  assert.equal(heroImg.getAttribute("src"), "assets/bg-mascot-dark.webp");
  assert.equal(toggle.getAttribute("aria-pressed"), "false");

  toggle.dispatch("click");
  assert.equal(root.getAttribute("data-theme"), "light");
  assert.equal(env.themeColorMeta.getAttribute("content"), "#EEF2FA");
  assert.equal(heroImg.getAttribute("src"), "assets/bg-mascot-light.webp");
  assert.equal(heroImg.getAttribute("srcset"), "assets/bg-mascot-light-800.webp 680w");
  assert.equal(toggle.getAttribute("aria-pressed"), "true");
  assert.equal(env.storage.get("bb-theme"), "light");

  toggle.dispatch("click");
  assert.equal(root.getAttribute("data-theme"), "dark");
  assert.equal(env.themeColorMeta.getAttribute("content"), "#070B18");
  assert.equal(heroImg.getAttribute("src"), "assets/bg-mascot-dark.webp");
  assert.equal(toggle.getAttribute("aria-pressed"), "false");
  assert.equal(env.storage.get("bb-theme"), "dark");
});

test("app.js fixes passive Nuvio card badge, syncs chart/KPIs with filters, and supports sorting & table view", async () => {
  const baseData = JSON.parse(readUtf8("data/providers.json"));
  const fixtureName = "PassiveNuvioFixture";
  baseData.providers.push({
    ...baseData.providers[0],
    id: "passive-nuvio-fixture",
    name: fixtureName,
    passive: true,
    nuvio: true,
    nuvioAddon: false,
    cloudstream: true,
    vpnNote: "",
    categories: ["anime"],
  });
  const env = createDomEnv("", baseData);
  await new Promise((r) => setTimeout(r, 20));

  const expectedNuvioActive = baseData.providers.filter((p) => (p.nuvio || p.nuvioAddon) && !p.passive).length;
  const expectedPassive = baseData.providers.filter((p) => p.passive).length;

  // Click passive KPI chip -> filters to passive providers, updates chart dynamically, keeps Hero #stat-nuvio global
  const passiveChip = env.elements.get("kpi-filter-passive");
  passiveChip.dispatch("click");
  assert.equal(passiveChip.getAttribute("aria-pressed"), "true");
  assert.equal(env.elements.get("status-select").value, "passive");
  assert.equal(env.elements.get("stats-scope-badge").hidden, false);
  assert.equal(env.elements.get("chart-total").textContent, String(expectedPassive));
  assert.equal(env.elements.get("chart-active").textContent, "0");
  assert.equal(env.elements.get("chart-passive").textContent, String(expectedPassive));
  assert.equal(env.elements.get("stat-nuvio").textContent, String(expectedNuvioActive));

  // Verify a passive provider with nuvio: true displays Nuvio Pasif (data-state="off"), not Aktif
  const grid = env.elements.get("provider-grid");
  const passiveNuvioCard = grid.children.find((card) =>
    card.children[0].children[1].children[0].children[0].textContent === fixtureName
  );
  assert.ok(passiveNuvioCard, "Passive+Nuvio fixture must appear in passive filter");
  const nvStatusItem = passiveNuvioCard.children[1].children[1];
  assert.equal(nvStatusItem.getAttribute("data-state"), "off");
  assert.equal(nvStatusItem.children[2].textContent, "Pasif");

  // Switch to table view and verify 4 columns (no Not column) and passive+Nuvio row shows Pasif
  env.elements.get("view-table-btn").dispatch("click");
  assert.equal(env.elements.get("provider-grid").hidden, true);
  assert.equal(env.elements.get("provider-table-wrap").hidden, false);
  const tbody = env.elements.get("provider-table-body");
  assert.equal(tbody.children.length, expectedPassive);
  const passiveNuvioRow = tbody.children.find((tr) =>
    tr.children[0].children[0].children[1].textContent === fixtureName
  );
  assert.ok(passiveNuvioRow);
  assert.equal(passiveNuvioRow.children.length, 4, "Table must have 4 columns (no Not column)");
  assert.equal(passiveNuvioRow.children[3].children[0].getAttribute("data-state"), "off");
  assert.equal(passiveNuvioRow.children[3].children[0].children[1].textContent, "Pasif");

  // Filter popover toggle & active badge count
  const popBtn = env.elements.get("filter-popover-btn");
  const pop = env.elements.get("filter-popover");
  const badge = env.elements.get("filter-active-badge");
  assert.equal(pop.hidden, true);
  popBtn.dispatch("click");
  assert.equal(pop.hidden, false);
  assert.equal(popBtn.getAttribute("aria-expanded"), "true");

  // Selecting a category inside #filter-popover (while passive status is active) updates #filter-active-badge to 2 and renders #active-filter-chips
  const animePill = env.catPills.get("anime");
  env.elements.get("category-filters").dispatch("click", { target: animePill });
  assert.equal(animePill.getAttribute("aria-pressed"), "true");
  assert.equal(badge.hidden, false);
  assert.equal(badge.textContent, "2");
  assert.equal(env.elements.get("active-filter-chips").hidden, false);
  assert.equal(env.elements.get("active-filter-chips").children.length, 2);

  // Switch to VPN filter via #status-select (now 2 active popover filters)
  const statusSelect = env.elements.get("status-select");
  statusSelect.value = "vpn";
  statusSelect.dispatch("change");
  assert.equal(passiveChip.getAttribute("aria-pressed"), "false");
  assert.equal(badge.hidden, false);
  assert.equal(badge.textContent, "2");
  assert.equal(env.elements.get("active-filter-chips").children.length, 2);

  // Reset filters restores global counts & hides badge/chips
  env.elements.get("reset-filters-btn").dispatch("click");
  assert.equal(statusSelect.value, "all");
  assert.equal(badge.hidden, true);
  assert.equal(env.elements.get("active-filter-chips").hidden, true);
  assert.equal(env.elements.get("stats-scope-badge").hidden, true);
  assert.equal(env.elements.get("chart-total").textContent, String(baseData.providers.length));

  // Built liquid-glass asset and source exist
  assert.equal(fs.existsSync(path.join(ROOT, "src", "liquid-glass.js")), true);
  assert.ok(getBuiltDistFile("liquid-glass", ".js"));

  // Sorting Z-A puts Z first in table
  const sortSelect = env.elements.get("sort-select");
  sortSelect.value = "name-desc";
  sortSelect.dispatch("change");
  const firstRowName = env.elements.get("provider-table-body").children[0].children[0].children[0].children[1].textContent;
  assert.ok(firstRowName.startsWith("Z") || firstRowName.startsWith("Y"), `Expected Z/Y first in Z-A sort, got ${firstRowName}`);

  // Floating scroll-to-top button toggles on scroll and returns to top on click
  const scrollBtn = env.elements.get("scroll-top-btn");
  assert.equal(scrollBtn.classList.contains("is-visible"), false);
  env.windowRef.scrollY = 480;
  for (const fn of env.docListeners.scroll || []) fn();
  assert.equal(scrollBtn.classList.contains("is-visible"), true);
  assert.equal(scrollBtn.getAttribute("aria-hidden"), "false");
  assert.equal(scrollBtn.tabIndex, 0);
  scrollBtn.dispatch("click");
  assert.equal(env.getScrolledTo().top, 0);
  assert.equal(env.getScrolledTo().behavior, "smooth");
  env.windowRef.scrollY = 0;
  for (const fn of env.docListeners.scroll || []) fn();
  assert.equal(scrollBtn.classList.contains("is-visible"), false);
});
