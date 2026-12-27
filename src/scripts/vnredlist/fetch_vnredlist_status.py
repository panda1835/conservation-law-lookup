#!/usr/bin/env python3
"""Refresh cataloged Vietnam Red List assessments from species pages."""

import argparse
from collections import defaultdict
import csv
from pathlib import Path
import re
import sys
import time
from urllib.parse import urlsplit

from bs4 import BeautifulSoup
import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from catalog import (  # noqa: E402
    LIB_DIR,
    assessment_listing,
    assessment_targets,
    read_json,
    scientific_key,
    source_registry,
    taxon_catalog,
    update_assessments,
    validate_listings,
    write_json,
)
from fetching import retrying_session  # noqa: E402

BASE_URL = "http://vnredlist.vast.vn"
STATUS = re.compile(r"\b(?:EX|EW|CR|EN|VU|NT|LC|DD|NE|NA|RE)\b")
HEADINGS = {"phân hạng bảo tồn", "phân hạng"}


def scientific_name_to_url_slug(scientific_name):
    parts = scientific_key(scientific_name)
    return "-".join(parts).lower() if parts else ""


def extract_status(soup):
    for heading in soup.find_all(["h2", "h3", "h4", "h5", "strong"]):
        text = heading.get_text(" ", strip=True).casefold().rstrip(":")
        if text not in HEADINGS:
            continue
        sibling = heading.find_next_sibling(["p", "div", "span"])
        if sibling is None and heading.parent.name == "p":
            sibling = heading.parent.find_next_sibling(["p", "div"])
        if sibling:
            match = STATUS.search(sibling.get_text(" ", strip=True))
            if match:
                return match.group()
    return None


def read_link_index(path):
    pages = defaultdict(list)
    if path is None:
        return pages
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if not {"scientific_name", "url"} <= set(reader.fieldnames or ()):
            raise ValueError(f"Missing scientific_name or url column in {path}")
        for row in reader:
            key = scientific_key(row["scientific_name"])
            uri = urlsplit(row["url"])
            if key and uri.scheme in {"https", "http"} and uri.hostname == "vnredlist.vast.vn":
                if row["url"] not in pages[key]:
                    pages[key].append(row["url"])
    return pages


def fetch_conservation_status(session, name, indexed_url=None):
    slug = scientific_name_to_url_slug(" ".join(name))
    if not slug:
        return None
    url = indexed_url or f"{BASE_URL}/{slug}/"
    response = session.get(url, timeout=(10, 40))
    if response.status_code == 404:
        return None
    response.raise_for_status()
    if urlsplit(response.url).hostname != "vnredlist.vast.vn":
        return None
    soup = BeautifulSoup(response.content, "html.parser")
    title = soup.find("h1")
    if title is None or scientific_key(title.get_text(" ", strip=True)) != name:
        return None
    code = extract_status(soup)
    return (code, response.url) if code else None


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--links", type=Path, help="Species link CSV from the discovery notebook")
    parser.add_argument("--output", type=Path, help="Write a preview instead of updating the app")
    parser.add_argument("--dry-run", action="store_true", help="Show planned lookups without network access")
    parser.add_argument("--limit", type=int)
    parser.add_argument("--delay", type=float, default=1.5)
    args = parser.parse_args(argv)
    if args.delay < 0 or (args.limit is not None and args.limit < 1):
        parser.error("--delay must be nonnegative and --limit must be positive")

    source = source_registry()["vnredlist"]
    taxa = taxon_catalog()
    path = LIB_DIR / source["listingFile"]
    validate_listings(read_json(path), source, taxa)
    urls = read_link_index(args.links)
    targets = assessment_targets(taxa, exclude_source="vnredlist")[:args.limit]
    if args.dry_run:
        print(f"{len(targets)} taxa eligible for Vietnam Red List lookup")
        return

    updates = {}
    cached = {}
    request_count = 0
    with retrying_session() as session:
        for number, (taxon_id, names) in enumerate(targets, 1):
            print(f"[{number}/{len(targets)}] {' '.join(names[0])}", flush=True)
            for name in names:
                if name not in cached:
                    matches = {}
                    for page in urls.get(name) or [None]:
                        if request_count:
                            time.sleep(args.delay)
                        request_count += 1
                        result = fetch_conservation_status(session, name, page)
                        if result:
                            code, url = result
                            matches.setdefault(code, url)
                    if len(matches) > 1:
                        print(f"Conflicting page statuses for {' '.join(name)}. Retained existing data.")
                    cached[name] = next(iter(matches.items())) if len(matches) == 1 else None
                match = cached[name]
                if match:
                    code, url = match
                    updates[taxon_id] = assessment_listing(taxon_id, code, url)
                    break

    if not updates:
        print("No assessments matched. The output file was left untouched.")
        return
    rows = update_assessments(read_json(path), updates)
    validate_listings(rows, source, taxa)
    output = args.output or path
    write_json(output, rows)
    print(f"Wrote {len(rows)} listings to {output} ({len(updates)} refreshed).")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, requests.RequestException) as error:
        raise SystemExit(f"Vietnam Red List update failed. Existing data retained. {error}") from None
