# Zombie Shootdown

2D top-down zombie shooter on an endless, procedurally generated, chunk-streamed world, built on the **apparatus** engine (`../apparatus`, linked as `link:../apparatus` and imported only as `apparatus/<path>`). The game's rules (`src/sim/`, `src/contract/`) are written in the engine's **dialect**, TypeScript that AssemblyScript 0.28 also compiles: the page runs them as WebAssembly, and the tests run them as TypeScript. The page (`src/client/`) is TypeScript 7 + Vite 8 on the engine's `GameShell`: WebGPU rendering (latest Chrome only), an HTML HUD and menus, input, sound and the paint worker. No runtime dependencies.

## Commands

```sh
pnpm dev          # the dev server (the sim's wasm built by the engine's plugin, unoptimised unless ZS_WASM_OPTIMIZE=3)
pnpm build        # typecheck, production build (the wasm built optimised and emitted as an asset)
pnpm typecheck
pnpm lint         # oxlint over src/ (rules in .oxlintrc.json, the dialect's rules from tools/lint/dialectPlugin.ts)
pnpm check:asc    # asc compiles every file of src/sim and src/contract (tools/checkAsc.ts)
pnpm test         # vitest
pnpm check        # typecheck + lint + check:asc + tests; run before committing
```

URL options: `?dev` boots the endless dev level, `?seed=<n>` fixes the world seed, `?sim=typescript` runs the sim as TypeScript on the page instead of WebAssembly (the same rules). `lighting-tiers.html` (dev server only) shows the engine's two lighting tiers on the same lights.

