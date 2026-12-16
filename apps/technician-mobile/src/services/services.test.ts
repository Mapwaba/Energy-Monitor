import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidCiReference } from './scanner/camera.ts';
import { InMemoryOutboxService } from './sync/outbox.ts';
import { isWithinAuthorisedWorkingHours } from './location/gps.ts';

test('isValidCiReference enforces exactly 11 decimal digits', () => {
  assert.equal(isValidCiReference('00000000001'), true);
  assert.equal(isValidCiReference('12345678901'), true);
  assert.equal(isValidCiReference('0000000001'), false);
  assert.equal(isValidCiReference('000000000012'), false);
  assert.equal(isValidCiReference('0000000000A'), false);
});

test('InMemoryOutboxService preserves queued work and conflicts without silent deletion', async () => {
  const outbox = new InMemoryOutboxService();
  const created = await outbox.enqueue({
    id: 'act-1',
    entityType: 'CHECKLIST',
    entityId: 'wo-1',
    payload: { step: 's1', completed: true },
    createdAtIso: '2026-12-17T09:00:00.000Z',
    technicianId: 'tech-1',
    deviceId: 'KT-RUGGED-0412',
  });

  assert.equal(created.status, 'PENDING');
  assert.equal((await outbox.listPending()).length, 1);

  await outbox.markRetryFailed('act-1');
  const afterFail = await outbox.listPending();
  assert.equal(afterFail[0]?.retryCount, 1);
  assert.equal(afterFail[0]?.status, 'FAILED');

  await outbox.markConflict('act-1', {
    detectedAtIso: '2026-12-17T09:05:00.000Z',
    reason: 'Server version newer',
    serverVersion: 'v2',
    localVersion: 'v1',
    requiresManualResolution: true,
  });

  const conflicts = await outbox.listConflicts();
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0]?.conflict?.requiresManualResolution, true);
  assert.equal((await outbox.listPending()).length, 0);
});

test('isWithinAuthorisedWorkingHours respects working-hour and weekend policy', () => {
  // Thursday 10:00 UTC -> authorised
  assert.equal(isWithinAuthorisedWorkingHours(new Date('2026-12-17T10:00:00.000Z')), true);
  // Thursday 22:00 UTC -> outside working hours
  assert.equal(isWithinAuthorisedWorkingHours(new Date('2026-12-17T22:00:00.000Z')), false);
  // Saturday 10:00 UTC -> weekend blocked by default
  assert.equal(isWithinAuthorisedWorkingHours(new Date('2026-12-19T10:00:00.000Z')), false);
});
