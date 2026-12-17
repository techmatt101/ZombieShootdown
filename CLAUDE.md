# Zombie Shootdown

2D top-down zombie shooter on an endless, procedurally generated, chunk-streamed world. The whole simulation is an **AssemblyScript engine compiled to WebAssembly** (`assembly/`). A thin TypeScript 7 + Vite 8 shell (`src/`) on the apparatus engine's client handles WebGPU rendering (latest Chrome only), the Canvas 2D HUD, input, audio and the chunk-painting worker. No runtime dependencies.

## Commands

```sh
pnpm dev          # the dev server (wasm built by the engine's plugin, unoptimised unless ZS_WASM_OPTIMIZE=3); ?dev boots the endless dev level, ?seed=<n> fixes the world seed
pnpm build        # typecheck, production build (the wasm built optimised and emitted as assets)
pnpm typecheck
pnpm lint         # oxlint over src/ and assembly/ (rules in .oxlintrc.json)
pnpm test         # AssemblyScript engine tests (as-test), then vitest shell tests
pnpm check        # typecheck + lint + all tests; run before committing
```

Both wasm modules are built by the engine's asc build (`apparatus`, linked from `../apparatus`): `wasmBuilds.ts` says how (asc's own Math, `incremental`/`stub` runtime, no bindings, `noAssert`, level 3), `vite.config.ts` hands them to the page and the chunk worker as `virtual:zs-engine-wasm` / `virtual:zs-worldgen-wasm` (`wasmUrl`), and under vitest `src/testing/engineWasm.ts` / `worldgenWasm.ts` build them instead. Builds are kept in the system's temporary folder by a hash of their sources. There is no `asconfig.json`: as-test takes `--noAssert` from `as-test.config.js`.

