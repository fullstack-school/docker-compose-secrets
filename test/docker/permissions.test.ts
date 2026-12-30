import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Lab } from '../../src/lab.ts';

const who = { 'compose.yaml': 'cases/who-reads.yaml' };

// #region linux
test('Linux: a 0600 file is unreadable to a container user with another uid', async (t) => {
  await using lab = new Lab(who);
  lab.write('pw.txt', `${lab.canary}\n`, 0o600);
  const up = await lab.up();
  t.diagnostic(`host uid ${process.getuid?.()}\n${up.out.replaceAll(lab.canary, 'canary-1')}`);
  for (const service of ['node-user', 'other-user']) {
    const out = await lab.logs(service);
    assert.match(out, /Permission denied/);
    assert.ok(!out.includes(lab.canary));
    // The container sees the host's owner and mode.
    assert.match(out, new RegExp(`-rw------- +1 ${process.getuid?.()} `));
  }
});
// #endregion

test('the same 0600 file is readable when the host owner has the container user’s uid', async () => {
  await using lab = new Lab(who);
  const file = lab.write('pw.txt', `${lab.canary}\n`, 0o600);
  assert.equal((await lab.sh('sudo', 'chown', '1000:1000', file)).code, 0);
  await lab.up();
  assert.ok((await lab.logs('node-user')).includes(lab.canary));
  assert.match(await lab.logs('other-user'), /Permission denied/);
});

test('0640 with the container user’s group is readable, and not to other uids', async () => {
  await using lab = new Lab(who);
  const file = lab.write('pw.txt', `${lab.canary}\n`, 0o640);
  assert.equal((await lab.sh('sudo', 'chgrp', '1000', file)).code, 0);
  await lab.up();
  assert.ok((await lab.logs('node-user')).includes(lab.canary));
  assert.match(await lab.logs('other-user'), /Permission denied/);
});

test('0644 is readable to any container user', async () => {
  await using lab = new Lab(who);
  lab.write('pw.txt', `${lab.canary}\n`, 0o644);
  await lab.up();
  for (const service of ['node-user', 'other-user']) {
    assert.ok((await lab.logs(service)).includes(lab.canary));
  }
});
