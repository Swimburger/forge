import * as clack from '@clack/prompts';
import boxen from 'boxen';
import Table from 'cli-table3';
import pc from 'picocolors';

const speedMultipliers = { normal: 1, fast: 0.18, instant: 0 };
const configuredSpeed = process.env.FORGE_DEMO_SPEED ?? 'normal';
const speed = speedMultipliers[configuredSpeed] ?? speedMultipliers.normal;

function rgb(red, green, blue) {
  return (text) => (pc.isColorSupported ? `\u001B[38;2;${red};${green};${blue}m${text}\u001B[39m` : String(text));
}

export const forgeOrange = rgb(246, 130, 31);
export const forgeGold = rgb(255, 179, 0);
export const accent = forgeOrange;
export const success = pc.green;
export const warning = pc.yellow;
export const danger = pc.red;
export const muted = pc.dim;

export function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds * speed));
}

export async function runTasks(tasks) {
  if (speed === 0 || !process.stdout.isTTY) {
    for (const task of tasks) {
      process.stdout.write(`${success('✓')} ${task.title}\n`);
    }
    return;
  }

  for (const task of tasks) {
    const spinner = clack.spinner();
    spinner.start(accent(task.pending ?? task.title));
    await sleep(task.duration ?? 320);
    spinner.stop(success(task.title));
  }
}

export function next(commands) {
  process.stdout.write(`\n${accent('Next:')}\n`);
  for (const command of commands) {
    process.stdout.write(`  ${command}\n`);
  }
}

export function heading(text) {
  process.stdout.write(`\n${forgeOrange('◆')} ${pc.bold(text)}\n`);
}

export function keyValueTable(rows) {
  const table = new Table({
    chars: {
      top: '',
      'top-mid': '',
      'top-left': '',
      'top-right': '',
      bottom: '',
      'bottom-mid': '',
      'bottom-left': '',
      'bottom-right': '',
      left: '',
      'left-mid': '',
      mid: '',
      'mid-mid': '',
      right: '',
      'right-mid': '',
      middle: '',
    },
    style: { 'padding-left': 0, 'padding-right': 2, head: [], border: [] },
  });
  for (const [key, value] of rows) {
    table.push([muted(key), value]);
  }
  process.stdout.write(`${table.toString()}\n`);
}

export function resultBox(text) {
  process.stdout.write(
    `${boxen(text, { borderColor: 'yellow', borderStyle: 'round', padding: 1, margin: { top: 1, bottom: 0, left: 0, right: 0 } })}\n`,
  );
}

export function wordmark() {
  return `${forgeOrange('◆')} ${pc.bold(forgeOrange('FORGE'))}`;
}

export function initArt() {
  const upper = [
    '  ███████╗ ██████╗ ██████╗  ██████╗ ███████╗',
    '  ██╔════╝██╔═══██╗██╔══██╗██╔════╝ ██╔════╝',
    '  █████╗  ██║   ██║██████╔╝██║  ███╗█████╗  ',
  ];
  const lower = [
    '  ██╔══╝  ██║   ██║██╔══██╗██║   ██║██╔══╝  ',
    '  ██║     ╚██████╔╝██║  ██║╚██████╔╝███████╗',
    '  ╚═╝      ╚═════╝ ╚═╝  ╚═╝ ╚═════╝ ╚══════╝',
  ];
  process.stdout.write(`\n${forgeGold('        ✦       ·       ✦       ·       ✦')}\n`);
  process.stdout.write(`${pc.bold(forgeOrange(upper.join('\n')))}\n`);
  process.stdout.write(`${pc.bold(forgeGold(lower.join('\n')))}\n`);
  process.stdout.write(`${forgeOrange('  ──────────────────────────────────────────────')}\n`);
  process.stdout.write(`${pc.bold('              SHAPE THE INTERFACE')}\n`);
  process.stdout.write(`${muted('       APIs in. Tools, CLIs, and agents out.')}\n\n`);
}

export function fail(message) {
  process.stderr.write(`${danger('Error:')} ${message}\n`);
  process.exitCode = 1;
}
