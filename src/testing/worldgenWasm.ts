import { WORLDGEN_WASM } from '../../wasmBuilds';
import { builtWasmUrl } from './builtWasm';

export const wasmUrl = await builtWasmUrl(WORLDGEN_WASM);
