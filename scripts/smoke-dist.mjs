// Loads the built ESM and CJS bundles and checks they expose the same working API.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

const esm = await import(pathToFileURL(resolve(root, 'dist/esm/index.js')).href);
const cjs = require(resolve(root, 'dist/cjs/index.js'));

assert.deepEqual(
  Object.keys(esm).sort(),
  Object.keys(cjs).sort(),
  'ESM and CJS builds must export the same names',
);

for (const [kind, lib] of [['esm', esm], ['cjs', cjs]]) {
  assert.equal(typeof lib.Cart, 'function', `${kind}: Cart export missing`);
  const cart = new lib.Cart();
  cart.addItem({ id: '1', name: 'Coffee', priceMinor: 450, quantity: 2 });
  assert.equal(cart.getItems().length, 1, `${kind}: item not added`);
  assert.equal(cart.getTotalMinor(), 900, `${kind}: wrong total`);
}

console.log(`smoke ok: ${Object.keys(esm).length} exports in both builds`);
