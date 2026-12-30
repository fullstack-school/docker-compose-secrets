// Looks for the values of a running stack's Compose secrets in the places people paste, log and share.
// Run it in the folder of the stack: node leak-check.ts. Exits 1 when it finds one. Never prints a value.
import { execFile, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { find, findInStream, MIN_LENGTH, type Secrets } from '../src/leaks.ts';

const run = promisify(execFile);
const docker = async (...args: string[]) => {
  const { stdout, stderr } = await run('docker', args, { maxBuffer: 1 << 28 });
  return stdout + stderr;
};

type Config = { secrets?: Record<string, { file?: string; environment?: string }> };
const config: Config = JSON.parse(
  (await run('docker', ['compose', 'config', '--format', 'json'])).stdout,
);
const environment = Object.fromEntries(
  (await run('docker', ['compose', 'config', '--environment'])).stdout
    .split('\n')
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
);

const secrets: Secrets = {};
const copied = new Set<string>(); // from a variable: Compose writes these into the container itself
for (const [name, source] of Object.entries(config.secrets ?? {})) {
  const value = source.file ? readFileSync(source.file, 'utf8') : environment[source.environment ?? ''];
  if (!value || value.trimEnd().length < MIN_LENGTH) {
    console.error(`${name} is missing or under ${MIN_LENGTH} characters: too short to search for`);
    process.exit(2);
  }
  secrets[name] = value.trimEnd();
  if (!source.file) copied.add(name);
}
const inFiles = Object.fromEntries(Object.entries(secrets).filter(([name]) => !copied.has(name)));

const ids = (await run('docker', ['compose', 'ps', '-q'])).stdout.split('\n').filter(Boolean);
if (!Object.keys(secrets).length || !ids.length) {
  console.error('No Compose secrets, or no running containers. Start the stack first.');
  process.exit(2);
}

// #region places
const places: [string, () => Promise<string[]>][] = [
  ['docker compose config', async () => find(await docker('compose', 'config'), secrets)],
];
for (const id of ids) {
  const [container] = JSON.parse((await run('docker', ['inspect', id])).stdout);
  const name = container.Config.Labels['com.docker.compose.service'];
  // Root in a container can't read another user's process environment without --privileged.
  const environ = async () => {
    const each = 'for p in /proc/[0-9]*; do cat $p/environ || [ ! -d $p ] || echo UNREADABLE; done';
    const text = await docker('exec', '--privileged', '-u', '0', id, 'sh', '-c', each);
    if (text.includes('UNREADABLE')) throw new Error(`${name}: a process environment is unreadable`);
    return text;
  };
  places.push(
    [`${name}: docker inspect`, async () => find(JSON.stringify(container), secrets)],
    [`${name}: process environments`, async () => find(await environ(), secrets)],
    [`${name}: logs`, async () => find(await docker('logs', id), secrets)],
    [
      `${name}: image history`,
      async () => find(await docker('history', '--no-trunc', container.Image), secrets),
    ],
    [
      `${name}: container files`, // a bind-mounted secret isn't in an export
      async () => findInStream(spawn('docker', ['export', id]).stdout, inFiles),
    ],
  );
}
// #endregion

const results = await Promise.all(places.map(async ([place, look]) => ({ place, names: await look() })));
for (const { place, names } of results) {
  console.log(names.length ? `✖ ${place}: ${names.join(', ')}` : `✔ ${place}`);
  if (names.length && process.env.GITHUB_ACTIONS) {
    console.log(`::error title=Secret in ${place.replace(':', ',')}::${names.join(', ')}`);
  }
}
const leaks = results.filter((r) => r.names.length).length;
console.log(`${Object.keys(secrets).length} secrets, ${places.length} places, ${leaks} with a leak`);
process.exit(leaks ? 1 : 0);
