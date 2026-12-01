#!/usr/bin/env node
/**
 * BigBullApp Nuvio & Stremio stream badge generator (v3.0.0 Glow Bar, 160px height, Headless Chrome/Edge CDP).
 * High-contrast condensed typography, zero outer padding waste, circular BigBull logo on BIGBULL,
 * and brand-authentic SVG/typographic marks for all 20 streaming platforms.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const BADGES_JSON = path.join(ROOT, "badges", "bigbull-badges.json");
const ICONS_DIR = path.join(ROOT, "badges", "icons");
const LOGO_PNG = path.join(ROOT, "assets", "logo.png");
const TARGET_HEIGHT = 160;
const CACHE_BUST = "?v=5";
const PACK_VERSION = "3.0.0";

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

// Exact 78 IDs in the exact order of badges/bigbull-badges.json (tested by tests/site.test.mjs)
export const SPECS = [
  // Resolution
  { id: "8k-uhd", label: "8K", accent: "#E845C9" },
  { id: "4k-uhd", label: "4K", accent: "#F59E0B" },
  { id: "2k-qhd", label: "2K", accent: "#14B8A6" },
  { id: "1080p-fhd", label: "1080p", accent: "#22D3EE" },
  { id: "720p-hd", label: "720p", accent: "#818CF8" },
  { id: "480p-sd", label: "480p", accent: "#94A3B8" },
  { id: "360p", label: "360p", accent: "#64748B" },
  { id: "cam-ts", label: "CAM / TS", accent: "#EF4444" },

  // HDR & Video
  { id: "dolby-vision", label: "VISION", accent: "#A855F7", brand: "dolby" },
  { id: "hdr10-plus", label: "HDR10+", accent: "#F59E0B" },
  { id: "hdr10", label: "HDR10", accent: "#FB923C" },
  { id: "hlg", label: "HLG", accent: "#34D399" },
  { id: "imax", label: "IMAX", accent: "#0072CE", brand: "imax" },
  { id: "10-bit", label: "10-BIT", accent: "#06B6D4" },
  { id: "3d", label: "3D", accent: "#EC4899" },

  // Source
  { id: "remux", label: "REMUX", accent: "#F59E0B" },
  { id: "bluray", label: "BLURAY", accent: "#38BDF8" },
  { id: "web-dl", label: "WEB-DL", accent: "#10B981" },
  { id: "webrip", label: "WEBRIP", accent: "#14B8A6" },
  { id: "hdtv", label: "HDTV", accent: "#818CF8" },
  { id: "dvd", label: "DVD", accent: "#94A3B8" },
  { id: "60fps", label: "60 FPS", accent: "#22C55E" },

  // Video Codec
  { id: "hevc-h265", label: "HEVC", accent: "#A855F7" },
  { id: "avc-h264", label: "H.264", accent: "#818CF8" },
  { id: "av1", label: "AV1", accent: "#9333EA" },
  { id: "vp9", label: "VP9", accent: "#3B82F6" },
  { id: "xvid", label: "XVID", accent: "#64748B" },

  // Audio Codec
  { id: "atmos", label: "ATMOS", accent: "#3B82F6", brand: "dolby" },
  { id: "truehd", label: "TRUEHD", accent: "#F59E0B" },
  { id: "dtsx", label: "DTS:X", accent: "#EF4444" },
  { id: "dts-hd-ma", label: "DTS-HD MA", accent: "#F97316" },
  { id: "dts", label: "DTS", accent: "#EA580C" },
  { id: "ddp-eac3", label: "DD+", accent: "#6366F1" },
  { id: "dd-ac3", label: "DD AC3", accent: "#818CF8" },
  { id: "flac", label: "FLAC", accent: "#10B981" },
  { id: "aac", label: "AAC", accent: "#818CF8" },
  { id: "opus", label: "OPUS", accent: "#06B6D4" },

  // Audio Channels
  { id: "ch-71", label: "7.1", accent: "#0EA5E9" },
  { id: "ch-51", label: "5.1", accent: "#38BDF8" },
  { id: "ch-20", label: "2.0", accent: "#94A3B8" },

  // Format
  { id: "hls", label: "HLS", accent: "#10B981" },
  { id: "mp4", label: "MP4", accent: "#0EA5E9" },
  { id: "mkv", label: "MKV", accent: "#10B981" },
  { id: "webm", label: "WEBM", accent: "#06B6D4" },

  // Audio Track
  { id: "dual-audio", label: "DUAL AUDIO", accent: "#2DD4BF" },
  { id: "multi-audio", label: "MULTI AUDIO", accent: "#14B8A6" },
  { id: "tr-dub", label: "DUBBED", accent: "#F97316" },

  // Subtitles
  { id: "multi-sub", label: "MULTI SUB", accent: "#3B82F6" },
  { id: "tr-sub", label: "TR SUB", accent: "#E11D48" },
  { id: "hardsub", label: "HARDSUB", accent: "#E11D48" },
  { id: "sdh", label: "SDH", accent: "#F59E0B" },

  // Language
  { id: "tr-turkish", label: "TÜRKÇE", accent: "#EF4444", brand: "turkish" },

  // Edition & Status
  { id: "extended", label: "EXTENDED", accent: "#8B5CF6" },
  { id: "directors-cut", label: "DIRECTOR'S CUT", accent: "#A855F7" },
  { id: "remastered", label: "REMASTERED", accent: "#F97316" },
  { id: "repack", label: "REPACK", accent: "#0EA5E9" },
  { id: "cached", label: "INSTANT", accent: "#EAB308" },
  { id: "bigbull", label: "bigbullapp", accent: "#EAB308", brand: "bigbull" },

  // Global Streaming Platforms (brand-authentic marks)
  { id: "netflix", label: "NETFLIX", accent: "#E50914", brand: "netflix" },
  { id: "prime-video", label: "prime video", accent: "#00A8E1", brand: "prime-video" },
  { id: "disney-plus", label: "Disney+", accent: "#0072D2", brand: "disney-plus" },
  { id: "apple-tv", label: "tv+", accent: "#E2E8F0", brand: "apple-tv" },
  { id: "max-hbo", label: "max", accent: "#2563EB", brand: "max-hbo" },
  { id: "hulu", label: "hulu", accent: "#1CE783", brand: "hulu" },
  { id: "paramount-plus", label: "Paramount+", accent: "#0064FF", brand: "paramount-plus" },
  { id: "peacock", label: "peacock", accent: "#F59E0B", brand: "peacock" },
  { id: "crunchyroll", label: "crunchyroll", accent: "#F47521", brand: "crunchyroll" },
  { id: "youtube", label: "YouTube", accent: "#FF0000", brand: "youtube" },
  { id: "mubi", label: "MUBI", accent: "#2563EB", brand: "mubi" },
  { id: "showtime", label: "SHOWTIME", accent: "#E11D48", brand: "showtime" },
  { id: "starz", label: "STARZ", accent: "#E2E8F0", brand: "starz" },
  { id: "bbc", label: "BBC", accent: "#DC2626", brand: "bbc" },

  // Turkish OTT Platforms (brand-authentic marks)
  { id: "blutv", label: "blutv", accent: "#00AEEF", brand: "blutv" },
  { id: "exxen", label: "EXXEN", accent: "#FACC15", brand: "exxen" },
  { id: "gain", label: "GAİN", accent: "#E11D48", brand: "gain" },
  { id: "tod", label: "TOD", accent: "#A855F7", brand: "tod" },
  { id: "tabii", label: "tabii", accent: "#00D68F", brand: "tabii" },
  { id: "tvplus", label: "TV+", accent: "#0095FF", brand: "tvplus" },
];

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function escapeHtml(s) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderInner(spec, logoUri) {
  switch (spec.brand) {
    case "dolby":
      // Authentic Dolby Double-D geometric mark
      return `
        <svg class="mark mark-dolby" viewBox="0 0 116 74" aria-hidden="true">
          <path fill="#FFFFFF" d="M6 6h22c20 0 34 13 34 31S48 68 28 68H6V6Zm16 14v34h6c11 0 18-7 18-17s-7-17-18-17h-6Z"/>
          <path fill="#FFFFFF" d="M110 6H88C68 6 54 19 54 37s14 31 34 31h22V6ZM94 20v34h-6c-11 0-18-7-18-17s7-17 18-17h6Z"/>
        </svg>
        <span class="label">${escapeHtml(spec.label)}</span>`;

    case "imax":
      return `<span class="brand-imax">IMAX</span>`;

    case "turkish":
      return `
        <svg class="mark mark-tr" viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="36" fill="#DC2626"/>
          <circle cx="35" cy="40" r="18" fill="#FFFFFF"/>
          <circle cx="40" cy="40" r="14.5" fill="#DC2626"/>
          <polygon fill="#FFFFFF" points="56,40 60.2,45.8 53.5,43.6 49.3,49.4 49.3,42.3 42.6,40 49.3,37.7 49.3,30.6 53.5,36.4 60.2,34.2"/>
        </svg>
        <span class="label">TÜRKÇE</span>`;

    case "bigbull":
      return `
        <img class="bb-logo" src="${logoUri}" alt="" />
        <span class="label">bigbullapp</span>`;

    case "netflix":
      // Folded 3-part crimson N ribbon + iconic tall red NETFLIX wordmark
      return `
        <svg class="mark mark-netflix" viewBox="0 0 56 96" aria-hidden="true">
          <rect x="4" y="4" width="16" height="88" fill="#B20710"/>
          <rect x="36" y="4" width="16" height="88" fill="#B20710"/>
          <polygon points="4,4 20,4 52,92 36,92" fill="#E50914"/>
        </svg>
        <span class="brand-netflix">NETFLIX</span>`;

    case "prime-video":
      // Lowercase prime + cyan video + iconic Amazon curved smile arrow beneath prime
      return `
        <div class="brand-prime">
          <div class="prime-words"><span class="pw-prime">prime</span><span class="pw-video">video</span></div>
          <svg class="prime-smile" viewBox="0 0 210 30" aria-hidden="true">
            <path d="M12 6 C 68 28, 138 28, 190 9" fill="none" stroke="#00A8E1" stroke-width="6.5" stroke-linecap="round"/>
            <path d="M174 3 L 196 7 L 185 24" fill="none" stroke="#00A8E1" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>`;

    case "disney-plus":
      // Sweeping glowing arc over Disney + bright blue/cyan plus
      return `
        <div class="brand-disney">
          <svg class="disney-arc" viewBox="0 0 260 44" aria-hidden="true">
            <defs>
              <linearGradient id="dArc" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.15"/>
                <stop offset="55%" stop-color="#38BDF8"/>
                <stop offset="100%" stop-color="#E0F2FE"/>
              </linearGradient>
            </defs>
            <path d="M18 38 C 72 -4, 188 -4, 240 34" fill="none" stroke="url(#dArc)" stroke-width="6.5" stroke-linecap="round"/>
          </svg>
          <div class="disney-word">Disney<span class="disney-p">+</span></div>
        </div>`;

    case "apple-tv":
      // Crisp Apple silhouette + clean tv+
      return `
        <svg class="mark mark-apple" viewBox="0 0 80 96" aria-hidden="true">
          <path fill="#FFFFFF" d="M51.8 18.8c4.4-5.4 7.4-12.8 6.5-18.8-6.4.3-14.2 4.3-18.7 9.6-4.1 4.7-7.7 12.3-6.7 19.5 7.2.6 14.5-3.6 18.9-10.3ZM66.6 51.3c-.1-11.2 9.2-16.6 9.6-16.9-5.2-7.6-13.4-8.7-16.3-8.8-6.9-.7-13.5 4.1-17 4.1-3.6 0-9-4-14.8-3.9-7.6.1-14.6 4.4-18.5 11.2-7.9 13.7-2 34 5.7 45.1 3.8 5.5 8.3 11.6 14.2 11.4 5.7-.2 7.9-3.7 14.8-3.7 6.9 0 8.9 3.7 14.9 3.6 6.2-.1 10.1-5.6 13.8-11.1 4.4-6.4 6.2-12.6 6.3-12.9-.1-.1-12.6-4.9-12.7-18Z"/>
        </svg>
        <span class="brand-appletv">tv+</span>`;

    case "max-hbo":
      // Bold lowercase max with signature glowing blue dot inside 'a'
      return `
        <span class="brand-max">m<span class="max-a">a<span class="max-dot"></span></span>x</span>`;

    case "hulu":
      return `<span class="brand-hulu">hulu</span>`;

    case "paramount-plus":
      // Mountain peak + semicircular arc of stars + Paramount+
      return `
        <svg class="mark mark-paramount" viewBox="0 0 100 84" aria-hidden="true">
          <path fill="#38BDF8" d="M50 22 L80 74 H20 Z"/>
          <path fill="#FFFFFF" d="M50 22 L62 44 L53 40 L48 48 L42 40 L38 44 Z"/>
          <g fill="#FFFFFF">
            <circle cx="15" cy="54" r="3.4"/>
            <circle cx="19" cy="36" r="3.4"/>
            <circle cx="30" cy="21" r="3.6"/>
            <circle cx="43" cy="12" r="3.8"/>
            <circle cx="57" cy="12" r="3.8"/>
            <circle cx="70" cy="21" r="3.6"/>
            <circle cx="81" cy="36" r="3.4"/>
            <circle cx="85" cy="54" r="3.4"/>
          </g>
        </svg>
        <span class="brand-paramount">Paramount<span class="p-plus">+</span></span>`;

    case "peacock":
      // 6-colored Peacock feather dots + crisp lowercase peacock
      return `
        <svg class="mark mark-peacock" viewBox="0 0 54 96" aria-hidden="true">
          <circle cx="15" cy="16" r="10" fill="#FACC15"/>
          <circle cx="15" cy="48" r="10" fill="#A855F7"/>
          <circle cx="15" cy="80" r="10" fill="#22C55E"/>
          <circle cx="39" cy="28" r="10" fill="#F97316"/>
          <circle cx="39" cy="60" r="10" fill="#EF4444"/>
          <circle cx="39" cy="88" r="7" fill="#3B82F6"/>
        </svg>
        <span class="brand-peacock">peacock</span>`;

    case "crunchyroll":
      // Iconic Crunchyroll orange crescent-eye emblem
      return `
        <svg class="mark mark-cr" viewBox="0 0 88 88" aria-hidden="true">
          <circle cx="44" cy="44" r="38" fill="#F47521"/>
          <circle cx="49" cy="46" r="24" fill="#131721"/>
          <circle cx="54" cy="46" r="17" fill="#F47521"/>
          <circle cx="62" cy="40" r="6" fill="#131721"/>
        </svg>
        <span class="brand-cr">crunchyroll</span>`;

    case "youtube":
      // Solid crimson YouTube play button + YouTube wordmark
      return `
        <svg class="mark mark-yt" viewBox="0 0 108 76" aria-hidden="true">
          <rect x="2" y="2" width="104" height="72" rx="20" fill="#FF0000"/>
          <polygon points="43,21 75,38 43,55" fill="#FFFFFF"/>
        </svg>
        <span class="brand-yt">YouTube</span>`;

    case "mubi":
      // MUBI 7-dot geometric grid (2, 3, 2) + bold wide MUBI
      return `
        <svg class="mark mark-mubi" viewBox="0 0 78 78" aria-hidden="true">
          <circle cx="16" cy="15" r="10.5" fill="#FFFFFF"/>
          <circle cx="42" cy="15" r="10.5" fill="#FFFFFF"/>
          <circle cx="16" cy="39" r="10.5" fill="#FFFFFF"/>
          <circle cx="42" cy="39" r="10.5" fill="#FFFFFF"/>
          <circle cx="66" cy="39" r="10.5" fill="#3B82F6"/>
          <circle cx="16" cy="63" r="10.5" fill="#FFFFFF"/>
          <circle cx="42" cy="63" r="10.5" fill="#FFFFFF"/>
        </svg>
        <span class="brand-mubi">MUBI</span>`;

    case "showtime":
      // Signature solid red circle around SHO + WTIME
      return `
        <span class="brand-sho"><span class="sho-circ">SHO</span><span class="sho-rest">WTIME</span></span>`;

    case "starz":
      return `
        <span class="brand-starz">STARZ</span>
        <svg class="mark mark-starz" viewBox="0 0 40 40" aria-hidden="true">
          <path fill="#FFFFFF" d="M20 2 L24 16 L38 20 L24 24 L20 38 L16 24 L2 20 L16 16 Z"/>
        </svg>`;

    case "bbc":
      // Iconic 3 solid white square tiles [B] [B] [C]
      return `
        <div class="brand-bbc">
          <span class="bbc-tile">B</span>
          <span class="bbc-tile">B</span>
          <span class="bbc-tile">C</span>
        </div>`;

    case "blutv":
      return `<span class="brand-blutv"><span class="blu-c">blu</span><span class="blu-w">tv</span></span>`;

    case "exxen":
      return `<span class="brand-exxen">E<span class="exx-y">XX</span>EN</span>`;

    case "gain":
      return `<span class="brand-gain">GA<span class="gain-i">İ</span>N</span>`;

    case "tod":
      return `<span class="brand-tod">T<span class="tod-o"></span>D</span>`;

    case "tabii":
      return `<span class="brand-tabii">tab<span class="tabii-ii">ii</span></span>`;

    case "tvplus":
      return `<span class="brand-tvplus">TV<span class="tvp-plus">+</span></span>`;

    default:
      return `<span class="label">${escapeHtml(spec.label)}</span>`;
  }
}

function buildHtml(logoUri) {
  const items = SPECS.map((spec) => {
    const rgb = hexToRgb(spec.accent);
    const extraCls = spec.brand ? ` is-brand brand-id-${spec.brand}` : "";
    return `
      <div class="badge-wrap${extraCls}" data-id="${spec.id}"
        style="--accent:${spec.accent}; --r:${rgb[0]}; --g:${rgb[1]}; --b:${rgb[2]};">
        ${renderInner(spec, logoUri)}
      </div>`;
  }).join("\n");

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&family=Montserrat:wght@800;900&family=Plus+Jakarta+Sans:wght@800&display=swap" rel="stylesheet">
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: transparent;
    -webkit-font-smoothing: antialiased;
  }
  .stage {
    width: 1720px;
    padding: 24px;
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 24px;
  }
  .badge-wrap {
    height: ${TARGET_HEIGHT}px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 18px;
    border-radius: 20px;
    padding: 0 32px 0 26px;
    border: 3px solid rgba(255, 255, 255, 0.13);
    border-left: 18px solid var(--accent);
    background:
      linear-gradient(90deg, rgba(var(--r), var(--g), var(--b), 0.30) 0%, rgba(var(--r), var(--g), var(--b), 0.05) 40%, rgba(19, 23, 33, 0.98) 72%),
      #131721;
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.10);
    white-space: nowrap;
    position: relative;
  }
  .label {
    font-family: "Barlow Condensed", "Bahnschrift", "Segoe UI", system-ui, sans-serif;
    font-size: 112px;
    font-weight: 800;
    line-height: 1;
    letter-spacing: 0.015em;
    color: #F8FAFC;
    display: block;
    transform: translateY(-2px);
    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.55);
  }
  .mark { flex: 0 0 auto; display: block; }

  /* Dolby Double-D */
  .mark-dolby { width: 100px; height: 64px; }

  /* IMAX */
  .brand-imax {
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 86px;
    font-weight: 800;
    letter-spacing: 0.22em;
    padding-left: 12px;
    color: #38BDF8;
    line-height: 1;
    text-shadow: 0 0 18px rgba(0, 114, 206, 0.55);
  }

  /* Turkish emblem */
  .mark-tr { width: 78px; height: 78px; }

  /* BigBull circular logo */
  .brand-id-bigbull { padding: 0 30px 0 20px; }
  .bb-logo {
    width: 104px;
    height: 104px;
    border-radius: 50%;
    object-fit: cover;
    border: 4px solid #EAB308;
    flex: 0 0 auto;
    display: block;
  }

  /* Netflix */
  .mark-netflix { width: 52px; height: 90px; }
  .brand-netflix {
    font-family: "Barlow Condensed", "Bahnschrift", sans-serif;
    font-size: 110px;
    font-weight: 800;
    letter-spacing: 0.04em;
    color: #E50914;
    line-height: 1;
    transform: translateY(-2px);
  }

  /* Prime Video */
  .brand-prime {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    padding-top: 6px;
  }
  .prime-words {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 74px;
    font-weight: 800;
    line-height: 0.92;
    letter-spacing: -0.03em;
    display: flex;
    gap: 12px;
  }
  .pw-prime { color: #FFFFFF; }
  .pw-video { color: #00A8E1; }
  .prime-smile { width: 196px; height: 28px; margin-top: 2px; margin-left: 2px; }

  /* Disney+ */
  .brand-disney {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    position: relative;
    padding-top: 10px;
  }
  .disney-arc {
    width: 240px;
    height: 36px;
    margin-bottom: -14px;
  }
  .disney-word {
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 76px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #FFFFFF;
    line-height: 1;
  }
  .disney-p {
    color: #38BDF8;
    font-weight: 900;
    margin-left: 2px;
  }

  /* Apple TV+ */
  .mark-apple { width: 64px; height: 78px; transform: translateY(-4px); }
  .brand-appletv {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 92px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: #FFFFFF;
    line-height: 1;
    transform: translateY(-2px);
  }

  /* Max */
  .brand-max {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 102px;
    font-weight: 800;
    letter-spacing: -0.04em;
    color: #FFFFFF;
    line-height: 1;
    transform: translateY(-4px);
    padding: 0 8px;
  }
  .max-a { position: relative; display: inline-block; }
  .max-dot {
    position: absolute;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #3B82F6;
    left: 50%;
    top: 63%;
    transform: translate(-50%, -50%);
    box-shadow: 0 0 10px #60A5FA;
  }

  /* Hulu */
  .brand-hulu {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 98px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: #1CE783;
    line-height: 1;
    transform: translateY(-4px);
    padding: 0 6px;
  }

  /* Paramount+ */
  .mark-paramount { width: 88px; height: 74px; }
  .brand-paramount {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 70px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #FFFFFF;
    line-height: 1;
  }
  .p-plus { color: #38BDF8; font-weight: 900; margin-left: 2px; }

  /* Peacock */
  .mark-peacock { width: 46px; height: 84px; }
  .brand-peacock {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 78px;
    font-weight: 800;
    letter-spacing: -0.025em;
    color: #FFFFFF;
    line-height: 1;
    transform: translateY(-3px);
  }

  /* Crunchyroll */
  .mark-cr { width: 78px; height: 78px; }
  .brand-cr {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 74px;
    font-weight: 800;
    letter-spacing: -0.025em;
    color: #FFFFFF;
    line-height: 1;
    transform: translateY(-2px);
  }

  /* YouTube */
  .mark-yt { width: 96px; height: 68px; }
  .brand-yt {
    font-family: "Barlow Condensed", "Bahnschrift", sans-serif;
    font-size: 102px;
    font-weight: 800;
    letter-spacing: -0.01em;
    color: #FFFFFF;
    line-height: 1;
    transform: translateY(-2px);
  }

  /* MUBI */
  .mark-mubi { width: 74px; height: 74px; }
  .brand-mubi {
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 82px;
    font-weight: 900;
    letter-spacing: 0.06em;
    color: #FFFFFF;
    line-height: 1;
  }

  /* Showtime */
  .brand-sho {
    display: inline-flex;
    align-items: center;
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-weight: 900;
    line-height: 1;
  }
  .sho-circ {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 112px;
    height: 112px;
    border-radius: 50%;
    background: #E11D48;
    color: #FFFFFF;
    font-size: 40px;
    letter-spacing: -0.02em;
    margin-right: 8px;
  }
  .sho-rest {
    font-size: 62px;
    letter-spacing: 0.03em;
    color: #FFFFFF;
  }

  /* Starz */
  .brand-starz {
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 84px;
    font-weight: 900;
    letter-spacing: 0.14em;
    color: #F8FAFC;
    line-height: 1;
  }
  .mark-starz { width: 38px; height: 38px; margin-left: -10px; transform: translateY(-22px); }

  /* BBC 3-block logo */
  .brand-bbc {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    padding: 0 4px;
  }
  .bbc-tile {
    width: 82px;
    height: 82px;
    background: #FFFFFF;
    color: #0B0E14;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 62px;
    font-weight: 900;
    line-height: 1;
  }

  /* BluTV */
  .brand-blutv {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 96px;
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1;
    transform: translateY(-3px);
  }
  .blu-c { color: #00AEEF; }
  .blu-w { color: #FFFFFF; }

  /* Exxen */
  .brand-exxen {
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 86px;
    font-weight: 900;
    letter-spacing: 0.05em;
    color: #FFFFFF;
    line-height: 1;
  }
  .exx-y { color: #FACC15; }

  /* GAİN */
  .brand-gain {
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 88px;
    font-weight: 900;
    letter-spacing: 0.06em;
    color: #FFFFFF;
    line-height: 1;
  }
  .gain-i { color: #F43F5E; }

  /* TOD */
  .brand-tod {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 92px;
    font-weight: 900;
    color: #FFFFFF;
    line-height: 1;
    padding: 0 6px;
  }
  .tod-o {
    width: 68px;
    height: 68px;
    border-radius: 50%;
    border: 15px solid #A855F7;
    box-shadow: 0 0 16px rgba(168, 85, 247, 0.7);
    display: inline-block;
  }

  /* tabii */
  .brand-tabii {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 96px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: #FFFFFF;
    line-height: 1;
    transform: translateY(-3px);
  }
  .tabii-ii { color: #00D68F; }

  /* TV+ */
  .brand-tvplus {
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 94px;
    font-weight: 900;
    letter-spacing: -0.02em;
    color: #FFFFFF;
    line-height: 1;
    padding: 0 6px;
  }
  .tvp-plus {
    color: #FACC15;
    margin-left: 4px;
    text-shadow: 0 0 14px rgba(0, 149, 255, 0.8);
  }
</style>
</head>
<body>
  <div class="stage">
    ${items}
  </div>
</body>
</html>`;
}

function findBrowser() {
  for (const cand of BROWSER_CANDIDATES) {
    if (fs.existsSync(cand)) return cand;
  }
  throw new Error("No Chrome or Edge executable found for headless rendering.");
}

async function launchBrowser(browserPath, profileDir) {
  const proc = spawn(
    browserPath,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--hide-scrollbars",
      "--allow-file-access-from-files",
      `--user-data-dir=${profileDir}`,
      "about:blank",
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  const port = await new Promise((resolve, reject) => {
    let stderrBuf = "";
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for DevTools port: ${stderrBuf}`)), 15000);
    proc.stderr.on("data", (chunk) => {
      stderrBuf += chunk.toString("utf8");
      const m = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//.exec(stderrBuf);
      if (m) {
        clearTimeout(timer);
        resolve(Number(m[1]));
      }
    });
    proc.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Browser exited early with code ${code}: ${stderrBuf}`));
    });
  });

  const listRes = await fetch(`http://127.0.0.1:${port}/json/list`);
  const targets = await listRes.json();
  let pageTarget = targets.find((t) => t.type === "page");
  if (!pageTarget) {
    const newRes = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
    pageTarget = await newRes.json();
  }
  return { proc, wsUrl: pageTarget.webSocketDebuggerUrl };
}

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const waiters = new Map();

    ws.addEventListener("open", () => {
      resolve({
        call(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            pending.set(id, { res, rej, method });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        waitForEvent(name, timeoutMs = 15000) {
          return new Promise((res, rej) => {
            const timer = setTimeout(() => rej(new Error(`Timeout waiting for ${name}`)), timeoutMs);
            if (!waiters.has(name)) waiters.set(name, []);
            waiters.get(name).push((params) => {
              clearTimeout(timer);
              res(params);
            });
          });
        },
        close() {
          ws.close();
        },
      });
    });

    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
      if (msg.id) {
        const p = pending.get(msg.id);
        if (!p) return;
        pending.delete(msg.id);
        if (msg.error) p.rej(new Error(`${p.method}: ${msg.error.message}`));
        else p.res(msg.result);
      } else if (msg.method && waiters.has(msg.method)) {
        const list = waiters.get(msg.method);
        waiters.delete(msg.method);
        for (const fn of list) fn(msg.params);
      }
    });

    ws.addEventListener("error", (err) => reject(err));
  });
}

