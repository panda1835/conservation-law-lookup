# Nền tảng Tra cứu Tình trạng Pháp lý Động vật Hoang dã Việt Nam

Nền tảng web toàn diện để so sánh tình trạng bảo vệ pháp lý của các loài động vật hoang dã qua nhiều văn bản luật và quy định bảo tồn của Việt Nam.

## 🌟 Tính năng

- **So sánh nhiều văn bản**: So sánh tình trạng loài qua các văn bản pháp luật chính của Việt Nam
- **Tìm kiếm nâng cao**: Tìm kiếm theo tên khoa học, tên thường, hoặc phân loại học
- **Hỗ trợ song ngữ**: Có sẵn bằng tiếng Việt và tiếng Anh
- **Thiết kế responsive**: Hoạt động mượt mà trên máy tính để bàn và thiết bị di động

## 🚀 Bắt đầu

### Yêu cầu

- Node.js 18+
- npm hoặc yarn

### Cài đặt

1. Sao chép repository:

```bash
git clone <repository-url>
cd <repo-folder>
```

2. Cài đặt dependencies:

```bash
npm install
```

3. Chạy development server:

```bash
npm run dev
# hoặc
yarn dev
```

4. Mở [http://localhost:3000](http://localhost:3000) trong trình duyệt để xem kết quả.

## 🛠 Công nghệ Sử dụng

- **Framework**: Next.js 15 với App Router
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui
- **Language**: TypeScript
- **Internationalization**: next-intl

---

# Vietnamese Wildlife Legal Status Reference Platform

A comprehensive web platform for comparing the legal protection status of wildlife species across multiple Vietnamese conservation laws and regulations.

## 🌟 Features

- **Multi-Document Comparison**: Compare species status across 5 major Vietnamese legal documents
- **Advanced Search**: Search by scientific name, common name, or taxonomic classifications
- **Bilingual Support**: Available in Vietnamese and English
- **Responsive Design**: Works seamlessly on desktop and mobile devices

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

1. Clone the repository:

```bash
git clone <repository-url>
cd <repo-folder>
```

2. Install dependencies:

```bash
npm install
```

3. Run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser

### Building for Production

```bash
npm run build
npm start
```

## 🛠️ Technology Stack

- **Framework**: Next.js 15 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui

## Updating lookup data

The catalog keeps taxon identities in `src/lib/species_master.json` and source
metadata in `src/lib/sources.json`. Each source has its own listing file.
Listings use a stable taxon ID and category IDs, and can include the name printed
in the source, a page reference, and conditions. A null code preserves a blank
status cell. Keep separate listings when the same taxon appears more than once.

Use one capitalized scientific name per higher rank, from kingdom through
family. Reuse the catalog's Vietnamese label for that rank and name when
available. Use `Tracheophyta` at phylum rank for vascular plants, following
the [GBIF classification](https://www.gbif.org/taxon/TP). Leave a rank blank
when the classification is unresolved or a listing spans several taxa at that
rank. Keep the source's published name in its listing record.

Use a current Python installation with OpenSSL, such as Python 3.12 or newer.
Install the data tools and validate the catalog from the repository root.

```bash
python3 -m venv .venv-data
source .venv-data/bin/activate
python -m pip install -r src/scripts/requirements.txt
python src/scripts/catalog.py
```

### IUCN Red List refresh

Set `IUCN_API_TOKEN` in your environment or in the repository's ignored
`.env.local` file. The script also reads existing tokens in `src/scripts/.env`
and uses the [IUCN Red List API v4](https://api.iucnredlist.org/).

```bash
python src/scripts/iucn/fetch_iucn_status.py --dry-run
python src/scripts/iucn/fetch_iucn_status.py --output src/lib/iucn_status_preview.json
```

The dry run needs no token. To preview a smaller sample, add `--limit 10` or
`--taxon-id sp_gekko-badenii`. The comparison notebook at
`src/scripts/iucn/compare_iucn_status.ipynb` compares the preview with the active
file. After reviewing a full preview, run the refresh without `--output` to
update `src/lib/iucn_status.json`, or copy the reviewed preview over that file
and run the catalog validator. Only matched global assessments replace existing
records. Missing results preserve the cataloged status, and a failed request
after retries stops the run before publishing.

### Other extraction workflows

- Run `python src/scripts/vnredlist/fetch_vnredlist_status.py --dry-run` to list
  the number of targets. Add `--output /tmp/vnredlist-preview.json` for a live
  preview. The Vietnam Red List notebooks produce link CSV and detail previews
  for review, including unmatched names.
- Rebuild the CITES lookup from the consolidated appendices published in
  [Tractatenblad 2026, 100](https://zoek.officielebekendmakingen.nl/trb-2026-100.html).
  Save the publication HTML and run
  `python3 src/scripts/cites/import_appendices.py /path/to/trb-2026-100.html`.
  The table uses the [5 March 2026 edition](https://cites.org/sites/default/files/eng/app/2026/E-Appendices-2026-03-05.pdf)
  announced by Vietnam in [Notice 2337/TB-BNNMT](https://vnforest.gov.vn/wp-content/uploads/2026/04/2337.-Cong-bo-PL-CITES-2026-COP20.pdf).
  The importer preserves qualifiers and annotation references and omits
  reviewed listings limited to populations outside Vietnam. Appendix III
  listing Parties can affect documentation for specimens of Vietnamese origin.
- For a known source, validate and convert extracted legacy JSON with
  `python src/scripts/catalog.py --source tt85 --input raw.json --output preview.json`.
  Supply an existing `species_id` when a scientific name resolves to multiple
  catalog records. Review the preview before replacing the source's listing file.
- Run `python src/scripts/utils/images_csv_to_json.py input.csv output.json`
  to build the image index from an attribution CSV.

## Public API

The read-only JSON API uses the same catalog and source listings as the website. It requires no API key. The interactive reference is available at `/en/api-docs` and `/vi/api-docs`.

| Endpoint | Response |
| --- | --- |
| `GET /api/v1/sources` | `data` contains source IDs, bilingual names, official URLs, status categories, dates, and legal status. |
| `GET /api/v1/species` | `data` contains species summaries with stable IDs, scientific and common names, and matching source IDs. `pagination` contains `page`, `limit`, `total`, and `totalPages`. |
| `GET /api/v1/species/{id}` | `data` contains the species summary, taxonomy, aliases, name notes, source-specific listings, and image credits. |

`legalStatus` is `in_force`, `expired`, or `upcoming` for Vietnamese legal
documents, using the current date in Vietnam. It is `null` for treaties and
assessments. `expiresOn` gives the recorded expiry date when available, and
`supersedes` lists the API source IDs the document replaces when it takes effect.

Species search accepts the following optional parameters.

| Parameter | Behavior |
| --- | --- |
| `q` | Matches part of a scientific, common, published, or alternate name. Matches ignore case and Vietnamese diacritics. |
| `source` | Filters to one ID from `/api/v1/sources`, such as `tt85-2025`, `iucn`, or `cites`. Omit it to include all enabled sources. |
| `status` | Matches a whole source status code, ignoring case. For example, `IB` only matches a listing with the code `IB`. Omit it to include all status codes. |
| `page` | A positive page number. Defaults to `1`. |
| `limit` | The page size, between `1` and `100`. Defaults to `25`. |

```sh
curl 'http://localhost:3000/api/v1/sources'
curl 'http://localhost:3000/api/v1/species?q=elephas&source=tt85-2025&limit=10'
curl 'http://localhost:3000/api/v1/species/sp_elephas-maximus'
```

Each detail listing includes its `sourceId` and an array of statuses. Join each status’s `categoryId` to the categories for the same source. When a source and a status are both specified, they must match the same listing.

Invalid search parameters return HTTP 400. Unknown species IDs return HTTP 404. Both use a JSON `error` field. Successful species responses can be cached for five minutes in browsers and one hour in shared caches. Source responses are revalidated before reuse.

## Photo recognition on Vercel

Photo recognition uses the external HTTP recognition service. Configure these
server-side variables in Vercel for **Preview** and **Production**:

- `RECOGNITION_SERVICE_URL`: the required public HTTPS URL of the recognition server.
- `RECOGNITION_SERVICE_TOKEN`: the shared token from the recognition server's
  `.env` file. Keep it server-side; do not use a `NEXT_PUBLIC_` prefix.

Local `.env.local` values are not deployed to Vercel. Redeploy the preview after
setting its environment variables. The Mac recognition server and its tunnel
must be running. `HF_SPACE_ID` and `HF_TOKEN` are no longer used and can be
removed from the Vercel project settings.

Uploads are capped at 4 MB to stay below Vercel Functions' 4.5 MB request limit.
A missing token or upstream HTTP error is recorded in the function logs without
logging credentials. A 401 from the recognition service means the token is
missing or does not match the server.
