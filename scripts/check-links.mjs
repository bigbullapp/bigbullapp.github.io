#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const FILES = ["index.html", "404.html", "README.md"];
const SKIP_HOSTS = new Set(["bigbullapp.github.io", "schema.org", "x.com", "127.0.0.1", "localhost"]);
const UA = "BigBullApp-LinkCheck/1.0 (+https://bigbullapp.github.io/)";

function extractUrls(text) {
  const matches = text.match(/https?:\/\/[^\s"'<>)\]]+/g) || [];
  return matches.map((u) => u.replace(/[.,;:]+$/, ""));
}

const urls = new Set();
for (const rel of FILES) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  for (const url of extractUrls(fs.readFileSync(full, "utf8"))) {
    try {
      const parsed = new URL(url);
      if (!SKIP_HOSTS.has(parsed.hostname)) {
        urls.add(parsed.href);
      }
    } catch {
      // ignore invalid URL strings
    }
  }
}

async function checkUrl(url) {
  for (const method of ["HEAD", "GET"]) {
    try {
      const res = await fetch(url, {
        method,
        redirect: "follow",
        headers: { "User-Agent": UA },
        signal: AbortSignal.timeout(12000)
      });
      if (res.ok || res.status === 403 || res.status === 429) {
        return { url, status: res.status, ok: true };
      }
      if (method === "HEAD" && res.status === 405) {
        continue;
      }
      if (method === "GET") {
        return { url, status: res.status, ok: false };
      }
    } catch (err) {
      if (method === "GET") {
        return { url, status: err.name || "ERR", ok: false };
      }
    }
  }
  return { url, status: "ERR", ok: false };
}

const list = [...urls].sort();
const results = await Promise.all(list.map(checkUrl));
const failed = results.filter((r) => !r.ok);

for (const r of results) {
  console.log(`${r.ok ? "OK " : "ERR"} [${r.status}] ${r.url}`);
}

if (failed.length > 0) {
  console.error(`\nLink check failed: ${failed.length}/${results.length} broken URLs.`);
  process.exit(1);
}
console.log(`\nAll ${results.length} external links reachable.`);
