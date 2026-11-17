# Zombie Shootdown

2D top-down zombie shooter on an endless, procedurally generated, chunk-streamed world. The whole simulation is an **AssemblyScript engine compiled to WebAssembly** (`assembly/`). A thin TypeScript 7 + Vite 8 shell (`src/`) handles WebGPU rendering (latest Chrome only), the Canvas 2D HUD, input, audio and the chunk-painting worker. No runtime dependencies.

## Commands

```sh
pnpm dev          # build the wasm, then the dev server; ?dev boots the endless dev level, ?seed=<n> fixes the world seed
pnpm build        # build the wasm, typecheck, production build
pnpm build:wasm   # assembly/engine.ts -> src/engine/wasm/engine.wasm, assembly/worldgen.ts -> src/world/wasm/generateChunk.wasm
pnpm typecheck
pnpm lint         # oxlint over src/ and assembly/ (rules in .oxlintrc.json)
pnpm test         # AssemblyScript engine tests (as-test), then vitest shell tests
pnpm check        # wasm build + typecheck + lint + all tests; run before committing
```

The `.wasm` outputs are gitignored and rebuilt by every script above.

Press `` ` `` (backtick, or gamepad Back/View) in game to toggle the debug view; `debug: true` in `src/config.ts` starts it on and exposes `window.game` / `window.debug` (`DebugTool`: `noClip()`, `entityAt(x, y)`, `takeControl(id)`). The debug view shows the perf overlay (fps, update/render ms, chunks, entities, collision pairs, draw calls, light points), collision shapes, each light's rays and outline (cyan for sight, orange otherwise) and each zombie's view cone.

## Performance rules

Write all code to be as fast as possible. The game loop runs every frame, so per-frame cost matters most.

- **Data-oriented engine.** Entities are integer ids. Component state lives in flat `StaticArray` columns indexed by id (`entities/components.ts`). Systems loop `0..entityBound()` and check component bits with `isOn(id, BITS)`. Do not add per-entity objects.
- **No per-frame allocation**, in AssemblyScript or TypeScript. Use module-level scratch arrays and fixed capacities (`MAX_ENTITIES`, `MAX_CHUNKS`, `MAX_LIGHTS`). Growable buffers (light polygons, fans, shadows, debug shapes) only reallocate when they outgrow their capacity. `Map`/`Set` are fine for state that grows with exploration (remembered doors, lamps, masks), off the per-frame path.
- **Use `unchecked()`** on array access in hot engine loops.
- **Use indexed `for` loops** in TypeScript: `for (let i = 0; i < items.length; i++)`. Do not use `for…of`, `forEach`, `map`, `filter`, `reduce`, `some`, `every` or `find*` on arrays. `for…of` over `Map`/`Set` is allowed off the per-frame path. Cache hot arrays and `#private` fields in a local before looping.
- **One crossing per frame.** The shell writes input into the engine's input buffer, calls `step(dt)` once, then reads everything else as typed-array views over wasm memory (`Engine` keeps one view per element type and indexes by pointer, so reading a frame allocates nothing). Never call into the engine per entity.
- **Cost must not grow with world size.** Query only what is near the player: chunks around the camera, `spatialHash` neighbours, grid raycasts. Recompute cached results only when inputs change (light polygons recompute when the light moves, turns or `tileMapVersion()` changes; fans re-upload only when `fansVersion()` changes).
- **Measure changes** with the perf overlay before and after.

## Testing

- **Coverage:** every piece of game logic has unit tests next to it.
  - Engine: `assembly/foo/Bar.ts` → `assembly/foo/Bar.test.ts`, run by `as-test` (assemblyscript-unittest-framework, config in `as-test.config.js`). Test bodies are closures that cannot capture locals, so use module-level helpers and state.
  - Shell: `src/foo/Bar.ts` → `src/foo/Bar.test.ts`, run by vitest (limited to `src/` in `vite.config.ts`).
  - New logic gets tests; bug fixes get a test that fails without the fix.
