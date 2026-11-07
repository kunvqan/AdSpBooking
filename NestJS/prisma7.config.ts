import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { defineConfig, env } from 'prisma/config';

config({
  path: fileURLToPath(new URL('../.env', import.meta.url)),
});

const user = encodeURIComponent(env('MYSQL_USER'));
const password = encodeURIComponent(env('MYSQL_PASSWORD'));
const host = env('MYSQL_HOST');
const port = env('MYSQL_PORT');
const database = env('MYSQL_DATABASE');
const shadowDatabase = env('MYSQL_SHADOW_DATABASE');

if (database.toLowerCase() === shadowDatabase.toLowerCase()) {
  throw new Error(
    'Database chính và shadow database phải có tên khác nhau.',
  );
}

function databaseUrl(name: string): string {
  return (
    `mysql://${user}:${password}@${host}:${port}/` +
    encodeURIComponent(name)
  );
}

export default defineConfig({
  schema: '../Database/prisma/schema.prisma',
  migrations: {
    path: '../Database/prisma/migrations',
    seed: 'tsx ../Database/prisma/seed.ts',
  },
  datasource: {
    url: databaseUrl(database),
    shadowDatabaseUrl: databaseUrl(shadowDatabase),
  },
});
