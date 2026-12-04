import { Command } from 'commander';

import { printHelp } from './help.js';
import {
  addSources,
  deployMcp,
  initialize,
  initializeCli,
  initializeMcp,
  inspect,
  lint,
  runCli,
  serveMcp,
  showDiff,
  verifyCli,
  verifyMcp,
} from './scenes.js';

const program = new Command();
program.name('forge').description('Build products from your APIs').showHelpAfterError();

program.command('init').description('Create the Forge project configuration').action(initialize);

const source = program.command('source').description('Manage API descriptions');
source.command('add').description('Add API descriptions').argument('<source...>').action(addSources);

program.command('inspect').description('Inspect the unified product').action(inspect);
program
  .command('lint')
  .description('Check and repair API descriptions')
  .option('--fix', 'apply automatic fixes')
  .action(lint);

const cli = program.command('cli').description('Manage the generated CLI product');
cli.command('init').description('Initialize the CLI product').action(initializeCli);
cli
  .command('run')
  .description('Generate and run the CLI product')
  .argument('[args...]', 'arguments passed to the generated CLI')
  .action(runCli);
cli
  .command('verify')
  .description('Verify the generated CLI end to end')
  .argument('[args...]', 'arguments passed to the generated CLI')
  .action(verifyCli);

const mcp = program.command('mcp').description('Manage the generated MCP product');
mcp.command('init').description('Initialize the MCP product').action(initializeMcp);
mcp.command('verify').description('Verify the MCP product end to end').action(verifyMcp);
mcp
  .command('serve')
  .description('Serve the static MCP inspector')
  .option('--inspect', 'open the inspector')
  .action(serveMcp);
mcp.command('deploy').description('Deploy the MCP product').action(deployMcp);

program.command('diff').description('Show one change across every product').action(showDiff);

const arguments_ = process.argv.slice(2);
if (arguments_.length === 0 || (arguments_.length === 1 && ['--help', '-h'].includes(arguments_[0]))) {
  printHelp();
} else {
  await program.parseAsync(process.argv);
}
