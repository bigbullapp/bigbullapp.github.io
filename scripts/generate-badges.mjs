#!/usr/bin/env node
/**
 * BigBullApp Nuvio & Stremio stream badge generator (v4.0.0 Solid Chromatic Pill, 160px height, Headless Chrome/Edge CDP).
 * High-contrast chromatic pills tuned for mobile & 10-foot Android TV legibility, Turkish flag emblem on
 * TR Dublaj / TR Altyazı / Türkçe badges, circular BigBull logo on bigbullapp, and brand-authentic marks for all 20 OTT platforms.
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
const CACHE_BUST = "?v=6";
const PACK_VERSION = "4.0.0";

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

// Exact 110 IDs in the exact order of badges/bigbull-badges.json (tested by tests/site.test.mjs)
export const SPECS = [
  // Resolution
  { id: "8k-uhd", label: "8K", accent: "#D946EF", res: true },
  { id: "4k-uhd", label: "4K", accent: "#F4B942", res: true },
  { id: "2k-qhd", label: "2K", accent: "#14B8A6", res: true },
  { id: "1080p-fhd", label: "1080p", accent: "#22D3EE", res: true },
  { id: "720p-hd", label: "720p", accent: "#6366F1", res: true },
  { id: "480p-sd", label: "480p", accent: "#94A3B8", res: true },
  { id: "360p", label: "360p", accent: "#64748B", res: true },
  { id: "cam-ts", label: "CAM / TS", accent: "#DC2626" },

  // HDR & Video
  { id: "dolby-vision", label: "VISION", accent: "#9333EA", brand: "dolby" },
  { id: "hdr10-plus", label: "HDR10+", accent: "#F59E0B" },
  { id: "hdr10", label: "HDR10", accent: "#FB923C" },
  { id: "hlg", label: "HLG", accent: "#34D399" },
  { id: "imax", label: "IMAX", accent: "#0072CE", brand: "imax" },
  { id: "10-bit", label: "10-BIT", accent: "#06B6D4" },
  { id: "3d", label: "3D", accent: "#DB2777" },

  // Source
  { id: "remux", label: "REMUX", accent: "#F59E0B" },
  { id: "bluray", label: "BLURAY", accent: "#38BDF8" },
  { id: "web-dl", label: "WEB-DL", accent: "#10B981" },
  { id: "webrip", label: "WEBRIP", accent: "#14B8A6" },
  { id: "hdtv", label: "HDTV", accent: "#6366F1" },
  { id: "dvd", label: "DVD", accent: "#94A3B8" },
  { id: "60fps", label: "60 FPS", accent: "#22C55E" },

  // Video Codec
  { id: "hevc-h265", label: "HEVC", accent: "#9333EA" },
  { id: "avc-h264", label: "H.264", accent: "#6366F1" },
  { id: "av1", label: "AV1", accent: "#7E22CE" },
  { id: "vp9", label: "VP9", accent: "#2563EB" },
  { id: "xvid", label: "XVID", accent: "#475569" },

  // Audio Codec
  { id: "atmos", label: "ATMOS", accent: "#2563EB", brand: "dolby" },
  { id: "truehd", label: "TRUEHD", accent: "#F59E0B" },
  { id: "dtsx", label: "DTS:X", accent: "#DC2626" },
  { id: "dts-hd-ma", label: "DTS-HD MA", accent: "#EA580C" },
  { id: "dts", label: "DTS", accent: "#C2410C" },
  { id: "ddp-eac3", label: "DD+", accent: "#4F46E5" },
  { id: "dd-ac3", label: "DD AC3", accent: "#6366F1" },
  { id: "flac", label: "FLAC", accent: "#10B981" },
  { id: "aac", label: "AAC", accent: "#6366F1" },
  { id: "opus", label: "OPUS", accent: "#0891B2" },

  // Audio Channels
  { id: "ch-71", label: "7.1", accent: "#0284C7" },
  { id: "ch-51", label: "5.1", accent: "#38BDF8" },
  { id: "ch-20", label: "2.0", accent: "#94A3B8" },

  // Format
  { id: "hls", label: "HLS", accent: "#10B981" },
  { id: "mp4", label: "MP4", accent: "#0284C7" },
  { id: "mkv", label: "MKV", accent: "#059669" },
  { id: "webm", label: "WEBM", accent: "#0891B2" },

  // Audio Track
  { id: "dual-audio", label: "DUAL AUDIO", accent: "#2DD4BF" },
  { id: "multi-audio", label: "MULTI AUDIO", accent: "#14B8A6" },
  { id: "tr-dub", label: "TR DUBLAJ", accent: "#EA580C", flag: "tr" },

  // Subtitles
  { id: "multi-sub", label: "MULTI SUB", accent: "#2563EB" },
  { id: "tr-sub", label: "TR ALTYAZI", accent: "#E11D48", flag: "tr" },
  { id: "hardsub", label: "HARDSUB", accent: "#BE123C" },
  { id: "sdh", label: "SDH", accent: "#F59E0B" },

  // Language (25 country flags + MULTI)
  { id: "tr-turkish", label: "TÜRKÇE", accent: "#DC2626", flag: "tr" },
  { id: "lang-en", label: "ENGLISH", accent: "#1D4ED8", flag: "gb" },
  { id: "lang-de", label: "GERMAN", accent: "#1F2937", flag: "de" },
  { id: "lang-fr", label: "FRENCH", accent: "#2563EB", flag: "fr" },
  { id: "lang-es", label: "SPANISH", accent: "#C8102E", flag: "es" },
  { id: "lang-lat", label: "LATINO", accent: "#15803D", flag: "mx" },
  { id: "lang-it", label: "ITALIAN", accent: "#16A34A", flag: "it" },
  { id: "lang-pt", label: "PORTUGUESE", accent: "#059669", flag: "br" },
  { id: "lang-ru", label: "RUSSIAN", accent: "#1E40AF", flag: "ru" },
  { id: "lang-ja", label: "JAPANESE", accent: "#BE123C", flag: "jp" },
  { id: "lang-ko", label: "KOREAN", accent: "#1D4ED8", flag: "kr" },
  { id: "lang-zh", label: "CHINESE", accent: "#B91C1C", flag: "cn" },
  { id: "lang-ar", label: "ARABIC", accent: "#15803D", flag: "sa" },
  { id: "lang-hi", label: "HINDI", accent: "#EA580C", flag: "in" },
  { id: "lang-nl", label: "DUTCH", accent: "#D97706", flag: "nl" },
  { id: "lang-pl", label: "POLISH", accent: "#DC2626", flag: "pl" },
  { id: "lang-sv", label: "SWEDISH", accent: "#0284C7", flag: "se" },
  { id: "lang-el", label: "GREEK", accent: "#0284C7", flag: "gr" },
  { id: "lang-uk", label: "UKRAINIAN", accent: "#2563EB", flag: "ua" },
  { id: "lang-fa", label: "PERSIAN", accent: "#047857", flag: "ir" },
  { id: "lang-az", label: "AZERBAIJANI", accent: "#0284C7", flag: "az" },
  { id: "lang-cs", label: "CZECH", accent: "#1D4ED8", flag: "cz" },
  { id: "lang-ro", label: "ROMANIAN", accent: "#1E40AF", flag: "ro" },
  { id: "lang-hu", label: "HUNGARIAN", accent: "#15803D", flag: "hu" },
  { id: "lang-id", label: "INDONESIAN", accent: "#DC2626", flag: "id" },
  { id: "multi-lang", label: "MULTI", accent: "#0EA5E9", brand: "globe" },

  // Edition & Status
  { id: "extended", label: "EXTENDED", accent: "#7C3AED" },
  { id: "directors-cut", label: "DIRECTOR'S CUT", accent: "#9333EA" },
  { id: "remastered", label: "REMASTERED", accent: "#EA580C" },
  { id: "repack", label: "REPACK", accent: "#0284C7" },
  { id: "cached", label: "INSTANT", accent: "#F4B942" },
  { id: "bigbull", label: "bigbullapp", accent: "#F4B942", brand: "bigbull" },
  { id: "uncensored", label: "UNCENSORED", accent: "#BE123C" },

  // Debrid Services
  { id: "real-debrid", label: "REAL-DEBRID", accent: "#16A34A", brand: "debrid" },
  { id: "torbox", label: "TORBOX", accent: "#10B981", brand: "debrid" },
  { id: "alldebrid", label: "ALLDEBRID", accent: "#F59E0B", brand: "debrid" },
  { id: "premiumize", label: "PREMIUMIZE", accent: "#2563EB", brand: "debrid" },
  { id: "easydebrid", label: "EASYDEBRID", accent: "#06B6D4", brand: "debrid" },
  { id: "debrid-link", label: "DEBRID-LINK", accent: "#7C3AED", brand: "debrid" },

  // Global Streaming Platforms (brand-authentic marks on chromatic pills)
  { id: "netflix", label: "NETFLIX", accent: "#C80812", brand: "netflix" },
  { id: "prime-video", label: "prime video", accent: "#007CB8", brand: "prime-video" },
  { id: "disney-plus", label: "Disney+", accent: "#0C3B8E", brand: "disney-plus" },
  { id: "apple-tv", label: "tv+", accent: "#E2E8F0", brand: "apple-tv" },
  { id: "max-hbo", label: "max", accent: "#1D4ED8", brand: "max-hbo" },
  { id: "hulu", label: "hulu", accent: "#1CE783", brand: "hulu" },
  { id: "paramount-plus", label: "Paramount+", accent: "#0055E6", brand: "paramount-plus" },
  { id: "peacock", label: "peacock", accent: "#151C2C", brand: "peacock" },
  { id: "crunchyroll", label: "crunchyroll", accent: "#F47521", brand: "crunchyroll" },
  { id: "youtube", label: "YouTube", accent: "#DC2626", brand: "youtube" },
  { id: "mubi", label: "MUBI", accent: "#1D4ED8", brand: "mubi" },
  { id: "showtime", label: "SHOWTIME", accent: "#C8102E", brand: "showtime" },
  { id: "starz", label: "STARZ", accent: "#1E293B", brand: "starz" },
  { id: "bbc", label: "BBC", accent: "#B91C1C", brand: "bbc" },

  // Turkish OTT Platforms (brand-authentic marks on chromatic pills)
  { id: "blutv", label: "blutv", accent: "#0095D9", brand: "blutv" },
  { id: "exxen", label: "EXXEN", accent: "#FACC15", brand: "exxen" },
  { id: "gain", label: "GAİN", accent: "#E11D48", brand: "gain" },
  { id: "tod", label: "TOD", accent: "#7C3AED", brand: "tod" },
  { id: "tabii", label: "tabii", accent: "#00D68F", brand: "tabii" },
  { id: "tvplus", label: "TV+", accent: "#0077E6", brand: "tvplus" },
];

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]) {
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function escapeHtml(s) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderFlagArtwork(code) {
  switch (code) {
    case "tr":
      return `
        <rect x="2" y="2" width="92" height="60" fill="#E30A17"/>
        <circle cx="37" cy="32" r="16.5" fill="#FFFFFF"/>
        <circle cx="41.4" cy="32" r="13.2" fill="#E30A17"/>
        <polygon fill="#FFFFFF" points="58.4,32 62.6,37.8 55.8,35.6 51.6,41.4 51.6,34.2 44.8,32 51.6,29.8 51.6,22.6 55.8,28.4 62.6,26.2"/>`;
    case "gb":
      return `
        <rect x="2" y="2" width="92" height="60" fill="#012169"/>
        <path d="M2,2 L94,62 M94,2 L2,62" stroke="#FFFFFF" stroke-width="12"/>
        <path d="M2,2 L94,62 M94,2 L2,62" stroke="#C8102E" stroke-width="6"/>
        <path d="M48,2 V62 M2,32 H94" stroke="#FFFFFF" stroke-width="16"/>
        <path d="M48,2 V62 M2,32 H94" stroke="#C8102E" stroke-width="9.5"/>`;
    case "de":
      return `
        <rect x="2" y="2" width="92" height="20" fill="#111827"/>
        <rect x="2" y="22" width="92" height="20" fill="#DD0000"/>
        <rect x="2" y="42" width="92" height="20" fill="#FFCE00"/>`;
    case "fr":
      return `
        <rect x="2" y="2" width="31" height="60" fill="#0055A4"/>
        <rect x="33" y="2" width="30" height="60" fill="#FFFFFF"/>
        <rect x="63" y="2" width="31" height="60" fill="#EF4135"/>`;
    case "es":
      return `
        <rect x="2" y="2" width="92" height="15" fill="#AA151B"/>
        <rect x="2" y="17" width="92" height="30" fill="#F1BF00"/>
        <rect x="2" y="47" width="92" height="15" fill="#AA151B"/>
        <rect x="24" y="24" width="12" height="15" rx="3" fill="#AA151B" stroke="#92400E" stroke-width="1.5"/>
        <rect x="27" y="21" width="6" height="3" fill="#B45309"/>`;
    case "mx":
      return `
        <rect x="2" y="2" width="31" height="60" fill="#006847"/>
        <rect x="33" y="2" width="30" height="60" fill="#FFFFFF"/>
        <rect x="63" y="2" width="31" height="60" fill="#CE1126"/>
        <circle cx="48" cy="32" r="7.5" fill="#854D0E"/>
        <path d="M41,37 Q48,43 55,37" fill="none" stroke="#15803D" stroke-width="2.5" stroke-linecap="round"/>`;
    case "it":
      return `
        <rect x="2" y="2" width="31" height="60" fill="#009246"/>
        <rect x="33" y="2" width="30" height="60" fill="#FFFFFF"/>
        <rect x="63" y="2" width="31" height="60" fill="#CE2B37"/>`;
    case "br":
      return `
        <rect x="2" y="2" width="92" height="60" fill="#009C3B"/>
        <polygon points="48,9 86,32 48,55 10,32" fill="#FFDF00"/>
        <circle cx="48" cy="32" r="13" fill="#002776"/>
        <path d="M36,29 Q48,25 60,34" fill="none" stroke="#FFFFFF" stroke-width="3.2"/>`;
    case "ru":
      return `
        <rect x="2" y="2" width="92" height="20" fill="#FFFFFF"/>
        <rect x="2" y="22" width="92" height="20" fill="#0039A6"/>
        <rect x="2" y="42" width="92" height="20" fill="#D52B1E"/>`;
    case "jp":
      return `
        <rect x="2" y="2" width="92" height="60" fill="#FFFFFF"/>
        <circle cx="48" cy="32" r="16.5" fill="#BC002D"/>`;
    case "kr":
      return `
        <rect x="2" y="2" width="92" height="60" fill="#FFFFFF"/>
        <circle cx="48" cy="32" r="14" fill="#CD2E3A"/>
        <path d="M34,32 A14,14 0 0,0 62,32 A7,7 0 0,0 48,32 A7,7 0 0,1 34,32 Z" fill="#0047A0"/>
        <g stroke="#111827" stroke-width="2.8" stroke-linecap="square">
          <path d="M16,16 L24,10 M19,20 L27,14 M22,24 L30,18"/>
          <path d="M72,10 L80,16 M69,14 L77,20 M66,18 L74,24"/>
          <path d="M16,48 L24,54 M19,44 L27,50 M22,40 L30,46"/>
          <path d="M72,54 L80,48 M69,50 L77,44 M66,46 L74,40"/>
        </g>`;
    case "cn":
      return `
        <rect x="2" y="2" width="92" height="60" fill="#DE2910"/>
        <polygon fill="#FFDE00" points="22,12 24.5,19.2 32,19.2 26,23.6 28.3,30.8 22,26.3 15.7,30.8 18,23.6 12,19.2 19.5,19.2"/>
        <circle cx="38" cy="12" r="2.7" fill="#FFDE00"/>
        <circle cx="43" cy="19" r="2.7" fill="#FFDE00"/>
        <circle cx="43" cy="28" r="2.7" fill="#FFDE00"/>
        <circle cx="38" cy="35" r="2.7" fill="#FFDE00"/>`;
    case "sa":
      return `
        <rect x="2" y="2" width="92" height="60" fill="#006C35"/>
        <path d="M22,24 H74 M28,31 H68" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>
        <path d="M24,43 H70 M64,39 L72,43 L64,47" fill="none" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    case "in":
      return `
        <rect x="2" y="2" width="92" height="20" fill="#FF9933"/>
        <rect x="2" y="22" width="92" height="20" fill="#FFFFFF"/>
        <rect x="2" y="42" width="92" height="20" fill="#138808"/>
        <circle cx="48" cy="32" r="7.5" fill="none" stroke="#000080" stroke-width="2.2"/>
        <circle cx="48" cy="32" r="2.2" fill="#000080"/>`;
    case "nl":
      return `
        <rect x="2" y="2" width="92" height="20" fill="#AE1C28"/>
        <rect x="2" y="22" width="92" height="20" fill="#FFFFFF"/>
        <rect x="2" y="42" width="92" height="20" fill="#21468B"/>`;
    case "pl":
      return `
        <rect x="2" y="2" width="92" height="30" fill="#FFFFFF"/>
        <rect x="2" y="32" width="92" height="30" fill="#DC143C"/>`;
    case "se":
      return `
        <rect x="2" y="2" width="92" height="60" fill="#006AA7"/>
        <rect x="28" y="2" width="12" height="60" fill="#FECC00"/>
        <rect x="2" y="26" width="92" height="12" fill="#FECC00"/>`;
    case "gr":
      return `
        <rect x="2" y="2" width="92" height="60" fill="#0D5EAF"/>
        <rect x="2" y="8.7" width="92" height="6.7" fill="#FFFFFF"/>
        <rect x="2" y="22" width="92" height="6.7" fill="#FFFFFF"/>
        <rect x="2" y="35.3" width="92" height="6.7" fill="#FFFFFF"/>
        <rect x="2" y="48.7" width="92" height="6.7" fill="#FFFFFF"/>
        <rect x="2" y="2" width="36" height="33.5" fill="#0D5EAF"/>
        <rect x="16.5" y="2" width="7" height="33.5" fill="#FFFFFF"/>
        <rect x="2" y="15.2" width="36" height="7" fill="#FFFFFF"/>`;
    case "ua":
      return `
        <rect x="2" y="2" width="92" height="30" fill="#0057B7"/>
        <rect x="2" y="32" width="92" height="30" fill="#FFD700"/>`;
    case "ir":
      return `
        <rect x="2" y="2" width="92" height="20" fill="#239F40"/>
        <rect x="2" y="22" width="92" height="20" fill="#FFFFFF"/>
        <rect x="2" y="42" width="92" height="20" fill="#DA0000"/>
        <circle cx="48" cy="32" r="6.2" fill="#DA0000"/>`;
    case "az":
      return `
        <rect x="2" y="2" width="92" height="20" fill="#00B5E2"/>
        <rect x="2" y="22" width="92" height="20" fill="#EF3340"/>
        <rect x="2" y="42" width="92" height="20" fill="#509E2F"/>
        <circle cx="45" cy="32" r="7.2" fill="#FFFFFF"/>
        <circle cx="47.2" cy="32" r="5.6" fill="#EF3340"/>
        <polygon fill="#FFFFFF" points="55,27 56.5,30.5 60,32 56.5,33.5 55,37 53.5,33.5 50,32 53.5,30.5"/>`;
    case "cz":
      return `
        <rect x="2" y="2" width="92" height="30" fill="#FFFFFF"/>
        <rect x="2" y="32" width="92" height="30" fill="#D7141A"/>
        <polygon points="2,2 48,32 2,62" fill="#11457E"/>`;
    case "ro":
      return `
        <rect x="2" y="2" width="31" height="60" fill="#002B7F"/>
        <rect x="33" y="2" width="30" height="60" fill="#FCD116"/>
        <rect x="63" y="2" width="31" height="60" fill="#CE1126"/>`;
    case "hu":
      return `
        <rect x="2" y="2" width="92" height="20" fill="#CD2A3E"/>
        <rect x="2" y="22" width="92" height="20" fill="#FFFFFF"/>
        <rect x="2" y="42" width="92" height="20" fill="#436F4D"/>`;
    case "id":
      return `
        <rect x="2" y="2" width="92" height="30" fill="#CE1126"/>
        <rect x="2" y="32" width="92" height="30" fill="#FFFFFF"/>`;
    default:
      return `<rect x="2" y="2" width="92" height="60" fill="#64748B"/>`;
  }
}

function renderFlagSvg(code, uid) {
  const clipId = `fc-${uid}`;
  return `
    <svg class="mark mark-flag" viewBox="0 0 96 64" aria-hidden="true">
      <defs>
        <clipPath id="${clipId}">
          <rect x="2" y="2" width="92" height="60" rx="10"/>
        </clipPath>
      </defs>
      <g clip-path="url(#${clipId})">
        ${renderFlagArtwork(code)}
      </g>
      <rect x="2" y="2" width="92" height="60" rx="10" fill="none" stroke="rgba(255,255,255,0.92)" stroke-width="4"/>
    </svg>`;
}

function renderInner(spec, logoUri) {
  if (spec.flag) {
    return `${renderFlagSvg(spec.flag, spec.id)}<span class="label">${escapeHtml(spec.label)}</span>`;
  }
  switch (spec.brand) {
    case "dolby":
      return `
        <svg class="mark mark-dolby" viewBox="0 0 116 74" aria-hidden="true">
          <path fill="currentColor" d="M6 6h22c20 0 34 13 34 31S48 68 28 68H6V6Zm16 14v34h6c11 0 18-7 18-17s-7-17-18-17h-6Z"/>
          <path fill="currentColor" d="M110 6H88C68 6 54 19 54 37s14 31 34 31h22V6ZM94 20v34h-6c-11 0-18-7-18-17s7-17 18-17h6Z"/>
        </svg>
        <span class="label">${escapeHtml(spec.label)}</span>`;

    case "imax":
      return `<span class="brand-imax">IMAX</span>`;

    case "globe":
      return `
        <svg class="mark mark-globe" viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="32" fill="none" stroke="currentColor" stroke-width="7"/>
          <ellipse cx="40" cy="40" rx="15" ry="32" fill="none" stroke="currentColor" stroke-width="6"/>
          <path d="M10 30 H70 M10 50 H70" fill="none" stroke="currentColor" stroke-width="6"/>
        </svg>
        <span class="label">${escapeHtml(spec.label)}</span>`;

    case "debrid":
      return `
        <svg class="mark mark-bolt" viewBox="0 0 64 80" aria-hidden="true">
          <polygon fill="currentColor" points="38,4 8,44 30,44 24,76 56,34 34,34"/>
        </svg>
        <span class="label">${escapeHtml(spec.label)}</span>`;

    case "bigbull":
      return `
        <img class="bb-logo" src="${logoUri}" alt="" />
        <span class="label">bigbullapp</span>`;

    case "netflix":
      // Folded N ribbon (high-contrast white/silver on signature Netflix crimson pill)
      return `
        <svg class="mark mark-netflix" viewBox="0 0 56 96" aria-hidden="true">
          <rect x="4" y="4" width="16" height="88" fill="rgba(255,255,255,0.72)"/>
          <rect x="36" y="4" width="16" height="88" fill="rgba(255,255,255,0.72)"/>
          <polygon points="4,4 20,4 52,92 36,92" fill="#FFFFFF"/>
        </svg>
        <span class="brand-netflix">NETFLIX</span>`;

    case "prime-video":
      return `
        <div class="brand-prime">
          <div class="prime-words"><span class="pw-prime">prime</span><span class="pw-video">video</span></div>
          <svg class="prime-smile" viewBox="0 0 210 30" aria-hidden="true">
            <path d="M12 6 C 68 28, 138 28, 190 9" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/>
            <path d="M174 3 L 196 7 L 185 24" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>`;

    case "disney-plus":
      return `
        <div class="brand-disney">
          <svg class="disney-arc" viewBox="0 0 260 44" aria-hidden="true">
            <defs>
              <linearGradient id="dArc" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#7DD3FC" stop-opacity="0.25"/>
                <stop offset="55%" stop-color="#38BDF8"/>
                <stop offset="100%" stop-color="#FFFFFF"/>
              </linearGradient>
            </defs>
            <path d="M18 38 C 72 -4, 188 -4, 240 34" fill="none" stroke="url(#dArc)" stroke-width="7" stroke-linecap="round"/>
          </svg>
          <div class="disney-word">Disney<span class="disney-p">+</span></div>
        </div>`;

    case "apple-tv":
      return `
        <svg class="mark mark-apple" viewBox="0 0 80 96" aria-hidden="true">
          <path fill="#070B18" d="M51.8 18.8c4.4-5.4 7.4-12.8 6.5-18.8-6.4.3-14.2 4.3-18.7 9.6-4.1 4.7-7.7 12.3-6.7 19.5 7.2.6 14.5-3.6 18.9-10.3ZM66.6 51.3c-.1-11.2 9.2-16.6 9.6-16.9-5.2-7.6-13.4-8.7-16.3-8.8-6.9-.7-13.5 4.1-17 4.1-3.6 0-9-4-14.8-3.9-7.6.1-14.6 4.4-18.5 11.2-7.9 13.7-2 34 5.7 45.1 3.8 5.5 8.3 11.6 14.2 11.4 5.7-.2 7.9-3.7 14.8-3.7 6.9 0 8.9 3.7 14.9 3.6 6.2-.1 10.1-5.6 13.8-11.1 4.4-6.4 6.2-12.6 6.3-12.9-.1-.1-12.6-4.9-12.7-18Z"/>
        </svg>
        <span class="brand-appletv">tv+</span>`;

    case "max-hbo":
      return `
        <span class="brand-max">m<span class="max-a">a<span class="max-dot"></span></span>x</span>`;

    case "hulu":
      return `<span class="brand-hulu">hulu</span>`;

    case "paramount-plus":
      return `
        <svg class="mark mark-paramount" viewBox="0 0 100 84" aria-hidden="true">
          <path fill="rgba(255,255,255,0.35)" d="M50 22 L80 74 H20 Z"/>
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
      return `
        <svg class="mark mark-cr" viewBox="0 0 88 88" aria-hidden="true">
          <circle cx="44" cy="44" r="38" fill="#FFFFFF"/>
          <circle cx="49" cy="46" r="24" fill="#F47521"/>
          <circle cx="54" cy="46" r="17" fill="#FFFFFF"/>
          <circle cx="62" cy="40" r="6" fill="#F47521"/>
        </svg>
        <span class="brand-cr">crunchyroll</span>`;

    case "youtube":
      return `
        <svg class="mark mark-yt" viewBox="0 0 108 76" aria-hidden="true">
          <rect x="2" y="2" width="104" height="72" rx="20" fill="#FFFFFF"/>
          <polygon points="43,21 75,38 43,55" fill="#DC2626"/>
        </svg>
        <span class="brand-yt">YouTube</span>`;

    case "mubi":
      return `
        <svg class="mark mark-mubi" viewBox="0 0 78 78" aria-hidden="true">
          <circle cx="16" cy="15" r="10.5" fill="#FFFFFF"/>
          <circle cx="42" cy="15" r="10.5" fill="#FFFFFF"/>
          <circle cx="16" cy="39" r="10.5" fill="#FFFFFF"/>
          <circle cx="42" cy="39" r="10.5" fill="#FFFFFF"/>
          <circle cx="66" cy="39" r="10.5" fill="#93C5FD"/>
          <circle cx="16" cy="63" r="10.5" fill="#FFFFFF"/>
          <circle cx="42" cy="63" r="10.5" fill="#FFFFFF"/>
        </svg>
        <span class="brand-mubi">MUBI</span>`;

    case "showtime":
      return `
        <span class="brand-sho"><span class="sho-circ">SHO</span><span class="sho-rest">WTIME</span></span>`;

    case "starz":
      return `
        <span class="brand-starz">STARZ</span>
        <svg class="mark mark-starz" viewBox="0 0 40 40" aria-hidden="true">
          <path fill="#FFFFFF" d="M20 2 L24 16 L38 20 L24 24 L20 38 L16 24 L2 20 L16 16 Z"/>
        </svg>`;

    case "bbc":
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
    const lum = relativeLuminance(rgb);
    const inkCls = lum > 0.34 ? "ink-dark" : "ink-light";
    const extraCls = [
      inkCls,
      spec.res ? "is-res" : "",
      spec.flag ? "is-flag" : "",
      spec.brand ? `is-brand brand-id-${spec.brand}` : "",
    ].filter(Boolean).join(" ");
    return `
      <div class="badge-wrap ${extraCls}" data-id="${spec.id}"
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
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&family=Montserrat:wght@800;900&family=Plus+Jakarta+Sans:wght@800&family=Schibsted+Grotesk:wght@800;900&display=swap" rel="stylesheet">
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
  /* === DESIGN C: SOLID CHROMATIC PILL (v4.0.0) === */
  .badge-wrap {
    height: ${TARGET_HEIGHT}px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 18px;
    border-radius: 36px;
    padding: 0 36px;
    border: 3px solid rgba(255, 255, 255, 0.38);
    background: linear-gradient(
      180deg,
      rgba(var(--r), var(--g), var(--b), 1) 0%,
      rgba(var(--r), var(--g), var(--b), 0.84) 100%
    );
    box-shadow:
      inset 0 4px 0 rgba(255, 255, 255, 0.45),
      inset 0 -4px 0 rgba(0, 0, 0, 0.22);
    white-space: nowrap;
    position: relative;
  }
  .badge-wrap.ink-dark { color: #070B18; }
  .badge-wrap.ink-light { color: #FFFFFF; }

  .label {
    font-family: "Schibsted Grotesk", "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif;
    font-size: 88px;
    font-weight: 900;
    line-height: 1;
    letter-spacing: -0.02em;
    color: currentColor;
    display: block;
  }
  .is-res .label {
    font-family: "Barlow Condensed", "Bahnschrift", "Segoe UI", system-ui, sans-serif;
    font-size: 112px;
    font-weight: 800;
    letter-spacing: 0.01em;
    transform: translateY(-2px);
  }
  .ink-light .label {
    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.32);
  }
  .mark { flex: 0 0 auto; display: block; }

  /* Dolby Double-D */
  .mark-dolby { width: 92px; height: 58px; }

  /* IMAX */
  .brand-imax {
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 86px;
    font-weight: 900;
    letter-spacing: 0.20em;
    padding-left: 12px;
    color: #FFFFFF;
    line-height: 1;
    text-shadow: 0 2px 8px rgba(0, 0, 0, 0.32);
  }

  /* Rectangular Country Flag badges (TR Dublaj, TR Altyazı, Türkçe + 24 languages) */
  .is-flag { padding: 0 34px 0 24px; gap: 20px; }
  .is-flag .label {
    font-family: "Barlow Condensed", "Bahnschrift", sans-serif;
    font-size: 102px;
    font-weight: 800;
    letter-spacing: 0.02em;
    transform: translateY(-2px);
  }
  .mark-flag {
    width: 108px;
    height: 72px;
    filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.35));
  }
  .mark-globe { width: 74px; height: 74px; }
  .mark-bolt { width: 54px; height: 68px; }
  .brand-id-debrid .label {
    font-family: "Barlow Condensed", "Bahnschrift", sans-serif;
    font-size: 100px;
    font-weight: 800;
    letter-spacing: 0.02em;
    transform: translateY(-2px);
  }

  /* BigBull circular logo */
  .brand-id-bigbull { padding: 0 34px 0 22px; }
  .brand-id-bigbull .label { font-size: 78px; letter-spacing: -0.025em; }
  .bb-logo {
    width: 102px;
    height: 102px;
    border-radius: 50%;
    object-fit: cover;
    border: 5px solid #070B18;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
    flex: 0 0 auto;
    display: block;
  }

  /* Netflix */
  .mark-netflix { width: 50px; height: 86px; }
  .brand-netflix {
    font-family: "Barlow Condensed", "Bahnschrift", sans-serif;
    font-size: 110px;
    font-weight: 800;
    letter-spacing: 0.04em;
    color: #FFFFFF;
    line-height: 1;
    transform: translateY(-2px);
    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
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
  .pw-video { color: #BAE6FD; }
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
  .disney-arc { width: 240px; height: 36px; margin-bottom: -14px; }
  .disney-word {
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 76px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #FFFFFF;
    line-height: 1;
  }
  .disney-p { color: #7DD3FC; font-weight: 900; margin-left: 2px; }

  /* Apple TV+ */
  .mark-apple { width: 64px; height: 78px; transform: translateY(-4px); }
  .brand-appletv {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 92px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: #070B18;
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
    background: #93C5FD;
    left: 50%;
    top: 63%;
    transform: translate(-50%, -50%);
    box-shadow: 0 0 10px #FFFFFF;
  }

  /* Hulu */
  .brand-hulu {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 98px;
    font-weight: 900;
    letter-spacing: -0.03em;
    color: #070B18;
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
  .p-plus { color: #BAE6FD; font-weight: 900; margin-left: 2px; }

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
    text-shadow: 0 2px 5px rgba(0, 0, 0, 0.25);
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
    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.32);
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
    width: 106px;
    height: 106px;
    border-radius: 50%;
    background: #FFFFFF;
    color: #C8102E;
    font-size: 38px;
    letter-spacing: -0.02em;
    margin-right: 10px;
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
    color: #991B1B;
    border-radius: 10px;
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
  .blu-c { color: #FFFFFF; }
  .blu-w { color: #070B18; }

  /* Exxen */
  .brand-exxen {
    display: inline-flex;
    align-items: center;
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 84px;
    font-weight: 900;
    letter-spacing: 0.04em;
    color: #070B18;
    line-height: 1;
  }
  .exx-y {
    background: #070B18;
    color: #FACC15;
    padding: 8px 12px 6px 14px;
    margin: 0 5px;
    border-radius: 14px;
    line-height: 0.92;
  }

  /* GAİN */
  .brand-gain {
    font-family: "Montserrat", "Segoe UI", sans-serif;
    font-size: 88px;
    font-weight: 900;
    letter-spacing: 0.06em;
    color: #FFFFFF;
    line-height: 1;
  }
  .gain-i { color: #FDE047; }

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
    border: 15px solid #FFFFFF;
    display: inline-block;
  }

  /* tabii */
  .brand-tabii {
    font-family: "Plus Jakarta Sans", "Segoe UI", sans-serif;
    font-size: 96px;
    font-weight: 900;
    letter-spacing: -0.03em;
    color: #070B18;
    line-height: 1;
    transform: translateY(-3px);
  }
  .tabii-ii { color: #064E3B; }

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
    color: #FDE047;
    margin-left: 4px;
    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.32);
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
      height: 2600,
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
    try { cdp.close(); } catch { /* ignore */ }
    try { proc.kill("SIGKILL"); } catch { /* ignore */ }
    setTimeout(() => {
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
    }, 300);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
