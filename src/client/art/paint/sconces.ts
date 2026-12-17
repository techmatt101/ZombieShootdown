import { blankCanvas, cssColour, type LightColour } from './canvas';

export const WALL_LIGHT_COLOURS : readonly LightColour[] = [
    { r: 1, g: 0.62, b: 0.3 },
    { r: 1, g: 0.8, b: 0.55 },
    { r: 0.7, g: 0.85, b: 0.45 },
    { r: 0.55, g: 0.7, b: 1 },
];

export const SCONCE_PIXELS_LONG = 8;
export const SCONCE_PIXELS_WIDE = 6;
const IRON = '#2b2b30';
const IRON_DARK = '#18181b';
const CORE_WHITENESS = 0.6;

export function paintSconce(colour : LightColour, glassBrightness : number) {
    const { canvas, ctx } = blankCanvas(SCONCE_PIXELS_LONG, SCONCE_PIXELS_WIDE);
    ctx.fillStyle = IRON_DARK;
    ctx.fillRect(0, 0, 2, 6);
    ctx.fillStyle = IRON;
    ctx.fillRect(2, 2, 2, 2);
    ctx.fillStyle = cssColour(colour, glassBrightness, 0);
    ctx.fillRect(4, 1, 4, 4);
    ctx.fillStyle = cssColour(colour, glassBrightness, CORE_WHITENESS);
    ctx.fillRect(5, 2, 2, 2);
    return canvas;
}
