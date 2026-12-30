import { createHmac, timingSafeEqual } from 'node:crypto';
import express from 'express';
import pg from 'pg';
import { config } from './config.ts';

const pool = new pg.Pool({ connectionString: config.databaseUrl });
const app = express();

const sign = (secret: string, body: string | Buffer) => createHmac('sha256', secret).update(body).digest('hex');

app.get('/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
});

app.get('/plans', async (_req, res) => {
  const { rows } = await pool.query('SELECT id, name, price_cents FROM plans ORDER BY id');
  res.json(rows);
});

app.post('/session', express.json(), (req, res) => {
  const user = String(req.body?.user ?? '');
  if (!user) return void res.status(400).json({ error: 'user is required' });
  res.json({ token: `${user}.${sign(config.sessionSecret, user)}` });
});

app.post('/webhooks/stripe', express.raw({ type: '*/*' }), (req, res) => {
  const [, t, v1] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(req.get('stripe-signature') ?? '') ?? [];
  if (!t || !v1) return void res.status(400).json({ error: 'bad signature' });
  const expected = sign(config.stripeWebhookSecret, `${t}.${req.body}`);
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(v1))) {
    return void res.status(400).json({ error: 'bad signature' });
  }
  res.json({ received: true });
});

app.listen(config.port, () => {
  if (config.logLevel !== 'silent') console.log(`listening on ${config.port}`);
});
