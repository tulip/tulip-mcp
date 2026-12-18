import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { Environment } from '../src/server/config/Environment.js';

const KEYS = ['TULIP_API_KEY', 'TULIP_API_SECRET', 'TULIP_BASE_URL', 'TULIP_WORKSPACE_ID', 'ENABLED_TOOLS'];

// Run fn with a clean Tulip environment and a working directory holding a .env file
function withEnvFile(contents, setup, fn) {
  const saved = Object.fromEntries(KEYS.map(k => [k, process.env[k]]));
  const cwd = process.cwd();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tulip-env-'));
  fs.writeFileSync(path.join(dir, '.env'), contents);
  KEYS.forEach(k => delete process.env[k]);
  Object.assign(process.env, setup);
  process.chdir(dir);
  try {
    return fn();
  } finally {
    process.chdir(cwd);
    fs.rmSync(dir, { recursive: true, force: true });
    KEYS.forEach(k => (saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k])));
  }
}

const FILE = 'TULIP_API_KEY=file-key\nTULIP_API_SECRET=file-secret\nTULIP_BASE_URL=https://file.tulip.co\nTULIP_WORKSPACE_ID=FROMFILE\n';
const SUPPLIED = { TULIP_API_KEY: 'k', TULIP_API_SECRET: 's', TULIP_BASE_URL: 'https://env.tulip.co' };

test('a .env file in the working directory fills in unset settings by default', () => {
  withEnvFile(FILE, SUPPLIED, () => {
    const env = new Environment();
    assert.equal(env.workspaceId, 'FROMFILE');
    assert.equal(env.apiKey, 'k');
  });
});

test('skipEnvFile ignores a .env file in the working directory', () => {
  withEnvFile(FILE, SUPPLIED, () => {
    const env = new Environment({ skipEnvFile: true });
    assert.equal(env.workspaceId, undefined);
    assert.equal(env.isWorkspaceApiKey, true);
    assert.equal(env.baseUrl, 'https://env.tulip.co');
  });
});

test('skipEnvFile still requires the settings to come from the environment', () => {
  withEnvFile(FILE, {}, () => {
    assert.throws(() => new Environment({ skipEnvFile: true }), /Missing required environment variables/);
  });
});
