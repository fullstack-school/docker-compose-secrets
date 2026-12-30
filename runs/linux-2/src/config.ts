import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Docker Compose mounts each secret as a file in /run/secrets.
const secretsDir = process.env.SECRETS_DIR ?? '/run/secrets';

function secret(name: string): string {
  const path = join(secretsDir, name);
  const value = readFileSync(path, 'utf8').trim();
  if (!value) throw new Error(`secret file ${path} is empty`);
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  logLevel: process.env.LOG_LEVEL ?? 'info',
  databaseUrl: secret('database_url'),
  sessionSecret: secret('session_secret'),
  stripeWebhookSecret: secret('stripe_webhook_secret'),
};
