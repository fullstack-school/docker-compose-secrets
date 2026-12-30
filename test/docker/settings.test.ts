import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Lab } from '../../src/lab.ts';

test('Compose warns that it ignores uid and mode on a file secret', async () => {
  await using lab = new Lab({ 'compose.yaml': 'cases/who-reads.yaml' });
  lab.write('pw.txt', `${lab.canary}\n`, 0o644);
  const { out } = await lab.up();
  assert.match(out, /secrets\.pw\.mode: mode is not supported outside Swarm mode/);
  assert.match(out, /secrets\.pw\.uid: uid is not supported outside Swarm mode/);
  assert.match(await lab.logs('other-user'), /-rw-r--r-- /); // still the host's mode
});

// #region environment
test('on an environment secret, uid and mode work', async (t) => {
  await using lab = new Lab({ 'compose.yaml': 'cases/environment.yaml' });
  lab.env.PW = lab.canary;
  await lab.up();
  const [plain, owned, modeOnly] = await Promise.all(
    ['plain', 'owned', 'mode-only'].map((service) => lab.logs(service)),
  );
  t.diagnostic([plain, owned, modeOnly].join('\n').replaceAll(lab.canary, '<value>'));
  assert.match(plain ?? '', /^-r--r--r-- +1 0 0 /); // root's, and readable by everyone
  assert.match(owned ?? '', /^-r-------- +1 1000 1000 /);
  assert.ok(owned?.includes(lab.canary));
  // mode without uid: the file stays root's, so the node user is locked out
  assert.match(modeOnly ?? '', /^-r-------- +1 0 0 /);
  assert.match(modeOnly ?? '', /Permission denied/);
});
// #endregion

test('an environment secret can come from the .env file next to compose.yaml', async () => {
  await using lab = new Lab({ 'compose.yaml': 'cases/environment.yaml' });
  lab.write('.env', `PW=${lab.canary}\n`, 0o600);
  await lab.up();
  assert.ok((await lab.logs('owned')).includes(lab.canary));
});

test('read_only refuses an environment secret and takes a file', async (t) => {
  await using variable = new Lab({ 'compose.yaml': 'cases/read-only-environment.yaml' });
  variable.env.PW = variable.canary;
  const refused = await variable.up();
  t.diagnostic(refused.out);
  assert.notEqual(refused.code, 0);
  assert.match(refused.out, /in read-only service app: `file` is the sole supported option/);

  await using file = new Lab({ 'compose.yaml': 'cases/read-only-file.yaml' });
  file.write('pw.txt', `${file.canary}\n`, 0o644);
  await file.up();
  assert.ok((await file.logs('app')).includes(file.canary));
});

test('an unset variable stops Compose; an empty one starts with no file', async (t) => {
  await using lab = new Lab({ 'compose.yaml': 'cases/environment.yaml' });
  const unset = await lab.up();
  t.diagnostic(`unset: ${unset.code} ${unset.out}`);
  assert.notEqual(unset.code, 0);
  await lab.compose('down');
  assert.match(unset.out, /environment variable "PW" required by secret "\S*pw" is not set/);
  lab.env.PW = '';
  const empty = await lab.up();
  t.diagnostic(`empty: ${empty.code} ${empty.out}`);
  assert.match(await lab.logs('plain'), /No such file or directory/);
});
