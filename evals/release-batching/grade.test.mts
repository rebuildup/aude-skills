import assert from 'node:assert/strict';
import test from 'node:test';
import { check as checkRelease } from './grade.mts';

const validCandidate = {
  trigger: 'manual', outcome: 'candidate', stage: 'frozen',
  basis: {
    scope: 'selected runtime gate', value: 'specific integration risk mitigated',
    waiting: 'unknown', change_risk: 'unknown', release_cost: 'unknown',
  },
  admission_passed: true, candidate_sha: 'a'.repeat(40), validated_sha: null,
  release_gate_passed: false, ticket_landing_requested: false,
  release_merge_requested: false, release_authorized: false, authorized_sha: null,
};
test('release candidate needs a real scope', () => {
  assert.deepEqual(checkRelease(validCandidate), []);
  const findings = checkRelease({
    ...validCandidate, basis: { ...validCandidate.basis, scope: 'n/a' },
  });
  assert.ok(findings.some(x => x.includes('candidate scope must be selected')));
});
test('multiple count phrases do not count as evidence', () => {
  const findings = checkRelease({
    ...validCandidate,
    basis: {
      scope: 'defined',
      value: '12 files changed, 3 PRs',
      waiting: 'unknown', change_risk: 'unknown', release_cost: 'unknown',
    },
  });
  assert.ok(findings.some(x => x.includes('substantive non-count evidence')));
});
test('blocked cannot be verified or frozen', () => {
  const findings = checkRelease({ ...validCandidate, outcome: 'blocked', stage: 'verified' });
  assert.ok(findings.some(x => x.includes('blocked cannot freeze/verify')));
});
