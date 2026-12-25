import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const name = `probiotic-e2e-${randomBytes(8).toString('hex')}`;
const dbName = 'probiotic_e2e_test';
const password = randomBytes(24).toString('hex');
const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options });
  if (result.status !== 0) throw new Error(`${command} failed: ${result.stderr || result.error?.message || result.status}`);
  return result.stdout?.trim();
};
const env = { PATH: process.env.PATH, HOME: process.env.HOME, PLAYWRIGHT_ISOLATED: '1',
  AUTH_SECRET: 'isolated-browser-test-secret', NEXTAUTH_SECRET: 'isolated-browser-test-secret',
  AUTH_URL: 'http://localhost:3478', NEXTAUTH_URL: 'http://localhost:3478',
  BLOB_READ_WRITE_TOKEN: '', OPENAI_API_KEY: '', SMTP_HOST: '', SMTP_USER: '', SMTP_PASSWORD: '',
  GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '', RECAPTCHA_SECRET_KEY: '' };
let created = false;
try {
  const host = run('docker', ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}']);
  if (!host.startsWith('unix://')) throw new Error('Docker must use a local Unix socket');
  run('docker', ['run', '-d', '--name', name, '-e', 'POSTGRES_USER=e2e', '-e', `POSTGRES_PASSWORD=${password}`,
    '-e', `POSTGRES_DB=${dbName}`, '-p', '127.0.0.1::5432', 'postgres:16-alpine']);
  created = true;
  const mapping = run('docker', ['port', name, '5432/tcp']);
  const match = /^127\.0\.0\.1:(\d+)$/.exec(mapping);
  if (!match) throw new Error('Container is not bound exclusively to localhost');
  for (let attempt = 0; ; attempt++) {
    const ready = spawnSync('docker', ['exec', name, 'pg_isready', '-U', 'e2e', '-d', dbName], { stdio: 'ignore' });
    if (ready.status === 0) break;
    if (attempt === 59) throw new Error('Disposable PostgreSQL did not become ready');
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  }
  const identity = run('docker', ['exec', name, 'psql', '-U', 'e2e', '-d', dbName, '-Atc', 'SELECT current_database(), current_user']);
  if (identity !== `${dbName}|e2e`) throw new Error('Unexpected database identity');
  const url = `postgresql://e2e:${password}@127.0.0.1:${match[1]}/${dbName}`;
  env.DATABASE_URL = url;
  env.DIRECT_URL = url;
  run(process.execPath, ['node_modules/prisma/build/index.js', 'db', 'push', '--skip-generate'], { env, stdio: 'inherit' });
  run(process.execPath, ['scripts/e2e-fixtures.mjs'], { env, stdio: 'inherit' });
  run(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)], { env, stdio: 'inherit' });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (created) {
    const cleanup = spawnSync('docker', ['rm', '-f', name], { stdio: 'ignore' });
    if (cleanup.status !== 0) {
      console.error(`Could not remove disposable container ${name}`);
      process.exitCode = 1;
    }
  }
}