import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Compose mounts secrets at /run/secrets; `npm run dev` points this at ./secrets.
const secretsDir = process.env.SECRETS_DIR ?? '/run/secrets';

function secret(name: string): string {
  const path = join(secretsDir, name);
  const value = readFileSync(path, 'utf8').trimEnd();
  if (!value) throw new Error(`Secret file ${path} is empty`);
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  logLevel: process.env.LOG_LEVEL ?? 'info',
  databaseUrl: secret('database_url'),
  sessionSecret: secret('session_secret'),
  stripeWebhookSecret: secret('stripe_webhook_secret'),
};
