# Wyrmgate Tactics

An original fantasy auto battler for the browser (TypeScript + Phaser 4). Step 1: core engine with placeholder art.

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
- Heroes that share a race or class wake a Bond (left panel) at 2 and 3 members.
- Press To Battle. Heroes fight on their own, gain mana by attacking and being hit, and cast when full.
- Each round pays 5 gold, +1 for a win, +1 interest per 10 gold banked (max 5), plus streak bonuses.
- Keys: R reroll, X buy XP, S sell hovered hero, Space start battle.
- Reduce The Gloam Regent to 0 health before you fall.

## Layout

- `src/data/` units, traits and tuning numbers. Add content here; nothing else needs to change.
- `src/sim/` combat simulation and hex maths. No rendering, deterministic per seed.
- `src/game/` player rules (gold, shop, bench, star-ups, rounds) and the step-1 opponent generator.
- `src/ui/` Phaser scene and placeholder tokens.
