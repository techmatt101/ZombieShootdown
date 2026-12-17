import { Entity } from 'apparatus/sim/core/Entity';
import { TopDownLevel } from 'apparatus/sim/core/level/TopDownLevel';
import { Systems } from 'apparatus/sim/core/Systems';
import { LogicSystem } from 'apparatus/sim/core/systems/LogicSystem';
import { CollisionSystem } from 'apparatus/sim/core/systems/CollisionSystem';
import { InteractionSystem } from 'apparatus/sim/core/systems/InteractionSystem';
import { DrawOrderSystem } from 'apparatus/sim/core/systems/DrawOrderSystem';
import { AISystem } from 'apparatus/sim/core/systems/AISystem';
import { DoorSpawner } from 'apparatus/sim/doors/DoorSpawner';
import { InputState } from 'apparatus/sim/input/InputState';
import { Vector } from 'apparatus/sim/geometry/Vector';
import { Pool, PoolFactory } from 'apparatus/sim/util/Pool';
import { Listener } from 'apparatus/sim/util/Signal';
import { Camera } from 'apparatus/sim/view/Camera';
import { ChunkStreamer, ChunkStreamerOptions } from 'apparatus/sim/world/ChunkStreamer';
import { TileMap } from 'apparatus/sim/world/TileMap';
import { Random } from 'apparatus/contract/math/random';
import { CHUNK_SIZE } from 'apparatus/contract/world/constants';
import { ChunkMasks } from 'apparatus/masks/sim/ChunkMasks';
import { LightField } from 'apparatus/lighting/sim/LightField';
import { LightingSystem } from 'apparatus/lighting/sim/LightingSystem';
import { ZsEvent, ZsEvents } from '../contract/game/ZsEvents';
import { ZsMode } from '../contract/game/ZsMode';
import { ZS_ACTIONS, ZS_SCREEN_BUTTONS } from '../contract/input/ZsAction';
import { ZsInputFrame } from '../contract/input/ZsInputFrame';
import { ZsChunkData } from '../contract/world/ZsChunkData';
import { animateFiring, spawnPlayer, spawnTorch } from './entities/player';
import { giveGun, spawnBullet, spawnGun, spawnMuzzleFlash } from './entities/weapons';
import { spawnPointer } from './entities/pointer';
import { LampSpawner } from './level/LampSpawner';
import { WallLightSpawner } from './level/WallLightSpawner';
import { ZS_DOORS, zsDoorOptions } from './level/zsDoors';
import { spawnPoint } from './level/spawnPoint';
import { AmbientLogic } from './logic/AmbientLogic';
import { GameLogic } from './logic/GameLogic';
import { WaveLogic } from './logic/WaveLogic';
import { generateChunk } from './world/generateChunk';
import { ZS_LIGHT_SLOTS, slotsOf } from './ZsSlots';

const RANDOM_SALT : i32 = 0x5bd1e995;
const LOADS_PER_UPDATE : i32 = 6;

class BulletMaker extends PoolFactory<Entity> {
    private level : TopDownLevel<ZsChunkData>;

    constructor(level : TopDownLevel<ZsChunkData>) {
        super();
        this.level = level;
    }

    create() : Entity {
        const bullet = spawnBullet();
        this.level.addEntity(bullet);
        return bullet;
    }
}

class ReportGameOver extends Listener<GameLogic> {
    private game : ZsGame;

    constructor(game : ZsGame) {
        super();
        this.game = game;
    }

    hear(logic : GameLogic) : void {
        this.game.end();
    }
}

function streamerOptions() : ChunkStreamerOptions<ZsChunkData> {
    const options = new ChunkStreamerOptions<ZsChunkData>();
    options.loadsPerUpdate = LOADS_PER_UPDATE;
    return options;
}

