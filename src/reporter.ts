import chalk from 'chalk';
import Table from 'cli-table3';
import * as path from 'path';
import { AnalysisResult, DeadProp } from './types';

// ── JSON ─────────────────────────────────────────────────────────────────────

export function printJson(result: AnalysisResult): void {
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}

// ── Table / human-readable ───────────────────────────────────────────────────

export function printTable(result: AnalysisResult, cwd: string): void {
  const { deadProps, totalComponents, totalPropsChecked, scannedFiles, skippedComponents } =
    result;

  // Header summary
  console.log('');
  console.log(
    chalk.bold('prop-drift') +
      chalk.dim(' — dead props detector'),
  );
  console.log(
    chalk.dim(
      `Scanned ${scannedFiles} files · ${totalComponents} components · ${totalPropsChecked} props`,
    ),
  );
  if (skippedComponents.length > 0) {
    console.log(
      chalk.yellow(
        `⚠  Skipped ${skippedComponents.length} component(s) with spread props (can't analyze statically)`,
      ),
    );
  }
  console.log('');

  if (deadProps.length === 0) {
    console.log(chalk.green('✓ No dead props found!'));
    console.log('');
    return;
  }

  // Group by component for cleaner output
  const byComponent = new Map<string, DeadProp[]>();
  for (const dp of deadProps) {
    const key = `${dp.component}:${dp.componentFile}`;
    if (!byComponent.has(key)) byComponent.set(key, []);
    byComponent.get(key)!.push(dp);
  }

  const hasBlame = deadProps.some((dp) => dp.gitBlame !== undefined);

  const headers = ['Component', 'Prop', 'Type', 'Optional', 'Defined at'];
  if (hasBlame) headers.push('Last commit', 'Author');

  const table = new Table({
    head: headers.map((h) => chalk.cyan(h)),
    style: { head: [], border: [] },
    wordWrap: true,
  });

  for (const [, props] of byComponent) {
    const first = props[0];
    const relFile = path.relative(cwd, first.componentFile);

    props.forEach((dp, i) => {
      const relPropFile = path.relative(cwd, dp.propFile);
      const row: string[] = [
        i === 0 ? chalk.bold(dp.component) : '',
        chalk.red(dp.prop),
        chalk.dim(dp.propType),
        dp.propOptional ? chalk.dim('optional') : chalk.yellow('required'),
        chalk.dim(`${relPropFile}:${dp.propLine}`),
      ];

      if (hasBlame) {
        if (dp.gitBlame) {
          row.push(
            chalk.dim(dp.gitBlame.hash) + '\n' + chalk.dim(dp.gitBlame.summary.slice(0, 40)),
            chalk.dim(dp.gitBlame.author) + '\n' + chalk.dim(dp.gitBlame.date),
          );
        } else {
          row.push(chalk.dim('—'), chalk.dim('—'));
        }
      }

      table.push(row);
    });

    // Separator row (component location)
    table.push([
      { colSpan: hasBlame ? 7 : 5, content: chalk.dim(`  → ${relFile}:${first.componentLine}`) },
    ]);
  }

  console.log(table.toString());
  console.log('');
  console.log(
    chalk.red(`✖ ${deadProps.length} dead prop${deadProps.length === 1 ? '' : 's'} found`) +
      chalk.dim(
        ` across ${byComponent.size} component${byComponent.size === 1 ? '' : 's'}`,
      ),
  );
  console.log('');
}

export function printSummaryLine(result: AnalysisResult): void {
  if (result.deadProps.length === 0) {
    console.error(chalk.green('prop-drift: no dead props found'));
  } else {
    console.error(
      chalk.red(`prop-drift: ${result.deadProps.length} dead prop(s) found`),
    );
  }
}