Press `` ` `` (backtick, or gamepad Back/View) in game to toggle the debug view; `debug: true` in `src/config.ts` starts it on and exposes `window.game` / `window.debug` (`DebugTool`: `noClip()`, `entityAt(x, y)`, `takeControl(id)`, `lighting(isOn)`, `movePlayerTo(x, y)`). The debug view shows the perf overlay (fps, update/render ms, chunks, entities, collision pairs, draw calls, light points), collision shapes, each light's rays and outline (cyan for sight, orange otherwise) and each zombie's view cone.

## Engine and client separation

The engine and the client are kept apart so the game can grow into multiplayer: a server can run the same `engine.wasm` headless (Node, Deno or any WebAssembly runtime) while clients only present the game.

- **The engine (`assembly/`) is the whole game:** world, entities, rules, AI, collision and the lighting maths. It has no graphics, DOM, audio, clock or randomness of its own; its only import is `env.abort`. It takes a seed, a mode, the screen size, and each step's input buffer and `dt`. It gives back HUD state, the event ring and, only when asked, frame buffers (`buildFrame`) and debug shapes (`buildDebug`). The same seed and the same inputs each step play the same game.
- **The client (`src/`) presents and controls it:** WebGPU rendering, textures, chunk painting in the worker, HUD, menus, input devices, sound and the loop's timing. It never decides game rules; it only turns input into the input buffer and the engine's output into pixels and sound.
- **Rules that keep this possible:**
  - Never use browser, GPU or OS APIs in `assembly/`. Anything the client needs goes out through exports, `EngineEvents` or frame buffers, never through calls back into JavaScript.
  - Randomness comes only from `Random` seeded from the game seed; time comes only from the `dt` passed to `step`.
  - Rendering output stays optional and read-only: building a frame must never change game state, so a server can skip it entirely.
  - Keep presentation-only work (painting chunk bitmaps, textures, normal maps, sound) in the client. The engine generates tile data, not images.
- **Towards multiplayer (not built yet):** the engine has one player and one `InputState`. Multiplayer would give each player their own input, player rig and sight light, let a server step the engine and send state and events, and let clients render what they receive.

## Entity / behaviour system

The engine keeps the original design: **entities are composed from components, never specialised by subclassing.** A zombie is not a `Zombie` class; it is an `Entity` that `spawnZombie` assembles from `AI`, `Movement`, `Collision`, `ShadowCaster`, `Material`, `SpriteAnimator`, `Health` and `Damage`. Inheritance is only used to give a role a shared shape (`Component`, `Behaviour`, `Brain`, `System`, the listener and factory bases, `Scene`, `GameLogic`), the way interfaces did in the TypeScript original.

### The pieces

- **`Entity`** (`core/Entity.ts`): a `kind`, a `pos` (`Point`: x, y, direction), a `geometry` (`Box`), an `active` flag and its components. `addComponent(c)` registers a component; `build()` reactivates them all; `update(dt)` updates the active ones in the order they were added; `reset()` resets them when the entity comes back out of a `Pool`; `release()` makes it inactive and available again.
- **`Component`**: owns one piece of state and the behaviour that changes it (`update`, `reset`, `drawDebug`). It knows only its own entity's shared objects (the `pos` it was given, sibling components passed to its constructor) and collaborators injected through its constructor (`TileMap`, `InputState`, `Camera`). It registers itself in `build()` by setting its field on the entity's `ComponentDirectory`.
- **`ComponentDirectory`**: one typed, nullable field per component kind (`entity.components.health`, `.collision`, …). Check with `isOn(entity, entity.components.x)` (entity active, component present and active) before using one, and use `!` only after that check.
- **Shared objects instead of copies.** Components that work on the same thing share the same object: an entity's `Movement`, `Collision` shape, `ShadowCaster` and `Light` all hold the entity's `pos`; the torch's `Light` and `LightCone` hold the player's `pos`, so the torch follows and aims with the player without any syncing code.
- **Behaviours** (`core/behaviours/`): how two entities affect each other. A `Behaviour<T>` is `dominant` (it acts) and/or `passive` (it reacts). Behaviour lists hold one named slot per kind of interaction: `CollisionBehaviourList` (`zombieDamage`, `playerDamage`) on every `Collision`, `InteractionBehaviourList` (`openDoor`) on `Interactor` and `Interactable`. When two entities touch or interact, matching slots are exchanged: `our.action(their)` when ours is dominant and theirs passive, and the other way round. So a bullet's `playerDamage` (dominant, from its `Damage`) hurts a zombie's `playerDamage` (passive, into its `Health`), and the player's `openDoor` (dominant, as the opener) toggles a door's `openDoor` (passive, its `Door`).
- **Listeners** replace event callbacks. A component that announces something keeps a list of listener objects: `HealthListener.onDeath`, `CollisionListener.onCollide`, `DoorListener.onToggled`, `WeaponListener.onFired`, `ChunkListener.onChunkLoaded/onChunkUnloaded`, `GameOverListener.onGameOver`. Wiring is a small named class next to the code that needs it (`BreakOnDeath`, `FreeBulletOnHit`, `TriggerFlash`, `PlayFiringAnimation`, `WaveZombieDied`).
- **Systems** (`core/systems/`): each is handed every entity once through `add(entity)` and keeps only the ones it cares about; `update(dt)` does the cross-entity work every frame. `Systems` runs them in order: `LogicSystem` (every entity's components), `LightingSystem` (lit lights that reach the view, at most `MAX_LIGHTS`), `CollisionSystem`, `InteractionSystem`, `RenderSystem` (z-sorted renderables), `AISystem` (a think budget).
- **Factories** (`core/factories/`): one function per entity type assembles its components, behaviours and listeners and calls `build()`. A `fit…` function places a pooled entity for reuse (`fitLamp`, `fitDoor`, `fitWallLight`).
- **Pools** (`lib/Pool.ts`): `Pool<Entity>` with a `PoolFactory` object that creates and adds new entities to the level. Released entities stay in every system's list and are skipped while inactive, so nothing is removed mid-frame.
- **Level and spawners** (`core/level/`): `TopDownLevel` owns the entity list, systems, chunks, tile map and camera. Spawners are `ChunkListener`s that place and remove doors, lamps and wall lights per chunk and remember their state across unloads.
- **Game logic** (`game/logic/`): a `GameLogic` per mode (`WaveLogic`, `AmbientLogic`) listens for deaths and chunks and keeps score; `DeadBodies` recycles corpses. It lives in the engine, not the client, so a headless server runs the same rules.

### Adding things

- **A new component:** a class extending `Component` with its state, constructor-injected collaborators, `update`/`reset`/`drawDebug` as needed, and `build()` setting a new field on `ComponentDirectory`. Add its test next to it.
- **A new kind of entity:** a factory function composing existing components; only add a component when no existing one fits. Add an `EntityKind` value for the debug view.
- **A new interaction between entities:** a `Behaviour<T>` subclass with `action`/`reaction`, a named slot on the relevant behaviour list (and a line in its `testAgainst`), set as dominant on one side and passive on the other in the factories.
- **Reacting to something:** add a listener class and register it with `on(...)`; do not reach into another entity's components from an unrelated system.
- **A new per-frame rule across entities:** a `System`, scheduled in `game/Game.ts` in the right order.

## Clean code practices

- **No comments** (including JSDoc and TODOs). Make intent readable through names: descriptive classes, methods and variables, named constants instead of magic numbers, small named methods.
- **Small classes with one job.** A component owns one piece of state; a system one cross-entity rule; a factory one entity type; a listener one reaction. If a class needs a long explanation, split it.
- **Composition over inheritance.** Build behaviour from components, behaviours and listeners. Subclass only an abstract role (`Component`, `Behaviour`, `Brain`, `System`, listener and factory bases). Never chain concrete classes.
- **Depend on what you are given.** Collaborators come through constructors (`TileMap`, `Camera`, `InputState`, sibling components). No module-level game state; the only globals are the wasm entry's current scene and per-module scratch buffers.
- **Tell, don't ask across entities.** Interactions go through behaviours and listeners, so the entity that owns the state changes it (`Door.toggle`, `Health.take`, `Lamp.break`).
- **Readable data shapes.** Value classes for values (`Vector`, `Point`, `Box`, `Circle`, `LightColour`, `LightCone`, `Texture`, `Polygon`), enums for closed sets (`EntityKind`, `CollisionLayer`, `ZIndexLayer`, `SpriteKind`), fluent setters for optional settings (`new Light(pos, radius).coloured(...).shining(cone)`).
- **Fail loudly in tests, not in code.** Guard nullable components with `isOn` or explicit `!== null` checks; do not swallow impossible states.
- **Consistent structure.** Fields, then constructor, then public methods, then private helpers. One exported class per file in `core/`, named after the file.

## Performance rules

Write all code to be as fast as possible. The game loop runs every frame, so per-frame cost matters most. The class design is kept cheap like this:

- **No per-frame allocation**, in AssemblyScript or TypeScript. Entities come from pools; scratch objects (`Vector`s, lists, polygons) are fields reused every frame; arrays are reused with `length = 0`. `Map`/`Set` are fine for state that grows with exploration (remembered doors, lamps, masks), off the per-frame path.
- **Use indexed `for` loops**: `for (let i = 0; i < items.length; i++)`, caching the array in a local, with `unchecked()` in hot AssemblyScript loops. In TypeScript do not use `for…of`, `forEach`, `map`, `filter`, `reduce`, `some`, `every` or `find*` on arrays; `for…of` over `Map`/`Set` is allowed off the per-frame path.
- **One crossing per frame.** The shell writes input into the engine's input buffer, calls `step(dt)` once, then reads everything else as typed-array views over wasm memory (`Engine` keeps one view per element type and indexes by pointer, so reading a frame allocates nothing). Never call into the engine per entity.
- **Cost must not grow with world size.** Query only what is near the player: chunks around the camera, `SpatialHash` neighbours, grid raycasts. Recompute cached results only when inputs change: a light's `LitArea` when it moves, turns or `TileMap.version` changes; fans re-upload only when the light field or light list changes; `RenderSystem` keeps its list z-sorted on insert instead of sorting every frame.
- **Measure changes** with the perf overlay before and after.

## Testing

- **Coverage:** every piece of game logic has unit tests next to it.
  - Engine: `assembly/foo/Bar.ts` → `assembly/foo/Bar.test.ts`, run by `as-test` (assemblyscript-unittest-framework, config in `as-test.config.js`). Test bodies are closures that cannot capture locals, so use module-level helpers; instead of mocks, subclass a listener or factory base to count calls, or assert on state.
  - Shell: `src/foo/Bar.ts` → `src/foo/Bar.test.ts`, run by vitest (limited to `src/` in `vite.config.ts`).
  - New logic gets tests; bug fixes get a test that fails without the fix.
- **Engine fixtures** live in `assembly/testing/`:
  - `chunksFromRows([...])` builds a `ChunkStreamer` from ASCII (`#` wall, `.` floor, `D` door, space rock), with corners and open floor like the generator; `generatedChunks(seed, radius)` / `generatedChunk(seed, cx, cy)` / `emptyChunk(cx, cy)`; `openRows`, `openRoom`, `tileCentre`.
  - `levelOn(chunks)` assembles a `TopDownLevel` with a `TileMap`, `Camera` and `Systems`.
  - `isInsidePolygon`, `seenPixels` for lighting tests; `Polygon.of([...])` builds polygons.
  - `new Game(seed, mode, ...)` runs the whole engine in tests.
