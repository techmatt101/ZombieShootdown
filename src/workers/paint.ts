import 'apparatus/dialect/prelude';
import '../client/art/zsArt';
import '../client/art/zsFloorArt';
import { runPaintWorker } from 'apparatus/client/paint/runPaintWorker';

runPaintWorker({
    storeName: 'zombie-shootdown-pictures',
    isStorable: () => false,
    everyStorable: () => [],
    onFontsLate: () => {
    },
});
