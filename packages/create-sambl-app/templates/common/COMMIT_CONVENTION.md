# Commit messages

Use a short, imperative subject with a Conventional Commit prefix.

```text
feat(profile): add editable account header
fix(search): preserve the query after navigation
docs: explain project design imports
test(auth): cover expired session
```

Use `feat`, `fix`, `docs`, `test`, `refactor`, `build`, or `chore` as appropriate. Keep the subject within about 72 characters. Add a body when reviewers need context on a behavior change, migration, or trade-off. Make one focused commit per independently reviewable change. Never include secrets or generated build output.

To enable the optional checks, initialize Git and run `pnpm hooks:install`. The tracked `.githooks/pre-commit` runs Biome on staged files and `.githooks/commit-msg` checks this subject format. The install command sets this repository's `core.hooksPath`; inspect any existing hooks before enabling it.
