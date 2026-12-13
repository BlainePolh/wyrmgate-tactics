#!/usr/bin/env node
// Generates hero and monster sprites with Pixel Lab and saves them to art/sprites/<id>.png.
//
//   PIXELLAB_API_KEY=... node tools/art/generate.mjs --sample        # the six style-sample heroes
//   PIXELLAB_API_KEY=... node tools/art/generate.mjs --all           # everything not generated yet
//   PIXELLAB_API_KEY=... node tools/art/generate.mjs brannoc m_ogre  # specific ids
//   flags: --force (regenerate existing), --size 64, --dry (print prompts, spend nothing)
//
// The key is read from the environment only. Never commit it or put it in src/.
// NOTE: the request shape below was written without access to the Pixel Lab docs
// (the host was blocked when this was written). Check it against
// https://api.pixellab.ai/v1/docs before the first paid call.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const designs = JSON.parse(readFileSync(join(root, 'tools/art/designs.json'), 'utf8'));
const outDir = join(root, 'art/sprites');
const API = 'https://api.pixellab.ai/v1';

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const size = Number(opt('--size', 64));
const all = { ...designs.heroes, ...designs.monsters };
let ids = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--size');
if (flag('--sample')) ids = designs.sample;
if (flag('--all')) ids = Object.keys(all);
if (!ids.length) { console.error('Nothing to do: pass --sample, --all or unit ids.'); process.exit(1); }
const unknown = ids.filter((id) => !all[id]);
if (unknown.length) { console.error('Unknown ids: ' + unknown.join(', ')); process.exit(1); }

const key = process.env.PIXELLAB_API_KEY;
if (!key && !flag('--dry')) { console.error('Set PIXELLAB_API_KEY in the environment.'); process.exit(1); }
const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

async function balance() {
  const r = await fetch(`${API}/balance`, { headers });
  if (!r.ok) throw new Error(`balance: HTTP ${r.status}`);
  return (await r.json()).usd;
}

async function generate(id) {
  const body = {
    description: `${all[id]}, ${designs.style}`,
    image_size: { width: size, height: size },
    no_background: true,
    outline: 'single color black outline',
    shading: 'basic shading',
    detail: 'medium detail',
    view: 'side',
    direction: 'east',
  };
  if (flag('--dry')) { console.log(`${id}: ${body.description}`); return; }
  const r = await fetch(`${API}/generate-image-pixflux`, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${id}: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
  const json = await r.json();
  writeFileSync(join(outDir, `${id}.png`), Buffer.from(json.image.base64, 'base64'));
  console.log(`${id}: saved`);
}

mkdirSync(outDir, { recursive: true });
if (!flag('--dry')) console.log(`Balance before: $${await balance()}`);
let failed = 0;
for (const id of ids) {
  if (!flag('--force') && !flag('--dry') && existsSync(join(outDir, `${id}.png`))) { console.log(`${id}: exists, skipped`); continue; }
  try { await generate(id); } catch (e) { failed++; console.error(String(e.message ?? e)); if (failed >= 3) { console.error('Three failures, stopping.'); break; } }
}
if (!flag('--dry')) console.log(`Balance after: $${await balance()}`);
process.exit(failed ? 1 : 0);
