#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CATEGORY_LABELS = {
  all: "Tümü",
  dizi: "Dizi",
  film: "Film",
  anime: "Anime",
  asya: "Asya",
  cizgi: "Çizgi ve Çocuk",
  tv: "Ulusal TV",
  belgesel: "Belgesel",
  canli: "Canlı TV"
};

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replaceTagTextById(html, id, newText) {
  const re = new RegExp(`(<[a-z0-9]+\\b[^>]*\\bid="${escapeRegExp(id)}"[^>]*>)([\\s\\S]*?)(<\\/[a-z0-9]+>)`, "i");
  if (!re.test(html)) {
    throw new Error(`Missing element #${id} in index.html`);
  }
  return html.replace(re, `$1${newText}$3`);
}

function setTagAttrById(html, id, attr, value) {
  const tagRe = new RegExp(`<[a-z0-9]+\\b[^>]*\\bid="${escapeRegExp(id)}"[^>]*>`, "i");
  const match = tagRe.exec(html);
  if (!match) {
    throw new Error(`Missing element #${id} in index.html`);
  }
  const openTag = match[0];
  const attrRe = new RegExp(`(\\b${escapeRegExp(attr)}=")([^"]*)(")`, "i");
  const nextTag = attrRe.test(openTag)
    ? openTag.replace(attrRe, `$1${value}$3`)
    : openTag.replace(/>$/, ` ${attr}="${value}">`);
  return html.slice(0, match.index) + nextTag + html.slice(match.index + openTag.length);
}

function setTagClassById(html, id, className, present) {
  const tagRe = new RegExp(`<[a-z0-9]+\\b[^>]*\\bid="${escapeRegExp(id)}"[^>]*>`, "i");
  const match = tagRe.exec(html);
  if (!match) {
    throw new Error(`Missing element #${id} in index.html`);
  }
  const openTag = match[0];
  const clsRe = /(\bclass=")([^"]*)(")/i;
  const clsMatch = clsRe.exec(openTag);
  const parts = clsMatch ? clsMatch[2].split(/\s+/).filter(Boolean) : [];
  const filtered = parts.filter((c) => c !== className);
  if (present) {
    filtered.push(className);
  }
  const nextCls = filtered.join(" ");
  const nextTag = clsMatch
    ? openTag.replace(clsRe, `$1${nextCls}$3`)
    : (nextCls ? openTag.replace(/>$/, ` class="${nextCls}">`) : openTag);
  return html.slice(0, match.index) + nextTag + html.slice(match.index + openTag.length);
}

export function computeSitemapSync(sitemapXml, dateStr = new Date().toISOString().slice(0, 10)) {
  const re = /(<lastmod>)([^<]*)(<\/lastmod>)/i;
  if (!re.test(sitemapXml)) {
    throw new Error("Missing <lastmod> in sitemap.xml");
  }
  return sitemapXml.replace(re, `$1${dateStr}$3`);
}

