import { Database } from 'bun:sqlite';
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { readData } from './data';
import { buildSqlite } from './sqlite';

const data = await readData();
const dir = mkdtempSync(join(import.meta.dir, '.sqlite-'));
const path = join(dir, 'first.sqlite');
let db: Database;

beforeAll(async () => {
  await buildSqlite(data, path);
  db = new Database(path, { readonly: true });
});

afterAll(() => {
  db?.close();
  rmSync(dir, { recursive: true });
});

test('tables, metadata, foreign keys and integrity', () => {
  const counts = {
    provinces: data.provinces.length, districts: data.districts.length,
    subdistricts: data.subdistricts.length, abolished: data.abolished.length,
    subdistrict_postal_codes: data.subdistricts.flatMap(s => s.postal_codes).length,
    abolished_successors: data.abolished.flatMap(a => a.successors).length,
    meta: 6, addresses: data.subdistricts.length,
  };
  for (const [table, count] of Object.entries(counts)) {
    expect(db.query(`SELECT count(*) FROM ${table}`).values()).toEqual([[count]]);
  }
  expect(db.query("SELECT value FROM meta WHERE key='data_version'").values()).toEqual([[data.datapackage.version]]);
  expect(db.query("SELECT \"table\", \"from\", \"to\" FROM pragma_foreign_key_list('subdistricts') ORDER BY 1").values())
    .toEqual([['districts', 'district_code', 'code'], ['provinces', 'province_code', 'code']]);
  expect(db.query("SELECT DISTINCT strict FROM pragma_table_list").values()).toEqual([[0]]);
  expect(db.query('PRAGMA foreign_key_check').all()).toEqual([]);
  expect(db.query('PRAGMA integrity_check').values()).toEqual([['ok']]);
  expect(db.query('PRAGMA journal_mode').values()).toEqual([['delete']]);
});

test('release indexes and column types', () => {
  const indexes = db.query("SELECT name FROM sqlite_schema WHERE type='index' AND name LIKE 'idx_%' ORDER BY name");
  expect(indexes.values().flat()).toEqual(['idx_abolished_parent', 'idx_abolished_successors_target',
    'idx_districts_province', 'idx_postal_code', 'idx_subdistricts_district', 'idx_subdistricts_province']);
  const columns = db.query("SELECT name, type FROM pragma_table_info('abolished')");
  expect(columns.values().map(([name]) => name)).toEqual(['code', 'name_th', 'name_en', 'level',
    'parent_code', 'abolished_on', 'successors', 'successors_basis', 'successors_in_force', 'successors_source']);
  expect(columns.values().every(([, type]) => type === 'TEXT')).toBe(true);
});

test('rejects an unknown parent and preserves the previous export', () => {
  const bytes = readFileSync(path);
  const districts = [{ ...data.districts[0]!, province_code: 'missing' }];
  expect(() => buildSqlite({ ...data, districts }, path)).toThrow(/foreign key/i);
  expect(readFileSync(path).equals(bytes)).toBe(true);
});

test('address join, indexed postal lookup and reverse successors', () => {
  expect(db.query("SELECT * FROM addresses WHERE subdistrict_code='100101'").values())
    .toEqual([['100101', 'พระบรมมหาราชวัง', 'Phra Borom Maha Ratchawang', '1001', 'เขตพระนคร',
      'Phra Nakhon', '10', 'กรุงเทพมหานคร', 'Bangkok', '10200']]);
  const lookup = "SELECT subdistrict_code FROM subdistrict_postal_codes WHERE postal_code='10200'";
  expect(db.query(lookup).values()).toContainEqual(['100101']);
  expect(db.query('EXPLAIN QUERY PLAN ' + lookup).values().flat().join(' ')).toContain('idx_postal_code');
  expect(db.query("SELECT abolished_code FROM abolished_successors WHERE successor_code='104702'").values())
    .toContainEqual(['104701']);
});

test('rebuilding produces identical bytes', async () => {
  const second = join(dir, 'second.sqlite');
  await buildSqlite(data, second);
  expect(readFileSync(second).equals(readFileSync(path))).toBe(true);
});
