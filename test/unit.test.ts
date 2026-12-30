import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { secret } from '../src/config.ts';
import { find, findInStream } from '../src/leaks.ts';

const dir = mkdtempSync(path.join(tmpdir(), 'secret-'));
const put = (value: string, mode = 0o644) => {
  const file = path.join(dir, 'pw');
  writeFileSync(file, value);
  chmodSync(file, mode);
};

test('secret() drops the trailing newline and refuses an empty or missing file', () => {
  put('value one\n');
  assert.equal(secret('pw', dir), 'value one');
  put('\n');
  assert.throws(() => secret('pw', dir), /pw is empty/);
  assert.throws(() => secret('nope', dir), /ENOENT/);
});

test('secret() names the owner, the mode and its own uid when it can’t read', {
  skip: process.getuid?.() === 0 && 'root reads everything',
}, () => {
  put('value', 0o000);
  assert.throws(() => secret('pw', dir), /pw is \d+:\d+ 0000, this process is uid \d+/);
  chmodSync(path.join(dir, 'pw'), 0o644);
});

test('find() sees a value as is, URL-encoded, JSON-escaped and in base64', () => {
  const secrets = { pw: 'p@ss/w"rd-123' };
  assert.deepEqual(find('x p@ss/w"rd-123 x', secrets), ['pw']);
  assert.deepEqual(find('postgres://app:p%40ss%2Fw%22rd-123@db', secrets), ['pw']);
  assert.deepEqual(find(JSON.stringify({ a: secrets.pw }), secrets), ['pw']);
  assert.deepEqual(find(Buffer.from(secrets.pw).toString('base64'), secrets), ['pw']);
  assert.deepEqual(find('nothing here', secrets), []);
});

test('findInStream() sees a value split across two chunks', async () => {
  const chunks = Readable.from([Buffer.from('....canary-'), Buffer.from('12345....')]);
  assert.deepEqual(await findInStream(chunks, { pw: 'canary-12345' }), ['pw']);
});

test('recorded run: a file secret shows up nowhere, a .env value in all five places', () => {
  const found = JSON.parse(readFileSync('results/2026-12-30/leaks.json', 'utf8'));
  const count = (way: string) => Object.values(found[way]).filter(Boolean).length;
  assert.deepEqual(['env', 'file', 'environment', 'export'].map(count), [5, 0, 1, 2]);
});
