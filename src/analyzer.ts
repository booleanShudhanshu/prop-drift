import * as fs from 'fs';
import * as path from 'path';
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
  const candidates = ['tsconfig.json', 'tsconfig.app.json', 'tsconfig.base.json'];
  for (const c of candidates) {
    const full = path.join(cwd, c);
    if (fs.existsSync(full)) return full;
  }
  return undefined;
}

export async function analyze(opts: AnalyzeOptions = {}): Promise<AnalysisResult> {
  const cwd = path.resolve(opts.cwd ?? process.cwd());
  const exclude = [...DEFAULT_EXCLUDE, ...(opts.exclude ?? [])];
  const useBlame = opts.blame ?? false;

  // ── Set up ts-morph Project ───────────────────────────────────────────────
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
    // No tsconfig found — add all TSX/TS files under cwd manually
    project = new Project({
      compilerOptions: {
        jsx: 4 as any, // JsxEmit.ReactJSX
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
    const fp = sourceFile.getFilePath();
    if (shouldExclude(fp, cwd, exclude)) {
      project.removeSourceFile(sourceFile);
    }
  }

  const sourceFiles = project.getSourceFiles();
  const scannedFiles = sourceFiles.length;

  // ── Extract & analyse ─────────────────────────────────────────────────────
  const components = extractComponents(project);
  const jsxUsages = collectJsxUsages(project);

  const deadProps: DeadProp[] = [];
  const skippedComponents: string[] = [];
  let totalPropsChecked = 0;

  const inGitRepo = useBlame && isGitRepo(cwd);

  for (const component of components) {
    const usages = jsxUsages.get(component.name) ?? [];

    // If the component is never used anywhere, skip — it might be a library export
    // and we can't know what consumers do with it.
    if (usages.length === 0) continue;

    // If ANY call site uses spread props, we can't safely analyze this component
    const hasSpreads = usages.some((u) => u.hasSpreadProps);
    if (hasSpreads) {
      skippedComponents.push(component.name);
      continue;
    }

    // Union of all props actually passed across every call site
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

  // Stable sort: by component name, then prop name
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
  return patterns.some((pattern) => micromatch(rel, pattern));
}

/** Minimal glob matching without an extra dependency */
function micromatch(filePath: string, pattern: string): boolean {
  // Strip leading !
  const negated = pattern.startsWith('!');
  const p = negated ? pattern.slice(1) : pattern;

  const regex = globToRegex(p);
  const matched = regex.test(filePath);
  return negated ? !matched : matched;
}

function globToRegex(glob: string): RegExp {
  let src = glob
    .replace(/\./g, '\\.')
    .replace(/\*\*\//g, '(.+/)?')
    .replace(/\*\*/g, '.*')
    .replace(/\*/g, '[^/]*')
    .replace(/\{([^}]+)\}/g, (_m, inner) => `(${inner.split(',').join('|')})`);
  return new RegExp(`^${src}$`);
}
