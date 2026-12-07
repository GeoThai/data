import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

type Province = { code: string; name_th: string; name_en: string };
type District = Province & { province_code: string };
type Subdistrict = District & { district_code: string; postal_codes: string[] };
type Abolished = {
  code: string;
  name_th: string;
  name_en: string | null;
  level: string;
  parent_code: string | null;
  abolished_on: string;
  successors: string[];
  successors_basis: string | null;
  successors_in_force: string | null;
  successors_source: string | null;
};

export type Data = {
  provinces: Province[];
  districts: District[];
  subdistricts: Subdistrict[];
  abolished: Abolished[];
  datapackage: { version: string; created: string; sources: { title: string; role: string }[] };
};

export async function readData(): Promise<Data> {
  const read = (file: string) => Bun.file(join(import.meta.dir, '..', file)).json();
  const [provinces, districts, subdistricts, abolished, datapackage] = await Promise.all([
    read('json/provinces.json'), read('json/districts.json'), read('json/subdistricts.json'),
    read('json/abolished.json'), read('datapackage.json'),
  ]);
  return { provinces, districts, subdistricts, abolished, datapackage };
}

export const fields = {
  provinces: ['code', 'name_th', 'name_en'],
  districts: ['code', 'name_th', 'name_en', 'province_code'],
  subdistricts: ['code', 'name_th', 'name_en', 'district_code', 'province_code', 'postal_codes'],
  abolished: ['code', 'name_th', 'name_en', 'level', 'parent_code', 'abolished_on', 'successors',
    'successors_basis', 'successors_in_force', 'successors_source'],
} as const;

export function rowValues<K extends string>(fields: readonly K[], row: Record<K, string | null | string[]>) {
  return fields.map(key => {
    const value: string | null | string[] = row[key];
    if (typeof value === 'string' || value === null) return value;
    return value.join(' ');
  });
}

export function outputPath(filename: string) {
  const path = process.argv[2] ?? join('dist', filename);
  mkdirSync(dirname(path), { recursive: true });
  return path;
}
