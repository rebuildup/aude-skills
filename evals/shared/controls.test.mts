import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { runControls } from './controls.mts';

test('control runner rejects absent negative fixture even if grader says FAIL', () => {
  const scratch = resolve('.tmp');
  mkdirSync(scratch, { recursive: true });
  const dir = mkdtempSync(join(scratch, 'control-test-'));
  try {
    writeFileSync(join(dir, 'grade.mts'), "console.log('FAIL no answer file at missing'); process.exitCode = 1;\n");
    const status = runControls(dir, 'grade.mts', [['missing fixture', 'missing.txt', 'FAIL']], 'PLAIN');
    assert.equal(status, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
