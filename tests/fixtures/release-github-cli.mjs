import childProcess from 'node:child_process';
import { appendFileSync, realpathSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import process from 'node:process';

// POSIX subprocesses report the physical cwd. Exercise that behavior on Windows too.
process.chdir(realpathSync(process.cwd()));

// Exercise release staging and publication against an isolated Git history and GitHub fixture.
childProcess.execFileSync = (command, arguments_) => {
  if (command === 'git' && process.env.WEBRAD_RELEASE_TEST_CALLS) {
    const [operation, ...args] = arguments_;
    if (operation === 'rev-parse' && args[0] === '--verify') return `${process.env.GITHUB_SHA}\n`;
    if (operation === 'tag' && args[0] === '--merged') return 'v0.1.0\nv0.1.1\n';
    if (operation === 'log' && args[0] === '--no-merges' && args.at(-1) === '--') {
      const range = args.at(-2);
      const subject = range.startsWith('refs/tags/v0.1.0..')
        ? 'feat: add a reusable layout'
        : 'fix: restore the workbench';
      return ['b'.repeat(40), subject, '', ''].join('\0');
    }
    throw new Error('Unexpected Git release history command.');
  }
  if (command !== 'gh' || !process.env.WEBRAD_RELEASE_TEST_CALLS)
    throw new Error('Unexpected release test subprocess.');
  appendFileSync(process.env.WEBRAD_RELEASE_TEST_CALLS, `${JSON.stringify(arguments_)}\n`, 'utf8');
  if (arguments_[0] === 'api') {
    if (arguments_[1].includes('/compare/'))
      return JSON.stringify({
        status: process.env.WEBRAD_RELEASE_TEST_ANCESTRY || 'identical',
        base_commit: {
          sha: process.env.WEBRAD_RELEASE_TEST_TAG_SHA || process.env.GITHUB_SHA,
        },
      });
    if (
      ['release', 'validate', 'security'].some((workflow) =>
        arguments_[1].includes(`/actions/workflows/${workflow}.yml/runs?`),
      )
    ) {
      if (process.env.WEBRAD_RELEASE_TEST_RUNS_FAILURE) throw new Error('Actions API failed.');
      return (
        process.env.WEBRAD_RELEASE_TEST_RUNS ||
        JSON.stringify([
          {
            workflow_runs: [
              {
                id: 12345,
                status: 'completed',
                conclusion: 'success',
                head_sha: process.env.GITHUB_SHA,
                event: 'push',
                head_branch: 'main',
              },
            ],
          },
        ])
      );
    }
    if (arguments_[1].endsWith('/releases?per_page=100')) {
      const pages = JSON.parse(process.env.WEBRAD_RELEASE_TEST_RELEASES || '[[]]');
      return pages
        .flat()
        .filter((release) => release.draft === false && release.prerelease === false)
        .map((release) => release.tag_name)
        .join('\n');
    }
    return JSON.stringify({ private: process.env.WEBRAD_RELEASE_TEST_PRIVATE === 'true' });
  }
  if (arguments_[0] === 'release' && arguments_[1] === 'view') {
    if (process.env.WEBRAD_RELEASE_TEST_EXISTING)
      return JSON.stringify({ isDraft: process.env.WEBRAD_RELEASE_TEST_EXISTING === 'draft' });
    throw new Error('Release does not exist yet.');
  }
  if (
    arguments_[0] === 'release' &&
    arguments_[1] === 'upload' &&
    process.env.WEBRAD_RELEASE_TEST_UPLOAD_FAILURE
  )
    throw new Error('Upload failed.');
  if (arguments_[0] === 'release' && ['create', 'upload', 'edit'].includes(arguments_[1]))
    return '';
  throw new Error('Unexpected GitHub CLI command.');
};
syncBuiltinESMExports();
