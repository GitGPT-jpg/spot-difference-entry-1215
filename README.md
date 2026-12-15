# Twin Lanterns — Spot the Difference

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/GitGPT-jpg/spot-difference-entry-1215/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/GitGPT-jpg/spot-difference-entry-1215/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

Two paintings hang side by side under twin lanterns — near-identical, but one
of them is lying. Find every difference before the light runs out.

![Twin Lanterns gameplay](screenshots/2-play.jpg)

## How to play

- Click or tap **either** picture exactly where it differs from its twin.
  Found differences are ringed in gold on both sides, and the counter at the
  top always shows how many you have found and how many are left. A string of
  lanterns under the pictures lights up as you progress.
- **Wrong clicks** cost 5 seconds, 40 points, and your streak.
- **Streaks** multiply points: consecutive finds are worth more and more,
  with a rising chime.
- **Hints** (button or `H`) make a lantern glow around one remaining
  difference, for −120 points. You get a few per scene.
- **Lens** (button or `L`) is a 2.3× magnifying glass that follows your
  pointer or keyboard crosshair over either picture.
- **Keyboard**: arrow keys move the crosshair, `Tab` (or `1`/`2`) switches
  picture, `Enter` confirms, `P`/`Esc` pauses, `M` mutes.
- Finish fast with no mistakes and no hints for **three stars**. Progress,
  stars and your best score are saved in `localStorage`.
- **Zen mode** (title screen) removes the clock entirely — no time bonus,
  just you and the twins.

## Scenes

Six original, fully procedural canvas paintings (no image assets), each with
8–13 candidate differences — colours, vanishing objects, extra details,
size changes, lamps going out, small shifts — from which each run picks a
well-separated set:

1. **Harbor Dawn** — lighthouse, sails and gulls
2. **Night Market** — lanterns, stalls and steam
3. **Greenhouse** — glass, blooms and a snail
4. **Observatory** — dome, ringed planet and pine hills
5. **Snowy Village** — snowman, sled and lamplight
6. **Cozy Study** — books, candles and a sleeping cat

Scenes unlock in order. Three difficulties: **Relaxed** (5 differences,
4:00), **Classic** (7, 3:00) and **Expert** (8, 2:15, bigger score
multiplier). Subtle animation (twinkling stars, drifting steam, falling
snow, a fluttering butterfly) is identical in both twins, so the only
differences on screen are the ones you are hunting.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Plain static files, no build step, no network, no libraries — sound is
synthesised with WebAudio. Screenshot presets for the entry dossier:
`?shot=start|play|end|levels&seed=1`.

To produce the make.fun dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell
- `game/src/main.js` — game state, HUD, screens, input, effects
- `game/src/scenes.js` — the six procedural scene painters + difference tables
- `game/src/audio.js` — WebAudio synth sound effects
- `main.ts` / `serve.ts` / `vendor/makefun-game.ts` — make.fun entry plumbing
- `screenshots/` — dossier screenshots (title, gameplay, victory, scene select)

MIT licensed — see [LICENSE](LICENSE).
