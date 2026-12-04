import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as clack from '@clack/prompts';
import pc from 'picocolors';

import { endpoint, knownSources, projectName } from './constants.js';
import { startMockSquareApi } from './mock-square-api.js';
import { isKnownPortfolio, loadState, saveState, writeConfig } from './state.js';
import {
  accent,
  danger,
  fail,
  heading,
  initArt,
  keyValueTable,
  muted,
  next,
  resultBox,
  runTasks,
  sleep,
  success,
  warning,
} from './ui.js';

const demoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const inspectorExecutable = path.join(demoRoot, 'node_modules', '.bin', 'mcp-inspector');
const mcpServerFile = path.join(demoRoot, 'src', 'mcp-server.js');

function runInspector(arguments_, { capture = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(inspectorExecutable, arguments_, {
      cwd: demoRoot,
      env: process.env,
      stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    });
    let stdout = '';
    let stderr = '';
    if (capture) {
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      child.stdout.on('data', (chunk) => (stdout += chunk));
      child.stderr.on('data', (chunk) => (stderr += chunk));
    }
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`Official MCP Inspector exited with ${signal ?? `code ${code}`}\n${stderr}`));
      }
    });
  });
}

async function verifyMcpTarget() {
  const { stdout: listOutput } = await runInspector(
    ['--cli', process.execPath, mcpServerFile, '--method', 'tools/list', '--format', 'json'],
    { capture: true },
  );
  const toolCount = JSON.parse(listOutput).result.tools.length;
  if (toolCount !== 32) {
    throw new Error(`Expected 32 tools from the MCP server, received ${toolCount}.`);
  }
  const { stdout: callOutput } = await runInspector(
    [
      '--cli',
      process.execPath,
      mcpServerFile,
      '--method',
      'tools/call',
      '--tool-name',
      'check_availability',
      '--tool-arg',
      'variation_id=VAR_DEMO_TSHIRT_MEDIUM',
      '--tool-arg',
      'location_id=L_MAIN',
      '--format',
      'json',
    ],
    { capture: true },
  );
  const quantity = JSON.parse(callOutput).result.structuredContent.quantity;
  if (quantity !== 5) {
    throw new Error(`Expected Demo T-shirt quantity 5, received ${quantity}.`);
  }
}

function requireState(state, key, message) {
  if (state[key]) {
    return true;
  }
  fail(message);
  return false;
}

export async function initialize() {
  const state = await loadState();
  initArt();
  if (state.initialized) {
    process.stdout.write(`${success('✓')} forge.yml is already initialized\n`);
  } else {
    state.initialized = true;
    await writeConfig(state);
    await saveState(state);
    process.stdout.write(`${success('✓')} Created forge.yml\n`);
  }
  next(['forge source add <source...>']);
}

export async function addSources(sources) {
  const state = await loadState();
  if (!requireState(state, 'initialized', 'Run `forge init` first.')) {
    return;
  }
  if (!isKnownPortfolio(sources)) {
    fail(`Expected the nine Square storefront sources.\nExpected: ${knownSources.join(' ')}`);
    return;
  }
  state.sourcesAdded = true;
  state.sources = knownSources;
  await writeConfig(state);
  await saveState(state);

  process.stdout.write(`${success('✓')} Added 9 API descriptions\n\n`);
  keyValueTable([
    ['OpenAPI', '5'],
    ['AsyncAPI', '2'],
    ['OpenRPC', '1'],
    ['GraphQL', '1'],
  ]);
  next(['forge inspect', 'forge lint']);
}

export async function inspect() {
  const state = await loadState();
  if (!requireState(state, 'sourcesAdded', 'Add the Square storefront sources first.')) {
    return;
  }
  heading(projectName);
  process.stdout.write(`${muted('API portfolio')}\n`);
  keyValueTable([
    ['OpenAPI', '5 descriptions · 186 operations'],
    ['AsyncAPI', '2 descriptions · 24 events'],
    ['OpenRPC', '1 description  · 11 methods'],
    ['GraphQL', '1 schema       · 38 fields'],
  ]);
  heading('Outputs');
  const products = [['Documentation', muted('Not configured')]];
  if (state.cliInitialized) {
    products.push(['CLI', 'square-storefront']);
  } else {
    products.push(['CLI', muted('Not configured')]);
  }
  if (state.mcpInitialized) {
    products.push(['MCP', '32 tools · 4 resources']);
  } else {
    products.push(['MCP', muted('Not configured')]);
  }
  keyValueTable(products);
  next(['forge lint']);
}

