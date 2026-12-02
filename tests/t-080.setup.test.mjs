// T-080 acceptance checks (run with `node --test tests/`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';

// Windows checkouts (core.autocrlf) turn LF into CRLF, so normalize before matching lines.
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const json = (p) => JSON.parse(read(p));

test('T-080: apps/web is Next.js and apps/api is NestJS (ADR-3001, ADR-3002)', () => {
  const web = json('apps/web/package.json');
  const api = json('apps/api/package.json');
  assert.ok(web.dependencies?.next, 'apps/web must depend on next');
  assert.ok(api.dependencies?.['@nestjs/core'], 'apps/api must depend on @nestjs/core');
  const root = json('package.json');
  assert.deepEqual(root.workspaces, ['apps/api', 'apps/web']);
});

test('T-080: one Docker command runs db, api and web (ADR-3007)', () => {
  const compose = read('docker-compose.yml');
  for (const service of ['db:', 'api:', 'web:']) {
    assert.match(compose, new RegExp(`^  ${service}`, 'm'), `docker-compose.yml must define ${service}`);
  }
  assert.ok(existsSync(new URL('../apps/api/Dockerfile', import.meta.url)));
  assert.ok(existsSync(new URL('../apps/web/Dockerfile', import.meta.url)));
});

test('T-080: install, run and test commands are written in CLAUDE.md', () => {
  const commands = read('CLAUDE.md').split('## Commands')[1].split('\n## ')[0];
  for (const label of ['Install:', 'Run everything with Docker', 'Test:']) {
    const line = commands.split('\n').find((l) => l.includes(label));
    assert.ok(line, `CLAUDE.md Commands must have "${label}"`);
    assert.doesNotMatch(line, /`TODO`/, `"${label}" must not be TODO`);
  }
});

test('T-080: no secrets in the repository, settings come from environment variables (NFR-05)', () => {
  const tracked = execSync('git ls-files', { encoding: 'utf8' }).split('\n');
  assert.ok(!tracked.some((f) => /(^|\/)\.env$/.test(f)), '.env must not be committed');
  const compose = read('docker-compose.yml');
  assert.match(compose, /\$\{POSTGRES_PASSWORD:\?/, 'database password must come from .env');
  const example = read('.env.example');
  for (const line of example.split('\n').filter((l) => /PASSWORD=/.test(l))) {
    assert.match(line, /=change-me$/, 'only placeholder passwords in .env.example');
  }
  assert.match(read('apps/api/src/main.ts'), /process\.env\./, 'API reads its settings from the environment');
});
