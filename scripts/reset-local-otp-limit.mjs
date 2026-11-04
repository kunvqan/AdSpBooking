import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createClient } from 'redis';

config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
if (process.env.NODE_ENV === 'production' || process.env.EMAIL_MODE !== 'development' || !['127.0.0.1', 'localhost'].includes(process.env.REDIS_HOST)) {
  throw new Error('Only local development OTP limits can be reset.');
}
const client = createClient({ socket: { host: process.env.REDIS_HOST, port: Number(process.env.REDIS_PORT) }, password: process.env.REDIS_PASSWORD });
try {
  await client.connect();
  const keys = ['::1', '127.0.0.1', '::ffff:127.0.0.1'].map((ip) => `otp:ip:${createHash('sha256').update(ip).digest('hex')}`);
  const removed = await client.del(keys);
  console.log(JSON.stringify({ removedLocalIpLimits: removed }));
} finally {
  await client.quit();
}
