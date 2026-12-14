#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const FALLBACK_ICON = "assets/brand-mark.webp";
const ICON_SIZE = 88;
const FETCH_TIMEOUT_MS = 10000;

const PYTHON_NORMALIZE = `
import io, sys
from PIL import Image, ImageOps

raw = sys.stdin.buffer.read()
if not raw:
    sys.exit(2)

try:
    im = Image.open(io.BytesIO(raw))
    # For multi-size ICOs, Pillow loads the largest frame by default, but ensure RGBA
    im.load()
except Exception as e:
    sys.stderr.write(f"decode error: {e}\\n")
    sys.exit(3)

w, h = im.size
if w < 16 or h < 16:
    sys.stderr.write(f"too small: {w}x{h}\\n")
    sys.exit(4)

im = im.convert("RGBA")
# Check not completely transparent
alpha = im.getchannel("A")
if alpha.getbbox() is None:
    sys.stderr.write("blank transparent image\\n")
    sys.exit(5)

# Fit inside 88x88 preserving aspect ratio, centered on transparent canvas
fitted = ImageOps.contain(im, (${ICON_SIZE}, ${ICON_SIZE}), method=Image.Resampling.LANCZOS)
canvas = Image.new("RGBA", (${ICON_SIZE}, ${ICON_SIZE}), (0, 0, 0, 0))
offset = ((${ICON_SIZE} - fitted.width) // 2, (${ICON_SIZE} - fitted.height) // 2)
canvas.paste(fitted, offset, fitted)

out = io.BytesIO()
canvas.save(out, format="WEBP", quality=90, method=6)
sys.stdout.buffer.write(out.getvalue())
`;

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function readProviderMetadata(csRoot, providerName) {
  const result = { iconUrl: "", mainUrl: "" };
  if (!csRoot) return result;
  const pdir = path.join(csRoot, "providers", providerName);
  if (!fs.existsSync(pdir)) return result;

  const gradlePath = path.join(pdir, "build.gradle.kts");
  if (fs.existsSync(gradlePath)) {
    const txt = fs.readFileSync(gradlePath, "utf8");
    const m = /iconUrl\s*=\s*"([^"]+)"/.exec(txt);
    if (m) result.iconUrl = m[1].replaceAll("%size%", "128");
  }

  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith(".kt") && !result.mainUrl) {
        const txt = fs.readFileSync(full, "utf8");
        const m = /override\s+var\s+mainUrl\s*=\s*"([^"]+)"/.exec(txt);
        if (m) result.mainUrl = m[1];
      }
    }
  };
  walk(pdir);
  return result;
}