export class ZsGame {
    readonly input : InputState = new InputState(ZS_ACTIONS, ZS_SCREEN_BUTTONS);
    readonly events : ZsEvents = new ZsEvents();
    readonly camera : Camera;
    readonly chunks : ChunkStreamer<ZsChunkData>;
    readonly tileMap : TileMap<ZsChunkData>;
    readonly masks : ChunkMasks<ZsChunkData>;
    readonly lightField : LightField<ZsChunkData>;
    readonly systems : Systems<Entity> = new Systems<Entity>();
    readonly drawOrder : DrawOrderSystem = new DrawOrderSystem(true);
    collisionSystem! : CollisionSystem;
    level! : TopDownLevel<ZsChunkData>;
    doors! : DoorSpawner<ZsChunkData>;
    logic! : GameLogic;
    readonly random : Random;
    player! : Entity;
    pointer! : Entity;
    gun! : Entity;
    isOver : boolean = false;

    constructor(seed : i32, mode : ZsMode, screenCentreX : number, screenCentreY : number) {
        const screenCentre = new Vector(screenCentreX, screenCentreY);
        const camera = new Camera(screenCentre);
        camera.followsOncePerUpdate = true;
        this.camera = camera;
        this.random = new Random(seed ^ RANDOM_SALT);
        const chunks = new ChunkStreamer<ZsChunkData>(seed, generateChunk, streamerOptions());
        this.chunks = chunks;
        const tileMap = new TileMap<ZsChunkData>(chunks);
        this.tileMap = tileMap;
        const masks = new ChunkMasks<ZsChunkData>(chunks);
        this.masks = masks;
        const lightField = new LightField<ZsChunkData>(tileMap, masks);
        this.lightField = lightField;

        const systems = this.systems;
        systems.schedule(new LogicSystem());
        systems.schedule(new LightingSystem(lightField, ZS_LIGHT_SLOTS, camera));
        const collisionSystem = new CollisionSystem(tileMap);
        this.collisionSystem = collisionSystem;
        systems.schedule(collisionSystem);
        systems.schedule(new InteractionSystem());
        systems.schedule(this.drawOrder);
        systems.schedule(new AISystem());

        const level = new TopDownLevel<ZsChunkData>(chunks, tileMap, camera, systems);
        this.level = level;
        this.doors = new DoorSpawner<ZsChunkData>(level, [], ZS_DOORS, zsDoorOptions());
        new LampSpawner(level);
        new WallLightSpawner(level);
        const logic : GameLogic = mode === ZsMode.AMBIENT ? new AmbientLogic(level, this.random) : new WaveLogic(level, this.random, this.events);
        this.logic = logic;
        logic.gameOver.on(new ReportGameOver(this));

        const pointer = spawnPointer(this.input, camera);
        this.pointer = pointer;
        level.addEntity(pointer);
        const bulletPool = new Pool<Entity>(new BulletMaker(level));
        const gunEntity = spawnGun(bulletPool);
        this.gun = gunEntity;
        const player = spawnPlayer(this.input);
        this.player = player;
        const gun = slotsOf(gunEntity).gun!;
        giveGun(player, gun);
        animateFiring(player, gun);
        level.addEntity(player);
        level.addEntity(spawnTorch(player));
        level.addEntity(gunEntity);
        level.addEntity(spawnMuzzleFlash(gun, player));

        chunks.loadAround(new Vector(f64(CHUNK_SIZE) / 2, f64(CHUNK_SIZE) / 2), screenCentreX, screenCentreY);
        spawnPoint(tileMap, player.pos);
        player.components.movement!.clearPath();

        level.setObjectToFollow(player);
        camera.jumpToTarget();
        logic.start(player);
    }

    entities() : Entity[] {
        return this.level.getEntities();
    }

    takeInput(frame : ZsInputFrame) : void {
        this.input.take(frame);
    }

    update(dt : number) : void {
        const camera = this.camera;
        const target = camera.target;
        this.chunks.update(target !== null ? target : camera.pos, camera.halfView.x, camera.halfView.y);
        this.systems.update(dt);
        camera.update(dt);
        this.lightField.update(dt);
        this.input.endStep();
    }

    end() : void {
        if (this.isOver) return;
        this.isOver = true;
        this.events.push(ZsEvent.GAME_OVER, this.logic.score, this.logic.wave, 0);
    }
}