export function computeHtmlSync(html, data) {
  if (!data || !Array.isArray(data.providers)) {
    throw new Error("Invalid providers.json payload");
  }

  const providers = data.providers;
  const stats = data.stats || {};
  const total = providers.length;
  const passive = typeof stats.passive === "number"
    ? stats.passive
    : providers.filter((p) => Boolean(p.passive)).length;
  const active = total - passive;
  const csCount = typeof stats.cloudstream === "number"
    ? stats.cloudstream
    : providers.filter((p) => Boolean(p.cloudstream)).length;
  const csActive = providers.filter((p) => Boolean(p.cloudstream && !p.passive)).length;
  const nuvioActive = providers.filter((p) => Boolean((p.nuvio || p.nuvioAddon) && !p.passive)).length;
  const liveChannels = typeof stats.liveChannels === "number" ? stats.liveChannels : 0;
  const pct = total ? Math.round((active / total) * 100) : 0;
  const circumference = 2 * Math.PI * 46;
  const activeLen = total ? (active / total) * circumference : 0;
  const passiveLen = total ? (passive / total) * circumference : 0;
  const version = typeof data.version === "string" && data.version.trim()
    ? data.version.trim()
    : "0.0.0";

  let out = html;

  // Meta description counts
  const metaDescRe = /(<meta\s+name="description"\s+content=")([^"]*)(")/i;
  if (!metaDescRe.test(out)) {
    throw new Error("Missing meta description in index.html");
  }
  out = out.replace(
    metaDescRe,
    `$1Cloudstream ve Nuvio için Türkçe dizi, film, anime ve canlı TV eklenti deposu. ${csCount} modül, ${nuvioActive} eklenti ve ${liveChannels} canlı TV kanalı.$3`
  );

  // Versions & hero/stats readouts
  out = replaceTagTextById(out, "repo-version", `v${version}`);
  out = replaceTagTextById(out, "footer-version", `v${version}`);
  out = replaceTagTextById(out, "stat-cs", String(csCount));
  out = replaceTagTextById(out, "stat-nuvio", String(nuvioActive));
  out = replaceTagTextById(out, "stat-channels", String(liveChannels));
  if (out.includes('id="chart-channels"')) {
    out = replaceTagTextById(out, "chart-channels", String(liveChannels));
  }
  if (out.includes('id="stats-updated"')) {
    out = replaceTagTextById(out, "stats-updated", `Sürüm v${version}`);
  }
  out = replaceTagTextById(out, "provider-count", `${total} sağlayıcı`);
  out = replaceTagTextById(out, "chart-active-pct", `%${pct}`);
  out = replaceTagTextById(out, "chart-total", String(total));
  out = replaceTagTextById(out, "chart-active", String(active));
  out = replaceTagTextById(out, "chart-passive", String(passive));
  out = replaceTagTextById(out, "bar-cs-val", `${csActive} / ${total}`);
  out = replaceTagTextById(out, "bar-nuvio-val", `${nuvioActive} / ${total}`);
  out = replaceTagTextById(out, "bar-passive-val", `${passive} / ${total}`);
  out = replaceTagTextById(
    out,
    "stats-chart-caption",
    `Toplam ${total} sağlayıcıdan ${active} tanesi aktif, ${passive} tanesi pasif.`
  );

  // CSP-safe initial paint for SVG donut & bars (presentation/geometry attrs only, no inline styles)
  out = setTagClassById(out, "donut-active-arc", "is-hidden", active <= 0);
  out = setTagAttrById(out, "donut-active-arc", "stroke-dasharray", `${activeLen.toFixed(2)} ${circumference.toFixed(2)}`);
  out = setTagAttrById(out, "donut-active-arc", "stroke-dashoffset", "0");

  out = setTagClassById(out, "donut-passive-arc", "is-hidden", passive <= 0);
  if (passive > 0) {
    out = setTagAttrById(out, "donut-passive-arc", "stroke-dasharray", `${passiveLen.toFixed(2)} ${circumference.toFixed(2)}`);
    out = setTagAttrById(out, "donut-passive-arc", "stroke-dashoffset", (-activeLen).toFixed(2));
  } else {
    out = setTagAttrById(out, "donut-passive-arc", "stroke-dasharray", `0 ${circumference.toFixed(2)}`);
    out = setTagAttrById(out, "donut-passive-arc", "stroke-dashoffset", "0");
  }

  out = setTagAttrById(out, "bar-cs-fill", "width", (total ? (csActive / total) * 100 : 0).toFixed(1));
  out = setTagAttrById(out, "bar-nuvio-fill", "width", (total ? (nuvioActive / total) * 100 : 0).toFixed(1));
  out = setTagAttrById(out, "bar-passive-fill", "width", (total ? (passive / total) * 100 : 0).toFixed(1));
  if (out.includes('id="donut-nuvio-arc"')) {
    const innerCirc = 2 * Math.PI * 34;
    const nuvioLen = total ? (nuvioActive / total) * innerCirc : 0;
    out = setTagClassById(out, "donut-nuvio-arc", "is-hidden", nuvioActive <= 0);
    out = setTagAttrById(out, "donut-nuvio-arc", "stroke-dasharray", `${nuvioLen.toFixed(2)} ${innerCirc.toFixed(2)}`);
  }
  if (out.includes('id="bar-cs-pct"')) {
    out = replaceTagTextById(out, "bar-cs-pct", `%${(total ? (csActive / total) * 100 : 0).toFixed(1)}`);
  }
  if (out.includes('id="bar-nuvio-pct"')) {
    out = replaceTagTextById(out, "bar-nuvio-pct", `%${(total ? (nuvioActive / total) * 100 : 0).toFixed(1)}`);
  }
  if (out.includes('id="bar-passive-pct"')) {
    out = replaceTagTextById(out, "bar-passive-pct", `%${(total ? (passive / total) * 100 : 0).toFixed(1)}`);
  }

  // Category filter pill counts
  for (const [catId, label] of Object.entries(CATEGORY_LABELS)) {
    const count = catId === "all"
      ? total
      : providers.filter((p) => {
          const tags = Array.isArray(p.tags) ? p.tags : [];
          return tags.includes(catId) || p.category === catId;
        }).length;
    const pillRe = new RegExp(
      `(<button\\b[^>]*\\bdata-cat="${escapeRegExp(catId)}"[^>]*>)([^<]*)(<\\/button>)`,
      "i"
    );
    if (pillRe.test(out)) {
      out = out.replace(pillRe, `$1${label} (${count})$3`);
    }
  }

  return out;
}

export function syncHtml({ checkOnly = false, root = path.resolve(import.meta.dirname, ".."), lastmod } = {}) {
  const providersPath = path.join(root, "data", "providers.json");
  const indexPath = path.join(root, "index.html");
  const sitemapPath = path.join(root, "sitemap.xml");
  const data = JSON.parse(fs.readFileSync(providersPath, "utf8"));
  const currentHtml = fs.readFileSync(indexPath, "utf8");
  const nextHtml = computeHtmlSync(currentHtml, data);
  const changed = nextHtml !== currentHtml;
  let sitemapChanged = false;

  if (!checkOnly && changed) {
    fs.writeFileSync(indexPath, nextHtml, "utf8");
    if (fs.existsSync(sitemapPath)) {
      const currentSitemap = fs.readFileSync(sitemapPath, "utf8");
      const nextSitemap = computeSitemapSync(currentSitemap, lastmod);
      if (nextSitemap !== currentSitemap) {
        fs.writeFileSync(sitemapPath, nextSitemap, "utf8");
        sitemapChanged = true;
      }
    }
  }

  const nuvioActive = data.providers.filter((p) => Boolean((p.nuvio || p.nuvioAddon) && !p.passive)).length;

  return {
    changed,
    sitemapChanged,
    version: data.version,
    cloudstream: data.stats?.cloudstream,
    nuvioActive,
    liveChannels: data.stats?.liveChannels
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const checkOnly = process.argv.includes("--check");
  const res = syncHtml({ checkOnly });
  if (checkOnly && res.changed) {
    console.error("ERROR: index.html is out of sync with data/providers.json. Run: node scripts/sync-html.mjs");
    process.exit(1);
  }
  const verb = checkOnly ? "OK (in sync)" : (res.changed ? "UPDATED" : "OK (unchanged)");
  console.log(`${verb}: v${res.version} (${res.cloudstream} CS, ${res.nuvioActive} Nuvio, ${res.liveChannels} channels)`);
}
