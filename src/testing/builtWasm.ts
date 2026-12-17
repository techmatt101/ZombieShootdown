import type { WasmBuild } from '../../wasmBuilds';

interface Built {
    readonly wasm : string;
}

interface WasmTool {
    buildWasm(options : { root : string; entry : string; sources : readonly string[]; optimize : number } & WasmBuild['asc']) : Promise<Built>;
}

interface NodeFs {
    readFileSync(path : string) : { toString(encoding : 'base64') : string };
}

interface NodeUrl {
    fileURLToPath(url : URL) : string;
}

const RELEASE_OPTIMIZE_LEVEL = 3;

const nodeModule = <T>(name : string) => import(/* @vite-ignore */ name) as Promise<T>;

export async function builtWasmUrl(build : WasmBuild) : Promise<string> {
    const [{ buildWasm }, fs, url] = await Promise.all([nodeModule<WasmTool>('apparatus/tools/asc/wasm'), nodeModule<NodeFs>('node:fs'), nodeModule<NodeUrl>('node:url')]);
    const root = url.fileURLToPath(new URL('../..', import.meta.url));
    const built = await buildWasm({ ...build.asc, entry: build.entry, sources: build.sources, root, optimize: RELEASE_OPTIMIZE_LEVEL });
    return `data:application/wasm;base64,${fs.readFileSync(built.wasm).toString('base64')}`;
}
