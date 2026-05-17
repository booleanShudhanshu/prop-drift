# prop-drift

[![npm version](https://img.shields.io/npm/v/prop-drift.svg)](https://www.npmjs.com/package/prop-drift)
[![npm downloads](https://img.shields.io/npm/dm/prop-drift.svg)](https://www.npmjs.com/package/prop-drift)
[![license](https://img.shields.io/npm/l/prop-drift.svg)](LICENSE)

> Find props defined in React components that are never passed by any caller.

## Quick start

```bash
npm install -g prop-drift
prop-drift ./src
```

```
prop-drift — dead props detector
Scanned 48 files · 12 components · 94 props

┌───────────────┬──────────────┬─────────┬──────────┬──────────────────────────────┐
│ Component     │ Prop         │ Type    │ Optional │ Defined at                   │
├───────────────┼──────────────┼─────────┼──────────┼──────────────────────────────┤
│ Button        │ loadingText  │ string  │ optional │ src/Button.tsx:8             │
│               │ iconRight    │ ReactNode│ optional│ src/Button.tsx:9             │
│  → src/Button.tsx:4                                                              │
├───────────────┼──────────────┼─────────┼──────────┼──────────────────────────────┤
│ Modal         │ onBackdropClick│ () => void│optional│ src/Modal.tsx:14          │
│  → src/Modal.tsx:20                                                              │
└───────────────┴──────────────┴─────────┴──────────┴──────────────────────────────┘

✖ 3 dead props found across 2 components
```

## What it does

`prop-drift` performs static analysis on your TypeScript/React codebase to find **phantom props** — properties declared in a component's Props interface that no caller ever passes. These are dead code and can be safely removed (or they indicate a missing feature that was planned but never wired up).

## How it works

1. **Scans** every `.ts` / `.tsx` file in your project
2. **Finds** component `Props` interfaces and type aliases
3. **Indexes** every JSX call site and records which props are actually passed
4. **Cross-references** definitions vs usages to surface props never passed
5. Optionally runs `git blame` on each dead prop's definition line to show who last touched it

## Installation

```bash
# Install globally
npm install -g prop-drift
prop-drift ./src

# Install as a dev dependency
npm install -D prop-drift
```

Once installed as a dev dependency, add it to your `package.json` scripts:

```json
"scripts": {
  "check:props": "prop-drift ./src",
  "check:props:blame": "prop-drift ./src --blame",
  "check:props:ci": "prop-drift ./src --fail-on-dead"
}
```

> **Note:** npm swallows flags placed after the script name. Use `--` to forward extra flags:
> ```bash
> npm run check:props -- --blame   # works
> npm run check:props --blame      # does NOT work
> ```

## Usage

```
prop-drift [dir] [options]

Arguments:
  dir                   Root directory to scan (default: current directory)

Options:
  -t, --tsconfig <path> Path to tsconfig.json (auto-detected if omitted)
  -e, --exclude <globs> Additional glob patterns to exclude
  --blame               Show git blame info (last commit) for each dead prop
  --required-only       Only report required (non-optional) dead props
  --json                Output results as JSON
  --fail-on-dead        Exit with code 1 if dead props are found (for CI)
  -V, --version         Show version
  -h, --help            Show help
```

### Examples

```bash
# Scan src/ directory
prop-drift ./src

# Show who last touched each dead prop
prop-drift ./src --blame

# Only care about required (non-optional) dead props
prop-drift ./src --required-only

# CI mode: fail the build if dead props exist
prop-drift ./src --fail-on-dead

# JSON output for custom tooling
prop-drift ./src --json > dead-props.json

# Use a specific tsconfig
prop-drift ./src --tsconfig ./tsconfig.app.json

# Exclude test fixtures
prop-drift ./src --exclude "**/__fixtures__/**" "**/*.mock.tsx"
```

### Using with npm scripts

When running via `npm run`, pass extra flags after `--`:

```bash
npm run check:props                    # plain scan
npm run check:props -- --blame         # with git blame
npm run check:props -- --required-only # required props only
npm run check:props -- --json          # JSON output
```

## What gets analyzed

**Detected patterns:**

```tsx
// Named interface
interface ButtonProps { label: string; disabled?: boolean }
function Button(props: ButtonProps) { ... }
const Button = (props: ButtonProps) => { ... }
const Button: React.FC<ButtonProps> = (props) => { ... }

// Type alias
type ButtonProps = { label: string; disabled?: boolean }

// Inline object type
function Button({ label }: { label: string; disabled?: boolean }) { ... }
```

**Conservatively skipped** (can't be analyzed statically):

```tsx
// Spread props — we don't know which props are passed at runtime
<Button {...buttonProps} />
```

Components where *any* call site uses spread props are skipped entirely and reported as warnings.

**Always excluded by default:**

- `*.test.tsx` / `*.spec.tsx`
- `*.stories.tsx`
- `node_modules/`, `dist/`, `.next/`, `build/`

## Output formats

### Table (default)

Human-readable grouped table showing component, prop, type, optional status, and source location.

### JSON (`--json`)

```json
{
  "deadProps": [
    {
      "component": "Button",
      "componentFile": "/abs/path/src/Button.tsx",
      "componentLine": 4,
      "prop": "loadingText",
      "propType": "string",
      "propOptional": true,
      "propFile": "/abs/path/src/Button.tsx",
      "propLine": 8,
      "gitBlame": {
        "hash": "a1b2c3d4",
        "author": "Jane Smith",
        "date": "2024-01-15",
        "summary": "add loading state to Button"
      }
    }
  ],
  "totalComponents": 12,
  "totalPropsChecked": 94,
  "scannedFiles": 48,
  "skippedComponents": ["DataTable"]
}
```

## CI integration

Add to your CI pipeline to prevent dead props from accumulating:

```yaml
# GitHub Actions example
- name: Check for dead props
  run: prop-drift ./src --required-only --fail-on-dead
```

## Limitations

- **Spread props**: components with `{...props}` call sites are skipped
- **Dynamic component names**: `React.createElement(Comp, ...)` or `const Tag = Foo; <Tag />` are not tracked
- **Cross-package components**: only analyzes props within the scanned directory
- **Programmatic usage**: only JSX call sites are tracked, not `React.createElement`

## License

MIT
