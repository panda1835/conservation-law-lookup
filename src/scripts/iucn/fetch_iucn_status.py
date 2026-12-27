#!/usr/bin/env python3
"""Refresh cataloged global IUCN assessments from the Red List API v4."""

import argparse
from datetime import date
import os
from pathlib import Path
import sys
import time

import requests
from dotenv import load_dotenv

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from catalog import (  # noqa: E402
    LIB_DIR,
    assessment_listing,
    assessment_targets,
    read_json,
    source_registry,
    taxon_catalog,
    update_assessments,
    validate_listings,
    write_json,
)
from fetching import retrying_session  # noqa: E402

API_URL = "https://api.iucnredlist.org/api/v4/taxa/scientific_name"


def load_api_token(project_dir):
    for path in (
        project_dir / ".env.local",
        project_dir / ".env",
        project_dir / "src" / "scripts" / ".env",
    ):
        load_dotenv(path)
    return os.environ.get("IUCN_API_TOKEN", "").strip()


def global_assessment(payload):
    assessments = payload.get("assessments")
    if not isinstance(assessments, list):
        raise ValueError("The IUCN response is missing its assessments array")
    global_records = [
        record for record in assessments
        if any(
            str(scope.get("code")) == "1"
            or scope.get("description", {}).get("en", "").casefold() == "global"
            for scope in record.get("scopes", [])
        )
    ]
    return max(
        global_records,
        key=lambda record: (
            record.get("latest") is True,
            int(record.get("year_published") or 0),
            record.get("assessment_date") or "",
            str(record.get("assessment_id") or ""),
        ),
        default=None,
    )


def fetch_assessment(session, name):
    params = {"genus_name": name[0], "species_name": name[1]}
    if len(name) == 3:
        params["infra_name"] = name[2]

    response = session.get(API_URL, params=params, timeout=(10, 45))
    if response.status_code == 404:
        return None
    if response.status_code in (401, 403):
        raise ValueError("IUCN rejected the API token. Check IUCN_API_TOKEN and your API access.")
    response.raise_for_status()
    payload = response.json()
    assessment = global_assessment(payload)
    if assessment is None:
        return None

    taxon = payload.get("taxon") or {}
    # A species-level result must never replace an infraspecific assessment.
    returned = tuple(
        str(value).casefold() for value in
        (taxon.get("genus_name"), taxon.get("species_name"), taxon.get("infra_name"))
        if value
    )
    if returned != tuple(part.casefold() for part in name):
        return None

    code = assessment.get("red_list_category_code")
    if not code:
        raise ValueError("The global IUCN assessment has no category code")
    url = assessment.get("url") or ""
    assessment_id = assessment.get("assessment_id")
    sis_id = taxon.get("sis_id")
    if not url and sis_id and assessment_id:
        url = f"https://www.iucnredlist.org/species/{sis_id}/{assessment_id}"
    metadata = {
        key: value for key, value in (
            ("assessmentId", assessment_id),
            ("sisId", sis_id),
            ("year", assessment.get("year_published")),
            ("scientificName", taxon.get("scientific_name") or " ".join(name)),
            ("scope", "Global"),
        )
        if value not in (None, "")
    }
    return code, url, metadata


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true", help="Show planned lookups without the API")
    parser.add_argument("--output", type=Path, help="Write a preview JSON instead of updating the app")
    parser.add_argument("--taxon-id", action="append", help="Refresh only these catalog taxon IDs")
    parser.add_argument("--limit", type=int, help="Maximum number of catalog taxa to refresh")
    parser.add_argument("--delay", type=float, default=0.5, help="Delay between requests in seconds")
    args = parser.parse_args(argv)
    if args.delay < 0 or (args.limit is not None and args.limit < 1):
        parser.error("--delay must be nonnegative and --limit must be positive")

    source = source_registry()["iucn"]
    taxa = taxon_catalog()
    active = LIB_DIR / source["listingFile"]
    existing = read_json(active)
    validate_listings(existing, source, taxa)
    targets = assessment_targets(taxa, exclude_source="iucn")
    if args.taxon_id:
        requested = set(args.taxon_id)
        targets = [target for target in targets if target[0] in requested]
        unknown = requested - {target[0] for target in targets}
        if unknown:
            parser.error(f"Unknown or ineligible taxon IDs: {', '.join(sorted(unknown))}")
    targets = targets[:args.limit]
    if args.dry_run:
        print(f"{len(targets)} taxa eligible for IUCN lookup ({len(existing)} current listings)")
        if args.taxon_id or args.limit:
            for taxon_id, names in targets:
                print(f"{taxon_id}: " + " / ".join(" ".join(name) for name in names))
        return

    output = args.output or active
    checkpoint = output.with_name(f"{output.name}.iucn-checkpoint.json")
    cached = read_json(checkpoint) if checkpoint.exists() else {}
    if cached:
        print(f"Loaded {len(cached)} saved lookups from {checkpoint}", flush=True)
    updates = {}
    used_names = set()
    made_request = False
    with retrying_session() as session:
        for number, (taxon_id, names) in enumerate(targets, 1):
            print(f"[{number}/{len(targets)}] {' '.join(names[0])}", flush=True)
            for name in names:
                key = " ".join(name)
                if key not in cached:
                    if made_request:
                        time.sleep(args.delay)
                    else:
                        token = load_api_token(LIB_DIR.parents[1])
                        if not token or token == "YOUR_API_TOKEN_HERE":
                            parser.error("Set IUCN_API_TOKEN in the environment, .env.local, .env, or src/scripts/.env.")
                        session.headers["Authorization"] = f"Bearer {token}"
                    cached[key] = fetch_assessment(session, name)
                    made_request = True
                    write_json(checkpoint, cached)
                used_names.add(key)
                match = cached[key]
                if match is not None:
                    code, url, metadata = match
                    if code == "V":
                        code = "VU"
                    updates[taxon_id] = assessment_listing(taxon_id, code, url, **metadata)
                    break

    if updates:
        existing = read_json(active)
        rows = update_assessments(existing, updates)
        validate_listings(rows, source, taxa)
        write_json(output, rows)
        if output.resolve() == active.resolve():
            registry_path = LIB_DIR / "sources.json"
            registry = read_json(registry_path)
            iucn_source = next(entry for entry in registry if entry["id"] == "iucn")
            iucn_source["lastUpdatedOn"] = date.today().isoformat()
            write_json(registry_path, registry)
        print(f"Wrote {len(rows)} listings to {output} ({len(updates)} refreshed; "
              f"{len(targets) - len(updates)} without a match).")
    else:
        print("No global assessments matched. The output file was left untouched.")

    remaining = {key: match for key, match in cached.items() if key not in used_names}
    if remaining:
        write_json(checkpoint, remaining)
    else:
        checkpoint.unlink(missing_ok=True)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, requests.RequestException) as error:
        raise SystemExit(f"IUCN update failed. Existing data retained. {error}") from None
