"""Shared catalog schema and file operations for the data extraction tools."""

import argparse
from collections import Counter, defaultdict
from datetime import date
import json
from pathlib import Path
import re
import tempfile
from urllib.parse import urlsplit

SCRIPTS_DIR = Path(__file__).resolve().parent
LIB_DIR = SCRIPTS_DIR.parent / "lib"
RANKS = {"subsp.", "ssp.", "var.", "f.", "forma"}
HIGHER_RANKS = ("kingdom", "phylum", "class", "order", "family")
NON_ASSESSED_KINDS = {"cultivar", "domestic-breed", "taxon-group", "microorganism"}


def read_json(path):
    with Path(path).open(encoding="utf-8") as stream:
        return json.load(stream)


def write_json(path, value):
    """Replace a complete dataset atomically, without truncating the existing file."""
    path = Path(path).resolve()
    path.parent.mkdir(parents=True, exist_ok=True)
    stream = tempfile.NamedTemporaryFile(
        mode="w", encoding="utf-8", dir=path.parent, prefix=f".{path.name}.",
        delete=False,
    )
    temporary = Path(stream.name)
    try:
        with stream:
            json.dump(value, stream, ensure_ascii=False, indent=2, allow_nan=False)
            stream.write("\n")
        temporary.chmod((path.stat().st_mode & 0o777) if path.exists() else 0o644)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def source_registry(lib_dir=LIB_DIR):
    return {source["id"]: source for source in read_json(lib_dir / "sources.json")}


def taxon_catalog(lib_dir=LIB_DIR):
    result = {}
    for taxon in read_json(lib_dir / "species_master.json"):
        taxon_id = taxon["id"]
        if not taxon_id or taxon_id in result or not taxon["scientific_name"]["value"].strip():
            raise ValueError(f"Missing name or duplicate taxon ID: {taxon_id}")
        result[taxon_id] = taxon
    return result


def scientific_key(name):
    """Normalize rank markers and ignore trailing authority text."""
    words = re.sub(r"\s*\(.*$", "", name).split()
    if len(words) < 2 or words[1].lower() in {"sp.", "spp.", "sp", "spp"}:
        return None
    tail = words[2:]
    if tail and tail[0].lower() in RANKS:
        if len(tail) < 2 or not re.fullmatch(r"[a-z-]+", tail[1]):
            return None
        words = words[:2] + [tail[1]]
    elif tail and re.fullmatch(r"[a-z-]+", tail[0]):
        words = words[:3]
    else:
        words = words[:2]
    if not all(re.fullmatch(r"[A-Za-z][A-Za-z-]*", word) for word in words):
        return None
    prefix = words[0].capitalize()
    return (prefix, *(word.lower() for word in words[1:]))


def assessment_targets(taxa, lib_dir=LIB_DIR, exclude_source=None):
    sources = source_registry(lib_dir)
    published_names = defaultdict(list)
    source_order = sorted(sources.values(), key=lambda source: source.get("issuedOn", ""), reverse=True)
    for source in source_order:
        if source.get("enabled") is False or source["id"] == exclude_source:
            continue
        for listing in read_json(lib_dir / source["listingFile"]):
            if source["kind"] == "legal":
                taxon_id = listing["taxonId"]
                name = listing.get("publishedName") or taxa[taxon_id]["scientific_name"]["value"]
                if name not in published_names[taxon_id]:
                    published_names[taxon_id].append(name)

    targets = []
    for taxon_id, taxon in taxa.items():
        if taxon.get("kind") in NON_ASSESSED_KINDS:
            continue
        names = published_names[taxon_id] + [taxon["scientific_name"]["value"]]
        keys = tuple(dict.fromkeys(key for name in names if (key := scientific_key(name))))
        if keys:
            targets.append((taxon_id, keys))
    return sorted(targets, key=lambda item: (item[1][0], item[0]))


