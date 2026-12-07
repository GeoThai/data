import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { strFromU8, unzipSync } from 'fflate';
import readWorkbook, { readSheet } from 'read-excel-file/node';
import { readData } from './data';
import { buildXlsx } from './xlsx';

const data = await readData();
const dir = mkdtempSync(join(import.meta.dir, '.xlsx-'));
const path = join(dir, 'first.xlsx');

beforeAll(() => buildXlsx(data, path), 30000);
afterAll(() => rmSync(dir, { recursive: true }));

test('six sheets in order with complete rows and text values', async () => {
  const sheets = await readWorkbook(path);
  const counts = {
    addresses: data.subdistricts.length, provinces: data.provinces.length,
    districts: data.districts.length, subdistricts: data.subdistricts.length,
    abolished: data.abolished.length, README: 12,
  };
  expect(sheets.map(s => s.sheet)).toEqual(Object.keys(counts));
  expect(sheets.map(s => s.data.length - 1)).toEqual(Object.values(counts));
  for (const sheet of sheets) {
    expect(sheet.data.every(row => row.every(cell => cell === null || typeof cell === 'string'))).toBe(true);
  }
  const addresses = await readSheet(path, 'addresses');
  expect(addresses[1]).toEqual(['100101', 'พระบรมมหาราชวัง', 'Phra Borom Maha Ratchawang',
    '1001', 'เขตพระนคร', 'Phra Nakhon', '10', 'กรุงเทพมหานคร', 'Bangkok', '10200']);
  const abolished = sheets.find(s => s.sheet === 'abolished')!;
  expect(abolished.data.find(row => row[0] === '104701')?.slice(5, 9))
    .toEqual(['2022-04-22', '104702 104703', 'notice', '2017-07-26']);
}, 30000);

test('OOXML uses the built-in text format and freezes every header', () => {
  const entries = unzipSync(readFileSync(path));
  expect(strFromU8(entries['xl/styles.xml']!)).toContain('numFmtId="49"');
  for (let i = 1; i <= 6; i++) {
    expect(strFromU8(entries[`xl/worksheets/sheet${i}.xml`]!)).toContain('state="frozen"');
  }
});

test('rebuilding produces an identical SHA-256', async () => {
  const second = join(dir, 'second.xlsx');
  await buildXlsx(data, second);
  const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
  expect(hash(second)).toBe(hash(path));
}, 30000);
