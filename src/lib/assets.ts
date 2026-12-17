const ASSET_PATH = 'assets/';

const images = new Map<string, Promise<HTMLImageElement>>();
const pending = new Set<Promise<unknown>>();

function track<T>(label : string, request : Promise<T>) : Promise<T> {
    console.info(`Loading ${label}`);
    pending.add(request);
    const settle = () => pending.delete(request);
    request.then(settle, settle);
    return request;
}

export function loadImage(name : string) : Promise<HTMLImageElement> {
    let request = images.get(name);
    if (request === undefined) {
        const img = new Image();
        img.src = `${ASSET_PATH}img/${name}.png`;
        request = track(`${name} image`, img.decode().then(() => img));
        images.set(name, request);
    }
    return request;
}

export async function whenAssetsLoaded() : Promise<void> {
    while (pending.size > 0) {
        await Promise.allSettled(pending);
    }
}
