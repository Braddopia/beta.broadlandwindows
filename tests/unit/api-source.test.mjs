// (v19.18.83) the bridge to the future Microsoft 365 backend, tested against a pretend server: only changes are sent,
// with the sign-in token; nothing is lost when a save fails (it waits and goes with the next one); a record saved by
// someone else first gives a clear message; every failure is reported rather than swallowed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apiSource } from '../../src/data/sources/api-source.js';

/* a pretend server: answers with whatever `reply` returns, and remembers every request */
function server(reply) {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({
      url,
      method: init.method || 'GET',
      auth: init.headers.Authorization,
      body: init.body && JSON.parse(init.body),
    });
    const [status, body] = reply(calls.length, url);
    return { status, ok: status >= 200 && status < 300, json: async () => body };
  };
  return {
    calls,
    src: apiSource({ baseUrl: 'https://api.example/crm', getToken: async () => 'T', fetchFn, pollMs: 1e9 }),
  };
}
const put = (id, v, name) => ({ collection: 'leads', id, op: 'put', data: { id, name }, baseVersion: v });

test('only the changes are sent, with the sign-in token', async () => {
  const { calls, src } = server(() => [200, { ok: true }]);
  await src.saveChanges([put('L1', 3, 'Sample A'), { key: 'brand', op: 'set', data: { x: 1 } }]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.example/crm/changes');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].auth, 'Bearer T');
  assert.equal(calls[0].body.changes.length, 2);
  assert.equal(src.waiting(), 0);
  // nothing changed: no request at all
  await src.saveChanges([]);
  assert.equal(calls.length, 1);
});

test('a failed save keeps its changes and sends them with the next one, newest change per record', async () => {
  let down = true;
  const { calls, src } = server(() => (down ? [503, {}] : [200, {}]));
  await assert.rejects(src.saveChanges([put('L1', 3, 'First')]), /said 503/);
  assert.equal(src.waiting(), 1);
  down = false;
  await src.saveChanges([put('L1', 4, 'Second'), put('L2', 1, 'Other')]);
  const sent = calls.at(-1).body.changes;
  assert.deepEqual(
    sent.map((c) => [c.id, c.data.name, c.baseVersion]),
    [
      ['L1', 'Second', 3], // the version it was first based on, so the server can still spot a clash
      ['L2', 'Other', 1],
    ]
  );
  assert.equal(src.waiting(), 0);
});

test('someone else saving the same record first gives a clear message, and the change is kept', async () => {
  const { src } = server(() => [409, { conflicts: [{ collection: 'leads', id: 'L1' }] }]);
  await assert.rejects(src.saveChanges([put('L1', 3, 'Mine')]), /Someone else saved this record first/);
  assert.equal(src.waiting(), 1);
});

test('a sign-in that has run out says so; a restore reports its failure too', async () => {
  const { src } = server(() => [401, {}]);
  await assert.rejects(src.saveChanges([put('L1', 1, 'x')]), /Sign in again/);
  await assert.rejects(src.saveAll('{}'), /Sign in again/);
  await assert.rejects(src.replaceAll('{}'), /Sign in again/);
});

test('subscribe asks the server what changed and tells the app to read again', async () => {
  let n = 0;
  const { src } = server(() => [200, { cursor: 'c' + ++n, changed: n > 1 }]);
  const heard = [];
  const stop = src.subscribe((j) => heard.push(j));
  await new Promise((ok) => setTimeout(ok, 10));
  stop();
  assert.deepEqual(heard, []); // the first answer only sets where to start from
});
