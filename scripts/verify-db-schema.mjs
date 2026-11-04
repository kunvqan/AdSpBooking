import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../AdSp_Backend/dist/generated/prisma/client.js';

config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
const database = process.env.MYSQL_DATABASE;
const db = new PrismaClient({ adapter: new PrismaMariaDb({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database,
}) });

try {
  const [tables, columns, constraints, migrations] = await Promise.all([
    db.$queryRaw`SELECT COUNT(*) AS total FROM information_schema.TABLES WHERE TABLE_SCHEMA = ${database} AND TABLE_TYPE = 'BASE TABLE'`,
    db.$queryRaw`SELECT COLUMN_NAME AS name, IS_NULLABLE AS nullable FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ${database} AND TABLE_NAME = 'tai_khoan' AND COLUMN_NAME IN ('soDienThoai', 'matKhauHash', 'emailXacMinhLuc', 'googleSub') ORDER BY COLUMN_NAME`,
    db.$queryRaw`SELECT CONSTRAINT_NAME AS name FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ${database} AND TABLE_NAME = 'tai_khoan' AND CONSTRAINT_NAME IN ('ck_tai_khoan_dinh_danh', 'tai_khoan_googleSub_key') ORDER BY CONSTRAINT_NAME`,
    db.$queryRaw`SELECT migration_name AS name, finished_at AS finishedAt, rolled_back_at AS rolledBackAt FROM _prisma_migrations ORDER BY started_at`,
  ]);
  console.log(JSON.stringify({ database, tableCount: Number(tables[0].total), identityColumns: columns, identityConstraints: constraints, migrations: migrations.map((row) => ({ name: row.name, applied: Boolean(row.finishedAt), rolledBack: Boolean(row.rolledBackAt) })) }));
} finally {
  await db.$disconnect();
}