async function main() {
  const badgePack = JSON.parse(fs.readFileSync(BADGES_JSON, "utf8"));
  const jsonIds = badgePack.filters.map((f) => f.id);
  const specIds = SPECS.map((s) => s.id);
  if (jsonIds.length !== specIds.length || jsonIds.some((id, idx) => id !== specIds[idx])) {
    throw new Error("SPECS does not match badges/bigbull-badges.json filter IDs/order.");
  }

  const logoUri = "data:image/png;base64," + fs.readFileSync(LOGO_PNG).toString("base64");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bigbull-badges-"));
  const htmlPath = path.join(tmpDir, "badges.html");
  const profileDir = path.join(tmpDir, "profile");
  fs.mkdirSync(profileDir, { recursive: true });
  fs.writeFileSync(htmlPath, buildHtml(logoUri), "utf8");

  const browserPath = findBrowser();
  const { proc, wsUrl } = await launchBrowser(browserPath, profileDir);
  const cdp = await createCdpClient(wsUrl);

  try {
    await cdp.call("Page.enable");
    await cdp.call("Runtime.enable");
    await cdp.call("Emulation.setDefaultBackgroundColorOverride", {
      color: { r: 0, g: 0, b: 0, a: 0 },
    });
    await cdp.call("Emulation.setDeviceMetricsOverride", {
      width: 1800,
      height: 1200,
      deviceScaleFactor: 1,
      mobile: false,
    });

    const loaded = cdp.waitForEvent("Page.loadEventFired");
    await cdp.call("Page.navigate", { url: pathToFileURL(htmlPath).href });
    await loaded;

    const evalRes = await cdp.call("Runtime.evaluate", {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        await document.fonts.ready;
        const imgs = [...document.querySelectorAll('img')];
        await Promise.all(imgs.map((img) => img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; })));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const loadedFonts = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family + ':' + f.weight);
        const wraps = [...document.querySelectorAll('.badge-wrap')];
        const boxes = wraps.map((el) => {
          const rect = el.getBoundingClientRect();
          return {
            id: el.dataset.id,
            x: Math.floor(rect.left),
            y: Math.floor(rect.top),
            width: Math.ceil(rect.width),
            height: ${TARGET_HEIGHT},
          };
        });
        return { loadedFonts: [...new Set(loadedFonts)], boxes };
      })()`,
    });

    const { loadedFonts, boxes } = evalRes.result.value;
    console.log("Loaded fonts:", loadedFonts.join(", ") || "(local fallback)");
    fs.mkdirSync(ICONS_DIR, { recursive: true });

    const widths = [];
    let totalBytes = 0;
    for (const box of boxes) {
      const shot = await cdp.call("Page.captureScreenshot", {
        format: "png",
        fromSurface: true,
        captureBeyondViewport: true,
        clip: {
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          scale: 1,
        },
      });
      const buf = Buffer.from(shot.data, "base64");
      fs.writeFileSync(path.join(ICONS_DIR, `${box.id}.png`), buf);
      widths.push(box.width);
      totalBytes += buf.length;
    }

    for (const flt of badgePack.filters) {
      flt.imageURL = flt.imageURL.replace(/\?v=\d+$/, "") + CACHE_BUST;
    }
    badgePack.version = PACK_VERSION;
    fs.writeFileSync(BADGES_JSON, JSON.stringify(badgePack, null, 2) + "\n", "utf8");

    console.log(
      `Generated ${boxes.length} badges at height=${TARGET_HEIGHT}px (width ${Math.min(...widths)}..${Math.max(...widths)}px, avg ${(totalBytes / boxes.length / 1024).toFixed(1)} KB)`
    );
  } finally {
    try { cdp.close(); } catch {}
    try { proc.kill("SIGKILL"); } catch {}
    setTimeout(() => {
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
    }, 300);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
