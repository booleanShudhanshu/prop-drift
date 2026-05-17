import assert from 'assert';
import * as path from 'path';
import { analyze } from '../src/analyzer';

const FIXTURES = path.join(__dirname, '..', 'fixtures', 'src');
const TSCONFIG = path.join(__dirname, '..', 'fixtures', 'tsconfig.json');

let passed = 0;
let failed = 0;

function test(label: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${label}`);
    passed++;
  } catch (err) {
    const msg = err instanceof assert.AssertionError ? err.message : String(err);
    console.error(`  ✗ ${label}\n    ${msg}`);
    failed++;
  }
}

async function run() {
  console.log('Running prop-drift integration tests...\n');

  const result = await analyze({ cwd: FIXTURES, tsconfig: TSCONFIG, blame: false });

  function dead(component: string): string[] {
    return result.deadProps
      .filter((d) => d.component === component)
      .map((d) => d.prop)
      .sort();
  }

  // ── Button ────────────────────────────────────────────────────────────────
  console.log('Button');
  test('reports loadingText as dead', () =>
    assert.ok(dead('Button').includes('loadingText'), `got: ${dead('Button')}`));
  test('reports iconRight as dead', () =>
    assert.ok(dead('Button').includes('iconRight'), `got: ${dead('Button')}`));
  test('does not flag label', () =>
    assert.ok(!dead('Button').includes('label')));
  test('does not flag onClick', () =>
    assert.ok(!dead('Button').includes('onClick')));
  test('does not flag disabled', () =>
    assert.ok(!dead('Button').includes('disabled')));

  // ── Modal ─────────────────────────────────────────────────────────────────
  console.log('\nModal');
  test('reports onBackdropClick as dead', () =>
    assert.ok(dead('Modal').includes('onBackdropClick'), `got: ${dead('Modal')}`));
  test('reports closeOnEsc as dead', () =>
    assert.ok(dead('Modal').includes('closeOnEsc'), `got: ${dead('Modal')}`));
  test('does not flag children (implicit JSX children)', () =>
    assert.ok(!dead('Modal').includes('children'), `got: ${dead('Modal')}`));
  test('does not flag title', () =>
    assert.ok(!dead('Modal').includes('title')));
  test('does not flag onClose', () =>
    assert.ok(!dead('Modal').includes('onClose')));

  // ── Tooltip ───────────────────────────────────────────────────────────────
  console.log('\nTooltip');
  test('reports delay as dead', () =>
    assert.ok(dead('Tooltip').includes('delay'), `got: ${dead('Tooltip')}`));
  test('does not flag content', () =>
    assert.ok(!dead('Tooltip').includes('content')));
  test('does not flag children (implicit JSX children)', () =>
    assert.ok(!dead('Tooltip').includes('children'), `got: ${dead('Tooltip')}`));

  // ── Badge ─────────────────────────────────────────────────────────────────
  console.log('\nBadge');
  test('no dead props', () =>
    assert.deepStrictEqual(dead('Badge'), [], `got: ${dead('Badge')}`));

  // ── DataTable ─────────────────────────────────────────────────────────────
  console.log('\nDataTable');
  test('skipped due to spread props', () =>
    assert.ok(result.skippedComponents.includes('DataTable'),
      `skipped: ${result.skippedComponents}`));
  test('no dead props reported', () =>
    assert.deepStrictEqual(dead('DataTable'), []));

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log('\nSummary');
  test('scanned at least 6 files', () =>
    assert.ok(result.scannedFiles >= 6, `got: ${result.scannedFiles}`));
  test('total dead props is 6', () =>
    assert.strictEqual(result.deadProps.length, 6));

  // ── Result ────────────────────────────────────────────────────────────────
  console.log(`\n${failed === 0 ? '✓ All tests passed' : `✗ ${failed} test(s) failed`} (${passed + failed} total)\n`);

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Test runner error:', err);
  process.exit(1);
});
