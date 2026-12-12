// The package is "type": "module", so the CommonJS output needs its own
// package.json to be loaded as CommonJS by Node.
import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('dist/cjs', { recursive: true });
writeFileSync('dist/cjs/package.json', JSON.stringify({ type: 'commonjs' }, null, 2) + '\n');
