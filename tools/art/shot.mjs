// Dev aid: plays a few rounds in the built game and saves screenshots. node tools/art/shot.mjs <outdir>
import { chromium } from 'playwright';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = process.argv[2] ?? '/tmp';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto('file://' + join(root, 'dist/index.html'));
await p.waitForFunction(() => window.__scene?.state);
const fill = () => p.evaluate(() => {
  const sc = window.__scene, s = sc.state;
  s.gold += 60; s.addXp(40);
  for (let k = 0; k < 6; k++) { for (let i = 0; i < 5; i++) s.buy(i); s.reroll(); }
  let n = s.boardUnits.length;
  for (const u of [...s.units]) if (u.loc.zone === 'bench' && n < s.teamSize) {
    for (let row = 4; row < 8 && u.loc.zone === 'bench'; row++) for (let col = 0; col < 7; col++) if (s.moveUnit(u.uid, { zone: 'board', col, row })) { n++; break; }
  }
  sc.dirty = true;
});
await p.mouse.click(640, 495); await p.waitForTimeout(500);
await fill(); await p.waitForTimeout(400);
await p.screenshot({ path: join(out, 'plan.png') });
for (let r = 0; r < 3; r++) {
  await p.keyboard.press('Space');
  await p.waitForFunction(() => window.__scene.state.phase !== 'combat', null, { timeout: 120000 });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const s = window.__scene.state; s.stash.push('kingsfall', 'phoenix', 'moonvial'); for (const u of s.boardUnits) if (s.stash.length) s.equip(0, u.uid); });
  await fill(); await p.waitForTimeout(300);
}
await p.screenshot({ path: join(out, 'plan.png') });
await p.keyboard.press('Space'); await p.waitForTimeout(4000);
await p.screenshot({ path: join(out, 'battle.png') });
console.log('errors:', errs);
await b.close();
