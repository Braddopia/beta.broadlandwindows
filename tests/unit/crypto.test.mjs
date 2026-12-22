// SHA-256 and key stretching (PIN hashes): the app's own hash must match the standard one exactly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sha256, stretch } from '../../src/core/crypto.js';

const ref = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

test('sha256 matches the standard hash for short, long, empty and non-English text', () => {
  for (const s of [
    '',
    'abc',
    'admin:1234',
    'x'.repeat(55),
    'y'.repeat(56),
    'z'.repeat(64),
    'q'.repeat(1000),
    'Café £5 ☀',
  ]) {
    assert.equal(sha256(s), ref(s));
  }
});
test('stretch hashes the secret with its salt the given number of times', () => {
  let h = ref('salt:secret');
  for (let i = 1; i < 50; i++) h = ref(h + ':salt:secret');
  assert.equal(stretch('secret', 'salt', 50), h);
});
