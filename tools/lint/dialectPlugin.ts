import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dialectPlugin } from 'apparatus/tools/lint/dialectPlugin';

const ZS_FOLDER = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ZS_DIALECT = { folders: ['src/sim/**', 'src/contract/**'], hostOnly: new Map<string, string>() };

export default dialectPlugin(ZS_FOLDER, ZS_DIALECT);
