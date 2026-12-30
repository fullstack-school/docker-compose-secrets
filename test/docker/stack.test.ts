import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { answers, plans, stack } from '../../src/lab.ts';

test('0600 files: Postgres starts, the API does not', async (t) => {
  await using lab = stack(0o700, 0o600);
  await lab.compose('up', '-d', '--build', '--quiet-pull');
  assert.equal(await answers(lab), 'exited');
  assert.equal((await lab.inspect('db')).State.Health.Status, 'healthy');
  const logs = await lab.logs('api');
  t.diagnostic(logs);
  assert.match(logs, /db_password is \d+:\d+ 0600, this process is uid 1000/);
  // A restart on an existing database reads the file again, and still can.
  await lab.compose('restart', 'db');
  await lab.compose('up', '-d', '--wait', 'db');
  assert.equal((await lab.inspect('db')).State.Health.Status, 'healthy');
});

// #region folder
test('0644 files in a 0700 folder: the stack runs, a second host user is refused', async () => {
  await using lab = stack(0o700, 0o644);
  const up = await lab.compose('up', '-d', '--build', '--quiet-pull');
  assert.equal(up.code, 0, up.out);
  assert.equal(await answers(lab), 200);

  const asOther = () => lab.sh('sudo', '-u', 'other', 'cat', `${lab.dir}/secrets/db_password`);
  assert.match((await asOther()).out, /Permission denied/);
  await lab.sh('chmod', '755', 'secrets'); // the control: open the folder and the file is open too
  assert.ok((await asOther()).out.includes(lab.canary));
});
// #endregion

test('the API uses the values, without the trailing newline', async () => {
  await using lab = stack(0o700, 0o644);
  await lab.compose('up', '-d', '--build', '--quiet-pull');
  assert.equal(await answers(lab), 200);
  assert.equal((await plans()).body.length, 2);
  const response = await fetch('http://127.0.0.1:3000/session', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"user":"ada"}',
  });
  const mac = createHmac('sha256', `${lab.canary}-session_secret`).update('ada').digest('hex');
  assert.deepEqual(await response.json(), { token: `ada.${mac}` });
});
