#!/usr/bin/env node
import { Command } from 'commander';
import { analyze } from './analyzer';
import { printJson, printSummaryLine, printTable } from './reporter';

const pkg = require('../package.json') as { version: string; description: string };

const program = new Command();

program
  .name('prop-drift')
  .description(pkg.description)
  .version(pkg.version)
  // Positional: directory to scan (defaults to cwd)
  .argument('[dir]', 'Root directory to scan', '.')
  .option('-t, --tsconfig <path>', 'Path to tsconfig.json (auto-detected if omitted)')
  .option(
    '-e, --exclude <patterns...>',
    'Additional glob patterns to exclude (node_modules/dist always excluded)',
  )
  .option('--blame', 'Show git blame info (last commit) for each dead prop', false)
  .option('--required-only', 'Only report required (non-optional) dead props', false)
  .option('--json', 'Output results as JSON', false)
  .option('--fail-on-dead', 'Exit with code 1 if dead props are found (useful in CI)', false)
  .action(async (dir: string, options) => {
    try {
      const result = await analyze({
        cwd: dir,
        tsconfig: options.tsconfig,
        exclude: options.exclude,
        blame: options.blame,
        requiredOnly: options.requiredOnly,
      });

      if (options.json) {
        printJson(result);
      } else {
        printTable(result, process.cwd());
      }

      if (options.failOnDead && result.deadProps.length > 0) {
        process.exit(1);
      }
    } catch (err) {
      if (err instanceof Error) {
        console.error('prop-drift error:', err.message);
      } else {
        console.error('prop-drift error:', err);
      }
      process.exit(2);
    }
  });

program.parse();
