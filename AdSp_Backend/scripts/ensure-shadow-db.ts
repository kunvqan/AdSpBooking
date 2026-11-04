import { config } from 'dotenv';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { fileURLToPath } from 'node:url';

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const required = (key: string): string => {
  const value = process.env[key];
  if (!value) throw new Error(`Thiếu ${key} trong .env`);
  return value;
};

const shadow = required('MYSQL_SHADOW_DATABASE');
const main = required('MYSQL_DATABASE');
const user = required('MYSQL_USER');
if (![shadow, main, user].every((value) => /^[A-Za-z0-9_]+$/.test(value)) || shadow === main) {
  throw new Error('Tên database hoặc MySQL user không hợp lệ');
}

const db = new PrismaClient({ adapter: new PrismaMariaDb({
  host: required('MYSQL_HOST'),
  port: Number(required('MYSQL_PORT')),
  user: 'root',
  password: required('MYSQL_ROOT_PASSWORD'),
  database: main,
  allowPublicKeyRetrieval: true,
}) });

try {
  await db.$executeRawUnsafe(`CREATE DATABASE IF NOT EXISTS \`${shadow}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await db.$executeRawUnsafe(`GRANT ALL PRIVILEGES ON \`${shadow}\`.* TO '${user}'@'%'`);
  process.stdout.write(`Shadow database ${shadow} đã sẵn sàng cho Prisma migrate dev.\n`);
} finally {
  await db.$disconnect();
}
