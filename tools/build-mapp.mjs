import { readFile, writeFile, mkdir, access, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Script } from "node:vm";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = file => readFile(path.join(root, file), "utf8");
const json = value => JSON.stringify(value, null, 2) + "\n";
const uuidV7 = /^[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

function parseBundle(source, name) {
  const start = source.indexOf("const " + name);
  const object = source.indexOf("{", start);
  if (start < 0 || object < 0 || !/};\s*$/.test(source)) throw new Error("Unexpected data bundle: " + name);
  return JSON.parse(source.slice(object, source.lastIndexOf("}") + 1));
}

export async function buildMapp({ appId = process.env.MINI_APP_ID || "", version = process.env.MINI_APP_VERSION || "1.0.0", profile = "standard", apiBase = process.env.MINI_APP_API_BASE || "", assetsBase = process.env.MINI_APP_ASSETS_BASE || "" } = {}) {
  if (appId && !uuidV7.test(appId)) throw new Error("MINI_APP_ID must be the UUIDv7 assigned by the platform.");
  if (!/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version)) throw new Error("Invalid MINI_APP_VERSION.");
  if (!["standard", "compact"].includes(profile)) throw new Error("Unknown package profile: " + profile);
  const normalizedApiBase = String(apiBase || "").trim().replace(/\/+$/, "");
  if (normalizedApiBase && !/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(normalizedApiBase)) {
    throw new Error("MINI_APP_API_BASE / apiBase must be a valid https:// URL.");
  }
  const normalizedAssetsBase = String(assetsBase || "").trim().replace(/\/+$/, "");
  if (normalizedAssetsBase && !/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(normalizedAssetsBase)) {
    throw new Error("MINI_APP_ASSETS_BASE / assetsBase must be a valid https:// URL.");
  }
  const html = await read("index.html");
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(match => match[1]);
  const styles = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(match => match[1]);
  if (scripts[0] !== "js/host.js" || scripts.at(-1) !== "js/main.js") throw new Error("Unexpected game entry order.");
  let body = html.match(/<body>([\s\S]*?)<\/body>/)?.[1].replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "").trim();
  if (!body || /<(?:script|style|link|iframe|object|embed)\b|\s(?:style|on\w+)\s*=/i.test(body)) throw new Error("Unsupported body markup.");
  body = '<div id="mappLoading" role="status" data-version="' + version + '">正在准备钓场…</div>\n' + body.replace('<div id="gameShell">', '<div id="gameShell" inert>');

  const files = {};
  const art = parseBundle(await read("js/art-bundle.js"), "ART_BUNDLE");
  const angler = parseBundle(await read("js/angler-assets.js"), "ANGLER_ASSETS");
  function extractImage(uri, name) {
    const match = /^data:image\/(webp|png|jpeg);base64,([a-z0-9+/=]+)$/i.exec(uri);
    if (!match) throw new Error("Invalid embedded image: " + name);
    const file = "images/" + name + "." + (match[1] === "jpeg" ? "jpg" : match[1]);
    files[file] = Buffer.from(match[2], "base64");
    return file;
  }
  for (const group of ["scenes", "specimens"]) {
    for (const key of Object.keys(art[group])) art[group][key] = extractImage(art[group][key], group + "/" + key);
  }
  for (const key of ["color", "normal"]) angler[key] = extractImage(angler[key], "angler/" + key);
  const optimization = profile === "compact"
    ? await (await import("./compact-mapp.mjs")).compactMapp({ root, files, art, angler })
    : null;
  files["data/art.json"] = json(art);
  files["data/angler.json"] = json(angler);
  for (const [file, source] of Object.entries({
    "licenses/THIRD_PARTY_NOTICES.txt": "THIRD_PARTY_NOTICES.md",
    "licenses/specimen-sources.json": "assets/images/species-sources/sources.json",
    "licenses/angler-source.txt": "assets/models/angler/SOURCE-LICENSE.txt",
    "licenses/CC-BY-4.0.txt": "assets/models/angler/CC-BY-4.0.txt",
    "licenses/THREE-LICENSE.txt": "assets/vendor/THREE-LICENSE.txt",
  })) files[file] = await read(source);
  const template = JSON.parse(await read("mapp/manifest.template.json"));
  const permissions = [...(template.permissions || [])];
  let endpoints;
  if (normalizedApiBase) {
    for (const perm of ["user.read", "network.request"]) {
      if (!permissions.includes(perm)) permissions.push(perm);
    }
    endpoints = {
      getSave: { url: normalizedApiBase + "/api/save", method: "GET", auth: "platform" },
      putSave: { url: normalizedApiBase + "/api/save", method: "PUT", auth: "platform" },
      getBossLeaderboard: { url: normalizedApiBase + "/api/leaderboard/boss", method: "GET", query: ["boss"], auth: "auto" },
    };
  }
  // Offload specimen & scene images to developer CDN (remote_assets) when assetsBase is set.
  const remoteFiles = {};
  let remote_assets;
  if (normalizedAssetsBase) {
    if (!permissions.includes("assets.remote")) permissions.push("assets.remote");
    remote_assets = {};
    const mimes = { webp: "image/webp", png: "image/png", jpg: "image/jpeg" };
    for (const key of Object.keys(files).sort()) {
      if (!key.startsWith("images/specimens/") && !key.startsWith("images/scenes/")) continue;
      const bytes = files[key];
      const ext = key.split(".").pop();
      remote_assets[key] = {
        url: normalizedAssetsBase + "/" + key,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        size: Buffer.byteLength(bytes),
        mime: mimes[ext] || "application/octet-stream",
      };
      remoteFiles[key] = bytes;
      delete files[key];
    }
  }
  const manifest = {
    ...template, id: appId, version, permissions,
    ...(endpoints ? { endpoints } : {}),
    ...(remote_assets ? { remote_assets } : {}),
    assets: Object.keys(files).sort(),
  };

  const sources = await Promise.all(scripts.map(async file => {
    if (file === "js/art-bundle.js") return "const ART_BUNDLE = await GameHost.readArt();";
    if (file === "js/angler-assets.js") return "const ANGLER_ASSETS = await GameHost.readAngler();";
    return `/* ${file} */\n${await read(file)}`;
  }));
  const host = sources.shift();
  files["app.js"] = `(() => {\n"use strict";\n${host}\n(async () => {\nawait GameHost.ready;\nif (!GameHost.embedded) throw new Error("Open this build in the mini-app platform.");\n${sources.join("\n;\n")}\n})().catch(GameHost.fail);\n})();\n`;
  files["app.css"] = (await Promise.all([...styles, "mapp/host.css"].map(read))).join("\n");
  files["index.html"] = body + "\n";
  files["strings.json"] = json({ zh_CN: { name: manifest.name, loading: "正在准备钓场…", loadError: "游戏加载失败，请重新打开。" } });
  new Script(files["app.js"], { filename: "app.js" });
  if (/<\/script/i.test(files["app.js"]) || /<\/style/i.test(files["app.css"])) throw new Error("Unsupported closing tag in runtime files.");
  const sizes = Object.entries(files).map(([name, bytes]) => ({ name, bytes: Buffer.byteLength(bytes) }));
  const total = sizes.reduce((sum, file) => sum + file.bytes, Buffer.byteLength(json(manifest)));
  if (sizes.length + 1 > 1024 || total > 128 * 1024 ** 2 || sizes.some(file => file.bytes > 32 * 1024 ** 2)) throw new Error("Runtime exceeds platform package limits.");
  return { manifest, files, remoteFiles, report: { version, appId: appId || null, profile, optimization, files: sizes.length + 1, images: manifest.assets.filter(file => file.startsWith("images/")).length, remoteAssets: Object.keys(remoteFiles).length, uncompressedBytes: total, largestFiles: sizes.sort((a, b) => b.bytes - a.bytes).slice(0, 5), platformSandboxVerified: false } };
}

