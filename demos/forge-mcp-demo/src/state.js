import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { initialState, knownSources, projectName } from './constants.js';

const demoDirectory = '.forge-demo';
const stateFilename = 'state.json';

export async function loadState(directory = process.cwd()) {
  try {
    const raw = await readFile(path.join(directory, demoDirectory, stateFilename), 'utf8');
    return { ...initialState, ...JSON.parse(raw) };
  } catch (error) {
    if (error.code === 'ENOENT') {
      return { ...initialState };
    }
    throw error;
  }
}

export async function saveState(state, directory = process.cwd()) {
  const stateDirectory = path.join(directory, demoDirectory);
  const destination = path.join(stateDirectory, stateFilename);
  const temporary = `${destination}.tmp`;
  await mkdir(stateDirectory, { recursive: true });
  await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`);
  await rename(temporary, destination);
}

export function renderConfig(state) {
  const sources = state.sourcesAdded ? state.sources : [];
  const sourceLines = sources.length === 0 ? '  []' : sources.map((source) => `  - path: ${source}`).join('\n');
  const products = [];
  if (state.cliInitialized) {
    products.push('  cli:\n    name: square-storefront');
  }
  if (state.mcpInitialized) {
    products.push('  mcp:\n    name: square-storefront\n    access: square-oauth-read-only');
  }

  return [
    '# Forge project',
    'version: 1',
    `name: ${projectName}`,
    'sources:',
    sourceLines,
    'products:',
    products.length === 0 ? '  {}' : products.join('\n'),
    '',
  ].join('\n');
}

export async function writeConfig(state, directory = process.cwd()) {
  await writeFile(path.join(directory, 'forge.yml'), renderConfig(state));
}

export function isKnownPortfolio(sources) {
  return sources.length === knownSources.length && knownSources.every((source) => sources.includes(source));
}