def validate_listings(listings, source, taxa):
    categories = {c["id"]: set(c["codes"]) for c in source["categories"]}
    if not isinstance(listings, list):
        raise ValueError(f"{source['id']}: expected a listing array")
    expected_count = source.get("expectedListingCount")
    if expected_count is not None and len(listings) != expected_count:
        raise ValueError(f"{source['id']}: expected {expected_count} listings, got {len(listings)}")
    ids = set()
    references = set()
    for row in listings:
        listing_id = row["id"]
        label = f"{source['id']}/{listing_id}"
        if not listing_id or listing_id in ids:
            raise ValueError(f"Missing or duplicate listing ID: {label}")
        ids.add(listing_id)
        if row["taxonId"] not in taxa:
            raise ValueError(f"{label}: unknown taxon {row['taxonId']}")
        if not isinstance(row["statuses"], list) or not row["statuses"]:
            raise ValueError(f"{label}: expected at least one status slot")
        slots = set()
        for status in row["statuses"]:
            category = status["categoryId"]
            code = status["code"]
            if category not in categories or category in slots:
                raise ValueError(f"{label}: unknown or repeated category {category}")
            if code is not None and code not in categories[category]:
                raise ValueError(f"{label}: invalid code {code!r} for {category}")
            slots.add(category)
            if status.get("url"):
                url = urlsplit(status["url"])
                if url.scheme not in {"http", "https"} or not url.hostname:
                    raise ValueError(f"{label}: invalid status URL")
            if harvest := status.get("harvest"):
                season = harvest.get("closedSeason")
                size = harvest.get("minimumSizeCm")
                if season is not None and not re.fullmatch(r"\d{1,2}/\d{1,2}–\d{1,2}/\d{1,2}", season):
                    raise ValueError(f"{label}: invalid closed-season format")
                if size is not None and (type(size) is not int or size < 1):
                    raise ValueError(f"{label}: invalid minimum size")
        if slots != categories.keys():
            raise ValueError(f"{label}: missing status slot(s) {categories.keys() - slots}")
        if reference := row.get("reference"):
            number = reference.get("number")
            numbered = (type(number) is int and number > 0) or (
                isinstance(number, str) and re.fullmatch(r"[1-9]\d*[a-z]", number)
            )
            page = reference.get("page")
            if (
                not numbered or not reference.get("appendix") or not reference.get("section")
                or type(page) is not int or page < 1
            ):
                raise ValueError(f"{label}: invalid appendix reference")
            part = reference.get("part", 1)
            if type(part) is not int or part < 1:
                raise ValueError(f"{label}: invalid appendix row part")
            location = (reference["appendix"], reference["section"], number, part)
            if location in references:
                raise ValueError(f"{label}: repeated appendix reference {location}")
            references.add(location)


def import_legacy(rows, source, taxa):
    """Resolve extracted legacy rows against existing taxon IDs."""
    by_name = defaultdict(list)
    for taxon_id, taxon in taxa.items():
        by_name[" ".join(taxon["scientific_name"]["value"].split()).casefold()].append(taxon_id)
    categories = {c["name"]["vi"]: c["id"] for c in source["categories"]}
    converted = []
    seen = Counter()
    for row in rows:
        scientific = row["scientific_name"]
        name = (" ".join(scientific.get("value", "").split())
                if isinstance(scientific, dict) else " ".join(scientific.split()))
        taxon_id = row.get("species_id")
        if not taxon_id:
            matches = by_name[name.casefold()]
            if len(matches) > 1:
                common = row.get("common_name", {}).get("value", "")
                matches = [key for key in matches if common and
                           taxa[key]["common_name"]["value"].casefold() == common.casefold()]
            if len(matches) != 1:
                raise ValueError(f"Supply species_id for unresolved name {name!r}")
            taxon_id = matches[0]
        seen[taxon_id] += 1
        occurrence = seen[taxon_id]
        listing = {
            "id": taxon_id if occurrence == 1 else f"{taxon_id}:{occurrence}",
            "taxonId": taxon_id,
            "publishedName": name,
        }
        if row.get("note"):
            listing["note"] = row["note"]
        statuses = []
        for law in row["laws"]:
            status = {"categoryId": categories[law["name"]["vi"]], "code": law["value"] or None}
            if law.get("note"):
                status["url" if source["kind"] == "assessment" else "condition"] = law["note"]
            statuses.append(status)
        present = {status["categoryId"] for status in statuses}
        statuses.extend(
            {"categoryId": category, "code": None}
            for category in categories.values() if category not in present
        )
        listing["statuses"] = statuses
        converted.append(listing)
    return converted


