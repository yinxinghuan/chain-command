import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const ENGINE_BASELINE_SHA256 = '81a87e23d08fdb3854d2bccfcf069c1ebaf9c60ffcf2d2980972447af83cdfd1';

test('feedback work leaves the deterministic gameplay engine byte-for-byte unchanged', async () => {
  const source = await readFile(new URL('../src/engine.js', import.meta.url));
  assert.equal(createHash('sha256').update(source).digest('hex'), ENGINE_BASELINE_SHA256);
});

test('audio layer declares bounded voices, compression, and persistent mute', async () => {
  const source = await readFile(new URL('../src/audio.js', import.meta.url), 'utf8');
  assert.match(source, /createDynamicsCompressor/);
  assert.match(source, /this\.maxVoices = 10/);
  assert.match(source, /chain_command_muted/);
  assert.match(source, /stopAll/);
});
