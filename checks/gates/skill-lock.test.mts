import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { folderHashV2, validateSkillLock } from './skill-lock.mts';

function withTempRepo(fn: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'skill-lock-test-'));
  try {
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: dir });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir });
    execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir });
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('passes when installed skill matches v2 computedHash', () => {
  withTempRepo((dir) => {
    const skillDir = join(dir, '.agents', 'skills', 'demo-skill');
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(join(skillDir, 'SKILL.md'), '# Demo Skill\n');
    const hash = folderHashV2(skillDir);
    writeFileSync(
      join(dir, 'skills-lock.json'),
      JSON.stringify({ version: 2, skills: { 'demo-skill': { computedHash: hash } } }, null, 2),
    );
    assert.doesNotThrow(() => validateSkillLock(dir));
  });
});

test('fails when installed skill is tampered locally', () => {
  withTempRepo((dir) => {
    const skillDir = join(dir, '.agents', 'skills', 'demo-skill');
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(join(skillDir, 'SKILL.md'), '# Demo Skill\n');
    const hash = folderHashV2(skillDir);
    writeFileSync(
      join(dir, 'skills-lock.json'),
      JSON.stringify({ version: 2, skills: { 'demo-skill': { computedHash: hash } } }, null, 2),
    );
    writeFileSync(join(skillDir, 'SKILL.md'), '# Tampered\n');
    assert.throws(() => validateSkillLock(dir), /differs from skills-lock\.json/);
  });
});

test('passes when external skill is absent on disk but matched by .gitignore', () => {
  withTempRepo((dir) => {
    writeFileSync(join(dir, '.gitignore'), '.agents/skills/demo-skill/\n');
    writeFileSync(
      join(dir, 'skills-lock.json'),
      JSON.stringify({ version: 2, skills: { 'demo-skill': { computedHash: 'a'.repeat(64) } } }, null, 2),
    );
    assert.doesNotThrow(() => validateSkillLock(dir));
  });
});

test('fails when external skill is absent on disk and not gitignored', () => {
  withTempRepo((dir) => {
    writeFileSync(
      join(dir, 'skills-lock.json'),
      JSON.stringify({ version: 2, skills: { 'demo-skill': { computedHash: 'a'.repeat(64) } } }, null, 2),
    );
    assert.throws(() => validateSkillLock(dir), /neither present on disk nor matched by \.gitignore/);
  });
});

test('fails when skill is both lock-tracked and authored under skills/', () => {
  withTempRepo((dir) => {
    mkdirSync(join(dir, 'skills', 'demo-skill'), { recursive: true });
    writeFileSync(join(dir, 'skills', 'demo-skill', 'SKILL.md'), '# Authored\n');
    writeFileSync(join(dir, '.gitignore'), '.agents/skills/demo-skill/\n');
    writeFileSync(
      join(dir, 'skills-lock.json'),
      JSON.stringify({ version: 2, skills: { 'demo-skill': { computedHash: 'a'.repeat(64) } } }, null, 2),
    );
    assert.throws(() => validateSkillLock(dir), /both lock-tracked and published from skills\//);
  });
});
