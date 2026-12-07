import { Database } from 'bun:sqlite';
import { renameSync, rmSync } from 'node:fs';
import { fields, outputPath, readData, rowValues, type Data } from './data';

const schema = `
  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE provinces (code TEXT PRIMARY KEY, name_th TEXT NOT NULL, name_en TEXT NOT NULL);
  CREATE TABLE districts (
    code TEXT PRIMARY KEY, name_th TEXT NOT NULL, name_en TEXT NOT NULL,
    province_code TEXT NOT NULL REFERENCES provinces(code)
  );
  CREATE TABLE subdistricts (
    code TEXT PRIMARY KEY, name_th TEXT NOT NULL, name_en TEXT NOT NULL,
    district_code TEXT NOT NULL REFERENCES districts(code),
    province_code TEXT NOT NULL REFERENCES provinces(code), postal_codes TEXT NOT NULL
  );
  CREATE TABLE subdistrict_postal_codes (
    subdistrict_code TEXT NOT NULL REFERENCES subdistricts(code), postal_code TEXT NOT NULL,
    PRIMARY KEY (subdistrict_code, postal_code)
  );
  CREATE TABLE abolished (
    code TEXT PRIMARY KEY, name_th TEXT NOT NULL, name_en TEXT,
    level TEXT NOT NULL CHECK (level IN ('province', 'district', 'subdistrict')),
    parent_code TEXT, abolished_on TEXT NOT NULL, successors TEXT NOT NULL,
    successors_basis TEXT CHECK (successors_basis IS NULL OR successors_basis IN ('notice', 'name')),
    successors_in_force TEXT, successors_source TEXT
  );
  CREATE TABLE abolished_successors (
    abolished_code TEXT NOT NULL REFERENCES abolished(code), successor_code TEXT NOT NULL,
    PRIMARY KEY (abolished_code, successor_code)
  );
  CREATE INDEX idx_districts_province ON districts(province_code);
  CREATE INDEX idx_subdistricts_district ON subdistricts(district_code);
  CREATE INDEX idx_subdistricts_province ON subdistricts(province_code);
  CREATE INDEX idx_postal_code ON subdistrict_postal_codes(postal_code);
  CREATE INDEX idx_abolished_parent ON abolished(parent_code);
  CREATE INDEX idx_abolished_successors_target ON abolished_successors(successor_code);
  CREATE VIEW addresses AS
    SELECT s.code AS subdistrict_code, s.name_th AS subdistrict_th, s.name_en AS subdistrict_en,
      d.code AS district_code, d.name_th AS district_th, d.name_en AS district_en,
      p.code AS province_code, p.name_th AS province_th, p.name_en AS province_en, s.postal_codes
    FROM subdistricts s JOIN districts d ON d.code = s.district_code
    JOIN provinces p ON p.code = s.province_code;
`;

export function buildSqlite(data: Data, outPath: string) {
  const temp = outPath + '.' + crypto.randomUUID();
  try {
    writeDatabase(data, temp);
    renameSync(temp, outPath);
  } finally {
    rmSync(temp, { force: true });
  }
}

function writeDatabase(data: Data, path: string) {
  using db = new Database(path);
  db.exec('PRAGMA journal_mode = DELETE; PRAGMA foreign_keys = ON;');
  const { version, created, sources } = data.datapackage;
  const counts = new Map<string, number>([['addresses', data.subdistricts.length]]);

  function insert(table: string, columns: readonly string[], rows: (string | null)[][]) {
    const params = columns.map(() => '?').join(', ');
    const statement = db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${params})`);
    for (const row of rows) statement.run(...row);
    counts.set(table, rows.length);
  }

  db.transaction(() => {
    db.exec(schema);
    insert('meta', ['key', 'value'], Object.entries({
      data_version: version, created, license: 'CC-BY-4.0',
      license_url: 'https://creativecommons.org/licenses/by/4.0/',
      homepage: 'https://geothai.fasu.dev/', sources: JSON.stringify(sources),
    }));
    insert('provinces', fields.provinces, data.provinces.map(r => rowValues(fields.provinces, r)));
    insert('districts', fields.districts, data.districts.map(r => rowValues(fields.districts, r)));
    insert('subdistricts', fields.subdistricts, data.subdistricts.map(r => rowValues(fields.subdistricts, r)));
    insert('abolished', fields.abolished, data.abolished.map(r => rowValues(fields.abolished, r)));
    insert('subdistrict_postal_codes', ['subdistrict_code', 'postal_code'],
      data.subdistricts.flatMap(r => r.postal_codes.map(code => [r.code, code])));
    insert('abolished_successors', ['abolished_code', 'successor_code'],
      data.abolished.flatMap(r => r.successors.map(code => [r.code, code])));
  })();

  if (db.query('PRAGMA foreign_key_check').get()) throw new Error('Foreign key check failed');
  if (db.query('PRAGMA integrity_check').values()[0]?.[0] !== 'ok') throw new Error('Integrity check failed');
  for (const [table, count] of counts) {
    if (db.query(`SELECT count(*) FROM ${table}`).values()[0]?.[0] !== count) {
      throw new Error(`${table}: expected ${count} rows`);
    }
  }

  db.exec('VACUUM');
}

if (import.meta.main) buildSqlite(await readData(), outputPath('geothai.sqlite'));
