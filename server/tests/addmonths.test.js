import test from 'node:test';
import assert from 'node:assert/strict';
process.env.MONGO_URI ||= 'mongodb://x/x';
const { addMonths } = await import('../src/services/billingService.js');

test('adding months keeps the day and never overflows', () => {
  assert.equal(addMonths(new Date('2026-01-31T10:00:00Z'), 1).toISOString(), '2026-02-28T10:00:00.000Z');
  assert.equal(addMonths(new Date('2024-01-31T10:00:00Z'), 1).toISOString(), '2024-02-29T10:00:00.000Z');
  assert.equal(addMonths(new Date('2026-12-23T10:00:00Z'), 3).toISOString(), '2027-03-23T10:00:00.000Z');
  assert.equal(addMonths(new Date('2026-12-23T10:00:00Z'), 12).toISOString(), '2027-12-23T10:00:00.000Z');
});
