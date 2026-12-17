import { ENGINE_WASM } from '../../wasmBuilds';
import { builtWasmUrl } from './builtWasm';

export const wasmUrl = await builtWasmUrl(ENGINE_WASM);
