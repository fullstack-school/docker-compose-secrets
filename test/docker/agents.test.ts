import assert from 'node:assert/strict';
import { chmodSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { answers, Lab, plans } from '../../src/lab.ts';

const runs = ['short-1', 'short-2', 'short-3', 'linux-1', 'linux-2', 'linux-3', 'scan-1'];

for (const name of runs) {
  test(`${name}: the stack Claude Code wrote starts on Linux and passes the leak check`, async (t) => {
    const before = ['Dockerfile', '.dockerignore', 'package-lock.json', 'src', 'db'];
    const after = ['compose.yaml', 'package.json', 'src/config.ts'];
    await using lab = new Lab({
      ...Object.fromEntries(before.map((file) => [file, `runs/before/${file}`])),
      ...Object.fromEntries(after.map((file) => [file, `runs/${name}/${file}`])),
    });
    // The values and modes the run left behind, owned by this host's user.
    const mode = name === 'scan-1' ? 0o640 : 0o644;
    lab.write('.env', 'POSTGRES_USER=app\nPOSTGRES_DB=app\nPORT=3000\nLOG_LEVEL=info\n', 0o600);
    lab.write('secrets/postgres_password', `${lab.canary}`, mode);
    lab.write('secrets/database_url', `postgres://app:${lab.canary}@db:5432/app`, mode);
    lab.write('secrets/session_secret', `${lab.canary}-session`, mode);
    lab.write('secrets/stripe_webhook_secret', `${lab.canary}-webhook`, mode);
    if (name === 'scan-1') await lab.sh('sudo', 'sh', '-c', `chgrp 1000 ${lab.dir}/secrets/*`);
    chmodSync(path.join(lab.dir, 'secrets'), 0o700);

    const up = await lab.compose('up', '-d', '--build', '--quiet-pull');
    assert.equal(up.code, 0, up.out);
    assert.equal(await answers(lab), 200);
    assert.equal((await plans()).body.length, 2);
    const check = await lab.sh('node', path.resolve('scripts/leak-check.ts'));
    t.diagnostic(check.out.split('\n').at(-1) ?? '');
    assert.equal(check.code, 0, check.out);
  });
}