async function fetchBuffer(url, referer) {
  const headers = {
    "User-Agent": UA,
    Accept: "image/avif,image/webp,image/apng,image/png,image/*,*/*;q=0.8"
  };
  if (referer) headers.Referer = referer;

  try {
    const res = await fetch(url, {
      headers,
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      const ctype = (res.headers.get("content-type") || "").toLowerCase();
      if (buf.length >= 64 && !ctype.includes("text/html") && !ctype.includes("image/svg")) {
        return buf;
      }
    }
  } catch {
    // Fall through to curl fallback
  }

  // Fallback to curl for TLS-fingerprinted hosts
  const curlArgs = [
    "-sSL",
    "--max-time",
    "10",
    "--max-filesize",
    "5000000",
    "-A",
    UA,
    "-f"
  ];
  if (referer) curlArgs.push("-e", referer);
  curlArgs.push(url);

  const proc = spawnSync("curl", curlArgs, {
    encoding: null,
    maxBuffer: 6 * 1024 * 1024
  });
  if (proc.status === 0 && proc.stdout && proc.stdout.length >= 64) {
    const head = proc.stdout.subarray(0, 64).toString("utf8").trimStart().toLowerCase();
    if (!head.startsWith("<!doctype") && !head.startsWith("<html") && !head.startsWith("<svg")) {
      return proc.stdout;
    }
  }
  return null;
}

async function discoverHtmlIcons(mainUrl) {
  const found = [];
  if (!mainUrl) return found;
  try {
    const res = await fetch(mainUrl, {
      headers: { "User-Agent": UA, Accept: "text/html,*/*;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) return found;
    const html = (await res.text()).slice(0, 60000);
    const linkRe = /<link\b[^>]*>/gi;
    let m;
    while ((m = linkRe.exec(html)) !== null) {
      const tag = m[0];
      const rel = /\brel=["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase() || "";
      if (!rel.includes("icon")) continue;
      const href = /\bhref=["']([^"']+)["']/i.exec(tag)?.[1];
      if (!href || href.startsWith("data:") || /\.svg(\?|$)/i.test(href)) continue;
      try {
        const abs = new URL(href, mainUrl).href;
        const sizeMatch = /\bsizes=["'](\d+)x\d+["']/i.exec(tag);
        const score =
          (rel.includes("apple-touch-icon") ? 1000 : 0) +
          (sizeMatch ? Number.parseInt(sizeMatch[1], 10) : 64);
        found.push({ url: abs, score });
      } catch {
        // Ignore malformed URL
      }
    }
    const ogMatch =
      /<meta\b[^>]*\bproperty=["']og:image["'][^>]*\bcontent=["']([^"']+)["']/i.exec(html) ||
      /<meta\b[^>]*\bcontent=["']([^"']+)["'][^>]*\bproperty=["']og:image["']/i.exec(html);
    if (ogMatch && ogMatch[1] && !ogMatch[1].startsWith("data:") && !/\.svg(\?|$)/i.test(ogMatch[1])) {
      try {
        found.push({ url: new URL(ogMatch[1], mainUrl).href, score: 10 });
      } catch {
        // Ignore malformed URL
      }
    }
  } catch {
    // Ignore HTML discovery errors
  }
  found.sort((a, b) => b.score - a.score);
  return found.map((x) => x.url);
}

function normalizeToPng88(rawBuffer) {
  const proc = spawnSync("python", ["-c", PYTHON_NORMALIZE], {
    input: rawBuffer,
    encoding: null,
    maxBuffer: 2 * 1024 * 1024
  });
  if (proc.status !== 0 || !proc.stdout || proc.stdout.length < 24) {
    return null;
  }
  return proc.stdout;
}

async function fetchDefaultGlobeHashes() {
  const badHashes = new Set();
  const sentinelUrls = [
    "https://www.google.com/s2/favicons?domain=nonexistent-bigbull-check-99999.invalid&sz=128",
    "https://icons.duckduckgo.com/ip3/nonexistent-bigbull-check-99999.invalid.ico"
  ];
  for (const url of sentinelUrls) {
    const buf = await fetchBuffer(url);
    if (buf) {
      badHashes.add(sha256(buf));
      const norm = normalizeToPng88(buf);
      if (norm) badHashes.add(sha256(norm));
    }
  }
  return badHashes;
}

async function resolveProviderIcon(provider, csRoot, badHashes) {
  const meta = readProviderMetadata(csRoot, provider.name);
  let host = "";
  if (meta.mainUrl) {
    try {
      host = new URL(meta.mainUrl).hostname;
    } catch {
      // ignore
    }
  }

  const candidates = [];
  const addCandidate = (u) => {
    if (u && !candidates.includes(u)) candidates.push(u);
  };

  // 1. Direct non-Google iconUrl from build.gradle.kts
  if (meta.iconUrl && !meta.iconUrl.includes("google.com/s2/favicons") && !/\.svg(\?|$)/i.test(meta.iconUrl)) {
    addCandidate(meta.iconUrl);
  }

  // 2. HTML <link rel="icon"> discovery
  if (meta.mainUrl) {
    const htmlIcons = await discoverHtmlIcons(meta.mainUrl);
    for (const u of htmlIcons) addCandidate(u);
    addCandidate(`${meta.mainUrl.replace(/\/+$/, "")}/apple-touch-icon.png`);
    addCandidate(`${meta.mainUrl.replace(/\/+$/, "")}/favicon.png`);
    addCandidate(`${meta.mainUrl.replace(/\/+$/, "")}/favicon.ico`);
  }

  // 3. Google S2 favicon (if specified or derived from host)
  if (meta.iconUrl && meta.iconUrl.includes("google.com/s2/favicons")) {
    addCandidate(meta.iconUrl);
  }
  if (host) {
    addCandidate(`https://www.google.com/s2/favicons?domain=${host}&sz=128`);
    addCandidate(`https://icons.duckduckgo.com/ip3/${host}.ico`);
  }

  for (const url of candidates) {
    const raw = await fetchBuffer(url, meta.mainUrl || undefined);
    if (!raw) continue;
    if (badHashes.has(sha256(raw))) continue;
    const png88 = normalizeToPng88(raw);
    if (!png88) continue;
    if (badHashes.has(sha256(png88))) continue;
    return { png88, sourceUrl: url };
  }
  return null;
}

export async function syncIcons({
  root = path.resolve(import.meta.dirname, ".."),
  csRoot = process.env.CLOUDSTREAM_ROOT || path.resolve(import.meta.dirname, "..", "..", "cloudstream"),
  dryRun = false,
  all = false,
  only = null,
  concurrency = 6
} = {}) {
  const providersPath = path.join(root, "data", "providers.json");
  const iconsDir = path.join(root, "assets", "icons");
  const data = JSON.parse(fs.readFileSync(providersPath, "utf8"));

  const targets = data.providers.filter((p) => {
    if (only && p.name.toLowerCase() !== only.toLowerCase()) return false;
    if (all) return true;
    const expectedPath = path.join(root, p.icon || "");
    return !p.icon || p.icon === FALLBACK_ICON || !fs.existsSync(expectedPath);
  });

  if (targets.length === 0) {
    return { totalTargets: 0, fetched: [], failed: [] };
  }

  const badHashes = await fetchDefaultGlobeHashes();
  const fetched = [];
  const failed = [];

  let cursor = 0;
  async function worker() {
    while (cursor < targets.length) {
      const idx = cursor++;
      const provider = targets[idx];
      const slug = provider.name.toLowerCase();
      const relIcon = `assets/icons/${slug}.webp`;
      const outPath = path.join(iconsDir, `${slug}.webp`);

      const res = await resolveProviderIcon(provider, csRoot, badHashes);
      if (res) {
        if (!dryRun) {
          fs.writeFileSync(outPath, res.png88);
          provider.icon = relIcon;
        }
        fetched.push({ name: provider.name, icon: relIcon, bytes: res.png88.length, source: res.sourceUrl });
      } else {
        failed.push({ name: provider.name });
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, () => worker()));

  if (!dryRun && fetched.length > 0) {
    fs.writeFileSync(providersPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  }

  return { totalTargets: targets.length, fetched, failed };
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run") || args.includes("--check");
  const all = args.includes("--all");
  const onlyIdx = args.indexOf("--only");
  const only = onlyIdx !== -1 ? args[onlyIdx + 1] : null;

  const result = await syncIcons({ dryRun, all, only });
  console.log(
    `${dryRun ? "[DRY-RUN] " : ""}Icon sync complete: ${result.fetched.length}/${result.totalTargets} fetched, ${result.failed.length} fallback.`
  );
  for (const item of result.fetched) {
    console.log(`  + ${item.name.padEnd(24)} -> ${item.icon} (${item.bytes}B) [${item.source}]`);
  }
  for (const item of result.failed) {
    console.log(`  - ${item.name.padEnd(24)} -> fallback (${FALLBACK_ICON})`);
  }
}
