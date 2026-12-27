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
