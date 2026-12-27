"""Build catalog references from the March 2026 CITES Appendices."""

import argparse
from collections import defaultdict
from pathlib import Path
import re
import sys

from bs4 import BeautifulSoup

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from catalog import LIB_DIR, source_registry, taxon_catalog, validate_listings, write_json

APPENDICES = ("I", "II", "III")
EDITION = "valid from 5 March 2026"
NAME = re.compile(
    r"^[A-Z][A-Za-z-]*(?: spp\.| [a-z][a-z-]*(?: (?:(?:ssp|subsp|var)\. )?[a-z][a-z-]*)?)"
    r"(?=\s|[({#]|$)"
)
APPENDIX_EXCEPTION = re.compile(
    r"^(?:(?:#|A|P)\d+\s+)*\(Except (?:for )?the (species|subspecies) included in "
    r"Append(?:ix|ices) (I|II|III)\b(?: and (I|II|III)\b)?",
    re.IGNORECASE,
)
ANNOTATION_MARKERS = re.compile(r"(?:(?:#|A|P)\d+\s*)*")

# Reviewed geographic scopes in the March 2026 edition that intersect the
# catalog. These entries cover other populations, not specimens from Vietnam.
# Check both the listing identity and the qualifier before excluding it.
OUTSIDE_VIETNAM = {
    ("afzelia spp.", "II"): "only the african populations",
    ("diospyros spp.", "II"): "only the populations of madagascar",
    ("moschus spp.", "I"): "only the populations of afghanistan, bhutan, india, myanmar, nepal and pakistan",
    ("panax ginseng", "II"): "only the population of the russian federation",
    ("pterocarpus spp.", "II"): "only the african populations",
}


# CITES uses Nycticebus for these catalog taxa under its adopted nomenclature.
# https://cites.application.developpement-durable.gouv.fr/viewtaxon.do?id=4740
CITES_NAMES = {
    "xanthonycticebus intermedius": "nycticebus pygmaeus",
    "xanthonycticebus pygmaeus": "nycticebus pygmaeus",
}


def source_text(element):
    words = " ".join(element.get_text(" ", strip=True).split())
    return re.sub(r"\s+([,;.)}\]])", r"\1", words)


def appendix_cells(table):
    """Yield three appendix cells per row, respecting the heading row spans."""
    pending_heading_rows = 0
    for row_number, row in enumerate(table.find_all("tr")[2:], start=3):
        cells = row.find_all("td", recursive=False)
        if pending_heading_rows:
            pending_heading_rows -= 1
        else:
            heading, *cells = cells
            pending_heading_rows = int(heading.get("rowspan", 1)) - 1
        if len(cells) == 1 and cells[0].get("colspan") == "3" and not source_text(cells[0]):
            continue
        if len(cells) != 3 or any(cell.has_attr("rowspan") or cell.has_attr("colspan") for cell in cells):
            raise ValueError(f"Unexpected appendix table layout on row {row_number}")
        yield row_number, cells


def read_appendices(path):
    with path.open(encoding="utf-8") as stream:
        soup = BeautifulSoup(stream, "html.parser")
    if EDITION not in source_text(soup):
        raise ValueError(f"Expected the edition {EDITION}")
    tables = [
        table for table in soup.find_all("table")
        if any(source_text(row) == "I II III" for row in table.find_all("tr", limit=2))
    ]
    if len(tables) != 1:
        raise ValueError("Expected one consolidated table of Appendices I, II and III")

    entries = defaultdict(list)
    previous_names = {}
    for row_number, cells in appendix_cells(tables[0]):
        for appendix, cell in zip(APPENDICES, cells):
            # Some cells share a column slot among several taxa; a following
            # unbolded paragraph continues the previous taxon's qualifier.
            records = []
            for paragraph in cell.find_all("p", recursive=False):
                value = source_text(paragraph)
                if not value:
                    continue
                if paragraph.select_one("em.vetcur") is None and records:
                    records[-1] += " " + value
                else:
                    records.append(value)
            if not records and source_text(cell):
                raise ValueError(f"Unexpected text on appendix row {row_number}")
            for part, record in enumerate(records, start=1):
                if record.startswith("ssp. "):
                    record = f"{previous_names[appendix]} {record}"
                match = NAME.match(record)
                if not match:
                    raise ValueError(f"Unrecognized entry on appendix row {row_number}: {record}")
                name = match[0]
                condition = record[match.end():].strip()
                previous_names[appendix] = name
                entries[name_key(name)].append((row_number, part, appendix, name, condition))
    return entries


def name_key(name):
    return re.sub(r" (?:(?:subsp|ssp|var)\.) ", " ", name.casefold())


def applies_in_vietnam(appendix, listed_name, condition):
    excluded_scope = OUTSIDE_VIETNAM.get((name_key(listed_name), appendix))
    return excluded_scope is None or excluded_scope not in condition.casefold()


def catalog_listings(taxa, entries):
    for taxon_id, taxon in sorted(taxa.items()):
        name = " ".join(taxon["scientific_name"]["value"].split())
        catalog_name = name_key(name)
        cites_name = CITES_NAMES.get(catalog_name, catalog_name)
        candidates = list(entries.get(cites_name, []))
        words = cites_name.split()
        if len(words) >= 2 and not taxon.get("kind") and NAME.fullmatch(name):
            # Family, order and class are explicit catalog fields. Avoid
            # inferring intermediate ranks absent from the catalog.
            groups = [words[0], *(taxon[rank + "_latin"].strip()
                                  for rank in ("family", "order", "class"))]
            ancestors = {f"{group.casefold()} spp." for group in groups if group}
            if len(words) == 3:
                ancestors.add(" ".join(words[:2]))
            for ancestor in ancestors - {cites_name}:
                candidates.extend(entries.get(ancestor, []))

        candidates = [
            entry for entry in candidates if applies_in_vietnam(*entry[2:])
        ]
        # A more specific listing may itself be inherited, such as an
        # Appendix I genus within an Appendix II family.
        full_coverage = {
            code for _, _, code, _, scope in candidates if ANNOTATION_MARKERS.fullmatch(scope)
        }
        for row_number, part, appendix, listed_name, condition in sorted(candidates):
            exception = APPENDIX_EXCEPTION.match(condition)
            if (
                exception
                and (exception[1].lower() == "species" or len(words) == 3)
                and full_coverage.intersection(code.upper() for code in exception.groups()[1:] if code)
            ):
                continue
            # Keep the listed taxon visible for inherited references. A
            # population or specimen exception stays attached to its own code.
            status = {"categoryId": "appendix", "code": appendix}
            if name_key(listed_name) != name_key(name):
                status["listedTaxon"] = listed_name
            if condition:
                status["condition"] = condition
            yield {
                "id": f"{taxon_id}:{row_number}:{part}:{appendix}",
                "taxonId": taxon_id,
                "statuses": [status],
            }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("appendices_html", type=Path)
    args = parser.parse_args()
    source = source_registry()["cites"]
    taxa = taxon_catalog()
    listings = list(catalog_listings(taxa, read_appendices(args.appendices_html)))
    validate_listings(listings, source, taxa)
    write_json(LIB_DIR / source["listingFile"], listings)
    print(f"Wrote {len(listings)} CITES references for {len({row['taxonId'] for row in listings})} taxa")


if __name__ == "__main__":
    main()
