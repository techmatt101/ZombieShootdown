export interface WasmBuild {
    readonly entry : string;
    readonly sources : readonly string[];
    readonly asc : { readonly math : 'asc' | 'engine'; readonly runtime : 'incremental' | 'stub'; readonly bindings : 'none'; readonly noAssert : boolean };
}

export const SIM_WASM : WasmBuild = {
    entry: 'src/sim/host/zsEntry.ts',
    sources: ['src/sim', 'src/contract'],
    asc: { math: 'engine', runtime: 'incremental', bindings: 'none', noAssert: true },
};