- **Shell fixtures** live in `src/testing/`:
  - `fakeFrame({ sprites, lights, memory, ... })` lays out a `FrameData` in one buffer like wasm memory.
  - The engine's `apparatus/client/testing/drawLog` pins what a painter draws; its `fakeGpu` records passes, pipelines and draws.
  - `FixedCamera` is a `ViewCamera`; `recordingContext()` records 2D canvas calls; `FakeOffscreenCanvas` stands in for `OffscreenCanvas`; `fakeTileAtlas()`.
  - Tests run in Node with no DOM: stub browser globals per test with `vi.stubGlobal`, mock image loading with `vi.mock('…/lib/assets', …)`.
  - `src/engine/Engine.test.ts` loads the real `engine.wasm` (built by `src/testing/engineWasm.ts`) as an end-to-end check of the boundary.

## Language notes

- **TypeScript:** strict; `#private` fields (not `private`); `import type` for type-only imports; ES modules; plain exported functions instead of static-only classes.
- **AssemblyScript:** explicit `i32`/`u32`/`f64`/`f32` types; `<f64>x` casts; `===` for comparisons; `private` fields (no `#private`); no `import type`; no closures that capture variables (use a listener or factory object); nullable fields need a `!== null` check before use; a field assigned after `this` is passed on in a constructor is declared `field!: Type`. `.oxlintrc.json` turns the TypeScript-only rules off for `assembly/`.
- **Constants shared across the boundary** (texture ids, event types, input fields, sprite kinds, buffer layouts) are defined in both `assembly/` and `src/engine/` (`FrameData.ts` for the frame layout); change both together. Tests on each side pin the layouts.

