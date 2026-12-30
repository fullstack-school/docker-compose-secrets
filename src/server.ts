import { createHmac, timingSafeEqual } from 'node:crypto';
import express from 'express';
import pg from 'pg';
import { secret } from './config.ts';

// #region use
const pool = new pg.Pool({
  host: process.env.DB_HOST ?? 'localhost',
  user: 'app',
  password: secret('db_password'),
});
const sessionSecret = secret('session_secret');
const webhookSecret = secret('webhook_secret');
// #endregion

const sign = (key: string, body: string | Buffer) =>
  createHmac('sha256', key).update(body).digest('hex');
const app = express();

app.get('/plans', async (_req, res) => {
  const { rows } = await pool.query('SELECT id, name, price_cents FROM plans ORDER BY id');
  res.json(rows);
});

app.post('/session', express.json(), (req, res) => {
  const user = String(req.body?.user ?? '');
  if (!user) return void res.status(400).json({ error: 'user is required' });
  res.json({ token: `${user}.${sign(sessionSecret, user)}` });
});

app.post('/webhook', express.raw({ type: '*/*' }), (req, res) => {
  const given = Buffer.from(req.get('x-signature') ?? '');
  const expected = Buffer.from(sign(webhookSecret, req.body));
  const ok = given.length === expected.length && timingSafeEqual(given, expected);
  res.status(ok ? 200 : 400).json({ ok });
});

app.listen(3000, () => console.log(`listening on 3000 as uid ${process.getuid?.()}`));
