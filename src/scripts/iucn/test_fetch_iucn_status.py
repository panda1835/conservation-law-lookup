"""Offline regression tests for the IUCN v4 refresh."""

import os
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, main
from unittest.mock import Mock, patch

from fetch_iucn_status import fetch_assessment, global_assessment, load_api_token, main as refresh
from catalog import LIB_DIR, read_json, source_registry


def assessment(code, year, scope=1, latest=True):
    return {
        "red_list_category_code": code,
        "year_published": str(year),
        "latest": latest,
        "scopes": [{"code": scope}],
        "assessment_id": year,
        "url": f"https://www.iucnredlist.org/species/1/{year}",
    }


class IUCNTests(TestCase):
    def test_loads_legacy_scripts_env_and_prefers_environment(self):
        with TemporaryDirectory() as directory, patch.dict(os.environ):
            os.environ.pop("IUCN_API_TOKEN", None)
            root = Path(directory)
            scripts = root / "src" / "scripts"
            scripts.mkdir(parents=True)
            (scripts / ".env").write_text("IUCN_API_TOKEN=offline-legacy-token\n")
            self.assertEqual(load_api_token(root), "offline-legacy-token")
            os.environ["IUCN_API_TOKEN"] = "offline-environment-token"
            self.assertEqual(load_api_token(root), "offline-environment-token")

    def test_regional_assessment_does_not_override_global(self):
        global_latest = assessment("EN", 2023)
        payload = {"assessments": [
            assessment("CR", 2025, scope=2),
            assessment("VU", 2012, latest=False),
            global_latest,
        ]}
        self.assertEqual(global_assessment(payload), global_latest)
        self.assertIsNone(global_assessment({"assessments": [assessment("CR", 2025, scope=2)]}))

    def test_infraspecific_queries_reject_species_level_responses(self):
        session = Mock()
        response = session.get.return_value
        response.status_code = 200
        payload = {
            "taxon": {"genus_name": "Abies", "species_name": "delavayi", "infra_name": None},
            "assessments": [assessment("CR", 2025)],
        }
        response.json.return_value = payload
        name = ("Abies", "delavayi", "fansipanensis")
        self.assertIsNone(fetch_assessment(session, name))
        self.assertEqual(session.get.call_args.kwargs["params"]["infra_name"], "fansipanensis")
        payload["taxon"]["infra_name"] = "fansipanensis"
        self.assertEqual(fetch_assessment(session, name)[0], "CR")

    @patch.dict(os.environ, {"IUCN_API_TOKEN": "offline-test"})
    @patch("fetch_iucn_status.fetch_assessment")
    def test_preview_retains_other_listings(self, fetch):
        fetch.return_value = ("EN", "https://www.iucnredlist.org/species/1/2025", {"scope": "Global"})
        active = LIB_DIR / source_registry()["iucn"]["listingFile"]
        active_before = active.read_bytes()
        with TemporaryDirectory() as directory:
            preview = Path(directory) / "preview.json"
            refresh(["--taxon-id", "sp_gekko-badenii", "--output", str(preview)])
            output = {row["taxonId"]: row for row in read_json(preview)}
            self.assertEqual(output["sp_gekko-badenii"]["statuses"][0]["code"], "EN")
            for row in read_json(active):
                if row["taxonId"] != "sp_gekko-badenii":
                    self.assertEqual(output[row["taxonId"]], row)
        self.assertEqual(active.read_bytes(), active_before)

    @patch.dict(os.environ, {"IUCN_API_TOKEN": "offline-test"})
    @patch("fetch_iucn_status.fetch_assessment", side_effect=ValueError("bad response"))
    def test_failed_refresh_leaves_existing_preview_intact(self, fetch):
        with TemporaryDirectory() as directory:
            preview = Path(directory) / "preview.json"
            preview.write_text("previous preview")
            with self.assertRaisesRegex(ValueError, "bad response"):
                refresh(["--taxon-id", "sp_gekko-badenii", "--output", str(preview)])
            self.assertEqual(preview.read_text(), "previous preview")
        fetch.assert_called_once()

    @patch.dict(os.environ, {"IUCN_API_TOKEN": "offline-test"})
    @patch("fetch_iucn_status.fetch_assessment")
    def test_interrupted_refresh_resumes_saved_lookup_and_normalizes_v(self, fetch):
        legacy_match = ("V", "https://www.iucnredlist.org/species/1/2025", {})
        fetch.side_effect = [legacy_match, ValueError("interrupted")]
        with TemporaryDirectory() as directory:
            preview = Path(directory) / "preview.json"
            checkpoint = preview.with_name("preview.json.iucn-checkpoint.json")
            args = [
                "--taxon-id", "sp_chimonobambusa-quadrangularis",
                "--taxon-id", "sp_gekko-badenii",
                "--output", str(preview), "--delay", "0",
            ]
            with self.assertRaisesRegex(ValueError, "interrupted"):
                refresh(args)
            self.assertFalse(preview.exists())
            self.assertEqual(list(read_json(checkpoint).values()), [list(legacy_match)])

            fetch.reset_mock()
            fetch.side_effect = None
            fetch.return_value = ("EN", legacy_match[1], {})
            refresh(args)
            fetch.assert_called_once()
            rows = {row["taxonId"]: row for row in read_json(preview)}
            self.assertEqual(rows["sp_chimonobambusa-quadrangularis"]["statuses"][0]["code"], "VU")
            self.assertFalse(checkpoint.exists())


if __name__ == "__main__":
    main()
