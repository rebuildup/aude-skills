import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  DEFAULT_MAX_IMAGE_BYTES,
  DEFAULT_MAX_VIDEO_BYTES,
  evaluateMediaPaths,
  loadMediaPolicy,
<<<<<<<< HEAD:checks/gates/media-assets.test.mts
} from './media-assets.mts';
========
} from './checkMediaAssets.mts';
>>>>>>>> f77a4ac (fix(repo): guard hygiene for workflows, naming, and contract placement):checks/gates/checkMediaAssets.test.mts

function withTempDir(fn: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'media-assets-test-'));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('passes for webp, svg, and mp4 within default size budgets', () => {
  withTempDir((dir) => {
    mkdirSync(join(dir, 'docs', 'assets'), { recursive: true });
    writeFileSync(join(dir, 'docs', 'assets', 'hero.webp'), Buffer.alloc(1024));
    writeFileSync(join(dir, 'docs', 'assets', 'diagram.svg'), '<svg></svg>');
    writeFileSync(join(dir, 'docs', 'assets', 'demo.mp4'), Buffer.alloc(4096));
    const findings = evaluateMediaPaths(dir, [
      'docs/assets/hero.webp',
      'docs/assets/diagram.svg',
      'docs/assets/demo.mp4',
    ]);
    assert.deepEqual(findings, []);
  });
});

test('rejects disallowed png and gif by default', () => {
  withTempDir((dir) => {
    mkdirSync(join(dir, 'docs', 'assets'), { recursive: true });
    writeFileSync(join(dir, 'docs', 'assets', 'shot.png'), Buffer.alloc(128));
    writeFileSync(join(dir, 'docs', 'assets', 'anim.gif'), Buffer.alloc(128));
    const findings = evaluateMediaPaths(dir, ['docs/assets/shot.png', 'docs/assets/anim.gif']);
    assert.equal(findings.length, 2);
    assert.equal(findings[0].code, 'DISALLOWED_FORMAT');
    assert.equal(findings[1].code, 'DISALLOWED_FORMAT');
  });
});

test('allows png when explicitly exempted with reason in .config/media-exceptions.json', () => {
  withTempDir((dir) => {
    mkdirSync(join(dir, '.config'), { recursive: true });
    mkdirSync(join(dir, 'tests', 'golden'), { recursive: true });
    writeFileSync(join(dir, 'tests', 'golden', 'ui.png'), Buffer.alloc(256));
    writeFileSync(
      join(dir, '.config', 'media-exceptions.json'),
      JSON.stringify({
        exceptions: [{ prefix: 'tests/golden/', reason: 'Lossless pixel-exact golden test' }],
      }),
    );
    const findings = evaluateMediaPaths(dir, ['tests/golden/ui.png']);
    assert.deepEqual(findings, []);
  });
});

test('rejects oversized webp image and oversized mp4 video', () => {
  withTempDir((dir) => {
    mkdirSync(join(dir, 'docs', 'assets'), { recursive: true });
    writeFileSync(join(dir, 'docs', 'assets', 'huge.webp'), Buffer.alloc(DEFAULT_MAX_IMAGE_BYTES + 1));
    writeFileSync(join(dir, 'docs', 'assets', 'huge.mp4'), Buffer.alloc(DEFAULT_MAX_VIDEO_BYTES + 1));
    const findings = evaluateMediaPaths(dir, ['docs/assets/huge.webp', 'docs/assets/huge.mp4']);
    assert.equal(findings.length, 2);
    assert.equal(findings[0].code, 'OVERSIZED_IMAGE');
    assert.equal(findings[1].code, 'OVERSIZED_VIDEO');
  });
});

test('fails closed when .config/media-exceptions.json entry omits reason', () => {
  withTempDir((dir) => {
    mkdirSync(join(dir, '.config'), { recursive: true });
    writeFileSync(
      join(dir, '.config', 'media-exceptions.json'),
      JSON.stringify({ exceptions: [{ path: 'docs/assets/raw.png' }] }),
    );
    assert.throws(() => loadMediaPolicy(dir), /requires non-empty reason/);
  });
});