function printRemainingLint() {
  process.stdout.write(`${warning('9 findings require review')}\n`);
  process.stdout.write(`  ${danger('error')}  payments.createPayment is missing an idempotency key\n`);
  process.stdout.write(`  ${warning('warn')}   inventory.low_stock event schema is unresolved\n`);
  process.stdout.write(`  ${warning('warn')}   customers.export has no data classification\n`);
  process.stdout.write(`  ${accent('suggest')} 5 operations need descriptions\n`);
  process.stdout.write(`  ${muted('… 1 more')}\n`);
}

export async function lint({ fix }) {
  const state = await loadState();
  if (!requireState(state, 'sourcesAdded', 'Add the Square storefront sources first.')) {
    return;
  }

  if (!fix) {
    await runTasks([
      { title: 'Checked 5 OpenAPI descriptions' },
      { title: 'Checked 2 AsyncAPI descriptions' },
      { title: 'Checked OpenRPC description' },
      { title: 'Checked GraphQL schema' },
    ]);
    process.stdout.write('\n');
    if (state.lintFixed) {
      printRemainingLint();
      return;
    }
    process.stdout.write(`${pc.bold('12 findings')}\n`);
    keyValueTable([
      [danger('errors'), '3'],
      [warning('warnings'), '5'],
      [accent('suggestions'), '4'],
    ]);
    process.stdout.write(`\n${success('3 findings can be fixed automatically.')}\n`);
    next(['forge lint --fix']);
    return;
  }

  if (state.lintFixed) {
    process.stdout.write(`${success('✓')} Automatic fixes are already applied\n\n`);
    printRemainingLint();
    next(['forge cli init', 'forge mcp init']);
    return;
  }

  await runTasks([
    { title: 'Repaired 2 examples', duration: 340 },
    { title: 'Qualified conflicting catalog operation name', duration: 280 },
  ]);
  const catalog = path.join(process.cwd(), 'specs', 'catalog.openapi.yml');
  const original = await readFile(catalog, 'utf8');
  await writeFile(catalog, original.replace('operationId: search', 'operationId: catalog.searchProducts'));
  state.lintFixed = true;
  await saveState(state);
  process.stdout.write(`\n${muted('specs/catalog.openapi.yml')}\n`);
  process.stdout.write(`${danger('- operationId: search')}\n`);
  process.stdout.write(`${success('+ operationId: catalog.searchProducts')}\n\n`);
  process.stdout.write(`${success('✓ Fixed 3 findings')}\n`);
  process.stdout.write(`${muted('9 findings require review.')}\n`);
  next(['forge cli init', 'forge mcp init']);
}

export async function initializeCli() {
  const state = await loadState();
  if (!requireState(state, 'lintFixed', 'Run `forge lint --fix` first.')) {
    return;
  }
  await runTasks([{ title: 'Created CLI configuration' }, { title: 'Configured square-storefront command hierarchy' }]);
  state.cliInitialized = true;
  await writeConfig(state);
  await saveState(state);
  process.stdout.write(`\n${success('✓')} Initialized Square Storefront CLI\n`);
  next(['forge cli run -- catalog search --query t-shirt --limit 2']);
}

