import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const project = path.join(root, 'square-storefront');

await mkdir(project, { recursive: true });
await rm(path.join(project, '.forge-demo'), { recursive: true, force: true });
await rm(path.join(project, 'forge.yml'), { force: true });
await rm(path.join(project, 'specs'), { recursive: true, force: true });
await cp(path.join(root, 'fixtures', 'specs'), path.join(project, 'specs'), { recursive: true });

process.stdout.write('Reset Square Storefront workspace.\n');
