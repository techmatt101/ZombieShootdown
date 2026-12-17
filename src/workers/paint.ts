import 'apparatus/dialect/prelude';
import '../client/art/zsArt';
import { runPaintWorker } from 'apparatus/client/paint/runPaintWorker';

runPaintWorker({
    storeName: 'zombie-shootdown-pictures',
    isStorable: () => false,
    everyStorable: () => [],
    onFontsLate: () => {
    },
});
