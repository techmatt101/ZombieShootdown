const compiled = new Map<string, Promise<WebAssembly.Module>>();

export function instantiateWasm(url : string, imports : WebAssembly.Imports) : Promise<WebAssembly.Instance> {
    let module = compiled.get(url);
    if (module === undefined) {
        module = fetch(url).then((response) => response.arrayBuffer()).then((bytes) => WebAssembly.compile(bytes));
        compiled.set(url, module);
    }
    return module.then((made) => WebAssembly.instantiate(made, imports));
}
