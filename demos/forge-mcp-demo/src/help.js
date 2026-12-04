import pc from 'picocolors';

import { accent, wordmark } from './ui.js';

export function printHelp() {
  process.stdout.write(`${wordmark()}  ${pc.dim('Build products from your APIs')}\n\n`);
  process.stdout.write('Turn API descriptions into products for developers and agents.\n\n');
  process.stdout.write(`${accent(pc.bold('Project'))}\n`);
  process.stdout.write('  forge init\n  forge inspect\n  forge lint\n  forge watch\n  forge diff\n\n');
  process.stdout.write(`${accent(pc.bold('Sources'))}\n`);
  process.stdout.write('  forge source add <source...>\n\n');
  process.stdout.write(`${accent(pc.bold('Products'))}\n`);
  process.stdout.write('  forge docs init      forge docs serve\n');
  process.stdout.write('  forge cli init       forge cli run         forge cli verify\n');
  process.stdout.write('  forge mcp init       forge mcp verify      forge mcp serve       forge mcp deploy\n\n');
}
