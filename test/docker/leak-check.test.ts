import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { answers, stack } from '../../src/lab.ts';

test('the leak check passes on the stack, then catches three planted leaks', async (t) => {
  await using lab = stack(0o700, 0o644);
  const check = () => lab.sh('node', 'scripts/leak-check.ts');
  const start = async () => {
    const up = await lab.compose('up', '-d', '--build', '--quiet-pull', '-t', '1');
    assert.equal(up.code, 0, up.out);
    assert.equal(await answers(lab), 200);
  };
  await start();
  const clean = await check();
  t.diagnostic(clean.out);
  assert.equal(clean.code, 0, clean.out);

  const compose = readFileSync(path.join(lab.dir, 'compose.yaml'), 'utf8');
  const plant = async (name: string, change: string) => {
    lab.write('compose.yaml', compose.replace('      DB_HOST: db\n', change), 0o644);
    await start();
    const result = await check();
    t.diagnostic(`${name}\n${result.out}`);
    assert.equal(result.code, 1, name);
    assert.ok(!result.out.includes(lab.canary), 'the check never prints a value');
    return result.out;
  };
  const value = `${lab.canary}-session_secret`;
  const variable = await plant(
    'also a variable',
    `      DB_HOST: db\n      SESSION_SECRET: ${value}\n`,
  );
  assert.match(variable, /✖ docker compose config: session_secret/);
  assert.match(variable, /✖ api: docker inspect: session_secret/);

  const wrapper = await plant(
    'exported by a wrapper',
    `      DB_HOST: db\n    entrypoint: sh -c 'export SESSION_SECRET="$$(cat /run/secrets/session_secret)"; exec "$$@"' --\n    command: node src/server.ts\n`,
  );
  assert.match(wrapper, /✔ api: docker inspect/);
  assert.match(wrapper, /✖ api: process environments: session_secret/);

  lab.write(
    'Dockerfile',
    `${readFileSync(path.join(lab.dir, 'Dockerfile'), 'utf8')}COPY notes.txt .\n`,
    0o644,
  );
  lab.write('notes.txt', value, 0o644);
  const baked = await plant('copied into the image', '      DB_HOST: db\n');
  assert.match(baked, /✖ api: container files: session_secret/);
});
