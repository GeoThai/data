import { mkdirSync, mkdtempSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { readData } from './data';
import { buildSqlite } from './sqlite';
import { buildXlsx } from './xlsx';

const target = process.argv[2] ?? 'dist';
mkdirSync(target, { recursive: true });
const staging = mkdtempSync(join(target, '.pack-'));

try {
  const data = await readData();
  const files = ['geothai.sqlite', 'geothai.xlsx'] as const;
  buildSqlite(data, join(staging, files[0]));
  await buildXlsx(data, join(staging, files[1]));

  for (const file of files) {
    const { size } = statSync(join(staging, file));
    if (!size) throw new Error(`${file} is empty`);
    console.log(`${file}: ${size} bytes`);
  }
  for (const file of files) renameSync(join(staging, file), join(target, file));
} finally {
  rmSync(staging, { recursive: true, force: true });
}
