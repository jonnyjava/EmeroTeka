import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Regression guard for ERR_REQUIRE_ESM in the Vercel Lambda runtime:
// firebase-admin (CJS) -> jwks-rsa (CJS require) -> jose. jwks-rsa 4.x
// declares jose ^6, which is ESM-only, so require('jose') throws on Node
// builds without require(esm). package.json pins jose to 5.10.0 (dual
// CJS/ESM) under jwks-rsa via overrides; this spawns a child Node with
// require(esm) disabled to reproduce the Lambda condition.
const CHILD_SCRIPT = `
const { createRequire } = require('node:module');
const crypto = require('node:crypto');
const jwksRequire = createRequire(require.resolve('jwks-rsa'));
jwksRequire('jwks-rsa');
const jose = jwksRequire('jose');
for (const name of ['decodeJwt', 'decodeProtectedHeader', 'exportSPKI', 'importJWK']) {
  if (typeof jose[name] !== 'function') {
    console.error('missing jose API: ' + name);
    process.exit(2);
  }
}
(async () => {
  const { publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = publicKey.export({ format: 'jwk' });
  const key = await jose.importJWK({ ...jwk, alg: 'RS256' });
  const spki = await jose.exportSPKI(key);
  if (!spki.startsWith('-----BEGIN PUBLIC KEY-----')) {
    console.error('unexpected SPKI output');
    process.exit(3);
  }
})().catch((err) => {
  console.error(err);
  process.exit(4);
});
`;

describe('firebase-admin require chain', () => {
  it('loads jwks-rsa and its pinned jose without require(esm) support', () => {
    const result = spawnSync(
      process.execPath,
      ['--no-experimental-require-module', '-e', CHILD_SCRIPT],
      { cwd: process.cwd(), encoding: 'utf8' }
    );

    expect(result.stderr).not.toContain('ERR_REQUIRE_ESM');
    expect(result.status, result.stderr).toBe(0);
  });
});
