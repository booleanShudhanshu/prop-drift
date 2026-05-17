import { execFileSync, execSync } from 'child_process';
import * as path from 'path';
import { GitBlameInfo } from './types';

/**
 * Returns git blame info for a specific line in a file.
 * Returns undefined if git is unavailable or the file is not tracked.
 */
export function getBlame(
  filePath: string,
  line: number,
  cwd: string,
): GitBlameInfo | undefined {
  try {
    const relPath = path.relative(cwd, filePath);
    // Use execFileSync with an args array to avoid shell injection
    const output = execFileSync(
      'git',
      ['blame', '--porcelain', '-L', `${line},${line}`, '--', relPath],
      { cwd, stdio: ['pipe', 'pipe', 'pipe'] },
    ).toString();

    return parseBlameOutput(output);
  } catch {
    return undefined;
  }
}

function parseBlameOutput(output: string): GitBlameInfo | undefined {
  const lines = output.split('\n');
  if (lines.length === 0) return undefined;

  // First line: <hash> <orig-line> <final-line> [<num-lines>]
  const hash = lines[0].split(' ')[0];
  if (!hash || hash.length < 7) return undefined;

  // Uncommitted lines start with 0000000
  if (hash.startsWith('0000000')) return undefined;

  let author = '';
  let date = '';
  let summary = '';

  for (const line of lines.slice(1)) {
    if (line.startsWith('author ')) author = line.slice('author '.length);
    else if (line.startsWith('author-time ')) {
      const ts = parseInt(line.slice('author-time '.length), 10);
      date = new Date(ts * 1000).toISOString().slice(0, 10);
    } else if (line.startsWith('summary ')) summary = line.slice('summary '.length);
  }

  return { hash: hash.slice(0, 8), author, date, summary };
}

/** Returns true if the given directory is inside a git repo. */
export function isGitRepo(cwd: string): boolean {
  try {
    execSync('git rev-parse --git-dir', { cwd, stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}
