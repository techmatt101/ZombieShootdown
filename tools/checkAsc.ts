import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAsc } from 'apparatus/tools/asc/checkAsc';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HOST_ONLY = new Map<string, string>();

process.exit(await checkAsc({ root: ROOT, base: 'src', folders: ['contract', 'sim'], hostOnly: HOST_ONLY, label: 'sim and contract', args: process.argv.slice(2) }));