export async function sdkPack() {
  const guide = process.env.MAPP_GUIDE_DIR || path.resolve(root, "../mapp-developer-guide");
  const modulePath = path.join(guide, "sdk/pack.mjs");
  await access(modulePath).catch(() => { throw new Error("Set MAPP_GUIDE_DIR to the developer guide containing sdk/pack.mjs."); });
  return (await import(pathToFileURL(modulePath).href)).pack;
}

async function main() {
  const release = (process.argv.includes("--release") || process.argv.includes("--export-cdn")) ? JSON.parse(await read("mapp/release.json")) : null;
  const exportCdnOnly = process.argv.includes("--export-cdn");
  const wantZip = !exportCdnOnly && (!!release || process.argv.includes("--pack"));
  const appId = process.env.MINI_APP_ID || release?.appId || "";
  const version = process.env.MINI_APP_VERSION || release?.version || "1.0.0";
  const profile = process.argv.includes("--compact") ? "compact" : release?.profile || "standard";
  const apiBase = process.env.MINI_APP_API_BASE || release?.apiBase || "";
  const assetsBase = process.env.MINI_APP_ASSETS_BASE || release?.assetsBase || (exportCdnOnly ? "https://cdn.placeholder.invalid" : "");
  const maxZipBytes = (release?.maxZipKiB ?? (profile === "compact" ? 4096 : 32768)) * 1024;
  if (!Number.isSafeInteger(maxZipBytes) || maxZipBytes <= 0) throw new Error("Invalid ZIP size budget.");
  if (wantZip && !appId) throw new Error("请先设置平台分配的 MINI_APP_ID；未生成发布 ZIP。可先不加 --pack 构建本地运行文件。");
  const { manifest, files, remoteFiles, report } = await buildMapp({ appId, version, profile, apiBase, assetsBase });
  if (Object.keys(remoteFiles).length) {
    const cdnDir = path.join(root, "dist/mapp-cdn");
    for (const [file, bytes] of Object.entries(remoteFiles)) {
      const target = path.join(cdnDir, file);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, bytes);
    }
    await writeFile(path.join(cdnDir, "_headers"), "/images/*\n  Access-Control-Allow-Origin: https://linux.do\n  Cache-Control: public, max-age=31536000, immutable\n");
    console.log(`Exported ${Object.keys(remoteFiles).length} CDN assets to dist/mapp-cdn/`);
    if (exportCdnOnly) return;
  }
  const output = path.join(root, profile === "compact" ? "dist/mapp-release" : "dist/mapp");
  for (const [file, bytes] of Object.entries(files)) {
    const target = path.join(output, "web", file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }
  // The blank template is deliberately separate from a valid release manifest.
  await writeFile(path.join(output, manifest.id ? "manifest.json" : "manifest.template.json"), json(manifest));
  if (wantZip) {
    const pack = await sdkPack();
    const result = await pack({ manifest, files, outputDirectory: path.join(output, "package") });
    if (result.size >= maxZipBytes) {
      await rm(result.file);
      await rm(path.join(output, "package/package.json"));
      throw new Error(`ZIP ${(result.size / 1024).toFixed(2)} KiB exceeds the strict ${maxZipBytes / 1024} KiB budget; no upload ZIP retained.`);
    }
    report.package = result;
    report.maxZipBytes = maxZipBytes;
    report.zipKiB = result.size / 1024;
    console.log(`Created ${result.file} (${result.size} bytes)`);
  }
  await writeFile(path.join(output, "build-report.json"), json(report));
  console.log(`Built ${report.files} runtime files, ${(report.uncompressedBytes / 1024 ** 2).toFixed(2)} MiB, ${report.images} images.`);
  if (!wantZip) console.log("本地构建完成。正式打包：设置平台分配的 MINI_APP_ID 后加 --pack；本次未生成发布 ZIP。");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