- **Engine fixtures** live in `assembly/testing/`:
  - `loadRows([...])` builds a tile world from ASCII (`#` wall, `.` floor, `D` door, space rock), with corners and open floor like the generator.
  - `loadGenerated(seed, radius)` loads chunks from the real generator.
  - `freshLevel(rows, mode)` resets every engine module and loads rows; `openRoom(size)` makes a walled room.
  - `polygonOf`, `isInsidePolygon`, `seenPixels`, `openRows` for lighting tests.
  - `game/session.ts` `startSession` / `stepSession` run the whole engine in tests.
- **Shell fixtures** live in `src/testing/`:
  - `fakeFrame({ sprites, lights, memory, ... })` lays out a `FrameData` in one buffer like wasm memory; `FakeTextures` is a `TextureLookup`.
  - `fakeGpu()` records render passes, pipelines and draws; call `stubGpuGlobals()` first.
  - `FixedCamera` is a `ViewCamera`; `recordingContext()` records 2D canvas calls; `FakeOffscreenCanvas` stands in for `OffscreenCanvas`; `fakeTileAtlas()`.
  - Tests run in Node with no DOM: stub browser globals per test with `vi.stubGlobal`, mock image loading with `vi.mock('…/lib/assets', …)`.
  - `src/engine/Engine.test.ts` loads the real `engine.wasm` (Vite `?init`) as an end-to-end check of the boundary.

## Code style

- **No comments** (including JSDoc and TODOs). Make intent readable through names: descriptive variables, named constants instead of magic numbers, small named functions.
- **TypeScript:** strict; `#private` fields (not `private`); `import type` for type-only imports; ES modules; plain exported functions instead of static-only classes.
- **AssemblyScript:** explicit `i32`/`u32`/`f64`/`f32` types; `<f64>x` casts; `===` for comparisons. Module-level state per subsystem with a `clear…()`/`reset…()` function that `game/reset.ts` calls. No closures that capture locals; hooks are plain function references (`setDeathHandler`, `setDoorToggleHandler`, `setRemovalHook`). AssemblyScript has no `#private` or `import type`, so `.oxlintrc.json` turns those rules off for `assembly/`.
- **Constants shared across the boundary** (texture ids, event types, input fields, sprite kinds, buffer layouts) are defined in both `assembly/` and `src/engine/` / `src/core/render/gpu/FrameData.ts`; change both together. Tests on each side pin the layouts.

## Architecture

### Engine (`assembly/`)

`engine.ts` is the wasm entry: `init(seed, mode, screenCentreX, screenCentreY)`, `step(dt)` (dt in 100 ms units, capped at 1), the input buffer, HUD state, camera values, the event ring, frame and debug buffers, stats and debug control. `game/session.ts` holds the actual start and per-frame order.

- `world/`: infrastructure only, no game rules.
  - `generateChunk.ts`: a pure function of `(seed, cx, cy)` writing a 16×16 tile chunk into module outputs: rooms, corridors, doorway openings, doors, zombie spawns, lamp spawns (`x, y, tint roll`) and wall light spawns (`x, y, facing, tint roll`), each from their own random stream. About half the rooms get wall lights every `WALL_LIGHT_SPACING` tiles along their real walls. Shared chunk edges get deterministic openings, so chunks line up without seeing each other.
  - `random.ts`: `Random` (same stream as the original TS generator) and `hashCoords`.
  - `chunks.ts`: up to `MAX_CHUNKS` slots with an open-addressed `(cx, cy) → slot` table (no string keys), tiles, wall corners and open floor per slot, a swap-and-pop loaded list, and a version bumped on every load and unload.
  - `tileMap.ts`: `tileAt`, `isSolidTile` (anything not floor, or not loaded), `setTile`, `tileMapVersion()`, with a one-chunk cache.
  - `raycast.ts`: grid DDA `castRay` and `hasClearLine`. `openFloor.ts`: open floor near a point, a random pick, the spawn point.
  - `streaming.ts`: chunks to unload (beyond 2 chunks of margin) and to load (1 chunk of margin, nearest first), and `loadGeneratedChunk`. The main engine generates chunk data itself (about 7 µs a chunk); only painting happens in the worker.
