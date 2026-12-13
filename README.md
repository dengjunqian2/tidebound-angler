# Tidebound Angler

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/dengjunqian2/tidebound-angler/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/dengjunqian2/tidebound-angler/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

An entry for the make.fun bounty [Make the best fishing game](https://make.fun/bounty/best-fishing-game-20261213-1200).

**Tidebound Angler** is a calm-but-deep fishing odyssey in a single static
site. You are a travelling angler restoring a faded atlas of waters: every
water you master fills a page, every species you land is inked into the
collection album. Short, tactile casts wrapped in long-term collecting,
gear progression, weather chasing and legendary-fish hunting.

## Play

Open `game/index.html` in a desktop browser — it plays fully offline, no
network requests, no dependencies, no build step. Or serve it:

```sh
node serve.ts        # then open http://localhost:8080
```

Progress (level, coins, gear, album, quests, records) saves automatically
in `localStorage`, with export/import/reset in the pause menu.

## How to play

1. **Pick a water and a spot** — 6 waters (Willow Pond, Heron River, Mirror
   Lake, Reed Marsh, Saltmarsh Coast, Coral Shallows), 4 spots each with
   different depth and cover, unlocked by level and coins.
2. **Aim and cast** — arrows or mouse move the golden rings; hold
   Space/mouse/touch to charge and release in the green band. A perfect
   cast more than doubles rare-fish odds.
3. **Strike** — nibbles tease; when the bobber plunges and STRIKE! flashes,
   press fast. Perfect hooksets start the fight with the fish already tired.
4. **Fight** — hold to reel, release to give line. Keep tension in the
   green sweet band to drain the fish's stamina; red tension snaps the
   line, and when the fish jumps you must GIVE LINE or the hook tears out.
5. **Decide** — every catch card shows species, weight, size grade, rarity
   stars, sell value and XP. Sell it, keep it in the creel, or release it
   for bonus XP.
6. **Grow** — spend coins on 6 rods, 6 reels, 5 lines, 4 creels and 8
   lures/baits; unlock new waters; clear quest-board contracts and the
   seeded daily challenge; enter 3-minute tournaments against rival
   anglers; hunt each water's named legendary and the 1-in-125 golden morphs.

## What's inside

- **48 species** across 6 waters, common to legendary, each with weight
  range, value curve, fight stats and album flavour; personal-best records
  and a 48-slot collection album with rarity seals.
- **Day/night clock and weather** (clear, overcast, rain, fog, wind) that
  tint the scene and shift bite rates and rare odds; golden hour and night
  favour legends.
- **Procedural canvas art**: layered parallax shorelines, animated water,
  fish shadows circling the bait, a drawn angler with a bending rod,
  splash particles, rain, fog, fireflies — no image assets at all.
- **Synthesized WebAudio**: water ambience, birds and frogs, cast whoosh,
  plop, bite chime, reel clicks, tension creak, splashes and fanfares.
- **Keyboard, mouse and touch**; pause menu with sound toggle, rest,
  save export/import and reset.
- Deterministic screenshot staging via `?shot=title|cast|fight|album`
  (see `shots.json`); screenshots in `screenshots/` are real renders.

## Layout

- `game/` — the playable static game (`index.html`, `style.css`, `js/`)
- `main.ts` — Node 22 grader entrypoint: copies `game/` + `screenshots/`
  to `MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json`
- `vendor/makefun-game.ts` — vendored make.fun library, copied unchanged
- `serve.ts` — tiny local static server for `game/`
- `screenshots/` — four real captures (fight, cast, album, title)
- `LICENSE` — MIT

## Verify

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
