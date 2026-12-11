import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { createContext, runInContext } from "node:vm";

const require = createRequire(import.meta.url);
const policies = {
  specimen: { width: 300, height: 300, quality: 68 },
  scene: { width: 1280, quality: 78 },
  color: { width: 1024, height: 1024, quality: 82 },
  normal: { width: 1024, height: 1024, quality: 84 },
};

// This only changes the release assets. Source artwork, geometry and game data
// stay intact; transparent fish edges and normalized hook landmarks are retained.
export async function compactMapp({ root, files, art, angler }) {
  let sharp;
  try { sharp = require(process.env.SHARP_MODULE || "sharp"); }
  catch { throw new Error("Compact packaging needs Sharp. Install sharp or set SHARP_MODULE to its existing module path."); }
  const cache = path.join(root, ".test-artifacts/mapp-image-cache");
  await mkdir(cache, { recursive: true });
  const context = createContext({});
  for (const file of ["data", "species-catalog"]) runInContext(await readFile(path.join(root, "js", file + ".js"), "utf8"), context);
  const items = runInContext("[...FISHES, ...JUNKS].map(item => ({ id: item.id, source: item.art?.family ? FISH_ART_FAMILIES[item.art.family]?.source : null }))", context);
  const kept = new Set();
  for (const item of items) {
    if (art.specimens[item.id]) { kept.add(item.id); continue; }
    if (item.source && art.specimens[item.source]) { kept.add(item.source); continue; }
    throw new Error("A collectible is missing its specimen artwork: " + item.id);
  }
  let removedSourcePlates = 0, beforeBytes = 0, afterBytes = 0;
  for (const [id, file] of Object.entries(art.specimens)) {
    if (kept.has(id)) continue;
    delete art.specimens[id]; delete art.dims[id]; delete files[file];
    removedSourcePlates++;
  }
  const tasks = [
    ...Object.entries(art.scenes).map(([id, file]) => ({ group: art.scenes, id, file, policy: policies.scene })),
    ...Object.entries(art.specimens).map(([id, file]) => ({ group: art.specimens, id, file, policy: policies.specimen, specimen: true })),
    ...["color", "normal"].map(id => ({ group: angler, id, file: angler[id], policy: policies[id] })),
  ];
  async function optimize(task) {
    const input = files[task.file], policy = task.policy;
    const key = createHash("sha256").update(input).update(JSON.stringify({ policy, sharp: sharp.versions, alphaQuality: 100, effort: 6 })).digest("hex");
    const cached = path.join(cache, key + ".webp");
    let output;
    try { output = await readFile(cached); }
    catch (error) {
      if (error.code !== "ENOENT") throw error;
      output = await sharp(input)
        .resize({ width: policy.width, height: policy.height, fit: "inside", withoutEnlargement: true })
        .webp({ quality: policy.quality, alphaQuality: 100, effort: 6 }).toBuffer();
      await writeFile(cached, output);
    }
    const file = task.file.replace(/\.[^.]+$/, ".webp");
    delete files[task.file]; files[file] = output; task.group[task.id] = file;
    if (task.specimen) {
      const { width, height } = await sharp(output).metadata();
      art.dims[task.id] = { w: width, h: height };
    }
    beforeBytes += input.length; afterBytes += output.length;
  }
  for (let i = 0; i < tasks.length; i += 4) await Promise.all(tasks.slice(i, i + 4).map(optimize));
  return { policies, collectibles: items.length, removedSourcePlates, imageBytesBefore: beforeBytes, imageBytesAfter: afterBytes };
}
