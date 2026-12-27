#!/usr/bin/env python3
"""Convert an image attribution CSV into the lookup's image index format."""

import argparse
from collections import defaultdict
import csv
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from catalog import write_json  # noqa: E402

COLUMNS = {"Tên khoa học", "URL ảnh", "Tác giả", "Nguồn"}


def csv_to_json(csv_file_path, output_json_path=None):
    images = defaultdict(list)
    with open(csv_file_path, encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        missing = COLUMNS - set(reader.fieldnames or ())
        if missing:
            raise ValueError(f"Missing CSV fields: {', '.join(sorted(missing))}")
        for row in reader:
            name = re.sub(r"\s*\([^)]*\).*$", "", (row["Tên khoa học"] or "")).strip()
            url = (row["URL ảnh"] or "").strip()
            if not name and not url:
                continue
            parsed = urlsplit(url)
            if not name or parsed.scheme not in {"https", "http"} or not parsed.hostname:
                raise ValueError(f"CSV row {reader.line_num}: expected a name and an HTTP image URL")
            image = {
                "image_url": url,
                "attribute": (row["Tác giả"] or "").strip(),
                "source": (row["Nguồn"] or "").strip(),
            }
            if image not in images[name]:
                images[name].append(image)
    result = dict(images)
    if output_json_path:
        if Path(csv_file_path).resolve() == Path(output_json_path).resolve():
            raise ValueError("input and output must be separate files")
        write_json(output_json_path, result)
    else:
        print(json.dumps(result, indent=2, ensure_ascii=False))
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path, nargs="?")
    args = parser.parse_args()
    try:
        csv_to_json(args.input, args.output)
    except (ValueError, OSError) as error:
        parser.exit(1, f"{error}\n")
