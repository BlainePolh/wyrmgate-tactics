# Wyrmgate Tactics

An original fantasy auto battler for the browser (TypeScript + Phaser 4). Step 3: a full campaign against seven AI rivals, with monster hunts and a shared draft, on top of the step 2 content (52 heroes, 19 bonds, 35 items). Still placeholder art.

## Play

Open `dist/index.html` in a desktop browser. It is one self-contained file, no server needed.

## Develop

```
npm install
npm run dev      # live-reload dev server
npm test         # headless rules + combat checks
npm run build    # type-check and write dist/index.html
```

## How to play

- Buy heroes from the Tavern (right). They land on your bench.
- Drag heroes onto your half of the hex board. You can field as many heroes as your level.
- Three copies of a hero merge into a 2-star; three 2-stars merge into a 3-star.
- Heroes that share a race or class wake a Bond (left panel). Most bonds have three tiers, at 2, 4 and 6 members; a few costly heroes carry a third bond.
- Drag items from the stash beside the board onto a hero. Two components on the same hero forge into a full item (7 components, 28 recipes). A hero carries up to 3 items and gives them back when sold.
- Press To Battle. Heroes fight on their own, gain mana by attacking and being hit, and cast when full.
- Each round pays 5 gold, +1 for a win, +1 interest per 10 gold banked (max 5), plus streak bonuses.
- Keys: R reroll, X buy XP, S sell hovered hero, Space start battle.

### The campaign

- Eight warbands start at 100 health: you and seven rivals drawn from a cast of ten. Each rival runs its own gold, tavern, levels and items under the same rules as you, shares the same hero supply, and builds around its own bonds.
- Rival rounds pair everyone off, steering away from recent rematches. The loser takes damage that grows with the round and the winner's surviving heroes. With an odd number left, one warband fights an echo: a copy of a rival that can wound you but takes no harm.
- Monster hunts happen in rounds 1 and 2, then every sixth round (8, 14, 20, ...). Each monster you slay drops the component or gold it carries, shown on its token.
- The Wyrmgate opens every sixth round (6, 12, 18, ...): a shared draft of heroes carrying items. Everyone takes one, lowest health first.
- Your next foe stands across the board while you plan. The banners along the top show every warband's health; hover one for its level and bonds, click it to scout its board.
- At zero health a warband is out and its heroes return to the supply. Last one standing takes the gate.
- Three difficulties: Squire and Knight handicap the rivals' income and shopping; on Warlord they play on exactly your terms.

## Layout

- `src/data/` heroes (`units.ts`), bonds (`traits.ts`), items (`items.ts`) and tuning numbers (`config.ts`). Add content here; nothing else needs to change.
- `src/sim/` combat simulation and hex maths. No rendering, deterministic per seed.
- `src/data/monsters.ts` monsters and hunts. `src/game/rivals.ts` the rival cast and their decision making.
- `src/game/` one player's rules (`state.ts`: gold, shop, bench, star-ups, items), the lobby (`lobby.ts`: pairings, hunts, the gate, damage, elimination) and the rivals.
- `src/ui/` Phaser scene and placeholder tokens.

## Art

Hero and monster sprites live in `art/sprites/<unit id>.png` and are inlined into the single-file build
(`src/ui/sprites.ts`). A unit without a sprite keeps its drawn placeholder token, so art can arrive in batches.
`tools/art/designs.json` holds the original design brief for every hero and monster, and
`tools/art/generate.mjs` turns those into sprites with Pixel Lab (`PIXELLAB_API_KEY` from the environment only;
`--sample` for the six style-sample heroes, `--all` for the rest, `--dry` to print prompts without spending).