def assessment_listing(taxon_id, code, url, **metadata):
    status = {"categoryId": "assessment", "code": code}
    if url:
        status["url"] = url
    return {
        "id": taxon_id, "taxonId": taxon_id, "statuses": [status],
        **({"assessment": metadata} if metadata else {}),
    }


def update_assessments(existing, updates):
    # A successful assessment replaces earlier assessments of that taxon.
    # Missing matches and failed requests preserve the cataloged result.
    merged = [row for row in existing if row["taxonId"] not in updates]
    merged.extend(updates.values())
    return sorted(merged, key=lambda row: (row["taxonId"], row["id"]))


def validate_higher_taxonomy(taxa):
    labels = {}
    for taxon_id, taxon in taxa.items():
        for rank in HIGHER_RANKS:
            latin = taxon[f"{rank}_latin"]
            vi = taxon[f"{rank}_vi"]
            if latin and not re.fullmatch(r"[A-Z][a-z]+", latin):
                raise ValueError(f"{taxon_id}: invalid {rank} name {latin!r}")
            if not vi:
                continue
            if not latin or vi != " ".join(vi.split()):
                raise ValueError(f"{taxon_id}: invalid Vietnamese {rank} label {vi!r}")
            expected = labels.setdefault((rank, latin), vi)
            if vi != expected:
                raise ValueError(
                    f"{taxon_id}: conflicting Vietnamese label for {latin}: "
                    f"{vi!r} differs from {expected!r}"
                )


def validate_catalog(lib_dir=LIB_DIR):
    taxa = taxon_catalog(lib_dir)
    validate_higher_taxonomy(taxa)
    sources = read_json(lib_dir / "sources.json")
    ids = set()
    for source in sources:
        if source["id"] in ids:
            raise ValueError(f"Duplicate source ID: {source['id']}")
        ids.add(source["id"])
        for field in ("issuedOn", "effectiveOn"):
            if field in source:
                date.fromisoformat(source[field])
        categories = [category["id"] for category in source["categories"]]
        if not categories or len(categories) != len(set(categories)):
            raise ValueError(f"Missing or duplicate category IDs: {source['id']}")
        path = lib_dir / source["listingFile"]
        if source.get("enabled") is False and not path.exists():
            continue
        listings = read_json(path)
        validate_listings(listings, source, taxa)
        print(f"{source['id']}: {len(listings)} listings")
    print(f"Validated {len(taxa)} taxa")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", help="Source ID for a single import")
    parser.add_argument("--input", type=Path, help="Extracted raw or normalized listing JSON")
    parser.add_argument("--output", type=Path, help="Separate destination for the validated listing JSON")
    args = parser.parse_args()
    if not any((args.source, args.input, args.output)):
        validate_catalog()
        return
    if not all((args.source, args.input, args.output)):
        parser.error("--source, --input, and --output are required together")
    if args.input.resolve() == args.output.resolve():
        parser.error("input and output must be separate files")
    rows = read_json(args.input)
    if not isinstance(rows, list) or not rows:
        parser.error("expected a non-empty JSON array")
    source = source_registry()[args.source]
    taxa = taxon_catalog()
    if "taxonId" not in rows[0]:
        rows = import_legacy(rows, source, taxa)
    validate_listings(rows, source, taxa)
    write_json(args.output, rows)
    print(f"Wrote {len(rows)} listings to {args.output}")


if __name__ == "__main__":
    try:
        main()
    except (KeyError, TypeError, ValueError, OSError) as error:
        raise SystemExit(str(error)) from None
