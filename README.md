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

| Action                | Keyboard / mouse         | Gamepad           |
|-----------------------|--------------------------|-------------------|
| Move                  | `W` `A` `S` `D` / arrows | Left stick        |
| Aim                   | Mouse                    | Right stick       |
| Shoot                 | Left click / `Space`     | Right trigger     |
| Open doors            | `E` / right click        | `A`               |
| Zoom                  | `+` / `-`                |                   |
| Menu                  | `Esc`                    |                   |
| Toggle debug view     | `` ` `` (backtick)       | Back / View       |

### Modes

- **Arcade**: wave-based survival with score.
- **Dev Level**: an endless sandbox with zombies wandering around. Good for exploring the world and lighting.

## Features

- **Endless procedural world**: rooms, corridors and doors are generated in 16×16 tile chunks from a seed. They stream in around you, a web worker paints them, and they come back identical when you return.
- **Dynamic 2D lighting**: a cone-shaped torch, coloured lamps and wall lights, muzzle flashes, line-of-sight visibility polygons, soft shadows cast by bodies, normal-mapped sprites and a tone-mapped high-contrast composite.
- **Fog of war**: map memory reveals what you've seen and keeps it dimly drawn.
- **WebAssembly engine**: the whole simulation (world, entities, collision, AI, lighting, map memory) is AssemblyScript compiled to WebAssembly. It is data-oriented, allocates nothing per frame, and writes the GPU's buffers straight into its own memory.
- **Hand-written WebGPU renderer**: instanced sprite batching, float light buffers, stencil shadow volumes, distance-scaled blur. No game engine and no runtime dependencies.

## Development

Requires Node 22.12+, [pnpm](https://pnpm.io), and the apparatus engine checked out beside this folder (`../apparatus`, linked as a dev dependency: its asc build makes both wasm modules).

```sh
pnpm install
pnpm dev          # the dev server with hot reload (ZS_WASM_OPTIMIZE=3 for the shipped wasm)
pnpm build        # typecheck, production build to dist/
pnpm preview      # serve the production build
pnpm test         # engine tests (AssemblyScript) then shell tests (vitest)
pnpm lint         # oxlint over src/ and assembly/
pnpm check        # typecheck + lint + all tests (run before committing)
```

Dev URL options:

- `?dev` boots straight into the Dev Level.
- `?seed=<n>` fixes the world seed.

In dev builds the debug view starts on. It shows a perf overlay (fps, frame timings, chunks, entities, draw calls), collision boxes and light rays, and exposes `window.game` / `window.debug`. Game settings and key bindings live in `src/config.ts`.

### Project layout

| Path | What's there |
|------|--------------|
| `assembly/`                | The engine, in AssemblyScript: world, entities, systems, lighting, game modes, frame output, with `*.test.ts` beside each module |
| `assembly/engine.ts`       | The engine's WebAssembly exports: start, step, input, HUD state, events and frame buffers                 |
| `assembly/worldgen.ts`     | The chunk generator's WebAssembly exports, used by the worker that paints chunk bitmaps                   |
| `src/engine/`              | Loads the engine, its texture registry, chunk bitmaps and the camera view the shell reads                 |
| `src/core/render/`         | WebGPU renderer and shaders (`gpu/shaders/*.wgsl`), painting the engine's frame buffers                   |
| `src/client/`              | Game shell, HUD, menus, debug view, perf overlay                                                          |
| `src/world/`, `src/workers/` | Chunk bitmap painting in a worker                                                                       |
| `src/testing/`             | Shared shell test fixtures (fake GPU, fake frames, recording canvas, fixed camera)                        |
| `public/assets/` | Images (with `_n` normal maps and `_e` emissive maps), audio, fonts |

[`CLAUDE.md`](CLAUDE.md) covers the architecture and the performance and code-style rules in depth.

### Deployment

Every push to `master` runs `pnpm check`, builds the game and deploys it to GitHub Pages. See [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

Built with [AssemblyScript](https://www.assemblyscript.org), [TypeScript](https://www.typescriptlang.org), [Vite](https://vite.dev), [Vitest](https://vitest.dev), [assemblyscript-unittest-framework](https://github.com/wasm-ecosystem/assemblyscript-unittest-framework) and [oxlint](https://oxc.rs).