async function executeCliTarget(arguments_, { verify = false } = {}) {
  const state = await loadState();
  if (!requireState(state, 'cliInitialized', 'Run `forge cli init` first.')) {
    return;
  }
  if (!state.cliCached) {
    await runTasks([{ title: 'Generated CLI from 5 OpenAPI descriptions' }, { title: 'Built CLI 8f41c2a' }]);
    state.cliCached = true;
    await saveState(state);
  } else {
    process.stdout.write(`${accent('Using cached CLI build 8f41c2a')}\n`);
  }
  heading('square-storefront catalog search');
  const forwarded = arguments_.length > 0 ? arguments_.join(' ') : 'catalog search --query t-shirt --limit 2';
  process.stdout.write(`$ square-storefront ${forwarded}\n\n`);
  const option = (name, fallback) => {
    const index = arguments_.indexOf(name);
    return index === -1 ? fallback : (arguments_[index + 1] ?? fallback);
  };
  const query = option('--query', 't-shirt');
  const limit = Number.parseInt(option('--limit', '2'), 10);
  const mockApi = await startMockSquareApi();
  try {
    const url = new URL('/v2/catalog/search', mockApi.origin);
    url.searchParams.set('query', query);
    url.searchParams.set('limit', String(limit));
    const locationId = option('--location-id', '');
    if (locationId) {
      url.searchParams.set('location_id', locationId);
    }
    const response = await fetch(url);
    const payload = await response.json();
    if (
      !response.ok ||
      !Array.isArray(payload.products) ||
      payload.products.some((product) => typeof product.name !== 'string' || typeof product.stock_count !== 'number')
    ) {
      throw new Error('Generated CLI received a response that does not match its output schema.');
    }
    if (verify) {
      await runTasks([
        { title: 'Executed the generated CLI command' },
        { title: 'Called the Square mock API over HTTP' },
        { title: 'Validated the response against the generated output schema' },
      ]);
      keyValueTable([
        ['Target', 'Generated CLI'],
        ['Upstream', 'Local Square mock API'],
        ['Request', `GET ${url.pathname}${url.search}`],
        ['Response', '200 · output schema valid'],
      ]);
      process.stdout.write(`${success('✓ CLI target verified end to end')}\n`);
      state.cliVerified = true;
      await saveState(state);
    } else {
      keyValueTable(
        payload.products.map((product) => [
          product.item_id
            .toLowerCase()
            .replace(/^item_/, '')
            .replaceAll('_', '-'),
          `${product.name} · $${product.price.amount / 100} · ${product.stock_count} in stock`,
        ]),
      );
      process.stdout.write(`${muted(`${payload.products.length} products`)}\n`);
    }
  } finally {
    await mockApi.close();
  }
}

export async function runCli(arguments_ = []) {
  await executeCliTarget(arguments_);
}

export async function verifyCli() {
  const state = await loadState();
  const arguments_ = ['catalog', 'search', '--query', 't-shirt', '--limit', '2'];
  if (state.changePrepared) {
    arguments_.push('--location-id', 'L_MAIN');
  }
  await executeCliTarget(arguments_, { verify: true });
}

export async function initializeMcp() {
  const state = await loadState();
  if (!requireState(state, 'lintFixed', 'Run `forge lint --fix` first.')) {
    return;
  }
  await runTasks([
    { title: 'Analyzed API portfolio for agent use', duration: 420 },
    { title: 'Generated 32 tools and 4 resources', duration: 480 },
    { title: 'Validated tool schemas and example calls', duration: 360 },
  ]);
  state.mcpInitialized = true;
  await writeConfig(state);
  await saveState(state);
  process.stdout.write(`\n${success('✓')} Initialized Square Storefront MCP\n\n`);
  keyValueTable([
    ['Tools', '32'],
    ['Resources', '4'],
  ]);
  next(['forge mcp verify']);
}

export async function verifyMcp() {
  const state = await loadState();
  if (!requireState(state, 'mcpInitialized', 'Run `forge mcp init` first.')) {
    return;
  }
  await verifyMcpTarget();
  await runTasks([
    { title: 'Official MCP Inspector discovered 32 tools over stdio' },
    { title: 'Called check_availability through MCP and the Square mock API' },
    { title: 'Validated the structured result against the generated schema' },
  ]);
  keyValueTable([
    ['Target', 'Generated MCP server'],
    ['Client', 'Official MCP Inspector'],
    ['Upstream', 'Local Square mock API'],
    ['Path', 'Inspector → MCP tool → HTTP API → structured result'],
  ]);
  process.stdout.write(`${success('✓ MCP target verified end to end')}\n\n`);
  state.mcpVerified = true;
  await saveState(state);
}

export async function serveMcp({ inspect: withInspector }) {
  const state = await loadState();
  if (!requireState(state, 'mcpInitialized', 'Run `forge mcp init` first.')) {
    return;
  }
  if (!requireState(state, 'mcpVerified', 'Run `forge mcp verify` first.')) {
    return;
  }
  if (!withInspector) {
    fail('Use `forge mcp serve --inspect` to open the Inspector.');
    return;
  }
  await runTasks([{ title: 'Started verified MCP server with 32 tools and 4 resources' }]);
  process.stdout.write(`${muted('Opening MCP Inspector')}\n\n`);
  await runInspector(['--web', process.execPath, mcpServerFile]);
}

