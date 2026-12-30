import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Lab, root } from '../../src/lab.ts';
import type { Leaks } from '../../src/results.ts';

/** Where the canary shows up, for one way of handing it to the container. */
async function places(way: string): Promise<Leaks> {
  await using lab = new Lab({ 'compose.yaml': `cases/leak-${way}.yaml` });
  lab.write('pw.txt', lab.canary, 0o644);
  lab.write('app.env', `PW=${lab.canary}\n`, 0o600);
  if (way === 'environment') lab.env.PW = lab.canary;
  const up = await lab.compose('up', '-d', '--quiet-pull');
  assert.equal(up.code, 0, up.out);
  const id = (await lab.compose('ps', '-q', 'app')).out;
  const tag = lab.env.COMPOSE_PROJECT_NAME ?? '';
  const has = (result: { out: string }) => result.out.includes(lab.canary);

  // Node's crash report, asked for from outside, as --report-on-signal or a fatal error would write it.
  // The exec'd process gets the container's variables, not the wrapper's, so read those from process 1.
  const report = `const fs = require('fs');
    const env = Object.fromEntries(fs.readFileSync('/proc/1/environ', 'utf8').split('\\0')
      .filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
    console.log(require('child_process').execFileSync(process.execPath,
      ['-p', 'JSON.stringify(process.report.getReport())'], { env, encoding: 'utf8' }))`;

  const found: Leaks = {
    'docker inspect': has(await lab.sh('docker', 'inspect', id)),
    'docker compose config': has(await lab.compose('config')),
    '/proc/1/environ': has(await lab.sh('docker', 'exec', id, 'cat', '/proc/1/environ')),
    'Node crash report': has(await lab.sh('docker', 'exec', id, 'node', '-e', report)),
    'docker commit': await (async () => {
      await lab.sh('docker', 'commit', id, tag);
      const config = await lab.sh('docker', 'image', 'inspect', tag);
      const file = await lab.sh(
        'docker',
        'run',
        '--rm',
        '--entrypoint',
        'sh',
        tag,
        '-c',
        'cat /run/secrets/pw 2>/dev/null; true',
      );
      return has(config) || has(file);
    })(),
  };
  await lab.sh('docker', 'rmi', '-f', tag);
  return found;
}

test('where a value shows up, for four ways of passing it', async (t) => {
  const ways = ['env', 'file', 'environment', 'export'];
  const found = Object.fromEntries(
    await Promise.all(ways.map(async (way) => [way, await places(way)] as const)),
  );
  t.diagnostic(JSON.stringify(found));
  mkdirSync(path.join(root, 'results/raw'), { recursive: true });
  writeFileSync(path.join(root, 'results/raw/leaks.json'), `${JSON.stringify(found, null, 2)}\n`);
  const count = (way: string) => Object.values(found[way] ?? {}).filter(Boolean).length;
  assert.equal(count('env'), 5);
  assert.equal(count('file'), 0);
  assert.deepEqual(found.environment, { ...found.file, 'docker commit': true });
  assert.equal(found.export?.['/proc/1/environ'], true);
  assert.equal(found.export?.['docker inspect'], false);
});