- `entities/`:
  - `store.ts`: ids with a free list, `kind`, component bits with per-component disable bits (`setEnabled`), position/facing/box columns, `homeSlot` and `spawnKey` for spawners, and deferred removal (`removeLater` / `flushRemovals`).
  - `components.ts`: the component columns and their `add…` functions. Collision `layer`/`collidesWith` (`LAYER_PLAYER`, `ENEMY`, `PROJECTILE`, `PROP`); a pair only interacts when each side's mask includes the other's layer. Damage keys: `deals` and `hurtBy` (`ZOMBIE_BITE`, `PLAYER_SHOT`). Lights have an `anchor` entity whose position and facing they use (the torch and muzzle flash follow the player).
  - `factories.ts`: player (sight light with no colour, `VIEW_DISTANCE`), torch (yellowish cone, soft edge equal to its half angle, fast `fade`, flicker), gun and bullets (point shapes), muzzle flash (additive glow, hidden until fired), zombies (seeded chase speed and AI seed, hidden out of sight, glowing eyes), dead zombies, lamps (shoveable `PROP`s with glow), wall lights (fixed, only bullets hit them, no shadow), doors, bunnies.
- `systems/`: `movement`, `collision` (stamped integer `spatialHash`; circle, box and point shapes; tile push-out; swept bullets that hit the nearest body or wall first), `damage` (cooldowns, death handler), `ai` (sight cone, line of sight, search, wander; at most 8 thinks per frame, round robin), `control` (input → controlled entity, gun cooldown and placement, pointer), `doors` (door tiles written into the `TileMap`, so collision, bullets, sight and light all respect them; closing moves the opener out of the doorway), `interaction` (nearest door in reach, toggled on the key press edge), `lights` (flicker, lamp sputter, muzzle flash, gathering lit lights that reach the view, refreshing their polygons).
- `lighting/`:
  - `visibility.ts`: visibility polygon from grid raycasts at nearby wall corners. `cornerSight` decides each corner's rays: hidden (none), faced (one), grazed (two just either side). 24 rim rays, or for cones only rays inside the arc plus its edges, starting from the light.
  - `lightField.ts`: per light slot polygon cache. `mapMemory.ts`: a low-res mask per chunk slot, kept in a `(cx, cy)`-keyed store while unloaded, with an id and version for texture caching. `fillPolygon.ts`, `casterShadow.ts` (region behind each body between its tangent lines), `fanTriangles.ts`.
