export interface PropDefinition {
  name: string;
  optional: boolean;
  typeText: string;
  filePath: string;
  line: number;
}

export interface ComponentInfo {
  name: string;
  filePath: string;
  line: number;
  props: PropDefinition[];
  propsInterfaceName?: string;
}

/**
 * Tracks how a component is used at a JSX call site.
 * hasSpreadProps means we can't statically know which props are passed,
 * so we conservatively skip dead-prop analysis for that component.
 */
export interface JsxUsage {
  componentName: string;
  propsUsed: Set<string>;
  hasSpreadProps: boolean;
  filePath: string;
  line: number;
}

export interface GitBlameInfo {
  hash: string;
  author: string;
  date: string;
  summary: string;
}

export interface DeadProp {
  component: string;
  componentFile: string;
  componentLine: number;
  prop: string;
  propType: string;
  propOptional: boolean;
  propFile: string;
  propLine: number;
  gitBlame?: GitBlameInfo;
}

export interface AnalysisResult {
  deadProps: DeadProp[];
  totalComponents: number;
  totalPropsChecked: number;
  scannedFiles: number;
  /** Components skipped because all their call sites use spread props */
  skippedComponents: string[];
}

export interface AnalyzeOptions {
  /** Root directory to scan (defaults to cwd) */
  cwd?: string;
  /** Path to tsconfig.json (auto-detected if omitted) */
  tsconfig?: string;
  /** Glob patterns to exclude */
  exclude?: string[];
  /** Include git blame info for each dead prop */
  blame?: boolean;
  /** Only report required (non-optional) dead props */
  requiredOnly?: boolean;
}
