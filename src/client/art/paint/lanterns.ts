import { blankCanvas, cssColour, type LightColour } from './canvas';

export const LAMP_COLOURS : readonly LightColour[] = [
    { r: 0.45, g: 1, b: 0.3 },
    { r: 1, g: 0.12, b: 0.08 },
    { r: 0.3, g: 0.6, b: 1 },
    { r: 0.75, g: 0.3, b: 1 },
    { r: 0.2, g: 1, b: 0.85 },
];

export const LAMP_PIXELS = 16;
export const BROKEN_GLASS_BRIGHTNESS = 0.22;
const IRON = '#2b2b30';
const IRON_DARK = '#18181b';
const RIVET = '#5b5b63';
const CORE_WHITENESS = 0.6;

export function paintLantern(colour : LightColour, glassBrightness : number) {
    const { canvas, ctx } = blankCanvas(LAMP_PIXELS, LAMP_PIXELS);
    ctx.fillStyle = IRON_DARK;
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = IRON;
    ctx.fillRect(2, 2, 12, 12);
    ctx.fillStyle = cssColour(colour, glassBrightness, 0);
    ctx.fillRect(4, 4, 8, 8);
    ctx.fillStyle = cssColour(colour, glassBrightness, CORE_WHITENESS);
    ctx.fillRect(6, 6, 4, 4);
    ctx.fillStyle = IRON_DARK;
    ctx.fillRect(7, 3, 2, 10);
    ctx.fillRect(3, 7, 10, 2);
    ctx.fillStyle = RIVET;
    ctx.fillRect(2, 2, 2, 2);
    ctx.fillRect(12, 2, 2, 2);
    ctx.fillRect(2, 12, 2, 2);
    ctx.fillRect(12, 12, 2, 2);
    return canvas;
}
