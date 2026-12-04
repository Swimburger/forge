import { spawn } from 'node:child_process';
import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

import { knownSources } from '../src/constants.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const project = path.join(root, 'square-storefront');
const shell = process.env.SHELL ?? '/bin/zsh';
const terminal = createInterface({ input: process.stdin, output: process.stdout });
const speed = process.env.FORGE_DEMO_SPEED ?? 'normal';
const environment = {
  ...process.env,
  FORGE_DEMO_SPEED: speed,
  PATH: `${path.join(root, 'bin')}:${process.env.PATH}`,
};

const commands = [
  'forge init',
  'forge --help',
  `forge source add ${knownSources.join(' ')}`,
  'forge inspect',
  'forge lint',
  'forge lint --fix',
  'forge cli init',
  'forge cli run -- catalog search --query t-shirt --limit 2',
  'forge cli run -- catalog search --query t-shirt --limit 2',
  'forge cli verify -- catalog search --query t-shirt --limit 2',
  'forge mcp init',
  'forge mcp verify',
  'forge mcp serve --inspect',
  'pnpm --dir .. prepare:diff',
  'forge diff',
  'forge cli run -- catalog search --query t-shirt --limit 2 --location-id L_MAIN',
  'forge cli verify -- catalog search --query t-shirt --limit 2 --location-id L_MAIN',
  'forge mcp verify',
  'forge mcp deploy',
];

let activeChild;
let inspectorChild;
let inspectorExit;

async function reset() {
  await mkdir(project, { recursive: true });
  await rm(path.join(project, '.forge-demo'), { recursive: true, force: true });
  await rm(path.join(project, 'forge.yml'), { force: true });
  await rm(path.join(project, 'specs'), { recursive: true, force: true });
  await cp(path.join(root, 'fixtures', 'specs'), path.join(project, 'specs'), { recursive: true });
}

function execute(command) {
  return new Promise((resolve, reject) => {
    terminal.pause();
    activeChild = spawn(shell, ['-c', command], {
      cwd: project,
      env: environment,
      stdio: 'inherit',
    });
    activeChild.once('error', (error) => {
      activeChild = undefined;
      terminal.resume();
      reject(error);
    });
    activeChild.once('exit', (code, signal) => {
      activeChild = undefined;
      terminal.resume();
      if (code === 0 || code === 130 || signal === 'SIGINT') {
        resolve();
      } else {
        reject(new Error(`Command exited with ${signal ?? `code ${code}`}: ${command}`));
      }
    });
  });
}

function launchInspector(command) {
  return new Promise((resolve, reject) => {
    inspectorChild = spawn(shell, ['-c', command], {
      cwd: project,
      detached: true,
      env: environment,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let ready = false;
    let output = '';
    let settleTimer;
    const forward = (stream, destination) => {
      stream.setEncoding('utf8');
      stream.on('data', (chunk) => {
        destination.write(chunk);
        output += chunk;
        if (!ready && output.includes('MCP Inspector Web is up and running')) {
          clearTimeout(settleTimer);
          settleTimer = setTimeout(() => {
            ready = true;
            resolve();
          }, 300);
        }
      });
    };
    forward(inspectorChild.stdout, process.stdout);
    forward(inspectorChild.stderr, process.stderr);
    inspectorChild.once('error', reject);
    inspectorExit = new Promise((exitResolve) => inspectorChild.once('exit', exitResolve));
    inspectorChild.once('exit', (code, signal) => {
      clearTimeout(settleTimer);
      if (!ready) {
        reject(new Error(`Inspector exited with ${signal ?? `code ${code}`}`));
      }
    });
  });
}

async function stopInspector() {
  if (!inspectorChild) {
    return;
  }
  try {
    process.kill(-inspectorChild.pid, 'SIGINT');
  } catch (error) {
    if (error.code !== 'ESRCH') {
      throw error;
    }
  }
  await inspectorExit;
  inspectorChild = undefined;
  inspectorExit = undefined;
}

async function prefilledCommand(command) {
  const answer = terminal.question('');
  terminal.write(command);
  let entered;
  try {
    entered = (await answer).trim();
  } catch (error) {
    if (error.code === 'ABORT_ERR') {
      process.stdout.write('\n');
      return false;
    }
    throw error;
  }
  if (entered.length > 0) {
    await stopInspector();
    if (entered === 'forge mcp serve --inspect') {
      await launchInspector(entered);
    } else {
      await execute(entered);
    }
    process.stdout.write('\n\n');
  }
  return true;
}

process.on('SIGINT', () => {
  if (activeChild) {
    try {
      process.kill(-activeChild.pid, 'SIGINT');
    } catch (error) {
      if (error.code !== 'ESRCH') {
        throw error;
      }
    }
  } else {
    terminal.close();
    process.exitCode = 130;
  }
});

try {
  await reset();
  for (const command of commands) {
    if (!(await prefilledCommand(command))) {
      break;
    }
  }
} finally {
  await stopInspector();
  terminal.close();
}
