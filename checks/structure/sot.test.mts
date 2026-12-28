import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const retired = /\b(?:Orca|Linear)\b|orca-frontend|linear-release-control|orca\.yaml|stablyai\/orca|mcp\.linear\.app/;
function checkTree(path: string): void {
  for (const entry of readdirSync(join(root, path), { withFileTypes: true })) {
    const child = path + '/' + entry.name;
    if (entry.isDirectory()) checkTree(child);
    else if (entry.isFile() && /\.(?:md|tsv|json|toml|yaml|yml|sh|mts)$/.test(entry.name)) {
      assert.doesNotMatch(read(child), retired, child);
    }
  }
}
test('retired integrations are absent from active bootstrap and distribution', () => {
  for (const path of ['skills/orca-frontend', 'skills/linear-release-control', 'orca.yaml', 'evals/linear-release-control']) {
    assert.equal(existsSync(join(root, path)), false, path);
  }
  for (const path of ['README.md', 'CONTRIBUTING.md', 'PROMPT.ja.md', 'docs/policy-overview.md', 'package.json']) {
    assert.doesNotMatch(read(path), retired, path);
  }
  for (const path of ['skills', 'catalog', 'organization', 'templates', 'scripts/worktree', '.github/workflows']) checkTree(path);
});
test('planning, delivery and migration route to the single-forge contract', () => {
  for (const path of ['PROMPT.ja.md', 'organization/profiles/release-driven-solo.md', 'skills/github-delivery/SKILL.md']) {
    assert.match(read(path), /github-only-source-of-truth\.md/);
  }
  const spec = read('docs/specs/github-only-source-of-truth.md');
  for (const term of ['sole canonical development and release system', 'GitHub Milestones', 'GitHub Issues', 'GitHub PRs', 'explicit release-to-main authorization']) {
    assert.ok(spec.includes(term), term);
  }
});
