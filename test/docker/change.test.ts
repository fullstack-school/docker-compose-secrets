import assert from 'node:assert/strict';
import { renameSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Lab } from '../../src/lab.ts';

const read = async (lab: Lab) =>
  (await lab.compose('exec', '-T', 'app', 'cat', '/run/secrets/pw')).out;

test('a file secret, edited in place and then replaced', async (t) => {
  await using lab = new Lab({ 'compose.yaml': 'cases/change-file.yaml' });
  lab.write('pw.txt', 'one', 0o644);
  await lab.compose('up', '-d');
  const seen: Record<string, string> = { start: await read(lab) };
  lab.write('pw.txt', 'two', 0o644);
  seen['edited in place'] = await read(lab);
  renameSync(lab.write('new.txt', 'three', 0o644), path.join(lab.dir, 'pw.txt'));
  seen.replaced = await read(lab);
  await lab.compose('up', '-d');
  seen['up -d'] = await read(lab);
  await lab.compose('restart', '-t', '1');
  seen.restart = await read(lab);
  await lab.compose('up', '-d', '--force-recreate', '-t', '1');
  seen['force-recreate'] = await read(lab);
  t.diagnostic(JSON.stringify(seen));
  assert.equal(seen['edited in place'], 'two');
  assert.equal(seen.replaced, 'two');
  assert.equal(seen['up -d'], 'two');
  assert.equal(seen.restart, 'three');
});

test('an environment secret, changed on the host', async (t) => {
  await using lab = new Lab({ 'compose.yaml': 'cases/change-environment.yaml' });
  lab.env.PW = 'one';
  await lab.compose('up', '-d');
  const seen: Record<string, string> = { start: await read(lab) };
  lab.env.PW = 'two';
  await lab.compose('restart', '-t', '1');
  seen.restart = await read(lab);
  await lab.compose('up', '-d', '-t', '1');
  seen['up -d'] = await read(lab);
  await lab.compose('up', '-d', '--force-recreate', '-t', '1');
  seen['force-recreate'] = await read(lab);
  t.diagnostic(JSON.stringify(seen));
  assert.equal(seen.restart, 'one');
  assert.equal(seen['up -d'], 'one');
  assert.equal(seen['force-recreate'], 'two');
});
