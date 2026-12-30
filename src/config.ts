import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';

// #region secret
export function secret(name: string, dir = process.env.SECRETS_DIR ?? '/run/secrets') {
  const file = path.join(dir, name);
  try {
    const value = readFileSync(file, 'utf8').trimEnd(); // editors and echo add a newline
    if (value) return value;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EACCES') throw error;
    const { uid, gid, mode } = statSync(file);
    const owner = `${uid}:${gid} ${(mode & 0o777).toString(8).padStart(4, '0')}`;
    throw new Error(`${file} is ${owner}, this process is uid ${process.getuid?.()}`);
  }
  throw new Error(`${file} is empty`);
}
// #endregion
