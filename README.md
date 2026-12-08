# Moonport Strikers

A five-a-side soccer game for the make.fun bounty
**"Make the best soccer game"** ($100, 50 places, AI judges compare
games pairwise by screenshots + source outline).

## The game

Night match under the harbour lights. **Moonport** (teal) are your team;
**Ember Bay** (coral) are run by the AI brain in `game/src/world.js` —
their carrier dribbles at your goal, passes when pressed and shoots in
range, their keeper tracks the ball and clears it, and everyone else
holds a shifting formation.

- **A complete match:** striped pitch with chalk markings and two goals,
  two five-a-side teams, a scoreboard and a clock. The match lasts two
  minutes of real time, shown on the board scaled to ninety minutes,
  and full time brings a result screen (win, lose or draw) and a restart.
- **You steer** the Moonport player nearest the ball (gold ring). Dribble
  into space, **pass** to the best-placed teammate, **shoot** at the
  mouse side of the goal, or **click** anywhere to kick the ball there.
- **Sprint** on a stamina meter: a tired player loses his burst, so
  shaping a move beats chasing the ball.
- **Goals** bring a banner, confetti over the goalmouth and a kickoff to
  the side that conceded. Keepers clear loose balls upfield; tackles
  poke the ball loose. Arcade rule: the ball bounces off the lines
  except through the goal mouths, so the game never stops.
- Everything is drawn in code on a canvas — no images, no libraries,
  no network requests. Kicks, goals and whistles are tiny WebAudio
  sounds generated in code; there are no audio files.

## Controls

- **Move:** `WASD` or arrow keys
- **Sprint:** `Shift` (drains stamina)
- **Shoot:** `Space` — at the goal, on the mouse's side of it
- **Pass:** `X` or `J`
- **Mouse:** click a point to kick the ball toward it; the pointer's
  height also aims your shots
- **Pause:** `P` · **Restart after full time:** `R` or click

## How to run

```sh
node serve.ts
# open http://localhost:8080
```

Plain static files (`game/index.html` + ES modules under `game/src/`),
playable offline in any desktop browser. No build step, no dependencies.

## Screenshots

Deterministic scenes via `?shot=` (with `&seed=1`):

| File | Scene |
| --- | --- |
| `screenshots/1-start.jpg` | Title over the kickoff: both teams, both goals, the board |
| `screenshots/2-play.jpg` | A match in flow, autopilot playing the real rules |
| `screenshots/3-goal.jpg` | A Moonport goal: banner, confetti, updated score |
| `screenshots/4-end.jpg` | Full time: the 2–1 result screen |

## Entry

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` via the
vendored make.fun library (`vendor/makefun-game.ts`, unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
