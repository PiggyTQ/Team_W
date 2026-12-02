import test from 'node:test';
import assert from 'node:assert/strict';
import {canaryGateWorksheetPatch, canaryPolicy, canaryWindows, evaluateCanaryGate} from '../src/canary-gate-practice.js';
import {checkWorksheet, practiceWorksheet, worksheetDownload, writeWorksheetStep} from '../src/skill-practice-workbook.js';

test('the independent window uses the existing worksheet inputs and compares each cohort before combining', () => {
  const packet = practiceWorksheet('ops:canary-gate', 'independent');
  const {candidate, control} = canaryWindows.observed;
  assert.ok(packet.given[1].includes(`v2=${candidate.tasks}/${candidate.failures} failures/p95 ${candidate.p95}s`));
  assert.ok(packet.given[1].includes(`v1=${control.tasks}/${control.failures}/p95 ${control.p95}s`));
  const result = evaluateCanaryGate(canaryWindows.observed);
  assert.deepEqual(result.cohorts.map(cohort => cohort.rate), [5, 1]);
  assert.equal(result.combined.rate, 2.5);
  assert.equal(result.decision, 'pause');
});

test('the exercise gate uses strict thresholds in both cohorts and requires a full window and sufficient samples', () => {
  assert.equal(evaluateCanaryGate(canaryWindows.boundary).decision, 'review');
  assert.equal(evaluateCanaryGate(canaryWindows.lowCount).decision, 'insufficient');
  const elapsedShort = {...canaryWindows.observed, minutes: canaryPolicy.minMinutes - 1};
  assert.equal(evaluateCanaryGate(elapsedShort).decision, 'insufficient');
  const slow = evaluateCanaryGate(canaryWindows.slowControl);
  assert.ok(slow.cohorts[1].latencyExceeded);
  assert.ok(slow.cohorts.every(cohort => !cohort.failureExceeded));
  assert.equal(slow.decision, 'pause');
});

test('recording the verified window preserves old work, remains idempotent across languages, and leaves step three to the learner', () => {
  const packet = practiceWorksheet('ops:canary-gate', 'independent');
  const legacy = {artifact: 'Original release notes', reflection: 'Original rationale', fields: {}};
  const {status, patch} = canaryGateWorksheetPatch(legacy, 'zh');
  assert.equal(status, 'recorded');
  assert.equal(patch.previousArtifact, legacy.artifact);
  assert.deepEqual(checkWorksheet(packet, patch.fields).issues, ['answer3']);
  assert.equal(canaryGateWorksheetPatch({...legacy, ...patch}, 'en').status, 'already');
  const current = writeWorksheetStep(packet, {...legacy, ...patch}, 2, 'Check actual version, files and backlog.');
  assert.equal(checkWorksheet(packet, current.fields).passed, true);
  assert.match(worksheetDownload(packet, current.fields, 'zh'), /v2 6\/120 = 5%/);

  const active = writeWorksheetStep(packet, legacy, 0, 'My active worksheet note');
  const appended = canaryGateWorksheetPatch({...legacy, ...active}, 'en');
  assert.match(appended.patch.fields.answer1, /^My active worksheet note\n\nv2/);
  const full = writeWorksheetStep(packet, legacy, 1, 'x'.repeat(990));
  assert.deepEqual(canaryGateWorksheetPatch({...legacy, ...full}, 'en'), {status: 'full'});
});
