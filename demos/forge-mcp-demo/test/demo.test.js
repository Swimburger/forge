import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { knownSources } from '../src/constants.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const executable = path.join(root, 'bin', 'forge');

async function workspace() {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'forge-mcp-demo-'));
  await cp(path.join(root, 'fixtures', 'specs'), path.join(directory, 'specs'), {
    recursive: true,
  });
  return directory;
}

function forge(directory, arguments_, extraEnvironment = {}) {
  return spawnSync(process.execPath, [executable, ...arguments_], {
    cwd: directory,
    encoding: 'utf8',
    env: {
      ...process.env,
      FORGE_DEMO_SPEED: 'instant',
      NO_COLOR: '1',
      ...extraEnvironment,
    },
  });
}

function succeeds(result) {
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}

test('runs the complete presentation deterministically', async () => {
  const directory = await workspace();

  assert.match(succeeds(forge(directory, ['init'])), /Created forge\.yml/);
  assert.match(succeeds(forge(directory, ['source', 'add', ...knownSources])), /Added 9/);
  const inspectOutput = succeeds(forge(directory, ['inspect']));
  assert.match(inspectOutput, /5 descriptions · 186 operations/);
  assert.match(inspectOutput, /Documentation\s+Not configured/);
  const lintOutput = succeeds(forge(directory, ['lint']));
  assert.match(lintOutput, /12 findings/);
  assert.match(lintOutput, /Checked OpenRPC description/);
  assert.match(lintOutput, /Checked GraphQL schema/);
  assert.doesNotMatch(lintOutput, /OpenRPC and GraphQL/);
  const fixOutput = succeeds(forge(directory, ['lint', '--fix']));
  assert.match(fixOutput, /Fixed 3 findings/);
  assert.doesNotMatch(fixOutput, /missing operation descriptions/);
  const cliInitOutput = succeeds(forge(directory, ['cli', 'init']));
  assert.match(cliInitOutput, /Initialized Square Storefront CLI/);
  assert.doesNotMatch(cliInitOutput, /Selected 18/);
  const cliArguments = ['cli', 'run', '--', 'catalog', 'search', '--query', 't-shirt', '--limit', '2'];
  const cliRunOutput = succeeds(forge(directory, cliArguments));
  assert.match(cliRunOutput, /Built CLI 8f41c2a/);
  assert.match(cliRunOutput, /square-storefront catalog search --query t-shirt --limit 2/);
  assert.doesNotMatch(cliRunOutput, /End-to-end verification|CLI target verified/);
  assert.match(succeeds(forge(directory, cliArguments)), /Using cached CLI build 8f41c2a/);
  const cliVerifyOutput = succeeds(
    forge(directory, ['cli', 'verify', '--', 'catalog', 'search', '--query', 't-shirt', '--limit', '2']),
  );
  assert.match(cliVerifyOutput, /Local Square mock API/);
  assert.match(cliVerifyOutput, /CLI target verified end to end/);
  const mcpInitOutput = succeeds(forge(directory, ['mcp', 'init']));
  assert.match(mcpInitOutput, /32 tools/);
  assert.doesNotMatch(mcpInitOutput, /toolsets/i);
  const mcpVerifyOutput = succeeds(forge(directory, ['mcp', 'verify']));
  assert.match(mcpVerifyOutput, /Official MCP Inspector discovered 32 tools/);
  assert.match(mcpVerifyOutput, /MCP and the Square mock API/);
  assert.match(mcpVerifyOutput, /MCP target verified end to end/);

  const stateFile = path.join(directory, '.forge-demo', 'state.json');
  const state = JSON.parse(await readFile(stateFile, 'utf8'));
  state.changePrepared = true;
  await writeFile(stateFile, `${JSON.stringify(state, null, 2)}\n`);
  assert.match(succeeds(forge(directory, ['diff'])), /No breaking changes detected/);
  const changedCliOutput = succeeds(
    forge(directory, [
      'cli',
      'run',
      '--',
      'catalog',
      'search',
      '--query',
      't-shirt',
      '--limit',
      '2',
      '--location-id',
      'L_MAIN',
    ]),
  );
  assert.match(changedCliOutput, /--location-id L_MAIN/);
  assert.doesNotMatch(changedCliOutput, /CLI target verified/);
  const changedCliVerifyOutput = succeeds(
    forge(directory, [
      'cli',
      'verify',
      '--',
      'catalog',
      'search',
      '--query',
      't-shirt',
      '--limit',
      '2',
      '--location-id',
      'L_MAIN',
    ]),
  );
  assert.match(changedCliVerifyOutput, /location_id=L_MAIN/);
  assert.match(changedCliVerifyOutput, /CLI target verified end to end/);
  assert.match(succeeds(forge(directory, ['mcp', 'verify'])), /MCP target verified end to end/);
  const deployOutput = succeeds(forge(directory, ['mcp', 'deploy'], { FORGE_DEMO_AUTOMATED: '1' }));
  assert.match(deployOutput, /Uploaded Worker version 24c91e0/);
  assert.match(deployOutput, /Using end-to-end-verified MCP build 24c91e0/);
  assert.match(deployOutput, /Deployed Square Storefront MCP/);
  assert.doesNotMatch(deployOutput, /CLOUDFLARE \/ FORGE|toolsets/i);

  const finalState = JSON.parse(await readFile(stateFile, 'utf8'));
  assert.equal(finalState.deployed, true);
});

test('custom help is the vision surface and help-only commands stay unknown', async () => {
  const directory = await workspace();
  const help = succeeds(forge(directory, ['--help']));
  assert.match(help, /forge watch/);
  assert.match(help, /forge docs init/);
  assert.match(help, /Build products from your APIs/);
  assert.doesNotMatch(help, /concept|demo|prepared|fixture/i);

  const watch = forge(directory, ['watch']);
  assert.notEqual(watch.status, 0);
  assert.match(watch.stderr, /unknown command 'watch'/);

  const docs = forge(directory, ['docs', 'init']);
  assert.notEqual(docs.status, 0);
  assert.match(docs.stderr, /unknown command 'docs'/);
});
