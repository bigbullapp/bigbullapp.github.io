#!/usr/bin/env node
/**
 * BigBullApp Nuvio & Stremio stream badge generator (203px height, vector SVG + HTML/CSS via Headless Chrome CDP).
 * Faithfully reproduces the v2.0.1 dark-glass neon capsule design with unified typography, icon scale, and clean margins.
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
const TARGET_HEIGHT = 203;
const CACHE_BUST = "?v=4";
const PACK_VERSION = "2.2.0";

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

const ICONS = {
  "crown-filled": `<path fill="currentColor" d="M3 17.5 2 7.5l5.2 4.1L12 5l4.8 6.6L22 7.5l-1 10H3Zm1 2.2h16v1.6H4v-1.6Z"/>`,
  "crown-outline": `<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M3.5 17 2.5 8l5 3.8L12 5.5l4.5 6.3 5-3.8-1 9h-17Z"/><path fill="currentColor" d="M4 19.2h16v1.7H4z"/>`,
  "diamond": `<path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" d="M6.5 4.5h11l4 5.2L12 20 2.5 9.7l4-5.2Z"/><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" d="M2.8 9.7h18.4M8.3 4.6 10 9.7 12 20l2-10.3 1.7-5.1"/>`,
  "tv-play": `<rect x="2.5" y="4" width="19" height="13" rx="2.3" fill="none" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="M10.2 7.6 15.6 10.5l-5.4 2.9V7.6Z"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M8.5 20h7M12 17v3"/>`,
  "tv-lines": `<rect x="2.5" y="4" width="19" height="13" rx="2.3" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M7.5 8.5h9M7.5 12h6"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M8.5 20h7M12 17v3"/>`,
  "screen-play": `<rect x="2.5" y="4.5" width="19" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="M10 8.5 16 12l-6 3.5V8.5Z"/>`,
  "square-dot": `<rect x="3.5" y="3.5" width="17" height="17" rx="3.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/>`,
  "camcorder": `<rect x="2.5" y="6.5" width="13.5" height="11" rx="2.4" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="m16 10.2 5.5-2.7v9L16 13.8v-3.6Z"/>`,
  "eye": `<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M2 12s3.8-6.2 10-6.2S22 12 22 12s-3.8 6.2-10 6.2S2 12 2 12Z"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/>`,
  "sun": `<circle cx="12" cy="12" r="4.3" fill="currentColor"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 2.2v2.6M12 19.2v2.6M2.2 12h2.6M19.2 12h2.6M5.1 5.1l1.8 1.8M17.1 17.1l1.8 1.8M18.9 5.1l-1.8 1.8M6.9 17.1l-1.8 1.8"/>`,
  "sparkle": `<path fill="currentColor" d="M12 2.2 14.3 9.7 21.8 12l-7.5 2.3L12 21.8l-2.3-7.5L2.2 12l7.5-2.3L12 2.2Z"/>`,
  "bars-box": `<rect x="3" y="3.5" width="18" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="6.6" y="7.5" width="2.4" height="9" rx="1" fill="currentColor"/><rect x="10.8" y="6.5" width="2.4" height="11" rx="1" fill="currentColor"/><rect x="15" y="8.5" width="2.4" height="8" rx="1" fill="currentColor"/>`,
  "glasses-3d": `<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M2.5 8h19v7.5a1.5 1.5 0 0 1-1.5 1.5h-5.3l-1.8-2.8a1 1 0 0 0-1.8 0L9.3 17H4a1.5 1.5 0 0 1-1.5-1.5V8Z"/><rect x="5" y="10.4" width="4.4" height="3.2" rx="0.6" fill="currentColor"/><rect x="14.6" y="10.4" width="4.4" height="3.2" rx="0.6" fill="currentColor"/>`,
  "disc": `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1" fill="currentColor"/>`,
  "globe": `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.9"/><ellipse cx="12" cy="12" rx="4.2" ry="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path stroke="currentColor" stroke-width="1.6" d="M3.4 9.2h17.2M3.4 14.8h17.2"/>`,
  "antenna": `<path stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 20V8.5M7 20l5-3.8 5 3.8M5.2 4.5 12 9l6.8-4.5"/><circle cx="12" cy="6.2" r="1.6" fill="currentColor"/>`,
  "bolt": `<path fill="currentColor" d="M13.5 2 4.8 13.2h6.1L9.6 22l9.6-11.6h-6.2L13.5 2Z"/>`,
  "chip": `<rect x="6.2" y="6.2" width="11.6" height="11.6" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="0.8" fill="currentColor"/><path stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M9 2.6v3.2M12 2.6v3.2M15 2.6v3.2M9 18.2v3.2M12 18.2v3.2M15 18.2v3.2M2.6 9h3.2M2.6 12h3.2M2.6 15h3.2M18.2 9h3.2M18.2 12h3.2M18.2 15h3.2"/>`,
  "codec": `<rect x="2.5" y="4.5" width="19" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="m7.2 8.7 3.3 3.3-3.3 3.3M13 8.7l3.3 3.3-3.3 3.3"/>`,
  "speaker": `<path fill="currentColor" d="M3 9.2h4.2l5.3-4.2v14l-5.3-4.2H3V9.2Z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M15.8 8.6a4.8 4.8 0 0 1 0 6.8M18.6 6a8.5 8.5 0 0 1 0 12"/>`,
  "waveform": `<rect x="3" y="9.5" width="2.4" height="5" rx="1.2" fill="currentColor"/><rect x="7" y="6" width="2.4" height="12" rx="1.2" fill="currentColor"/><rect x="11" y="3.5" width="2.4" height="17" rx="1.2" fill="currentColor"/><rect x="15" y="7" width="2.4" height="10" rx="1.2" fill="currentColor"/><rect x="19" y="9.5" width="2.4" height="5" rx="1.2" fill="currentColor"/>`,
  "music": `<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M9 17.5V6.2l10-2v11.3"/><circle cx="6.7" cy="17.8" r="2.6" fill="currentColor"/><circle cx="16.7" cy="15.8" r="2.6" fill="currentColor"/>`,
  "hls": `<path fill="currentColor" d="M9.6 7.8 16.4 12l-6.8 4.2V7.8Z"/><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" d="M6.2 7.5a6.5 6.5 0 0 0 0 9M3.6 5.2a9.8 9.8 0 0 0 0 13.6M17.8 7.5a6.5 6.5 0 0 1 0 9M20.4 5.2a9.8 9.8 0 0 1 0 13.6"/>`,
  "clapper": `<rect x="3" y="8" width="18" height="12.2" rx="2.2" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" d="M3 8.2h18V5.5a1.5 1.5 0 0 0-1.5-1.5h-15A1.5 1.5 0 0 0 3 5.5v2.7Z"/><path stroke="currentColor" stroke-width="1.8" d="m7.5 4 2 4M13.5 4l2 4"/>`,
  "browser": `<rect x="2.5" y="4" width="19" height="16" rx="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="1.8" d="M2.5 8.8h19"/><circle cx="5.8" cy="6.4" r="0.9" fill="currentColor"/><circle cx="8.6" cy="6.4" r="0.9" fill="currentColor"/>`,
  "headphones": `<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.6" y="12.5" width="3.8" height="7" rx="1.6" fill="currentColor"/><rect x="17.6" y="12.5" width="3.8" height="7" rx="1.6" fill="currentColor"/>`,
  "mic": `<rect x="8.8" y="3" width="6.4" height="10.2" rx="3.2" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M5.5 10.8a6.5 6.5 0 0 0 13 0M12 17.3V21M8.5 21h7"/>`,
  "cc": `<rect x="2.4" y="4.8" width="19.2" height="14.4" rx="2.8" fill="none" stroke="currentColor" stroke-width="2"/><text x="12" y="15.2" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="800" font-size="9.5" fill="currentColor">CC</text>`,
  "sub-lines": `<rect x="2.5" y="4.5" width="19" height="15" rx="2.8" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6.2 9.5h11.6M6.2 13h8.5M6.2 16.5h11.6"/>`,
  "tr-emblem": `<circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path fill="currentColor" d="M13.5 7.4a4.9 4.9 0 1 0 0 9.2 4.1 4.1 0 1 1 0-9.2Z"/><path fill="currentColor" d="m16.4 9.7.6 1.5 1.6.1-1.2 1 .4 1.6-1.4-.9-1.3.9.4-1.6-1.2-1 1.6-.1.5-1.5Z"/>`,
  "star5": `<path fill="currentColor" d="m12 2.4 2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.3l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.9L12 2.4Z"/>`,
  "bull": `<path fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" d="M4.2 4.5C3.4 7.8 5.4 10 8 10.5M19.8 4.5c.8 3.3-1.2 5.5-3.8 6"/><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" d="M4.5 10.5 7 9.5l1.6 2L12 11l3.4.5 1.6-2 2.5 1-2.1 2.2-1.2 4.5A3.2 3.2 0 0 1 13.1 19.5h-2.2a3.2 3.2 0 0 1-3.1-2.3l-1.2-4.5-2.1-2.2Z"/><circle cx="10.1" cy="16.2" r="1" fill="currentColor"/><circle cx="13.9" cy="16.2" r="1" fill="currentColor"/>`,
  "netflix-n": `<path fill="currentColor" d="M6.2 3.5h3.5l4.6 11.2V3.5h3.5v17h-3.4L9.7 9.2v11.3H6.2v-17Z"/>`,
  "play-smile": `<path fill="currentColor" d="m9 4.5 8 4.9-8 4.9V4.5Z"/><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M4.2 16.4c4.8 3.2 10.8 3.2 15.6 0"/>`,
  "arc-plus": `<path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M3 15.2c4.4-4.6 11.4-4.6 15.8 0"/><path stroke="currentColor" stroke-width="2.6" stroke-linecap="round" d="M18.6 6.8v5.8M15.7 9.7h5.8"/>`,
  "target-o": `<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.3"/><circle cx="12" cy="12" r="3" fill="currentColor"/>`,
  "hulu-tv": `<rect x="2.5" y="4.5" width="19" height="12.5" rx="2.3" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M7.5 13.2V8.8M11.2 13.2V10M15 13.2V8.2M8.5 20h7M12 17v3"/>`,
  "mountain": `<path fill="currentColor" d="M12 6.5 18.8 18H5.2L12 6.5Z"/><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="M4.2 10.5a9.2 9.2 0 0 1 15.6 0"/><circle cx="12" cy="3.6" r="1.2" fill="currentColor"/>`,
  "crunchyroll": `<path fill="currentColor" d="M12 3a9 9 0 1 0 8.6 11.7 5.8 5.8 0 1 1-5.8-8.9A9 9 0 0 0 12 3Z"/><circle cx="14.2" cy="12.5" r="2.2" fill="currentColor"/>`,
  "yt-play": `<rect x="2.5" y="5.2" width="19" height="13.6" rx="3.8" fill="none" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="m10 8.8 5.8 3.2-5.8 3.2V8.8Z"/>`,
  "mubi-dots": `<circle cx="7" cy="6.5" r="2" fill="currentColor"/><circle cx="12.5" cy="6.5" r="2" fill="currentColor"/><circle cx="7" cy="12" r="2" fill="currentColor"/><circle cx="12.5" cy="12" r="2" fill="currentColor"/><circle cx="18" cy="12" r="2" fill="currentColor"/><circle cx="7" cy="17.5" r="2" fill="currentColor"/><circle cx="12.5" cy="17.5" r="2" fill="currentColor"/>`,
  "bbc-blocks": `<rect x="3" y="6" width="5" height="12" rx="1" fill="currentColor"/><rect x="9.5" y="6" width="5" height="12" rx="1" fill="currentColor"/><rect x="16" y="6" width="5" height="12" rx="1" fill="currentColor"/>`,
  "exxen-x": `<path stroke="currentColor" stroke-width="3" stroke-linecap="round" d="m5.5 5.5 13 13M18.5 5.5l-13 13"/>`,
  "gain-bars": `<rect x="4" y="6" width="3.6" height="12" rx="1.8" fill="currentColor"/><rect x="10.2" y="4" width="3.6" height="16" rx="1.8" fill="currentColor"/><rect x="16.4" y="7" width="3.6" height="10" rx="1.8" fill="currentColor"/>`,
};

export const SPECS = [
  { id: "8k-uhd", label: "8K UHD", icon: "crown-filled", accent: "#e845c9" },
  { id: "4k-uhd", label: "4K UHD", icon: "crown-outline", accent: "#eab308" },
  { id: "2k-qhd", label: "2K QHD", icon: "diamond", accent: "#14b8a6" },
  { id: "1080p-fhd", label: "1080p FHD", icon: "tv-play", accent: "#22d3ee" },
  { id: "720p-hd", label: "720p HD", icon: "tv-lines", accent: "#6366f1" },
  { id: "480p-sd", label: "480p SD", icon: "screen-play", accent: "#94a3b8" },
  { id: "360p", label: "360p", icon: "square-dot", accent: "#64748b" },
  { id: "cam-ts", label: "CAM / TS", icon: "camcorder", accent: "#ea580c" },

  { id: "dolby-vision", label: "DOLBY VISION", icon: "eye", accent: "#a855f7" },
  { id: "hdr10-plus", label: "HDR10+", icon: "sun", accent: "#f59e0b" },
  { id: "hdr10", label: "HDR10", icon: "sun", accent: "#fb923c" },
  { id: "hlg", label: "HLG", icon: "sparkle", accent: "#34d399" },
  { id: "imax", label: "IMAX", icon: "tv-play", accent: "#3b82f6" },
  { id: "10-bit", label: "10-BIT", icon: "bars-box", accent: "#06b6d4" },
  { id: "3d", label: "3D", icon: "glasses-3d", accent: "#ec4899" },

  { id: "remux", label: "REMUX", icon: "disc", accent: "#f59e0b" },
  { id: "bluray", label: "BLURAY", icon: "disc", accent: "#0ea5e9" },
  { id: "web-dl", label: "WEB-DL", icon: "globe", accent: "#10b981" },
  { id: "webrip", label: "WEBRIP", icon: "globe", accent: "#14b8a6" },
  { id: "hdtv", label: "HDTV", icon: "antenna", accent: "#6366f1" },
  { id: "dvd", label: "DVD", icon: "disc", accent: "#94a3b8" },
  { id: "60fps", label: "60 FPS", icon: "bolt", accent: "#22c55e" },

  { id: "hevc-h265", label: "HEVC H.265", icon: "chip", accent: "#a855f7" },
  { id: "avc-h264", label: "AVC H.264", icon: "chip", accent: "#818cf8" },
  { id: "av1", label: "AV1", icon: "codec", accent: "#9333ea" },
  { id: "vp9", label: "VP9", icon: "codec", accent: "#3b82f6" },
  { id: "xvid", label: "XVID", icon: "codec", accent: "#64748b" },

  { id: "atmos", label: "ATMOS", icon: "speaker", accent: "#2563eb" },
  { id: "truehd", label: "TRUEHD", icon: "speaker", accent: "#f59e0b" },
  { id: "dtsx", label: "DTS:X", icon: "speaker", accent: "#ef4444" },
  { id: "dts-hd-ma", label: "DTS-HD MA", icon: "speaker", accent: "#f97316" },
  { id: "dts", label: "DTS", icon: "speaker", accent: "#ea580c" },
  { id: "ddp-eac3", label: "DD+ EAC3", icon: "waveform", accent: "#6366f1" },
  { id: "dd-ac3", label: "DD AC3", icon: "waveform", accent: "#6d79b8" },
  { id: "flac", label: "FLAC", icon: "waveform", accent: "#10b981" },
  { id: "aac", label: "AAC", icon: "music", accent: "#818cf8" },
  { id: "opus", label: "OPUS", icon: "waveform", accent: "#06b6d4" },

  { id: "ch-71", label: "7.1", icon: "speaker", accent: "#0ea5e9" },
  { id: "ch-51", label: "5.1", icon: "speaker", accent: "#38bdf8" },
  { id: "ch-20", label: "2.0", icon: "speaker", accent: "#64748b" },

  { id: "hls", label: "HLS", icon: "hls", accent: "#10b981" },
  { id: "mp4", label: "MP4", icon: "clapper", accent: "#0ea5e9" },
  { id: "mkv", label: "MKV", icon: "clapper", accent: "#10b981" },
  { id: "webm", label: "WEBM", icon: "browser", accent: "#06b6d4" },

  { id: "dual-audio", label: "DUAL AUDIO", icon: "headphones", accent: "#2dd4bf" },
  { id: "multi-audio", label: "MULTI AUDIO", icon: "waveform", accent: "#14b8a6" },
  { id: "tr-dub", label: "DUBBED", icon: "mic", accent: "#f97316" },

  { id: "multi-sub", label: "MULTI SUB", icon: "cc", accent: "#3b82f6" },
  { id: "tr-sub", label: "TR SUB", icon: "cc", accent: "#e11d48" },
  { id: "hardsub", label: "HARDSUB", icon: "sub-lines", accent: "#e11d48" },
  { id: "sdh", label: "SDH", icon: "sub-lines", accent: "#f59e0b" },

  { id: "tr-turkish", label: "TUR | Turkish", icon: "tr-emblem", accent: "#ef4444", splitTurkish: true },

  { id: "extended", label: "EXTENDED", icon: "star5", accent: "#8b5cf6" },
  { id: "directors-cut", label: "DIRECTOR'S CUT", icon: "star5", accent: "#a855f7" },
  { id: "remastered", label: "REMASTERED", icon: "sparkle", accent: "#f97316" },
  { id: "repack", label: "REPACK", icon: "sparkle", accent: "#0ea5e9" },
  { id: "cached", label: "INSTANT", icon: "bolt", accent: "#eab308" },
  { id: "bigbull", label: "BIGBULL", icon: "bull", accent: "#eab308" },

  { id: "netflix", label: "NETFLIX", icon: "netflix-n", accent: "#e50914" },
  { id: "prime-video", label: "PRIME VIDEO", icon: "play-smile", accent: "#00a8e1" },
  { id: "disney-plus", label: "DISNEY+", icon: "arc-plus", accent: "#2563eb" },
  { id: "apple-tv", label: "APPLE TV+", icon: "tv-play", accent: "#94a3b8" },
  { id: "max-hbo", label: "MAX", icon: "target-o", accent: "#2563eb" },
  { id: "hulu", label: "HULU", icon: "hulu-tv", accent: "#1ce783" },
  { id: "paramount-plus", label: "PARAMOUNT+", icon: "mountain", accent: "#0064ff" },
  { id: "peacock", label: "PEACOCK", icon: "sparkle", accent: "#f59e0b" },
  { id: "crunchyroll", label: "CRUNCHYROLL", icon: "crunchyroll", accent: "#f47521" },
  { id: "youtube", label: "YOUTUBE", icon: "yt-play", accent: "#ef4444" },
  { id: "mubi", label: "MUBI", icon: "mubi-dots", accent: "#2563eb" },
  { id: "showtime", label: "SHOWTIME", icon: "target-o", accent: "#e11d48" },
  { id: "starz", label: "STARZ", icon: "star5", accent: "#94a3b8" },
  { id: "bbc", label: "BBC", icon: "bbc-blocks", accent: "#dc2626" },

  { id: "blutv", label: "BLUTV", icon: "play-smile", accent: "#0ea5e9" },
  { id: "exxen", label: "EXXEN", icon: "exxen-x", accent: "#eab308" },
  { id: "gain", label: "GAIN", icon: "gain-bars", accent: "#e11d48" },
  { id: "tod", label: "TOD", icon: "target-o", accent: "#8b5cf6" },
  { id: "tabii", label: "TABII", icon: "target-o", accent: "#10b981" },
  { id: "tvplus", label: "TV+", icon: "arc-plus", accent: "#0284c7" },
];

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function mixWithWhite(rgb, factor = 0.45) {
  const [r, g, b] = rgb;
  return [
    Math.round(r + (255 - r) * factor),
    Math.round(g + (255 - g) * factor),
    Math.round(b + (255 - b) * factor),
  ];
}

function escapeHtml(s) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildHtml() {
  const items = SPECS.map((spec) => {
    const rgb = hexToRgb(spec.accent);
    const tint = mixWithWhite(rgb, 0.46);
    const labelHtml = spec.splitTurkish
      ? `TUR<span class="sep">|</span>Turkish`
      : escapeHtml(spec.label);
    const svgBody = ICONS[spec.icon];
    if (!svgBody) throw new Error(`Unknown icon: ${spec.icon}`);
    return `
      <div class="row">
        <div class="badge-wrap" data-id="${spec.id}"
          style="--accent:${spec.accent}; --r:${rgb[0]}; --g:${rgb[1]}; --b:${rgb[2]}; --tint:rgb(${tint[0]},${tint[1]},${tint[2]});">
          <div class="pill">
            <div class="pill-bg"></div>
            <div class="content">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${svgBody}</svg>
              <span class="label">${labelHtml}</span>
            </div>
          </div>
          <div class="sig">bigbullapp</div>
        </div>
      </div>`;
  }).join("\n");

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: transparent;
    font-family: "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .stage {
    padding: 24px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 28px;
  }
  .row {
    display: block;
  }
  .badge-wrap {
    height: ${TARGET_HEIGHT}px;
    display: inline-flex;
    align-items: flex-start;
    justify-content: center;
    padding: 8px 10px 0 10px;
    position: relative;
  }
  .pill {
    position: relative;
    height: 162px;
    min-width: 376px;
    border-radius: 9999px;
    border: 4.5px solid var(--accent);
    box-shadow:
      0 0 10px rgba(var(--r), var(--g), var(--b), 0.36),
      0 4px 10px rgba(0, 0, 0, 0.45);
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .pill-bg {
    position: absolute;
    inset: 0;
    border-radius: 9999px;
    overflow: hidden;
    background:
      radial-gradient(ellipse 68% 125% at 24% 48%, rgba(var(--r), var(--g), var(--b), 0.42) 0%, rgba(var(--r), var(--g), var(--b), 0.14) 55%, rgba(var(--r), var(--g), var(--b), 0) 100%),
      linear-gradient(180deg, #171c29 0%, #0d111a 100%);
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.20);
  }
  .pill-bg::before {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 44%;
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.03) 78%, rgba(255, 255, 255, 0) 100%);
  }
  .content {
    position: relative;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 20px;
    padding: 0 42px 14px 40px;
  }
  .icon {
    width: 56px;
    height: 56px;
    flex: 0 0 auto;
    color: var(--tint);
    filter: drop-shadow(0 0 4px rgba(var(--r), var(--g), var(--b), 0.45));
  }
  .label {
    font-size: 60px;
    font-weight: 700;
    line-height: 1;
    letter-spacing: 0.015em;
    color: #ffffff;
    text-shadow: 0 3px 6px rgba(0, 0, 0, 0.55);
    white-space: nowrap;
  }
  .label .sep {
    color: var(--tint);
    opacity: 0.85;
    margin: 0 10px;
    font-weight: 600;
  }
  .sig {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    top: 146px;
    height: 48px;
    min-width: 196px;
    padding: 0 24px;
    background: #0b0d14;
    border: 3px solid var(--accent);
    border-radius: 9999px;
    box-shadow:
      0 0 7px rgba(var(--r), var(--g), var(--b), 0.32),
      0 2px 5px rgba(0, 0, 0, 0.6);
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 25px;
    font-weight: 600;
    letter-spacing: 0.02em;
    color: #eef2f8;
    line-height: 1;
    padding-bottom: 2px;
    white-space: nowrap;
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

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bigbull-badges-"));
  const htmlPath = path.join(tmpDir, "badges.html");
  const profileDir = path.join(tmpDir, "profile");
  fs.mkdirSync(profileDir, { recursive: true });
  fs.writeFileSync(htmlPath, buildHtml(), "utf8");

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
      width: 1200,
      height: 900,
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
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const wraps = [...document.querySelectorAll('.badge-wrap')];
        for (const el of wraps) {
          const rect = el.getBoundingClientRect();
          el.style.width = Math.ceil(rect.width) + 'px';
        }
        await new Promise((r) => requestAnimationFrame(r));
        return wraps.map((el) => {
          const rect = el.getBoundingClientRect();
          return {
            id: el.dataset.id,
            x: Math.floor(rect.left),
            y: Math.floor(rect.top),
            width: Math.ceil(rect.width),
            height: ${TARGET_HEIGHT},
          };
        });
      })()`,
    });

    const boxes = evalRes.result.value;
    fs.mkdirSync(ICONS_DIR, { recursive: true });

    const widths = [];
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
    }

    for (const flt of badgePack.filters) {
      flt.imageURL = flt.imageURL.replace(/\?v=\d+$/, "") + CACHE_BUST;
    }
    badgePack.version = PACK_VERSION;
    fs.writeFileSync(BADGES_JSON, JSON.stringify(badgePack, null, 2) + "\n", "utf8");

    console.log(
      `Generated ${boxes.length} badges at height=${TARGET_HEIGHT}px (width ${Math.min(...widths)}..${Math.max(...widths)}px)`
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
