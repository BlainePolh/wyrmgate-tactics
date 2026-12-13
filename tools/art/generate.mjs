#!/usr/bin/env node
// Generates hero and monster sprites with Pixel Lab and saves them to art/sprites/<id>.png.
//
//   PIXELLAB_API_KEY=... node tools/art/generate.mjs --sample        # the six style-sample heroes
//   PIXELLAB_API_KEY=... node tools/art/generate.mjs --all           # everything not generated yet
//   PIXELLAB_API_KEY=... node tools/art/generate.mjs brannoc m_ogre  # specific ids
//   flags: --force (regenerate existing), --size 64, --dry (print prompts, spend nothing)
//
// The key is read from the environment only. Never commit it or put it in src/.
//   more flags: --out <dir> (save elsewhere, for style trials), --look bold|painted
// Request shape checked against https://api.pixellab.ai/v1/openapi.json (2026-12-13).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const designs = JSON.parse(readFileSync(join(root, 'tools/art/designs.json'), 'utf8'));

const API = 'https://api.pixellab.ai/v1';

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const size = Number(opt('--size', 64));
const outDirDefault = opt('--out', join(root, 'art/sprites'));
const LOOKS = {
  bold: { outline: 'single color black outline', shading: 'basic shading', detail: 'medium detail' },
  painted: { outline: 'selective outline', shading: 'detailed shading', detail: 'highly detailed' },
};
const look = LOOKS[opt('--look', 'painted')];
if (!look) { console.error('Unknown --look'); process.exit(1); }
const valued = ['--size', '--out', '--look'];
const items = designs.items ?? {};
const all = { ...designs.heroes, ...designs.monsters, ...items };
let ids = args.filter((a, i) => !a.startsWith('--') && !valued.includes(args[i - 1]));
if (flag('--sample')) ids = designs.sample;
if (flag('--all')) ids = Object.keys(all);
if (flag('--items')) ids = Object.keys(items);
if (!ids.length) { console.error('Nothing to do: pass --sample, --all or unit ids.'); process.exit(1); }
const unknown = ids.filter((id) => !all[id]);
if (unknown.length) { console.error('Unknown ids: ' + unknown.join(', ')); process.exit(1); }

const key = process.env.PIXELLAB_API_KEY;
if (!key && !flag('--dry')) { console.error('Set PIXELLAB_API_KEY in the environment.'); process.exit(1); }
const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

async function balance() {
  const r = await fetch(`${API}/balance`, { headers });
  if (!r.ok) throw new Error(`balance: HTTP ${r.status}`);
  const j = await r.json();
  return j.subscription ? `${j.subscription.generations} generations` : `$${j.usd}`;
}

async function generate(id) {
  const isItem = id in items;
  const px = isItem ? 32 : size;
  const body = {
    description: `${all[id]}, ${isItem ? designs.itemStyle : designs.style}`,
    image_size: { width: px, height: px },
    no_background: true,
    ...look,
    ...(isItem ? {} : { view: 'side', direction: 'east' }),
  };
  const outDir = isItem && !args.includes('--out') ? join(root, 'art/items') : outDirDefault;
  mkdirSync(outDir, { recursive: true });
  if (flag('--dry')) { console.log(`${id}: ${body.description}`); return; }
  const r = await fetch(`${API}/generate-image-pixflux`, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${id}: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
  const json = await r.json();
  writeFileSync(join(outDir, `${id}.png`), Buffer.from(json.image.base64.replace(/^data:image\/\w+;base64,/, ''), 'base64'));
  console.log(`${id}: saved`);
}

if (!flag('--dry')) console.log(`Balance before: ${await balance()}`);
let failed = 0;
for (const id of ids) {
  if (!flag('--force') && !flag('--dry') && existsSync(join(id in items && !args.includes('--out') ? join(root, 'art/items') : outDirDefault, `${id}.png`))) { console.log(`${id}: exists, skipped`); continue; }
  try { await generate(id); } catch (e) { failed++; console.error(String(e.message ?? e)); if (failed >= 3) { console.error('Three failures, stopping.'); break; } }
}
if (!flag('--dry')) console.log(`Balance after: ${await balance()}`);
process.exit(failed ? 1 : 0);