export async function showDiff() {
  const state = await loadState();
  if (!requireState(state, 'mcpInitialized', 'Initialize the MCP product first.')) {
    return;
  }
  if (!state.changePrepared) {
    fail('No product change found. Update a source before running `forge diff`.');
    return;
  }
  await runTasks([
    { title: 'Compared the unified product model' },
    { title: 'Projected the change across API, CLI, and MCP' },
  ]);
  heading('catalog.searchProducts changed');
  keyValueTable([
    ['API', `Added optional ${accent('location_id')} filter`],
    ['CLI', `Adds ${accent('--location-id')}`],
    ['MCP', `Adds ${accent('location_id')} to ${accent('search_products')}`],
  ]);
  state.cliVerified = false;
  state.mcpVerified = false;
  await saveState(state);
  process.stdout.write(`\n${success('No breaking changes detected.')}\n`);
  next([
    'forge cli run -- catalog search --query t-shirt --limit 2 --location-id L_MAIN',
    'forge cli verify',
    'forge mcp verify',
    'forge mcp deploy',
  ]);
}

async function deploymentAnswers() {
  if (process.env.FORGE_DEMO_AUTOMATED === '1') {
    return {
      profile: 'default',
      account: 'Square Storefront',
      worker: 'square-storefront-mcp',
      hostname: 'mcp.square-storefront.example',
      access: 'Square OAuth, read-only',
      approved: true,
    };
  }
  clack.intro(accent('Deploy Square Storefront MCP'));
  const answers = await clack.group(
    {
      profile: () =>
        clack.select({
          message: 'Cloudflare profile',
          options: [{ value: 'default', label: 'default' }],
        }),
      account: () =>
        clack.select({
          message: 'Cloudflare account',
          options: [{ value: 'Square Storefront', label: 'Square Storefront' }],
        }),
      worker: () =>
        clack.text({
          message: 'Worker name',
          defaultValue: 'square-storefront-mcp',
          placeholder: 'square-storefront-mcp',
        }),
      hostname: () =>
        clack.text({
          message: 'Custom domain',
          defaultValue: 'mcp.square-storefront.example',
          placeholder: 'mcp.square-storefront.example',
        }),
      access: () =>
        clack.select({
          message: 'Square access',
          options: [
            { value: 'Square OAuth, read-only', label: 'OAuth · read-only' },
            { value: 'Square OAuth, inventory write', label: 'OAuth · inventory write' },
          ],
        }),
      approved: () => clack.confirm({ message: 'Deploy version 24c91e0 to production?', initialValue: true }),
    },
    { onCancel: () => clack.cancel('Deployment cancelled.') },
  );
  if (Object.values(answers).some(clack.isCancel) || !answers.approved) {
    return undefined;
  }
  return answers;
}

export async function deployMcp() {
  const state = await loadState();
  if (!requireState(state, 'mcpInitialized', 'Run `forge mcp init` first.')) {
    return;
  }
  if (!requireState(state, 'mcpVerified', 'Run `forge mcp verify` first.')) {
    return;
  }
  process.stdout.write(`${success('✓')} Using end-to-end-verified MCP build 24c91e0\n`);
  const answers = await deploymentAnswers();
  if (!answers) {
    return;
  }
  await runTasks([
    { title: 'Built Worker (1.8 MiB)', duration: 360 },
    { title: 'Uploaded Worker version 24c91e0', duration: 420 },
    { title: 'Deployed version to production', duration: 480 },
    { title: 'Configured custom domain mcp.square-storefront.example', duration: 320 },
    { title: 'Health check passed', duration: 360 },
  ]);
  state.deployed = true;
  await saveState(state);
  await sleep(100);
  resultBox(
    [
      pc.bold('Deployed Square Storefront MCP'),
      '',
      `Endpoint   ${endpoint}`,
      'Tools      32',
      'Resources  4',
      `Access     ${answers.access}`,
      `Verified   MCP → mock Square API`,
      `Status     ${success('Healthy')}`,
    ].join('\n'),
  );
  next([`claude mcp add square-storefront ${endpoint}`]);
}
