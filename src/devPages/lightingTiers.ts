import 'apparatus/dialect/prelude';
import { runLightingTiers } from 'apparatus/lighting/client/devPages/runLightingTiers';
import { GREY } from '../client/shell/zsShell';
import { byId } from '../lib/dom';

void runLightingTiers({ hdrCanvas: byId<HTMLCanvasElement>('hdr'), lightMapCanvas: byId<HTMLCanvasElement>('light-map'), grey: GREY });
