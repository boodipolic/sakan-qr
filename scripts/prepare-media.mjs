import { createHash } from 'node:crypto';
import { readdir, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const sourceRoot = path.resolve('Files');
const outputRoot = path.resolve('public/property-media');
const manifestPath = path.resolve('src/media-manifest.json');
const supported = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const manifest = {};

async function walk(directory) {
  let entries;
  try { entries = await readdir(directory, { withFileTypes: true }); } catch { return; }
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) { await walk(absolute); continue; }
    if (!supported.has(path.extname(entry.name).toLowerCase())) continue;
    const relative = path.relative(sourceRoot, absolute).split(path.sep).join('/');
    const key = createHash('sha1').update(relative).digest('hex').slice(0, 14);
    const output = `${key}.webp`;
    await sharp(absolute).rotate().resize({ width: 1800, height: 1400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 79, effort: 5 }).toFile(path.join(outputRoot, output));
    manifest[`/Files/${relative}`] = `/property-media/${output}`;
  }
}

await mkdir(outputRoot, { recursive: true });
await walk(sourceRoot);
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Prepared ${Object.keys(manifest).length} optimized property photos.`);
