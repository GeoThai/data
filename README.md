# GeoThai data

[![CI](https://github.com/GeoThai/data/actions/workflows/ci.yml/badge.svg)](https://github.com/GeoThai/data/actions/workflows/ci.yml)

Every province, district, subdistrict, and postal code of Thailand, on official DOPA codes.

ข้อมูลจังหวัด อำเภอ เขต ตำบล แขวง และรหัสไปรษณีย์ประเทศไทย อ้างอิงรหัสกรมการปกครอง (DOPA) ตรวจเทียบ 7 แหล่งข้อมูล พร้อมไฟล์ JSON, CSV (UTF-8 BOM สำหรับ Excel), Excel (`.xlsx`), และ SQLite (`.sqlite`)

[👉 Website](https://geothai.fasu.dev) · [👉 Downloads](https://geothai.fasu.dev/downloads/) · [👉 HTTP API](https://geothai.fasu.dev/api/) · [👉 Latest changes](./CHANGELOG.md)

## Features

- Codes, Thai names and English names from the Department of Provincial Administration (DOPA)
- Postal codes per subdistrict. A subdistrict that spans post office zones gets more than one code
- Every value is checked against seven sources before it ships. Each disagreement gets a decision and its evidence
- JSON for code, UTF-8 BOM CSV and Excel (`geothai.xlsx`) for spreadsheets, SQLite (`geothai.sqlite`) for SQL queries, and `tree.json` for address forms
- Abolished areas in their own file, with the date they ended and the codes that took each one's place
- A dated release for each update. A release never changes after it ships

## Files

| File                                                 | Content                                                                   | Rows  |
| ---------------------------------------------------- | ------------------------------------------------------------------------- | ----- |
| [`json/provinces.json`](./json/provinces.json)       | Provinces                                                                 | 77    |
| [`json/districts.json`](./json/districts.json)       | Districts, with their province                                            | 928   |
| [`json/subdistricts.json`](./json/subdistricts.json) | Subdistricts, with their district, province and postal codes              | 7,436 |
| [`json/tree.json`](./json/tree.json)                 | Province > district > subdistrict in one nested file                      | 7,436 |
| [`json/abolished.json`](./json/abolished.json)       | Areas that no longer exist, with the date they ended and their successors | 1,583 |
| [`csv/`](./csv)                                      | The same tables as CSV, UTF-8 with a BOM so Excel shows Thai              |       |
| [`datapackage.json`](./datapackage.json)             | Field types, sources, license and row counts                              |       |

The main files hold active areas only. Codes are strings, and every list field (`postal_codes`, `successors`) is always an array, empty when there is none.

A subdistrict looks like this:

```json
{
  "code": "840503",
  "name_th": "เกาะเต่า",
  "name_en": "Ko Tao",
  "district_code": "8405",
  "province_code": "84",
  "postal_codes": ["84360"]
}
```

Codes nest: `84` is a province, `8405` a district in it, `840503` a subdistrict in that district.

An abolished area keeps its old code and lists the codes that took its place:

```json
{
  "code": "104701",
  "name_th": "บางนา",
  "name_en": "Bang Na",
  "level": "subdistrict",
  "parent_code": "1047",
  "abolished_on": "2022-04-22",
  "successors": ["104702", "104703"],
  "successors_basis": "notice",
  "successors_in_force": "2017-07-26",
  "successors_source": "ประกาศกรุงเทพมหานคร เรื่อง ยุบพื้นที่แขวงบางนา ..., ราชกิจจานุเบกษา เล่ม 134 ตอนพิเศษ 215 ง หน้า 50, ..."
}
```

`successors_basis` tells you how sure the link is:

| Basis    | Meaning                                                                                                                            | Areas |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `notice` | From a Royal Gazette notice that GeoThai read. `successors_in_force` is the date the change took legal effect                      | 111   |
| `name`   | For codes DOPA dropped in its 2006 cleanup: the one active subdistrict with the same Thai name in the province. Likely, not proven | 1,071 |

The other 401 abolished areas have no clear successor yet, so `successors` is empty.

## Packages and Tools

Use these packages for typed DOPA lookups, Thai and English search, address forms, and name matching. Each data release ships as a patch version.

| Target                                  | Install                                          | Links                                                                                                                |
| --------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| JavaScript / TypeScript                 | `npm install @geothai/core`                      | [npm](https://www.npmjs.com/package/@geothai/core), [GeoThai/npm-packages](https://github.com/GeoThai/npm-packages)  |
| Thai address forms (JS, HTML, React 19) | `npm install @geothai/address-kit @geothai/core` | [npm](https://www.npmjs.com/package/@geothai/address-kit), [Live playground](https://geothai.fasu.dev/address-kit/)  |
| SVG maps (JS, React, Vue, Svelte)       | `npm install @geothai/maps`                      | [npm](https://www.npmjs.com/package/@geothai/maps), [GeoThai/maps](https://github.com/GeoThai/maps)                  |
| Python                                  | `pip install geothai`                            | [PyPI](https://pypi.org/project/geothai/), [GeoThai/python-library](https://github.com/GeoThai/python-library)       |

Use `@geothai/core` in new JavaScript and TypeScript projects. The legacy `geothai` package on npm is deprecated: versions below `4.2.2` used an incompatible API, and `4.2.2` only re-exports `@geothai/core`.

You can also use the data directly on [geothai.fasu.dev](https://geothai.fasu.dev):

- [Downloads](https://geothai.fasu.dev/downloads/): preview columns and download CSV, JSON, Excel, SQLite, GeoJSON, TopoJSON, and Shapefile archives.
- [Match](https://geothai.fasu.dev/match/): upload or paste a CSV of Thai area names to attach 6-digit DOPA codes in the browser.
- [HTTP API](https://geothai.fasu.dev/api/): query static `/api/v1/` JSON endpoints with CORS and an [OpenAPI 3.1 specification](https://geothai.fasu.dev/api/v1/openapi.json).
- [Boundaries](https://github.com/GeoThai/boundaries): download polygon shapes keyed by the same DOPA codes.

## Usage

To read the files without a package, pin a release, so your data does not change under you. The latest release is on the [releases page](https://github.com/GeoThai/data/releases).

```js
const url =
  "https://cdn.jsdelivr.net/gh/GeoThai/data@v2026.12.7/json/subdistricts.json";
const subdistricts = await (await fetch(url)).json();
```

```python
import json, urllib.request

url = "https://cdn.jsdelivr.net/gh/GeoThai/data@v2026.12.7/json/subdistricts.json"
subdistricts = json.load(urllib.request.urlopen(url))
```

Each GitHub Release includes four downloads:

- `geothai-json.zip` and `geothai-csv.zip` contain the JSON and CSV files, respectively.
- `geothai.xlsx` has six sheets. The first, `addresses`, puts each active subdistrict on one row with its district, province and postal codes.
- `geothai.sqlite` has an `addresses` view with the same columns and indexes for looking up postal codes, parent areas and successors.

## How it is built

A private pipeline builds this data. The code stays private, but the steps and the evidence are here, so you can judge the result yourself.

```mermaid
flowchart TD
  dopa[DOPA registry<br/>codes, names, abolish dates]
  postal[Postal codes<br/>thailand-geography-json + Thailand Post booklet]
  checks[Seven checks<br/>DOPA population file, Thailand Post booklet,<br/>post office list, Wikipedia, kongvut,<br/>jquery.Thailand.js, name lint]
  decide{Do they agree?}
  ledger[Decision by hand, with a reason<br/>pinned to both values]
  gazette[Royal Gazette notices<br/>successors of abolished codes]
  stop([Stop: no release])
  release([Release, only if a value changed])

  dopa --> checks
  postal --> checks
  checks --> decide
  decide -- yes --> gazette
  decide -- no --> ledger
  ledger -- decided --> gazette
  ledger -- open, or a source changed --> stop
  gazette --> release
```

| Decision            | Count |
| ------------------- | ----- |
| Fix a postal code   | 163   |
| Fix an English name | 32    |
| Keep our value      | 290   |
| Remove a code       | 1     |

You can check the work yourself:

- [`datapackage.json`](./datapackage.json) lists each source file with its URL, SHA-256 and license.
- [`CHANGELOG.md`](./CHANGELOG.md) names every changed area in every release, and the reason.
- `successors_source` in `abolished.json` names the Royal Gazette notice behind each link.

## Versions

A version is the release date in Thailand: `v2026.12.7`. A weekly rebuild makes a release only if the data changed. [`CHANGELOG.md`](./CHANGELOG.md) lists each changed area and the reason.

The old data, v1 to v4, stays on the [`archive`](https://github.com/GeoThai/data/tree/archive) branch and the `v1` to `v4` tags. It has a different format.

## Sources

| Source                                                                                        | Gives                                        |
| --------------------------------------------------------------------------------------------- | -------------------------------------------- |
| [Department of Provincial Administration](https://stat.bora.dopa.go.th/)                      | Codes, Thai and English names, abolish dates |
| [thailand-geography-json](https://github.com/thailand-geography-data/thailand-geography-json) | Base postal codes                            |
| Thailand Post postal code booklet 2558                                                        | Postal codes for parts of a subdistrict      |

Population files, post office lists, Thai Wikipedia and community datasets check these values. They do not add data. The exact files and their hashes are in [`datapackage.json`](./datapackage.json).

## Checks

CI runs these on every push.

```bash
bun install
bun run typecheck
bun run check
bun test
```

`check` reads every file against [`datapackage.json`](./datapackage.json). It also makes sure that the CSV and JSON files agree, that every area has its parent, and that `tree.json` matches `subdistricts.json`.

## License

[CC BY 4.0](./LICENSE) © 2026 [Pongsakorn Thipayanate](https://github.com/pyyupsk). If you use the data, credit "GeoThai". Source credits and the license of thailand-geography-json are in [`NOTICE`](./NOTICE).