- `game/`: `camera`, `input`, `events` (ring of `CHUNK_LOADED`, `CHUNK_UNLOADED`, `WAVE_STARTED`, `GAME_OVER`), `state` (`game` singleton: mode, seed, player rig ids, score, wave), `spawners` (doors, lamps and wall lights per chunk, remembering open doors, pushed or broken lamps and shot-out wall lights across unloads), `waves` (arcade: `trunc(wave × 1.5 + 3)` zombies off screen, +10 per kill, +100 per wave, zombies in unloading chunks recycled), `ambient` (dev level: zombies from each chunk's spawns, killed spawns never return), `deadBodies` (ring of 64), `rules` (deaths: zombie → mode + body, player → game over, lamp → break), `world` (stream, load and unload hooks), `reset`, `session`.
- `render/`:
  - `textures.ts`: fixed texture ids shared with the shell and sheet sizes registered by it. `animations.ts`: frame tables and crop rects (player firing, zombie shamble, dying).
  - `frame.ts` builds each frame's GPU input in place: 16-float sprite instances (placement, rect, crop, tint) with a run table (texture id, normals flag, kind, first, count) in z-layer order, emissive eyes last, chunk bitmaps only once the shell marks them ready; 20-float lights (cone as aim and edge cosines); fans rebuilt when the light field or light list changes; caster shadows for every non-sight light each frame; remembered chunks in view.
  - `debug.ts`: shapes for the debug view.

### Shell (`src/`)

- `engine/`:
  - `Engine.ts`: loads `engine.wasm` (Vite `?init`), wraps exports, input and events, and `readFrame()` returning a reused `FrameData` (pointers turned into view offsets). Each game gets a fresh instance, so restarts start clean.
  - `TextureRegistry.ts`: texture id → image and normal map, plus `loadGameTextures` (sprite sheets, generated normal maps, and the code-drawn flash glow, lanterns, sconces and doors in `sprites/`), registering sheet sizes with the engine.
  - `ChunkBitmaps.ts`: on `CHUNK_LOADED` asks the worker (`workers/worldgen.ts`, running `assembly/worldgen.ts`) to paint the chunk's colour and normal-map bitmaps (`world/renderChunk.ts`); registers them under the slot's texture id only if the engine confirms the slot still holds that chunk; releases them on `CHUNK_UNLOADED`.
  - `EngineCamera.ts`: the engine's camera as a `ViewCamera` for input, the crosshair and the debug view.
- `core/render/`: WebGPU rendering.
  - `GpuRenderer` / `gpu/GpuPainter` paint a `FrameData`:
    1. **Light pass:** every light into two `rgba16float` targets, so overlapping lights add past 1. Per light, the `shadow` pipeline marks its shadow triangles in a `stencil8` buffer with the light's number, then `brightness` draws its fan only where the stencil is not that number, so overlapping shadows never darken twice. `light`: rgb = colour × falloff × cone; a = in view (sight lights only). `glow`: rgb = glow colour; a = explored (map memory).
    2. **Blur:** two half-resolution passes, radius growing with distance from the player (`NEAR_SHADOW_SOFTNESS` → `FAR_SHADOW_SOFTNESS` over `SOFTEST_SHADOW_DISTANCE`).
    3. **Scene:** sprites; `SCENE_IN_SIGHT` sprites (zombies) fade by the soft sight channel.
    4. **Composite (`shade`):** tone-maps `explored × (REMEMBERED_BRIGHTNESS + light × visibility)` with `pow(1 - exp(-lighting × EXPOSURE), CONTRAST) × BRIGHTEST_LIGHTING` and doubles it back through the `DOUBLED_MULTIPLY` blend; then glow and additive sprites (`ADDITIVE_IN_SIGHT` eyes only where the zombie is in view).
  - **Normal maps:** `<sprite>_n.png` (player, zombie, `tiles_n.png`) or generated by `lib/spriteNormals.ts`; the sprite shader shades each normal per light (`LIGHT_HEIGHT`, `NORMAL_MAP_STRENGTH`). **Emissive:** `<sprite>_e.png` (zombie eyes).
  - `gpu/TextureStore` uploads each `TextureSource` once; `gpu/MaskTextures` keeps map-memory masks in sync by id and version, uploading straight from wasm memory. `gpu/GpuContext.ts` shares one `GPUDevice` per page. Shaders live in `gpu/shaders/*.wgsl`.
- `client/`: `Game` (load tasks, per-frame input → step → events → paint → HUD, end and dispose), `BunnyTesterGame` (sprite and collision stress test behind Options), HUD and menus (`interfaces/`), `Crosshair`, `DebugView`, `PerfOverlay`, `DebugTool`.
- **Game lifecycle:** every DOM/window listener a game adds must pass `{ signal: game.signal }`. `Game.end()` (player died) freezes the game and shows the game-over screen. `Game.dispose()` (restart, main menu) aborts listeners, stops sound, terminates the chunk worker and frees GPU resources.
