import { SIM_WASM } from '../../wasmBuilds';
import { builtWasmUrl } from './builtWasm';

export const wasmUrl = await builtWasmUrl(SIM_WASM);
