import { execFile } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
export const root = path.resolve(import.meta.dirname, '..');
export type Result = { code: number; out: string };

/** A throwaway Compose project in its own folder, with one canary value to look for. */
export class Lab {
  dir: string;
  env: NodeJS.ProcessEnv;
  canary = `canary-${Math.random().toString(36).slice(2, 12)}`;
  // Compose's log commands drop a last line with no newline, so a secret that gets printed needs one.

  /** `files` maps a path in the project folder to a path in this repo. */
  constructor(files: Record<string, string>, env: Record<string, string> = {}) {
    // Not /tmp: the tests also ask what a second host user can reach here.
    mkdirSync(path.join(homedir(), 'lab'), { recursive: true });
    this.dir = mkdtempSync(path.join(homedir(), 'lab', 'secrets-'));
    chmodSync(this.dir, 0o755);
    for (const [to, from] of Object.entries(files)) {
      cpSync(path.join(root, from), path.join(this.dir, to), { recursive: true });
    }
    this.env = {
      ...process.env,
      GITHUB_ACTIONS: '',
      COMPOSE_PROJECT_NAME: path.basename(this.dir).toLowerCase(),
      ...env,
    };
  }

  write(name: string, value: string, mode: number) {
    const file = path.join(this.dir, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, value);
    chmodSync(file, mode); // writeFile's own mode goes through the umask
    return file;
  }

  async sh(command: string, ...args: string[]): Promise<Result> {
    try {
      const { stdout, stderr } = await run(command, args, {
        cwd: this.dir,
        env: this.env,
        maxBuffer: 1 << 28,
      });
      return { code: 0, out: (stderr + stdout).trim() };
    } catch (error) {
      const e = error as { code?: number; stdout?: string; stderr?: string };
      return { code: Number(e.code ?? 1), out: `${e.stderr ?? ''}${e.stdout ?? ''}`.trim() };
    }
  }

  compose(...args: string[]) {
    return this.sh('docker', 'compose', ...args);
  }

  /** Runs every service to its end and returns what `up` printed. */
  up() {
    return this.compose('up', '--no-color', '--quiet-pull');
  }

  async logs(service: string) {
    return (await this.compose('logs', '--no-log-prefix', '--no-color', service)).out;
  }

  /** The container's id, exit code and the rest of `docker inspect`. */
  async inspect(service: string) {
    const id = (await this.compose('ps', '-aq', service)).out;
    return JSON.parse((await this.sh('docker', 'inspect', id)).out)[0];
  }

  async [Symbol.asyncDispose]() {
    await this.compose('down', '-v', '-t', '1');
    await run('sudo', ['rm', '-rf', this.dir]).catch(() => rmSync(this.dir, { recursive: true }));
  }
}

const names = ['db_password', 'session_secret', 'webhook_secret'];

/** The repo's own stack, with secret files in a folder. */
export function stack(folderMode: number, fileMode: number) {
  const files = [
    'Dockerfile',
    '.dockerignore',
    'compose.yaml',
    'package.json',
    'package-lock.json',
  ];
  const lab = new Lab(
    Object.fromEntries([...files, 'src', 'db', 'scripts'].map((name) => [name, name])),
  );
  for (const name of names) lab.write(`secrets/${name}`, `${lab.canary}-${name}\n`, fileMode);
  chmodSync(path.join(lab.dir, 'secrets'), folderMode);
  return lab;
}

export async function plans(port = 3000) {
  const response = await fetch(`http://127.0.0.1:${port}/plans`);
  return { status: response.status, body: await response.json() };
}

/** Compose says "started" before Node listens, so ask until it answers. */
export async function answers(lab: Lab, get: () => Promise<{ status: number }> = plans) {
  for (let i = 0; i < 50; i++) {
    try {
      return (await get()).status;
    } catch {
      if ((await lab.inspect('api')).State.Status === 'exited') return 'exited';
      await new Promise((done) => setTimeout(done, 200));
    }
  }
  return 'no answer';
}
