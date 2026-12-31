import { readFileSync } from 'node:fs';

const messagePath = process.argv[2];
if (!messagePath) throw new Error('Pass the Git commit message file.');
const subject =
  readFileSync(messagePath, 'utf8')
    .split(/\r?\n/u)
    .find((line) => line.trim() && !line.startsWith('#'))
    ?.trim() ?? '';
if (/^(Merge |Revert |fixup! |squash! )/u.test(subject)) process.exit(0);
if (
  subject.length > 72 ||
  !/^(feat|fix|docs|test|refactor|build|chore|ci|perf|style)(\([a-z0-9][a-z0-9-]*\))?: [a-z].+/u.test(
    subject,
  )
) {
  console.error(
    'Use a Conventional Commit subject up to 72 characters, such as feat(profile): add account header.',
  );
  process.exitCode = 1;
}
