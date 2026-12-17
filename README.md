<h1 align="center">
  <img src="public/assets/img/zombie-shootdown-logo.gif" alt="Zombie Shootdown" width="600">
</h1>

<p align="center"><b><a href="https://techmatt101.github.io/ZombieShootdown/">▶ Play in your browser</a></b></p>

A 2D top-down horror survival shooter. You're alone in an endless maze of dark rooms and corridors with a flickering torch, a gun, and a bigger zombie horde every wave. Survive as long as you can.

![Zombie Shootdown: four zombies with glowing red eyes shuffle down a torch-lit corridor towards the player, between red and blue lit rooms](docs/screenshot.png)

> [!IMPORTANT]
> The game renders with **WebGPU**, so it needs a recent desktop version of **Google Chrome** (or another Chromium browser with WebGPU enabled).

## How to play

Shoot, dodge and run. Each wave sends a bigger horde, spawned just out of sight. Zombies give points when they die, and clearing a wave gives a bonus. Get bitten too often and it's game over.

The dark matters. You only see what your torch and the room lights reach. Zombies hidden from view are invisible, apart from their glowing red eyes. Places you've already been stay faintly on the map. You can shoot out lamps and wall lights, and you can push lamps around.

### Controls

| Action                | Keyboard / mouse         | Gamepad           | Touch                 |
|-----------------------|--------------------------|-------------------|-----------------------|
| Move                  | `W` `A` `S` `D` / arrows | Left stick        | A thumb stick anywhere |
| Aim                   | Mouse                    | Right stick       |                       |
| Shoot                 | Left click / `Space`     | Right trigger     |                       |
| Open doors            | `E` / right click        | `A`               |                       |
| Zoom                  | `+` / `-`                |                   |                       |
| Menu                  | `Esc`                    |                   |                       |
| Toggle debug view     | `` ` `` (backtick)       | Back / View       |                       |

On a touch screen you can move but not yet aim or shoot.

### Modes

- **Arcade**: wave-based survival with score.
- **Dev Level**: an endless sandbox with zombies wandering around. Good for exploring the world and lighting.
- **Bunny Bench**: the engine's stress test. Bunnies are added while the frame rate holds; the count it reached goes to the console.

**Options** has a lighting switch (on by default, remembered by the browser). With it off, everything is drawn fully lit.

## Features

- **Endless procedural world**: rooms, corridors and doors are generated in 16×16 tile chunks from a seed. They stream in around you, a web worker paints them, and they come back identical when you return.
- **Dynamic 2D lighting**: a cone-shaped torch, coloured lamps and wall lights, muzzle flashes, line-of-sight visibility polygons, soft shadows cast by bodies, normal-mapped sprites and a tone-mapped high-contrast composite.
- **Fog of war**: map memory reveals what you've seen and keeps it dimly drawn.
- **WebAssembly simulation**: the whole game (world, entities, collision, AI, lighting, map memory) is written in TypeScript that [AssemblyScript](https://www.assemblyscript.org) also compiles, and runs as WebAssembly. It allocates nothing per frame, and the page reads its frame straight out of its memory.
- **On the apparatus engine**: the game's rules sit on the engine's entities, systems, chunk streaming and lighting. Its pages use the engine's WebGPU renderer, its picture pipeline and paint worker, its input and its audio mixer.

## Development

Requires Node 22.12+, [pnpm](https://pnpm.io), and the apparatus engine checked out beside this folder (`../apparatus`, linked as a dev dependency). Run `npm ci` in the engine once: its build tools use their own `assemblyscript` and `vite`.

```sh
pnpm install
pnpm dev          # the dev server with hot reload (ZS_WASM_OPTIMIZE=3 for the shipped wasm)
pnpm build        # typecheck, production build to dist/
pnpm preview      # serve the production build
pnpm test         # vitest
pnpm lint         # oxlint over src/
pnpm check:asc    # asc compiles every file of src/sim and src/contract
pnpm check        # typecheck + lint + check:asc + tests (run before committing)
```

Dev URL options:

- `?dev` boots straight into the Dev Level.
- `?seed=<n>` fixes the world seed.
- `?sim=typescript` runs the simulation as TypeScript instead of WebAssembly (the same rules, for stepping through in the debugger).

In dev builds the debug view starts on. It shows a perf readout (fps, step, paint and frame times, entities, chunks, collision pairs, draw calls, light points), collision shapes, light rays and each zombie's view, and exposes `window.game` and `window.debug` (`noClip()`, `entityAt(x, y)`, `takeControl(id)`, `movePlayerTo(x, y)`, `lighting(isOn)`). Ctrl-click an entity to see what it is. Game settings and key bindings live in `src/config.ts`. `lighting-tiers.html` on the dev server shows the engine's two lighting tiers side by side.

### Project layout

| Path | What's there |
|------|--------------|
| `src/sim/`        | The game's rules, in the dialect (TypeScript that AssemblyScript also compiles): `ZsGame`, components, entity factories, the zombie AI, spawners, wave and ambient logic, world generation, and the frame builders |
| `src/sim/host/zsEntry.ts` | The WebAssembly entry: start, input, step, frame, HUD, events and debug calls |
| `src/contract/`   | Records both sides share: the frame and HUD layouts, events, modes, input actions, texture ids |
| `src/client/`     | The page: the game on the engine's `GameShell` (`apparatus/`), the sim behind one interface as WebAssembly or TypeScript (`sim/`), art, sprite pictures, the HTML HUD and menus, input, sound, the bunny bench and the debug view |
| `src/workers/`    | The paint worker: ZombieShootdown's art and the chunks' floor pictures |
| `src/testing/`    | Test fixtures (the wasm built for tests, a recording canvas, world fixtures) |
| `tools/`          | `checkAsc.ts` and the dialect lint plugin |
| `wasmBuilds.ts`   | How the sim's WebAssembly is built |
| `public/assets/`  | Images (with `_n` normal maps and `_e` emissive maps), audio, fonts |

[`CLAUDE.md`](CLAUDE.md) covers the architecture, the guards and the code rules in depth.

### Deployment

Every push to `master` runs `pnpm check`, builds the game and deploys it to GitHub Pages. See [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). It checks the engine out beside the game. Until the engine has a GitHub repository, its `APPARATUS_REPO_PLACEHOLDER` must be replaced (and a token added if that repository is private) before the workflow can run.

Built with [AssemblyScript](https://www.assemblyscript.org), [TypeScript](https://www.typescriptlang.org), [Vite](https://vite.dev), [Vitest](https://vitest.dev) and [oxlint](https://oxc.rs), on the apparatus engine.
