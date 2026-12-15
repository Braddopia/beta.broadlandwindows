// Puts the office's real stock and suppliers into the app (v19.18.60, the owner's request).
//   node scripts/import-stock.mjs <backup.json>
// Reads a backup downloaded from Admin Console and writes src/data/real-stock.json with only the stock parts
// (src/domain/real-stock.js pickStock: no phone numbers, addresses, contact names or photos). Then build and release:
// every device takes the new copy once, in place of its own stock.
import { readFileSync, writeFileSync } from 'node:fs';
import { pickStock } from '../src/domain/real-stock.js';

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/import-stock.mjs <backup.json>');
  process.exit(1);
}
const OUT = new URL('../src/data/real-stock.json', import.meta.url);
const prev = JSON.parse(readFileSync(OUT, 'utf8'));
const R = pickStock(JSON.parse(readFileSync(file, 'utf8')), +prev.ver || 0);
writeFileSync(OUT, JSON.stringify(R, null, 1) + '\n');
console.log(`real-stock.json v${R.ver}: ${R.items.length} stock lines, ${R.suppliers.length} suppliers`);
