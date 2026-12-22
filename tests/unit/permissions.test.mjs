// domain/permissions: who may do what, and that names which are not account types or permissions are refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { can, canSee, isRole } from '../../src/domain/permissions.js';

test('money and manage are for administrators and beta only', () => {
  for (const p of ['money', 'manage', 'schedule']) {
    assert.equal(can(p, 'admin'), true);
    assert.equal(can(p, 'beta'), true);
    assert.equal(can(p, 'staff'), false);
  }
});

test('built-in object names are never permissions or account types', () => {
  for (const k of ['constructor', 'toString', '__proto__', 'hasOwnProperty', undefined, null, 1]) {
    assert.equal(can(k, 'admin'), false, 'permission ' + k);
    assert.equal(isRole(k), false, 'role ' + k);
    assert.equal(can('money', k), false, 'can as ' + k);
    // an unknown account sees what a standard account sees, and never throws
    assert.equal(canSee('finance', k), false);
    assert.equal(canSee('home', k), true);
  }
});

test('standard accounts cannot open finance, staff or admin pages', () => {
  for (const v of ['finance', 'staff', 'admin', 'reports', 'holidays']) assert.equal(canSee(v, 'staff'), false, v);
  assert.equal(canSee('admin', 'admin'), true);
  assert.equal(canSee('anything', 'beta'), true);
});