The sim's wasm is built by the engine's asc build: `wasmBuilds.ts` says how (`src/sim/host/zsEntry.ts`, the engine's Math, the `incremental` runtime, no bindings, `noAssert`), `vite.config.ts` hands it to the page as `virtual:zs-sim-wasm` (`wasmUrl`), and under vitest `src/testing/simWasm.ts` builds it instead. Builds are kept in the system's temporary folder by a hash of every source they could read, the engine's included.

Press `` ` `` (backtick, or gamepad Back/View) in game to toggle the debug view; `debug: true` in `src/config.ts` (on in dev) starts it on and exposes `window.game` / `window.debug` (`DebugTool`: `noClip()`, `entityAt(x, y)`, `takeControl(id)`, `lighting(isOn)`, `movePlayerTo(x, y)`). The debug view is the engine's `DebugOverlay`: collision shapes (yellow while touching), each light's rays and outline (cyan for sight, orange otherwise), each zombie's view cone and what it is after, and, on its screen layer, the perf readout from the shell's `HitchMeter` (fps, step, paint and frame ms, and ZombieShootdown's counters: entities, chunks, chunks pending, collision pairs, draw calls, light points). Ctrl-click an entity to name it in the HUD.

## The sim and the page

The sim and the page are kept apart so the game can grow into multiplayer: a server can run the same wasm headless while clients only present the game.

- **The sim (`src/sim/`) is the whole game:** world, entities, rules, AI, collision and the lighting maths. It has no graphics, DOM, audio, clock or randomness of its own. The wasm imports only `env.abort` and the browser's Math: `Math.cos`, `sin`, `tan`, `asin`, `atan2`, `exp`, `pow` and `hypot` (the engine's Math in the dialect calls these, so the wasm and the TypeScript run compute the same numbers to the bit; `WasmZsSim.ts` hands them over). It takes a seed, a mode, the screen centre, and each step's input and `dt` (in 100 ms units, capped at 1). It gives back HUD numbers, events, chunk events and, only when asked, the frame (`buildFrame`) and the debug shapes (`buildDebug`). The same seed and the same inputs each step play the same game.
- **The page (`src/client/`) presents and controls it:** WebGPU rendering, pictures, floors painted in the worker, HUD, menus, input devices, sound and the loop's timing. It never decides game rules; it turns input into the sim's input frame and the sim's output into pixels and sound.
- **Rules that keep this possible:**
  - Never use browser, GPU or OS APIs in `src/sim/` or `src/contract/`. Anything the page needs goes out through the entry's exports, events or frame records, never through calls back into JavaScript.
  - Randomness comes only from the engine's seeded random, seeded from the game seed; time comes only from the `dt` passed to `step`.
  - Building a frame or the debug view must never change game state (the `frameIsPure` test, "building a frame changes nothing"), so a server can skip it.
  - Keep presentation-only work (painting floors, textures, normal maps, sound) on the page. The sim generates tile data, not images; the paint worker generates a chunk's tiles again with the same `generateChunk` to paint its floor.
- **One interface, two builds.** `client/sim/ZsSim.ts` is what the page asks of the sim; `WasmZsSim` runs the wasm (its records read in place over wasm memory with the engine's `InPlace`), `LocalZsSim` runs the same rules as TypeScript. The differential test proves they agree step by step.

## Entity / behaviour system

The engine's: **entities are composed from components, never specialised by subclassing.** A zombie is an `Entity` that `sim/entities/zombies.ts` assembles from the engine's `AI`, `Movement`, `Collision`, `Material`, the lighting module's `ShadowCaster`, the animation module's `SpriteAnimator` and the combat module's `Health` and `Damage`.

- **Engine pieces** (`apparatus/sim/core`, `sim/doors`, `sim/world`, `sim/geometry`, `sim/util`, and the modules `lighting/sim`, `combat/sim`, `animation/sim`, `masks/sim`, `mapgen/sim`): `Entity`, `Component`, `ComponentDirectory`, the systems, `TopDownLevel`, `ChunkStreamer`, `TileMap`, `Door` and `DoorSpawner`, `Pool`, `Signal`, `Camera`, `Light`, `LightField`, `LightingSystem`, `LightFrameBuilder`, `ChunkMasks`. Their README is the reference.
- **The game's slots.** ZombieShootdown's own components and the modules' sit in `ZsSlots` (`sim/ZsSlots.ts`, a `GameSlots` implementing `CombatSlots`, `AnimationSlots` and `LightSlots`): each goes in through `components.toGameSlot(this)` from its `build`, and is read with `ZS_SLOTS.of(entity.components)`. Check a component is there and on before using it.
- **ZombieShootdown's components** (`sim/components/`): `Gun`, `WeaponHolder`, `Pointer`, `PlayerControl`, `InteractKey`, `Lamp`, `MuzzleFlash`, `Appearance`. Its mind is `sim/ai/ZombieAI` (sight cone, line of sight, searching the last seen spot, wandering).
- **Behaviours** are how two entities affect each other: a dominant side acts, a passive side reacts (the combat module's `DamageCollisionBehaviour` for hurting by touch; the engine's interaction behaviour for opening doors).
- **Signals** replace event callbacks: a component that announces something keeps a `Signal` of listener objects (deaths, collisions, doors toggled, shots fired, chunks loaded and unloaded, game over).
- **Systems** run in `ZsGame`'s order: `LogicSystem`, `LightingSystem`, `CollisionSystem`, `InteractionSystem`, `DrawOrderSystem`, `AISystem`. Order is behaviour: never change it.
- **Factories** (`sim/entities/`): one function per entity type assembles its components, behaviours and listeners and calls `build()`; a `fit…` function places a pooled entity for reuse.
- **Spawners** (`sim/level/`): lamps, wall lights and doors placed per chunk as it loads and remembered across unloads.
- **Game logic** (`sim/logic/`): a `GameLogic` per mode (`WaveLogic`: `trunc(wave × 1.5 + 3)` zombies off screen, +10 per kill, +100 per wave; `AmbientLogic`: zombies from each chunk's spawns, killed spawns never return); `DeadBodies` recycles corpses.

### Adding things

- **A new component:** a class extending the engine's `Component`, with its state, collaborators through its constructor, `update`/`reset`/`drawDebug` as needed, and `build()` putting it in its slot (a field on `ZsSlots` and a line in `take`). Its test beside it.
- **A new kind of entity:** a factory function composing existing components, and a `ZsKind` value for the debug view.
- **Reacting to something:** a listener on the right `Signal`; never reach into another entity's components from an unrelated system.
- **A record crossing to the page:** a layout in `src/contract/` (`frame/zsFrameLayout.ts`, `ZsHud.ts`, `ZsSpriteRecord.ts`), written by the sim's frame builders and read in place by `client/sim/`, and an export in `zsEntry.ts`. Tests on both sides pin the layouts.

## The dialect

`src/sim/**` and `src/contract/**` are compiled by asc as well as TypeScript (the engine's README, "The dialect"). In short: `private field`, not `#field`, and no `import type`; every field, parameter and return typed (`i32` for a count or an index); no closures over `this` or a local (a small named class plays the role); indexed loops, `findIndex`, and the engine's `sortStably`; no `?.`, `??`, `undefined`, unions, tuples, `Record`, destructuring, spread, `try`, `typeof`, `JSON` or `Math.random`; `null` tested `!== null` in a local; a field assigned after `this` is passed on in a constructor is declared `field! : Type`; a record that crosses to the page is a plain class with no base. `pnpm check:asc` compiles every file whole with asc and `pnpm lint` runs the dialect's rules on these folders only; the page's code is plain TypeScript.

## Clean code practices

- **No comments** (including JSDoc and TODOs). Make intent readable through names: descriptive classes, methods and variables, named constants instead of magic numbers, small named methods.
- **Small classes with one job.** A component owns one piece of state; a system one cross-entity rule; a factory one entity type; a listener one reaction.
- **Composition over inheritance.** Subclass only an abstract role (`Component`, a behaviour, a mind, a system, a listener or factory base). Never chain concrete classes.
- **Depend on what you are given.** Collaborators come through constructors. No module-level game state; the only globals are the wasm entry's current game and per-module scratch buffers.
- **Tell, don't ask across entities.** Interactions go through behaviours and listeners, so the entity that owns the state changes it.
- **Consistent structure.** Fields, then constructor, then public methods, then private helpers.

## Performance rules

- **No per-frame allocation**, in the sim or on the page. Entities come from pools; scratch objects are fields reused every frame; arrays are reused with `length = 0`. `Map`/`Set` are fine for state that grows with exploration, off the per-frame path.
- **Use indexed `for` loops**: `for (let i = 0; i < items.length; i++)`, caching the array in a local. No `for…of`, `forEach`, `map`, `filter`, `reduce`, `some`, `every` or `find*` on arrays; `for…of` over `Map`/`Set` is allowed off the per-frame path.
- **A few crossings per frame, never one per entity.** The page sets the stick, the aim and each action, calls `step(dt)`, asks for the frame, then reads everything as views over wasm memory.
- **Cost must not grow with world size.** Query only what is near the player; recompute cached results only when their inputs change (a light's polygon when it moves, turns or the tile map's version moves on).
- **Measure changes** with the perf readout before and after.

## Testing and guards

- **Every piece of game logic has unit tests next to it** (`src/foo/Bar.ts` → `src/foo/Bar.test.ts`, vitest). The sim's tests run it as TypeScript. New logic gets tests; bug fixes get a test that fails without the fix.
- **Sim fixtures** (`src/sim/testing/zsFixtures.ts`): `chunksFromRows([...])` builds chunks from ASCII (`#` wall, `.` floor, `D` door, space rock), `generatedChunks(seed, radius)`, `generatedChunk(seed, cx, cy)`, `openRows`, `openRoom`, `tileCentre`, `levelOn(chunks)`, `activeOf`, `countOf`. `new ZsGame(seed, mode, ...)` runs the whole game in tests.
- **Page fixtures** (`src/testing/`): `recordingContext()` and `FakeOffscreenCanvas` for 2D painting, `fakeTileAtlas()`, the wasm built for tests (`simWasm.ts`). The engine's `apparatus/client/testing/drawLog` pins what a painter draws, and its `fakeGpu` records passes and draws. Tests run in Node with no DOM: stub browser globals per test with `vi.stubGlobal`.
- **The guards**, which no change may move unless it means to (and says so in its commit); never regenerate or edit one to make it pass:
  - `pnpm check` and `pnpm build`.
  - The differential test (`client/sim/simDifferential.test.ts`): the wasm and the TypeScript sim play the same scripted game in both modes, every frame, light frame, debug shape and event alike (600 steps; `ZS_DIFFERENTIAL_STEPS=<n>` for longer).
  - `frameIsPure` (the same file): building the frame and the debug view every step plays the same game as building them now and then.
  - The generation golden (`sim/world/generation-golden.json`, held by `generationGolden.test.ts` and `generateChunkWasm.test.ts`): every chunk of six seeds, hashed byte for byte as the original AssemblyScript generator made them, by the TypeScript and by both asc builds.
- **The capture tool**, for anything drawn: `../ZombieShootdown-baseline/capture/capture.mjs --out <folder> [--against <earlier run>] [--url <dev server>] [--chrome-port <n>] [--only a,b] [--sim typescript]` drives a headless, muted Chrome through 13 scenes (menu, arcade start, dev level lamps, a corridor of zombies, zombies in the dark, a muzzle flash, a door shut and open, a lamp shot out, map memory, the debug view, lighting off, the bunny bench) and compares each to the pixel. The baseline (`../ZombieShootdown-baseline/`, outside git: `shots/run1`, the pre-port game's captures, and `NOTES.txt`) is what the port is held to. Against it, today: menu 23,226 px (the Bunny Bench button), debug-view about 8,700 px (anti-aliasing and the readout's lines), map-memory about 2,200 px, every other scene under 600 px (sampling ties). Start the dev server on a port of your own and kill it and the browser when done.

## Language notes

- **TypeScript on the page:** strict; `#private` fields (not `private`); `import type` for type-only imports; ES modules; plain exported functions instead of static-only classes; `try`/`catch` is fine. The sim and the contract follow the dialect instead (`private`, plain imports).
- **Constants shared across the edge** (texture ids, events, input actions, HUD and frame layouts) live once in `src/contract/`, which both the sim and the page import.

## Architecture

### Sim (`src/sim/`, `src/contract/`)

- `host/zsEntry.ts`: the wasm entry. `init(seed, mode, screenCentreX, screenCentreY)` builds a `ZsGame`; `setStick`, `setAim`, `setHeld` and `step(dt)` play it; `buildFrame`, `buildDebug` and the record getters give the frame, HUD, light frame, map memory, events and chunk events; `entityAt`, `entityKind`, `setNoClip`, `movePlayerTo` and `takeControl` serve the debug tool.
- `ZsGame`: the level, systems, spawners, logic and the player rig; per step: take input, stream chunks, run the systems, follow with the camera, update the light field.
- `world/`: `generateChunk` (a pure function of `(seed, cx, cy)`: a 16×16 tile chunk with rooms, corridors, openings both neighbours agree on, doors, and zombie, lamp and wall light spawns, each from its own random stream, on the engine's `mapgen` kernels), `ZsChunkFloor`, `generateChunkWasm` (the generator's own wasm entry, for the golden's asc builds).
- `frame/`: `ZsFrameBuilder` and `ZsSpriteBuilder` write the frame records (sprites in draw order, floors in view, the light frame through the lighting module's `LightFrameBuilder`, the masks of remembered chunks).

### Page (`src/client/`)

- `apparatus/ApparatusGame.ts`: a game on the shell. It loads the sim, opens the shell (`shell/zsShell.ts`: a fixed 1200×650 view, a black background, the paint worker in `workers/paint.ts`, `HdrLighting` with ZombieShootdown's taste), loads keyboard and mouse, gamepad and touch on the engine's `InputHandler` over `ZsPageInputFrame` (the sim's input frame, plus zoom and the debug toggle, numbered apart), registers the painter, shows the debug view, counts its readout into the shell's `HitchMeter`, and plays. `ZsSimHost` is the shell's host; `ZsSimPainter` turns a `ZsSimFrame` into the draw list: floors, the light step, the scene sprites by the lit look (zombies by the in-sight look), the composite, the additive sprites, then the crosshair in screen space, never darkened by the light. `ZsFloors` asks the paint worker for each chunk's floor (colours and normals).
- `art/`: `gameSprites.ts` describes every texture to the picture pipeline (sheets from `public/assets/img`, `_n` normal maps and `_e` emissive maps as companion planes); `zsArt.ts` and `zsFloorArt.ts` are the art painted in the worker (lanterns, sconces, doors, the flash glow, floors; normals worked out by `lib/spriteNormals.ts` where a sheet has none).
- `render/`: `SpritePictures` (texture ids to pictures), `MaskPictures` (map-memory masks as R8 data pictures read straight from the sim's memory by id and version).
- `interfaces/`: the HTML HUD (`#hud`: health, score, wave, the door prompt, the selected entity) and the menus. **Options** opens the options screen, whose Lighting switch is remembered (`settings.ts`) and used by each game started; its other buttons are placeholders.
- `bench/BunnyBench.ts`: ZombieShootdown's entry to the engine's bench (`apparatus/bench/`) with the bunny picture, from the menu's Bunny Bench button.
- `zsSound.ts`: the ambient track as the main music of the engine's `AudioMixer`, suspended with the game, and only when `Config.sound` is on (it is off).
- **Game lifecycle:** every DOM or window listener a game adds passes `{ signal: game.signal }`. `end()` (the player died) freezes the game and shows the game-over screen. `dispose()` (restart, main menu) aborts listeners, suspends the sound and disposes the shell, freeing GPU resources and the worker.
