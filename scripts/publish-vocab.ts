#!/usr/bin/env npx tsx
/**
 * Copies scripts/kaoyan-words.json → src/data/kaoyan-words.json.
 * Run this after a generation batch is complete (while the dev server is stopped
 * or before restarting it) so Metro picks up a stable snapshot.
 *
 * Usage: npm run vocab:publish
 */

import fs from 'fs';
import path from 'path';

const SRC  = path.resolve(process.cwd(), 'scripts/kaoyan-words.json');
const DEST = path.resolve(process.cwd(), 'src/data/kaoyan-words.json');

if (!fs.existsSync(SRC)) {
  console.error('❌  scripts/kaoyan-words.json not found — run npm run vocab:generate first');
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(SRC, 'utf-8')) as Record<string, unknown>;
fs.mkdirSync(path.dirname(DEST), { recursive: true });
fs.writeFileSync(DEST, JSON.stringify(data, null, 2), 'utf-8');
console.log(`✅  Published ${Object.keys(data).length} words → src/data/kaoyan-words.json`);
console.log('   Restart Metro with --clear to pick up the new data: npx expo start --clear');
