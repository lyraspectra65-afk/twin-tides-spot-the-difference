# Twin Tides — Spot the Difference

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/lyraspectra65-afk/twin-tides-spot-the-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/lyraspectra65-afk/twin-tides-spot-the-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

Entered in make.fun's [best spot the difference game](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400) bounty.

An original, fully offline spot-the-difference game for desktop Chrome.
Two near-identical pictures sit side by side; Picture B quietly changed a
few things. Click each difference on either picture before the clock runs out.

## Play

Serve the game folder and open it in a desktop browser:

```sh
node serve.ts
# then visit http://localhost:8080
```

No build step, no network requests, no external assets — every scene is drawn
with canvas 2D and every sound is synthesized with WebAudio.

## How it plays

- **6 scenes** with rising difficulty: Harbor Dawn (5 differences) through
  Festival Finale (10), each with its own palette, objects and time budget.
- **Differences** are real mutations of the scene: an object changes colour,
  vanishes, grows, shrinks, slides sideways, turns around, changes its
  pattern/roof, or an extra object appears in Picture B.
- **Combo scoring**: chained finds multiply points (×1 up to ×8); a wrong
  click or a hint resets the combo, and wrong clicks cost 5 seconds.
- **Hints** pulse a golden ring around one unfound difference on both
  pictures (3 per early scene, 2 later).
- **Time pressure**: countdown bar, low-time warning, ticking in the last
  10 seconds, time bonus and a no-mistake bonus on clear.
- **Complete states**: start card, playing, pause (pictures dimmed so you
  can't study for free), level clear with a recap of every change, game over
  with the missed differences pulsed, and a final win screen.
- **Keyboard + mouse**: click either picture, or move the ring with arrow
  keys (Shift = faster, crossing an edge hops to the other picture) and mark
  with Enter/Space. `H` hint, `P`/`Esc` pause, `R` restart, `M` mute.

## Source layout

| File | Job |
|---|---|
| `game/index.html` | Page structure: HUD, two picture panels, overlay card |
| `game/styles.css` | Layout, HUD, cards, feedback animations |
| `game/js/levels.js` | Level definitions, seeded scene generation, difference mutations |
| `game/js/scene.js` | Canvas rendering: backdrops, object painters, markers, effects |
| `game/js/audio.js` | Synthesized sound effects (no audio files) |
| `game/js/main.js` | Game state machine, input, timer, scoring, HUD sync |
| `main.ts` | Build entrypoint: copies `game/` + `screenshots/` to output, writes `dossier.json` |
| `vendor/makefun-game.ts` | make.fun kit file, copied unchanged |
| `screenshots/` | Real browser screenshots of the game in play |

Scenes are generated from fixed seeds, so every load — and the build output —
is deterministic.

## License

MIT — see `LICENSE`. All art, names and sounds are original to this project.
