import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { Project } from 'ts-morph';
import { extractComponents } from './extractor';
import { getBlame, isGitRepo } from './git';
import { AnalysisResult, AnalyzeOptions, DeadProp } from './types';
import { collectJsxUsages } from './usage';

const DEFAULT_EXCLUDE = [
  '**/*.test.tsx',
  '**/*.test.ts',
  '**/*.spec.tsx',
  '**/*.spec.ts',
  '**/*.stories.tsx',
  '**/*.stories.ts',
  '**/node_modules/**',
  '**/dist/**',
  '**/.next/**',
  '**/build/**',
];

function findTsConfig(cwd: string): string | undefined {
  for (const candidate of ['tsconfig.json', 'tsconfig.app.json', 'tsconfig.base.json']) {
    const full = path.join(cwd, candidate);
    if (fs.existsSync(full)) return full;
  }
  return undefined;
}

export async function analyze(opts: AnalyzeOptions = {}): Promise<AnalysisResult> {
  const cwd = path.resolve(opts.cwd ?? process.cwd());
  const exclude = [...DEFAULT_EXCLUDE, ...(opts.exclude ?? [])];
  const useBlame = opts.blame ?? false;

  const tsconfigPath = opts.tsconfig
    ? path.resolve(opts.tsconfig)
    : findTsConfig(cwd);

  let project: Project;

  if (tsconfigPath && fs.existsSync(tsconfigPath)) {
    project = new Project({
      tsConfigFilePath: tsconfigPath,
      skipAddingFilesFromTsConfig: false,
    });
  } else {
    project = new Project({
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        allowJs: true,
      },
    });
    project.addSourceFilesAtPaths([
      path.join(cwd, '**/*.{ts,tsx}'),
      '!' + path.join(cwd, 'node_modules/**'),
    ]);
  }

  // Remove excluded files
  for (const sourceFile of project.getSourceFiles()) {
    if (shouldExclude(sourceFile.getFilePath(), cwd, exclude)) {
      project.removeSourceFile(sourceFile);
    }
  }

  const scannedFiles = project.getSourceFiles().length;
  const components = extractComponents(project);
  const jsxUsages = collectJsxUsages(project);

  const deadProps: DeadProp[] = [];
  const skippedComponents: string[] = [];
  let totalPropsChecked = 0;

  const inGitRepo = useBlame && isGitRepo(cwd);

  for (const component of components) {
    const usages = jsxUsages.get(component.name) ?? [];

    // Skip components never used — could be a library export
    if (usages.length === 0) continue;

    // Any spread call site means we can't safely analyze
    if (usages.some((u) => u.hasSpreadProps)) {
      skippedComponents.push(component.name);
      continue;
    }

    const everPassed = new Set<string>();
    for (const usage of usages) {
      for (const prop of usage.propsUsed) everPassed.add(prop);
    }

    for (const propDef of component.props) {
      totalPropsChecked++;
      if (opts.requiredOnly && propDef.optional) continue;
      if (everPassed.has(propDef.name)) continue;

      const dead: DeadProp = {
        component: component.name,
        componentFile: component.filePath,
        componentLine: component.line,
        prop: propDef.name,
        propType: propDef.typeText,
        propOptional: propDef.optional,
        propFile: propDef.filePath,
        propLine: propDef.line,
      };

      if (useBlame && inGitRepo) {
        dead.gitBlame = getBlame(propDef.filePath, propDef.line, cwd);
      }

      deadProps.push(dead);
    }
  }

  deadProps.sort((a, b) =>
    a.component !== b.component
      ? a.component.localeCompare(b.component)
      : a.prop.localeCompare(b.prop),
  );

  return {
    deadProps,
    totalComponents: components.length,
    totalPropsChecked,
    scannedFiles,
    skippedComponents: [...new Set(skippedComponents)],
  };
}

function shouldExclude(filePath: string, cwd: string, patterns: string[]): boolean {
  const rel = path.relative(cwd, filePath);
  return patterns.some((pattern) => matchGlob(rel, pattern));
}

function matchGlob(filePath: string, pattern: string): boolean {
  const negated = pattern.startsWith('!');
  const p = negated ? pattern.slice(1) : pattern;
  const matched = globToRegex(p).test(filePath);
  return negated ? !matched : matched;
}

function globToRegex(glob: string): RegExp {
  const src = glob
    .replace(/\./g, '\\.')
    .replace(/\*\*\//g, '(.+/)?')
    .replace(/\*\*/g, '.*')
    .replace(/\*/g, '[^/]*')
    .replace(/\{([^}]+)\}/g, (_m, inner) => `(${inner.split(',').join('|')})`);
  return new RegExp(`^${src}$`);
}