## Architecture

### Engine (`assembly/`)

`engine.ts` is the wasm entry: `init(seed, mode, screenCentreX, screenCentreY)` builds a `Game` (or a `BunnyTesterGame`), `step(dt)` (dt in 100 ms units, capped at 1) reads the input buffer and updates it, and the rest exposes HUD state, camera values, the event ring, frame and debug buffers, stats and debug control.

- `game/`: `Scene` (input, events, camera, render system, optional chunks/lighting/memory), `Game` (composes the level, systems, spawners, logic and the player rig; per frame: stream chunks, run systems, follow with the camera, refresh light polygons), `BunnyTesterGame` (box bunnies, no world), `EngineEvents` (ring of `CHUNK_LOADED`, `CHUNK_UNLOADED`, `WAVE_STARTED`, `GAME_OVER`), `logic/` (`WaveLogic`: `trunc(wave × 1.5 + 3)` zombies off screen, +10 per kill, +100 per wave, zombies in unloading chunks recycled; `AmbientLogic`: zombies from each chunk's spawns, killed spawns never return; `DeadBodies`: 64 recycled corpses).
- `core/`: the entity/behaviour system above.
  - `components/`: `Movement`, `Collision` (circle, box or point; layer and mask: `PLAYER`, `ENEMY`, `PROJECTILE`, `PROP`; a pair only interacts when each mask includes the other's layer), `Health`, `Damage`, `Light` (+ `LitArea` cache), `Flicker`, `Lamp`, `MuzzleFlash`, `Material`, `SpriteAnimator`, `ShadowCaster`, `Door` (writes its tiles into the `TileMap`, so collision, bullets, sight and light all respect it; closing moves the opener out of the doorway), `Interactor`, `Interactable`, `InputControl`, `Pointer`, `Gun`, `WeaponHolder`, `AI`.
  - `ai/ZombieAI`: sight cone, line of sight, search the last seen spot, wander; `animation/SpriteAnimation`; `factories/` (player with a sight light and an old-bulb torch cone, zombies, dead zombies, bullets, gun, muzzle flash, lamps, wall lights, doors, pointer, bunnies); `level/` (`Level`, `TopDownLevel`, `DoorSpawner`, `LampSpawner`, `WallLightSpawner`).
  - `render/`: `textures.ts` (fixed texture ids shared with the shell, sheet sizes registered by it), `FrameBuilder` (builds each frame's GPU input in place: 16-float sprite instances with a run table (texture id, normals flag, kind, first, count) in z order, emissive eyes last, chunk bitmaps once the shell marks them ready; 20-float lights with cone cosines; fans; caster shadows for every non-sight light; remembered chunks in view), `DebugShapes` (what components draw in the debug view).
- `world/`: infrastructure only, no game rules.
  - `generateChunk.ts`: a pure function of `(seed, cx, cy)` producing a 16×16 tile chunk: rooms, corridors, doorway openings, doors, zombie spawns, lamp spawns and wall light spawns, each from their own random stream. Shared chunk edges get deterministic openings, so chunks line up without seeing each other.
  - `Chunk` (tiles, wall corners, open floor, spawns, doors, GPU slot), `ChunkStreamer` (loads chunks around the camera nearest first, unloads beyond the margin, tells its `ChunkListener`s, pools `Chunk` objects), `TileMap` (`tileAt`, `isSolidTile`, `setTile`, `version`, DDA `raycast`, `hasLineOfSight`, open-floor queries, `spawnPoint`), `random.ts`.
- `lighting/`: `visibility.ts` (visibility polygon from grid raycasts at nearby wall corners; `cornerSight` decides each corner's rays: hidden, faced or grazed; 24 rim rays, or for cones only rays inside the arc), `LightField` (recomputes a light's `LitArea` only when needed and reveals map memory for sight lights), `MapMemory` (a low-res mask per chunk, kept while unloaded), `Polygon`, `fillPolygon`, `casterShadow`, `fanTriangles`.
- `lib/`: `Vector`, `Point`, `Box`, `Circle`, `overlap.ts` (relationships between shapes as pure functions writing into a caller-owned scratch `Vector`), `Camera`, `Pool`, `SpatialHash`, `InputState`, `Texture`.

### Shell (`src/`)

- `engine/`:
  - `Engine.ts`: loads `engine.wasm` (`virtual:zs-engine-wasm`, compiled once by `core/wasmModule.ts`), wraps exports, input and events, and `readFrame()` returning a reused `FrameData` (pointers turned into view offsets). Each game gets a fresh instance, so restarts start clean.
  - `ChunkBitmaps.ts`: on `CHUNK_LOADED` asks the worker (`workers/worldgen.ts`, running `assembly/worldgen.ts`) to paint the chunk's colour and normal-map bitmaps (`world/renderChunk.ts`); hands them to the executor (`executor.hold`) under the slot's texture id only if the engine confirms the slot still holds that chunk; lets go of them on `CHUNK_UNLOADED`, and asks for every chunk again when a lost device drops what it held.
  - `EngineCamera.ts`: the engine's camera as a `ViewCamera` for input, the crosshair and the debug view.
  - `FrameData.ts`: the frame buffers' layout, read as typed-array views over wasm memory.
- The page runs on the apparatus engine (`../apparatus`, imported as `apparatus/<path>`): its `GameShell` (loop, input, renderer), its WebGPU draw list and executor, its picture pipeline and paint worker, and its `lighting/` module.
  - `client/shell/`: `zsShell.ts` opens the shell (a fixed 1200×650 view, a black background, the paint worker in `workers/paint.ts`) and installs `HdrLighting` with ZS's taste (`LIGHTING_TASTE`); the shell waits for every sprite picture before a game plays (`waitsForPictures`; `EngineHost` says every described sprite ahead once). `EngineHost` is the shell's host: `step` runs the engine once between what the game does around it, `frame` shows `engine.readFrame()` as a `ZsFrame`. `ZsInput` / `ZsControls` keep ZS's own `InputHandler` behind the shell's input.
  - `client/art/`: `gameSprites.ts` describes every texture id to the picture pipeline and tells the engine the sheet sizes (sheets from `public/assets/img`, with `_n` normal maps and `_e` emissive maps as companion planes); `zsArt.ts` is ZS's art painted in the worker (lanterns, sconces, doors, the flash glow, and sheets whose normal maps are worked out by `lib/spriteNormals.ts`).
  - `client/render/`: `FramePainter` turns a `FrameData` into the draw list: the light step, the scene sprites by the lit look (`SCENE_IN_SIGHT` by the in-sight look), the composite, then the additive sprites. `SpritePictures` maps texture ids to pictures (held chunk bitmaps included; `NO_TEXTURE` is one white pixel); `MaskPictures` keeps map-memory masks as R8 data pictures read straight from wasm memory by id and version, let go of after 300 unused frames; `EngineLightFrame` is the frame's lights as the lighting module's `LightFrame`.
  - `HdrLighting` (apparatus `lighting/client/`) draws what ZS's own renderer drew:
    1. **Light pass:** every light into two `rgba16float` targets, so overlapping lights add past 1. Per light, the `shadow` pipeline marks its shadow triangles in a `stencil8` buffer with the light's number, then `brightness` draws its fan only where the stencil is not that number, so overlapping shadows never darken twice. `light`: rgb = colour × falloff × cone; a = in view (sight lights only). `glow`: rgb = glow colour; a = explored (map memory).
    2. **Blur:** two half-resolution passes, radius growing with distance from the player (`nearShadowSoftness` → `farShadowSoftness` over `softestShadowDistance`).
    3. **Scene:** sprites; `SCENE_IN_SIGHT` sprites (zombies) fade by the soft sight channel.
    4. **Composite (`shade`):** tone-maps `explored × (rememberedBrightness + light × visibility)` with `pow(1 - exp(-lighting × exposure), contrast) × brightestLighting` and doubles it back; then glow and additive sprites (`ADDITIVE_IN_SIGHT` eyes only where the zombie is in view).
  - **Normal maps:** `<sprite>_n.png` (player, zombie, `tiles_n.png`) or generated by `lib/spriteNormals.ts`; the lit look shades each normal per light (`lightHeight`, `normalMapStrength`). **Emissive:** `<sprite>_e.png` (zombie eyes).
  - **Lighting switch:** `game.isLit = false` (or `debug.lighting(false)`) draws every sprite unlit, with no light pass or composite.
- `client/`: `Game` (load tasks, then the shell's frame: input → step → events → paint → HUD; end and dispose), `BunnyTesterGame` (sprite and collision stress test behind Options), HUD and menus (`interfaces/`), `Crosshair`, `DebugView`, `PerfOverlay`, `DebugTool`.
- **Game lifecycle:** every DOM/window listener a game adds must pass `{ signal: game.signal }`. `Game.end()` (player died) freezes the game and shows the game-over screen. `Game.dispose()` (restart, main menu) aborts listeners, stops sound, terminates the chunk and paint workers and disposes the shell, freeing GPU resources.
