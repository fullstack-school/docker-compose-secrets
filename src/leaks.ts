/** Finds secret values in text or a stream without ever returning the value: only the secret's name. */
const forms = (value: string) => [
  value,
  encodeURIComponent(value),
  JSON.stringify(value).slice(1, -1),
  Buffer.from(value).toString('base64').replace(/=+$/, ''),
];

export type Secrets = Record<string, string>;

export const MIN_LENGTH = 8;

export function find(text: string | Buffer, secrets: Secrets) {
  return Object.keys(secrets).filter((name) =>
    forms(secrets[name] ?? '').some((form) => text.includes(form)),
  );
}

export async function findInStream(stream: AsyncIterable<Buffer>, secrets: Secrets) {
  const longest = Math.max(
    0,
    ...Object.values(secrets)
      .flatMap(forms)
      .map((form) => Buffer.byteLength(form)),
  );
  const found = new Set<string>();
  let tail = Buffer.alloc(0);
  for await (const chunk of stream) {
    const window = Buffer.concat([tail, chunk]); // a value can sit across two chunks
    for (const name of find(window, secrets)) found.add(name);
    tail = window.subarray(Math.max(0, window.length - longest));
  }
  return [...found];
}
