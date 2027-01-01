import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const stableTagPattern = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const conventional = /^([a-z]+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/i;
const genericSubject =
  /^(?:bugs? fix(?:es)?(?: and implementations)?|fix bugs?|fixes|changes|updates?|miscellaneous)[.!]?$/i;
const changeListBudget = 90_000;
const sections = {
  breaking: 'Breaking changes',
  feature: 'New features',
  fix: 'Fixes',
  performance: 'Performance',
  docs: 'Documentation',
  dependencies: 'Dependencies',
  other: 'Other changes',
};
const projectAreas = {
  'apps/ide/renderer/': 'IDE interface',
  'apps/ide/main/': 'desktop integration and Preview',
  'apps/ide/preload/': 'desktop integration and Preview',
  'packages/designer/': 'Designer',
  'packages/compiler/': 'compiler',
  'packages/runtime/': 'browser runtime',
  'packages/component-registry/': 'component catalog',
  'packages/project-model/': 'project model',
  'packages/language/': 'TypeScript language support',
  'packages/components/': 'visual components',
  'packages/native-build/': 'native builds',
  'packages/restgo-sdk/': 'RestGO SDK',
  'tests/': 'tests',
  'docs/': 'documentation',
  'examples/': 'examples',
  '.github/': 'CI',
};

export function isStableReleaseTag(tag) {
  return typeof tag === 'string' && stableTagPattern.test(tag);
}

export function compareReleaseTags(left, right) {
  const a = left.slice(1).split('.').map(BigInt);
  const b = right.slice(1).split('.').map(BigInt);
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return a[index] < b[index] ? -1 : 1;
  }
  return 0;
}

function git(args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 16 * 1024 * 1024,
  });
}

export function localReleaseRef(tag) {
  return isStableReleaseTag(tag) && git(['tag', '--list', tag]).trim() === tag
    ? `refs/tags/${tag}`
    : 'HEAD';
}

function changeCategory(subject, body) {
  const [, rawType, scope, breaking] = conventional.exec(subject) ?? [];
  const type = rawType?.toLowerCase();
  if (breaking || /^BREAKING[ -]CHANGE:\s*\S/m.test(body)) return 'breaking';
  if (/^deps(?:-dev)?$/i.test(scope ?? '') || /^bump\s+\S+\s+from\s+\S+\s+to\s+/i.test(subject))
    return 'dependencies';
  if (type === 'feat' || /^add\s+/i.test(subject)) return 'feature';
  if (type === 'fix' || /^(?:fix|fixes|bugs? fix)\b/i.test(subject)) return 'fix';
  if (type === 'perf' || /\b(?:performance|responsiveness)\b/i.test(subject)) return 'performance';
  if (type === 'docs') return 'docs';
  return 'other';
}

function changedAreas(commit) {
  const paths = git([
    'diff-tree',
    '--root',
    '--no-commit-id',
    '--name-only',
    '-r',
    '-z',
    commit,
    '--',
  ]).split('\0');
  const areas = new Set();
  for (const [prefix, area] of Object.entries(projectAreas)) {
    if (paths.some((file) => file.startsWith(prefix))) areas.add(area);
  }
  return [...areas];
}

export function readReleaseChanges({ ref = 'HEAD', tag, baseTag, publishedTags } = {}) {
  if (tag !== undefined && !isStableReleaseTag(tag))
    throw new Error('Use a stable target tag in the form vMAJOR.MINOR.PATCH.');
  const commit = git(['rev-parse', '--verify', `${ref}^{commit}`]).trim();
  const reachableTags = git(['tag', '--merged', commit, '--list', 'v*'])
    .split(/\r?\n/)
    .filter(isStableReleaseTag);
  const eligible = publishedTags === undefined ? undefined : new Set(publishedTags);
  const previousTags = reachableTags.filter(
    (candidate) =>
      (tag === undefined || compareReleaseTags(candidate, tag) < 0) &&
      (eligible === undefined || eligible.has(candidate)),
  );
  if (baseTag !== undefined && !previousTags.includes(baseTag))
    throw new Error('The base must be a stable tag older than the target on its Git history.');
  const previousTag = baseTag ?? previousTags.sort(compareReleaseTags).at(-1);
  const range = previousTag === undefined ? commit : `refs/tags/${previousTag}..${commit}`;
  const entries = git(['log', '--no-merges', '-z', '--format=%H%x00%s%x00%b', range, '--']).split(
    '\0',
  );
  const changes = [];
  for (let index = 0; index < entries.length - 1; index += 3) {
    const [sha, subject, body] = entries.slice(index, index + 3);
    const title = subject || '(No commit subject)';
    const description = conventional.exec(title)?.[4] ?? title;
    changes.push({
      sha,
      subject: title,
      category: changeCategory(title, body),
      areas: genericSubject.test(description) || !subject ? changedAreas(sha) : [],
    });
  }
  return { previousTag, commit, changes };
}

export function suggestReleaseTag({ previousTag, changes }) {
  if (previousTag === undefined || compareReleaseTags(previousTag, 'v1.0.0') < 0) return 'v1.0.0';
  const [major, minor, patch] = previousTag.slice(1).split('.').map(BigInt);
  if (changes.some(({ category }) => category === 'breaking')) return `v${major + 1n}.0.0`;
  if (changes.some(({ category }) => category === 'feature')) return `v${major}.${minor + 1n}.0`;
  return `v${major}.${minor}.${patch + 1n}`;
}

function escapeSubject(subject) {
  return subject
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('#', '&#35;')
    .replaceAll('@', '&#64;')
    .replace(/[\\`*_[\]~]/g, '\\$&');
}

export const unsignedMacNotice =
  'The macOS builds are unsigned. macOS may block opening them. Automatic macOS installation requires Developer ID signing.';

export async function renderReleaseNotes({ tag, repository, history }) {
  const { previousTag, commit, changes } = history;
  const url = `https://github.com/${repository}`;
  const lines = [`# WebRAD ${tag.slice(1)}`, ''];
  if (previousTag !== undefined)
    lines.push(`Version ${previousTag.slice(1)} → ${tag.slice(1)}.`, '');

  try {
    const introduction = await fs.readFile(path.join('docs', 'release-notes', `${tag}.md`), 'utf8');
    if (introduction.trim()) lines.push(introduction.trim(), '');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  let remaining = changeListBudget;
  let omitted = 0;
  for (const [category, title] of Object.entries(sections)) {
    const entries = [];
    for (const { sha, subject, areas } of changes.filter(
      (change) => change.category === category,
    )) {
      const scope = areas.length === 0 ? '' : ` · ${areas.join(', ')}`;
      const entry = `- ${escapeSubject(subject)}${scope} ([${sha.slice(0, 7)}](${url}/commit/${sha}))`;
      const size = Buffer.byteLength(entry) + 1;
      if (size > remaining) omitted += 1;
      else {
        entries.push(entry);
        remaining -= size;
      }
    }
    if (entries.length > 0) lines.push(`## ${title}`, '', ...entries, '');
  }
  if (omitted > 0) lines.push(`The full history includes ${omitted} additional changes.`, '');
  lines.push(
    previousTag === undefined
      ? `[Browse the commit history](${url}/commits/${commit})`
      : `[Compare ${previousTag} with ${tag}](${url}/compare/${previousTag}...${commit})`,
    '',
    '## Downloads',
    '',
    'Installers for Windows x64 and ARM64, Linux x64 and ARM64 (.deb/.rpm), macOS Intel and macOS Apple Silicon.',
    '',
  );
  lines.push('SHA-256 checksums are included in `SHA256SUMS` for the published installers.', '');
  return lines.join('\n');
}
