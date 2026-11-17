const CHANNEL_MAX = 255;

export interface LightColour {
    r : number;
    g : number;
    b : number;
}

export function blankCanvas(width : number, height : number) {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (ctx === null) {
        throw new Error('OffscreenCanvas 2D context is not supported');
    }
    return { canvas, ctx };
}

export function cssColour(colour : LightColour, brightness : number, whiteness : number) {
    const channel = (value : number) => Math.round((value + (1 - value) * whiteness) * brightness * CHANNEL_MAX);
    return `rgb(${channel(colour.r)}, ${channel(colour.g)}, ${channel(colour.b)})`;
}
