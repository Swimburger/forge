import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import pc from 'picocolors';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const project = path.join(root, 'square-storefront');
const catalog = path.join(project, 'specs', 'catalog.openapi.yml');
const stateFile = path.join(project, '.forge-demo', 'state.json');

const state = JSON.parse(await readFile(stateFile, 'utf8'));
if (!state.mcpInitialized) {
  throw new Error('Run `forge mcp init` first.');
}
let source = await readFile(catalog, 'utf8');
if (!source.includes('name: location_id')) {
  source = source.replace(
    '      responses:',
    '        - name: location_id\n          in: query\n          schema: { type: string }\n      responses:',
  );
  await writeFile(catalog, source);
}
state.changePrepared = true;
await writeFile(stateFile, `${JSON.stringify(state, null, 2)}\n`);
process.stdout.write('specs/catalog.openapi.yml\n');
process.stdout.write(`${pc.cyan('@@ GET /products')}\n`);
process.stdout.write('         - name: query\n');
process.stdout.write('           in: query\n');
process.stdout.write(`${pc.green('+        - name: location_id')}\n`);
process.stdout.write(`${pc.green('+          in: query')}\n`);
process.stdout.write(`${pc.green('+          schema: { type: string }')}\n`);
