#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build as esbuild } from "esbuild";
import { transform as lightningTransform } from "lightningcss";

const ROOT = path.resolve(import.meta.dirname, "..");

function hashContent(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex").slice(0, 8);
}

export async function buildAssets({ checkOnly = false, root = ROOT } = {}) {
  const distDir = path.join(root, "dist");

  const appResult = await esbuild({
    entryPoints: [path.join(root, "src", "js", "main.js")],
    bundle: true,
    minify: true,
    format: "iife",
    target: ["chrome110", "safari16", "firefox110"],
    write: false
  });
  const appBuf = Buffer.from(appResult.outputFiles[0].contents);
  const appFile = `app.${hashContent(appBuf)}.js`;

  const glassResult = await esbuild({
    entryPoints: [path.join(root, "src", "liquid-glass.js")],
    bundle: false,
    minify: true,
    target: ["chrome110", "safari16", "firefox110"],
    write: false
  });
  const glassBuf = Buffer.from(glassResult.outputFiles[0].contents);
  const glassFile = `liquid-glass.${hashContent(glassBuf)}.js`;

  const rawCss = fs.readFileSync(path.join(root, "src", "styles.css"));
  const cssResult = lightningTransform({
    filename: "styles.css",
    code: rawCss,
    minify: true,
    targets: { chrome: 110 << 16, safari: 16 << 16, firefox: 110 << 16 }
  });
  const cssBuf = Buffer.from(cssResult.code);
  const cssFile = `styles.${hashContent(cssBuf)}.css`;

  const expectedFiles = new Map([
    [appFile, appBuf],
    [glassFile, glassBuf],
    [cssFile, cssBuf]
  ]);

  const indexPath = path.join(root, "index.html");
  const currentIndex = fs.readFileSync(indexPath, "utf8");
  const nextIndex = currentIndex
    .replace(
      /<link\s+rel="stylesheet"\s+href="(?:dist\/)?styles(?:\.[a-f0-9]+)?\.css">/i,
      `<link rel="stylesheet" href="dist/${cssFile}">`
    )
    .replace(
      /<script\s+defer\s+src="(?:dist\/)?liquid-glass(?:\.[a-f0-9]+)?\.js"><\/script>/i,
      `<script defer src="dist/${glassFile}"></script>`
    )
    .replace(
      /<script\s+defer\s+src="(?:dist\/)?app(?:\.[a-f0-9]+)?\.js"><\/script>/i,
      `<script defer src="dist/${appFile}"></script>`
    );

  const notFoundPath = path.join(root, "404.html");
  const current404 = fs.existsSync(notFoundPath) ? fs.readFileSync(notFoundPath, "utf8") : null;
  const next404 =
    current404 === null
      ? null
      : current404.replace(
          /<link\s+rel="stylesheet"\s+href="\/(?:dist\/)?styles(?:\.[a-f0-9]+)?\.css">/i,
          `<link rel="stylesheet" href="/dist/${cssFile}">`
        );

  let distDirty = !fs.existsSync(distDir);
  if (!distDirty) {
    const existing = fs.readdirSync(distDir).sort();
    const expectedNames = [...expectedFiles.keys()].sort();
    if (existing.length !== expectedNames.length || existing.some((f, i) => f !== expectedNames[i])) {
      distDirty = true;
    } else {
      for (const [name, buf] of expectedFiles) {
        if (!fs.readFileSync(path.join(distDir, name)).equals(buf)) {
          distDirty = true;
          break;
        }
      }
    }
  }

  const indexChanged = nextIndex !== currentIndex;
  const notFoundChanged = next404 !== null && next404 !== current404;
  const changed = distDirty || indexChanged || notFoundChanged;

  if (!checkOnly) {
    fs.mkdirSync(distDir, { recursive: true });
    for (const file of fs.readdirSync(distDir)) {
      if (!expectedFiles.has(file)) {
        fs.unlinkSync(path.join(distDir, file));
      }
    }
    for (const [name, buf] of expectedFiles) {
      fs.writeFileSync(path.join(distDir, name), buf);
    }
    if (indexChanged) fs.writeFileSync(indexPath, nextIndex, "utf8");
    if (notFoundChanged) fs.writeFileSync(notFoundPath, next404, "utf8");
  }

  return {
    changed,
    distDirty,
    indexChanged,
    notFoundChanged,
    files: { appFile, glassFile, cssFile },
    sizes: { app: appBuf.length, glass: glassBuf.length, css: cssBuf.length }
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const checkOnly = process.argv.includes("--check");
  const res = await buildAssets({ checkOnly });
  if (checkOnly && res.changed) {
    console.error("ERROR: dist/ or HTML asset hashes are out of date. Run: npm run build");
    process.exit(1);
  }
  const verb = checkOnly ? "OK (built)" : res.changed ? "BUILT" : "OK (unchanged)";
  console.log(
    `${verb}: ${res.files.appFile} (${res.sizes.app}B), ${res.files.cssFile} (${res.sizes.css}B), ${res.files.glassFile} (${res.sizes.glass}B)`
  );
}
