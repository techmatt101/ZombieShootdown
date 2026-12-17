import { blankCanvas } from './canvas';

export const FLASH_GLOW_SIZE = 140;

export function paintFlashGlow() {
    const { canvas, ctx } = blankCanvas(FLASH_GLOW_SIZE, FLASH_GLOW_SIZE);
    const middle = FLASH_GLOW_SIZE / 2;
    const glow = ctx.createRadialGradient(middle, middle, 0, middle, middle, middle);
    glow.addColorStop(0, 'rgba(255, 250, 220, 1)');
    glow.addColorStop(0.12, 'rgba(255, 210, 90, 1)');
    glow.addColorStop(0.35, 'rgba(255, 140, 20, 0.75)');
    glow.addColorStop(0.7, 'rgba(255, 90, 0, 0.25)');
    glow.addColorStop(1, 'rgba(255, 60, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, FLASH_GLOW_SIZE, FLASH_GLOW_SIZE);
    return canvas;
}
