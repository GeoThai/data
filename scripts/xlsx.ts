import { unzipSync, zipSync } from 'fflate';
import writeXlsxFile, { type Row } from 'write-excel-file/universal-single-thread';
import { fields, outputPath, readData, rowValues, type Data } from './data';

const textFields = new Set(['code', 'subdistrict_code', 'district_code', 'province_code', 'parent_code',
  'postal_codes', 'abolished_on', 'successors', 'successors_in_force']);

function sheet(name: string, headers: readonly string[], values: (string | null)[][], widths: number[]) {
  const header: Row = headers.map(value => ({ value, fontWeight: 'bold' }));
  const rows: Row[] = values.map(row => row.map((value, i) => ({
    type: String, value: value ?? '', format: textFields.has(headers[i]!) ? '@' : undefined,
  })));

  return { sheet: name, stickyRowsCount: 1, columns: widths.map(width => ({ width })), data: [header, ...rows] };
}

export async function buildXlsx(data: Data, outPath: string) {
  const { version, created, sources } = data.datapackage;
  const provinces = new Map(data.provinces.map(p => [p.code, p]));
  const districts = new Map(data.districts.map(d => [d.code, d]));
  const addresses = data.subdistricts.toSorted((a, b) => a.code.localeCompare(b.code)).map(s => {
    const d = districts.get(s.district_code);
    const p = provinces.get(s.province_code);
    if (!d || !p) throw new Error(`Missing parent for subdistrict ${s.code}`);

    return [s.code, s.name_th, s.name_en, d.code, d.name_th, d.name_en,
      p.code, p.name_th, p.name_en, s.postal_codes.join(' ')];
  });
  const metadata = Object.entries({
    dataset: 'GeoThai', version, created, license: 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)',
    attribution: 'GeoThai', homepage: 'https://geothai.fasu.dev/downloads/',
    provinces: String(data.provinces.length), districts: String(data.districts.length),
    subdistricts: String(data.subdistricts.length), abolished: String(data.abolished.length),
    sources: sources.filter(source => source.role === 'data').map(source => source.title).join(', '),
    note: 'DOPA and postal codes are stored as text. Multiple postal_codes or successors are separated by a space.',
  });

  const workbook = writeXlsxFile([
    sheet('addresses', ['subdistrict_code', 'subdistrict_th', 'subdistrict_en', 'district_code', 'district_th',
      'district_en', 'province_code', 'province_th', 'province_en', 'postal_codes'],
      addresses, [18, 30, 34, 16, 30, 34, 16, 26, 30, 24]),
    sheet('provinces', fields.provinces, data.provinces.map(r => rowValues(fields.provinces, r)), [12, 26, 30]),
    sheet('districts', fields.districts, data.districts.map(r => rowValues(fields.districts, r)), [12, 30, 34, 16]),
    sheet('subdistricts', fields.subdistricts, data.subdistricts.map(r => rowValues(fields.subdistricts, r)),
      [12, 30, 34, 16, 16, 24]),
    sheet('abolished', fields.abolished, data.abolished.map(r => rowValues(fields.abolished, r)),
      [12, 30, 34, 16, 16, 16, 26, 20, 22, 80]),
    sheet('README', ['key', 'value'], metadata, [20, 105]),
  ]);

  const entries = unzipSync(new Uint8Array(await workbook.toArrayBuffer()));
  const sorted = Object.fromEntries(Object.keys(entries).sort().map(key => [key, entries[key]!]));
  // ZIP stores local wall time. Encode the release's UTC fields on every build host.
  const timestamp = new Date(created);
  if (!Number.isFinite(timestamp.getTime())) throw new Error('Invalid datapackage.created');
  const mtime = new Date(timestamp.getUTCFullYear(), timestamp.getUTCMonth(), timestamp.getUTCDate(),
    timestamp.getUTCHours(), timestamp.getUTCMinutes(), timestamp.getUTCSeconds());
  await Bun.write(outPath, zipSync(sorted, { mtime, level: 6 }));
}

if (import.meta.main) await buildXlsx(await readData(), outputPath('geothai.xlsx'));
