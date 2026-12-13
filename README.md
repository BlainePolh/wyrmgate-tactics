# Wyrmgate Tactics

An original fantasy auto battler for the browser (TypeScript + Phaser 4). Step 2: core engine plus the content pass (52 heroes, 19 bonds, 35 items), still with placeholder art.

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
- Every second round, starting in round 2, the Quartermaster's Cache offers three item components: keep one. Drag items from the stash beside the board onto a hero. Two components on the same hero forge into a full item (7 components, 28 recipes). A hero carries up to 3 items and gives them back when sold. The cache is a stand-in until monster rounds arrive in step 3.
- Press To Battle. Heroes fight on their own, gain mana by attacking and being hit, and cast when full.
- Each round pays 5 gold, +1 for a win, +1 interest per 10 gold banked (max 5), plus streak bonuses.
- Keys: R reroll, X buy XP, S sell hovered hero, Space start battle.
- Reduce The Gloam Regent to 0 health before you fall.

## Layout

- `src/data/` heroes (`units.ts`), bonds (`traits.ts`), items (`items.ts`) and tuning numbers (`config.ts`). Add content here; nothing else needs to change.
- `src/sim/` combat simulation and hex maths. No rendering, deterministic per seed.
- `src/game/` player rules (gold, shop, bench, star-ups, rounds) and the step-1 opponent generator.
- `src/ui/` Phaser scene and placeholder tokens.
